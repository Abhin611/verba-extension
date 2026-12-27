// One-time codes: which boxes ask for one, what was said, and finding one in a message.
// Only codes that work once are handled here. PINs, passwords and CVVs are always refused.
import { norm } from './schema.js';

const ONE = /\b(txt)?otp\d*\b|\bone[- ]?time[- ]?(password|pass ?code|pin|code)\b|\b(verification|confirmation|activation|sms|authentication|log ?in) ?code\b|\b(\d|four|five|six|eight)[- ]digit code\b|\bcode (we )?sent\b/;
const NEVER = /\b(cvv|cvc|csc|captcha|password|pass ?word|mpin|card|security code|image|picture|shown)\b|\bpin\b/;
// "Mobile number to receive OTP" asks for the number, not the code.
const ASKS_ELSE = /\b(get|receive|send|generate|request)( an?| the| your)? (otp|one[- ]?time|code|verification)/;

const signs = f => [f.label, f.name, f.autocomplete, f.placeholder, f.question, f.around].map(norm).filter(Boolean);
export function isCodeBox(f) {
  if (!['text', 'tel', 'number', 'password'].includes(f.inputType)) return false;
  const all = signs(f);
  if (all.some(s => ASKS_ELSE.test(s) || NEVER.test(s.replace(new RegExp(ONE.source, 'g'), m => (/verification|confirmation/.test(m) ? ' code ' : ' '))))) return false;
  return all.some(s => ONE.test(s));
}

// The place for a code: one box, or a row of boxes that take one digit each.
export function codeBoxes(fields) {
  for (let i = 0; i < fields.length; i++) {
    let end = i;
    while (fields[end]?.max === 1 && fields[end].frame === fields[i].frame && fields[end].around === fields[i].around) end++;
    const row = fields.slice(i, end);
    if (row.length >= 4 && row.length <= 8 && row.some(isCodeBox) && row.every(f => isCodeBox(f) || !signs(f).some(s => NEVER.test(s))))
      return { ids: row.map(f => f.id), label: 'One-time code', filled: row.every(f => f.filled) };
    if (row.length) { i = end - 1; continue; }
    if (isCodeBox(fields[i])) return { ids: [fields[i].id], label: fields[i].label || 'One-time code', filled: !!fields[i].filled };
  }
  return null;
}

const DIGIT = { zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const MORE = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 2, thirty: 3, forty: 4, fifty: 5, sixty: 6, seventy: 7, eighty: 8, ninety: 9 };
const HEARD = { to: 2, too: 2, for: 4, won: 1, ate: 8 };
// "four eight double two" -> "4822". Null unless every word is part of a code of 4 to 8 digits.
export function codeFrom(said) {
  const words = String(said || '').toLowerCase().replace(/[.,;:!?-]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  let out = '', sure = 0;
  for (let i = 0; i < words.length; i++) {
    const times = { double: 2, triple: 3 }[words[i]] || 1;
    if (times > 1) i++;
    const w = words[i];
    let part;
    if (/^\d+$/.test(w)) part = w;
    else if (w in DIGIT) part = String(DIGIT[w]);
    else if (w in MORE) part = String(MORE[w]);
    else if (w in TENS) part = DIGIT[words[i + 1]] > 0 ? `${TENS[w]}${DIGIT[words[++i]]}` : `${TENS[w]}0`;
    else if (w in HEARD) { part = String(HEARD[w]); sure--; }
    else return null;
    sure++;
    out += part.repeat(times);
  }
  return sure > 0 && /^\d{4,8}$/.test(out) ? out : null;
}

const WORD = /\b(otp|code|one[- ]?time (password|passcode|pin)|passcode)\b/gi;
const NOT_CODE = /(₹|\brs\.?|\binr|\bending( in| with)?|\ba\/c|\baccount|\bcard|\border|\bcall|x{2,}|\*+|\bref\w*|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)[\s.:#]*$/i;
// The code in a message: the number nearest to the word "OTP" or "code", within the same few words.
export function codeIn(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  const words = [...t.matchAll(WORD)];
  const found = [...t.matchAll(/(?<!\d[-.,: ]?)(\d{4,8}|\d{3}[ -]\d{3})(?!\d|[.,:]\d|[ -]\d)/g)]
    .filter(m => !NOT_CODE.test(t.slice(Math.max(0, m.index - 20), m.index)))
    .map(m => ({ code: m[0].replace(/\D/g, ''), far: Math.min(...words.map(w => (w.index > m.index ? w.index - m.index - m[0].length : m.index - w.index - w[0].length))) }))
    .filter(x => x.far <= 60).sort((a, b) => a.far - b.far);
  return found[0]?.code || null;
}
export const moneyIn = text => String(text || '').match(/(?:₹|\brs\.?|\binr)\s?\d[\d,]*(?:\.\d\d?)?/i)?.[0] || null;

const COMMON = ['www', 'com', 'org', 'net', 'in', 'co', 'gov', 'nic', 'bank', 'edu', 'ac'];
// Messages come newest first. Those from earlier days are ignored, as their codes no longer work.
export function newestCode(messages, host) {
  const name = String(host || '').split('.').filter(x => !COMMON.includes(x)).at(-1);
  for (const m of messages || []) {
    if (!/\d:\d\d|\bmin|\bnow\b|\bopen\b/i.test(m.when)) continue;
    const code = codeIn(m.text);
    if (code) return { code, from: m.from, known: name?.length > 2 && `${m.from} ${m.text}`.toLowerCase().includes(name) };
  }
  return null;
}
