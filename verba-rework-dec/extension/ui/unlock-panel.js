// Asks the person to unlock: device unlock or typed passphrase, and a spoken one if switched on.
import * as store from '../vault/store.js';
import * as passkey from '../vault/passkey.js';
import * as voice from '../vault/voice-unlock.js';

export function createUnlockPanel({ tell }) {
  const $ = id => document.getElementById(id);
  let finish = null, spoken = false, checking = false;
  const close = session => { spoken = false; $('unlock').hidden = true; $('pass').value = ''; finish?.(session); finish = null; };
  const tryPasskey = async () => {
    try { close(await passkey.unlock()); }
    catch { tell('That did not unlock. Try again, type your passphrase, or say stop.'); }
  };
  $('unlock').onsubmit = async e => {
    e.preventDefault();
    try { close(await store.unlock($('pass').value)); }
    catch { $('pass').value = ''; tell('That passphrase is not right.'); }
  };
  $('nounlock').onclick = () => close(null);
  $('usekey').onclick = tryPasskey;

  return {
    cancel: () => { if (finish) close(null); },
    // True while the next thing said should be treated as the passphrase, not a command.
    listening: () => spoken && !!finish,
    async hear(text) {
      if (/^(cancel|no|never mind|stop listening|go to sleep)$/i.test(text)) return close(null);
      if (checking) return;
      if (voice.words(text).length < voice.MIN_WORDS) return tell('That was too short. Say the whole passphrase in one go, or say stop.');
      checking = true;
      const session = await voice.unlock(text);
      checking = false;
      if (!finish) return;
      if (session) return close(session);
      if (await voice.state() === 'on') return tell('That did not match. Try again, or say stop.');
      spoken = false;
      tell('Spoken unlock is now blocked. Use your device PIN or type your passphrase.');
    },
    async ask(options = {}) {
      const me = await chrome.windows.getCurrent();
      await chrome.windows.update(me.id, { focused: true });
      $('unlock').hidden = false;
      $('pass').focus();
      spoken = !!options.voice;
      const result = new Promise(resolve => { finish = resolve; });
      $('usekey').hidden = !await passkey.enrolled();
      // No click needed. Not when speaking is offered, as the PIN window would get in the way.
      if (!$('usekey').hidden && !spoken) tryPasskey();
      return result;
    },
  };
}
