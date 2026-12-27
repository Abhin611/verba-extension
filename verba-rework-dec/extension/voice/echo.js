// Tells the user's voice apart from VERBA's own, by comparing what was heard with what was just said.
const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
const words = s => (String(s).toLowerCase().replace(/'/g, '').match(/[a-z0-9]+/g) || []).map(w => NUM[w] || w);
const WAKE = /\b(?:hey )?(?:verba|verbal|werba|vurba)\b[\s,]*(.*)$/i;
const HALT = /^(stop|wait|quiet|be quiet|stop it|stop talking|stop speaking|ok stop)$/i;
const CONFIRM = /^(yes|yeah|yep|correct|go ahead|do it|sure|confirm|confirm payment|approve( this)?( site)?)$/i;

// True when "stop" or "wait" was added by the user, even in the middle of VERBA's own sentence.
export function interrupts(heard, spoken) {
  const w = words(heard), last = w.at(-1);
  if (last !== 'stop' && last !== 'wait') return false;
  const said = spoken.map(words);
  if (!said.some(s => s.includes(last))) return true;
  return w.length > 1 && !said.some(s => s.some((x, i) => x === last && s[i - 1] === w.at(-2)));
}

export const endsInStop = text => { const w = words(text); return w.length <= 4 && ['stop', 'wait'].includes(w.at(-1)); };

// Returns the part that came from the user, or null if it is only an echo.
export function fromUser(heard, spoken, speaking) {
  const text = heard.trim().replace(/[.?!]+$/, '');
  if (!text) return null;
  const said = spoken.map(words);
  const vocab = new Set(said.flat());
  const wake = text.match(WAKE);
  if (wake && !vocab.has('verba')) return wake[1] || 'stop';
  if (!said.length) return text;
  if (HALT.test(text) || (speaking && interrupts(text, spoken))) return 'stop';
  // Never let VERBA's own voice confirm anything.
  if (speaking && CONFIRM.test(text)) return null;
  const w = words(text);
  const pairs = new Set(said.flatMap(s => s.slice(1).map((x, i) => s[i] + ' ' + x)));
  if (w.length <= 2) {
    if (/^(number |option )?([1-9]|10|yes|no|cancel)$/.test(w.join(' '))) return text;
    return w.every(x => vocab.has(x)) && (w.length === 1 ? speaking : pairs.has(w.join(' '))) ? null : text;
  }
  // Drop a leading stretch that repeats VERBA, keeping anything the user added after it.
  let n = 1;
  while (n < w.length && pairs.has(w[n - 1] + ' ' + w[n])) n++;
  const rest = n >= 3 ? w.slice(n) : w;
  if (!rest.length) return null;
  if (rest.length >= 4 && rest.filter(x => vocab.has(x)).length / rest.length >= 0.75) return null;
  return n >= 3 ? rest.join(' ') : text;
}
