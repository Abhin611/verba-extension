// Text to speech, using only voices installed on this computer.
let rate = 0.95, current = 0, speaking = false;
let history = []; // what VERBA said recently, to recognise its own echo
export const isSpeaking = () => speaking;
export const recentSpeech = () => history.filter(h => !h.ended || Date.now() - h.ended < 2500).map(h => h.text);
export const changeRate = dir => (rate = Math.min(2, Math.max(0.6, rate + (dir === 'faster' ? 0.2 : -0.2))));
const finish = () => { speaking = false; history.forEach(h => { h.ended ||= Date.now(); }); };
export const hush = () => { current++; finish(); chrome.tts.stop(); };

export async function say(message) {
  // Only voices that run on this computer, so page text and details are not sent away.
  const voices = await new Promise(r => chrome.tts.getVoices(r));
  const voice = voices.find(v => !v.remote && /^en[-_]IN/i.test(v.lang)) || voices.find(v => !v.remote && /^en/i.test(v.lang));
  if (!voice) return; // the message is still shown in large text
  const mine = ++current;
  speaking = true;
  history = [...history.slice(-3), { text: message, ended: 0 }];
  chrome.tts.speak(message, { voiceName: voice.voiceName, rate, onEvent: e => {
    // An older message being cut off must not mark the newer one as finished.
    if (mine === current && ['end', 'interrupted', 'cancelled', 'error'].includes(e.type)) finish();
  } });
}
