// The unlocked vault, kept in memory only and locked again after five idle minutes.
import * as store from '../vault/store.js';
import * as voice from '../vault/voice-unlock.js';

export function createSession({ speak, askUnlock, online = () => false }) {
  let open = null, timer = null;
  const lock = () => { open = null; clearTimeout(timer); };
  return {
    lock,
    // Returns the unlocked vault, or null after telling the person why not.
    // "basic" means name and address are enough, so a spoken passphrase may be offered.
    async get({ basic = false } = {}) {
      if (!await store.load()) { speak('You have no saved details yet. Press "My saved details" to add them.'); return null; }
      if (!open) {
        // Online speech would send the spoken passphrase away, so it is not offered then.
        const spoken = basic && !online() && await voice.state() === 'on';
        speak(spoken ? 'Your details are locked. Say your spoken passphrase in one go, or say stop.'
          : 'Your details are locked. Use your device PIN, face or fingerprint, or type your passphrase.');
        const got = await askUnlock({ voice: spoken });
        if (!got) { speak('Still locked.'); return null; }
        if (got.limited) return got; // used once and never kept unlocked
        open = got;
      } else await store.refresh(open);
      clearTimeout(timer);
      timer = setTimeout(lock, 5 * 60 * 1000);
      return open;
    },
  };
}
