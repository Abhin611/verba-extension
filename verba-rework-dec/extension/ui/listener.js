// The VERBA window: connects the microphone, the speaker, the screen and the assistant.
import { createAssistant } from '../core/assistant.js';
import { createListener, installLocal, localLanguage } from '../voice/recognise.js';
import { say, hush, isSpeaking, recentSpeech } from '../voice/speak.js';
import { fromUser, interrupts, endsInStop } from '../voice/echo.js';
import { createTranscript } from './transcript.js';
import { createUnlockPanel } from './unlock-panel.js';
import { createChoices } from './choices.js';
import { watchNetwork } from './network.js';
import { setupModel } from './model-setup.js';
import { parse } from '../understanding/parse.js';

const $ = id => document.getElementById(id);
const line = createTranscript($('log'));
const tell = (m, shown = m) => { line(shown, 'verba'); say(m); };
const unlockPanel = createUnlockPanel({ tell });

let asleep = false;
// Every new line jumps to the newest, so the place being read is remembered between scrolls.
let chatAt = null;
function scrollChat(dir) {
  const log = $('log'), step = (dir === 'up' ? -1 : 1) * log.clientHeight * 0.8;
  chatAt = Math.max(0, Math.min(log.scrollHeight - log.clientHeight, (chatAt ?? log.scrollHeight - log.clientHeight) + step));
  log.scrollTop = chatAt;
  $('choices').scrollBy(0, step);
}
async function setupSpeech() {
  if (await localLanguage()) return 'Offline speech is already set up.';
  return await installLocal().catch(() => false) ? 'Offline speech is ready.' : 'I could not do that by voice. Press "Set up offline speech" once.';
}
const assistant = createAssistant({ say: tell, setupSpeech, note: m => line(m, 'verba'),
  showChoices: createChoices($('choices')),
  scrollChat, askUnlock: unlockPanel.ask, online: () => $('online').checked,
  sleep: speak => {
    // Online speech would keep sending audio away, so there the microphone goes fully off.
    if ($('online').checked) { if (listener.on) listener.toggle(); return speak('Microphone off.'); }
    asleep = true; $('state').textContent = 'Resting. Say "start listening".'; speak('Resting. Say "start listening" when you need me.');
  },
  wake: speak => { asleep = false; $('state').textContent = 'Listening (on this computer)'; speak('I am listening.'); },
});

// Commands run one at a time, but "stop" always gets through at once.
let queue = Promise.resolve();
function command(text, quiet = false) {
  if (!text) return;
  // "Interest stop" just after VERBA spoke is a stop with some of its own words in front.
  const stop = /^(stop|wait|quiet|stop talking|stop speaking|stop reading)\.?$/i.test(text) || (recentSpeech().length > 0 && endsInStop(text));
  if (parse(text).intent !== 'chat_scroll') chatAt = null;
  const secret = !stop && unlockPanel.listening();
  line(secret ? '(passphrase)' : assistant.hides(text) ? '(code)' : text, 'you'); // a spoken passphrase is never written down
  quiet ||= isSpeaking();
  hush(); // a new command interrupts whatever VERBA was saying
  if (secret) { unlockPanel.hear(text); return; }
  if (stop) {
    unlockPanel.cancel();
    // With nothing being read, "stop" also pauses a video.
    assistant.handle('stop', { quiet });
    queue = Promise.resolve(); // whatever was stuck must not hold up the next command
    return;
  }
  queue = queue.then(() => assistant.handle(text, { quiet }));
}

const listener = createListener({
  online: () => $('online').checked,
  onText: heard => {
    const text = fromUser(heard, recentSpeech(), isSpeaking());
    if (!text) return;
    if (asleep && !/^(start listening|wake up|resume listening)$/i.test(text)) return;
    command(text, isSpeaking());
  },
  removeEcho: () => $('echo').checked,
  onInterim: heard => { if (!asleep && isSpeaking() && interrupts(heard, recentSpeech())) hush(); },
  onState: (on, message) => {
    $('mic').classList.toggle('on', on);
    $('mic').setAttribute('aria-pressed', on);
    $('mic').textContent = on ? 'Listening. Press to turn the mic off' : 'Start listening';
    if (message) $('state').textContent = asleep && on ? 'Resting. Say "start listening".' : message;
  },
});

$('mic').onclick = () => { asleep = false; listener.toggle(); };
$('typed').onsubmit = e => { e.preventDefault(); command($('text').value.trim()); $('text').value = ''; };
$('stop').onclick = () => hush();
$('details').onclick = () => chrome.runtime.openOptionsPage();
$('setup').onclick = async () => {
  $('state').textContent = 'Downloading the speech pack...';
  // The microphone prompt needs one click from a person, once.
  try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); }
  catch { $('state').textContent = 'Microphone permission was not given.'; return; }
  $('state').textContent = await installLocal() ? 'Offline speech is ready.' : 'Offline speech is not available on this computer.';
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') hush();
  if (e.code === 'Space' && ['BODY'].includes(document.activeElement.tagName)) { e.preventDefault(); listener.toggle(); }
});

watchNetwork($('offline'), tell);
setupModel($('smart'), $('smartstate'));
// Start by itself once offline speech is set up, so no click is needed.
if (await localLanguage()) listener.toggle();
