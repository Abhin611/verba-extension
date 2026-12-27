// Short words the recogniser often misses; it is told to expect them.
const WORDS = ['one', 'two', 'three', 'four', 'five', 'stop', 'wait', 'help', 'yes', 'no', 'cancel', 'Verba',
  'show numbers', 'scroll down', 'scroll up', 'go back', 'read more', 'skip ad', 'full screen'];

export function addHints(rec) {
  if (!self.SpeechRecognitionPhrase || !('phrases' in rec)) return;
  try { rec.phrases = WORDS.map(w => new self.SpeechRecognitionPhrase(w, 3)); } catch { /* not supported here */ }
}
