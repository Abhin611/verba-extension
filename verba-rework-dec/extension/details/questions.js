// Question-by-question form filling: turns fields into questions and speech into values.
import { forbidden, norm } from './schema.js';
import { codeBoxes } from './codes.js';
import { best } from '../understanding/match.js';
import { toNumber } from '../understanding/clean.js';

// An ordinary text box that wants a date.
const DAY = /\b(date|dob|dd[-/. ]?mm|mm[-/. ]?dd)\b/;
const SKIP = ['hidden', 'file', 'submit', 'button', 'reset', 'image'];

export function questions(fields) {
  const out = [], radios = new Map(), code = codeBoxes(fields);
  for (const f of fields) {
    if (SKIP.includes(f.inputType)) continue;
    if (code?.ids.includes(f.id)) { // a code split over several boxes is asked once
      if (f.id === code.ids[0]) out.push({ kind: 'code', id: f.id, ids: code.ids, label: code.label, ...(code.filled && { filled: true }) });
      continue;
    }
    const label = f.label || f.placeholder || f.name || 'an unnamed field';
    const done = () => { if (f.filled) out.at(-1).filled = true; };
    if (f.inputType === 'radio') {
      const key = f.frame + ':' + (f.name || f.question);
      if (!radios.has(key)) { radios.set(key, { kind: 'radio', label: f.question || f.name, choices: [] }); out.push(radios.get(key)); }
      radios.get(key).choices.push({ id: f.id, label });
      if (f.filled) radios.get(key).filled = true;
    } else if (forbidden(f)) out.push({ kind: 'secret', id: f.id, label });
    else if (f.inputType === 'checkbox') out.push({ kind: 'checkbox', id: f.id, label });
    else if (f.options?.length) out.push({ kind: 'select', id: f.id, label, choices: f.options.map(o => ({ label: o })) });
    else out.push({ kind: 'text', id: f.id, label, type: f.inputType === 'text' && (f.dated || DAY.test(norm(`${f.label} ${f.placeholder}`))) ? 'day' : f.inputType });
    if (f.inputType !== 'radio') done();
  }
  return out;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DIGITS = { zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };

const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const SCALES = { thousand: 1e3, lakh: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7 };
// "two lakh fifty thousand" -> "250000", or null if it is not a number.
function numberFrom(said) {
  const words = said.toLowerCase().replace(/,(?=\d)/g, '').split(/[\s-]+/).filter(w => w && w !== 'and');
  if (words.length === 1 && /^-?\d+(\.\d+)?$/.test(words[0])) return words[0];
  if (words.length > 1 && words.every(w => w in DIGITS)) return words.map(w => DIGITS[w]).join('');
  let total = 0, part = 0;
  for (const w of words) {
    if (UNITS.includes(w)) part += UNITS.indexOf(w);
    else if (TENS.includes(w)) part += (TENS.indexOf(w) + 2) * 10;
    else if (/^\d+$/.test(w)) part += Number(w);
    else if (w === 'hundred') part = (part || 1) * 100;
    else if (SCALES[w]) { total += (part || 1) * SCALES[w]; part = 0; }
    else return null;
  }
  return words.length ? String(total + part) : null;
}

// "half past three pm" -> "15:30". Null without a morning or evening, unless the hour makes it plain.
function timeFrom(said) {
  let t = said.toLowerCase().replace(/([ap])\.? ?m\b\.?/g, '$1m').replace(/o'?clock/g, '').replace(/\bnoon\b/, 'pm').replace(/\bmidnight\b/, 'am');
  const pm = /\bpm\b|\d+pm|afternoon|evening|night/.test(t), am = /\bam\b|\d+am|morning/.test(t);
  t = t.replace(/[ap]m\b|\b(in|at) (the )?(morning|afternoon|evening|night)|\bat\b/g, ' ').replace(/:/g, ' ').trim();
  const n = s => Number(numberFrom(s.trim()) ?? NaN);
  let h, m = 0, p;
  if ((p = t.match(/^(half|quarter) (past|to) (.+)$/))) { h = n(p[3]); m = p[1] === 'half' ? 30 : 15; if (p[2] === 'to') { h -= 1; m = 60 - m; if (h === 0) h = 12; } }
  else { const w = t.split(/\s+/); h = n(w[0]); if (w.length > 1) m = n(w.slice(1).join(' ')); }
  if (!(h >= 0 && h < 24 && m >= 0 && m < 60) || (!am && !pm && h > 0 && h < 13)) return null;
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function spokenValue(said, q) {
  let v = said.trim().replace(/[.?!]+$/, '');
  const hint = `${q.label} ${q.type || ''}`.toLowerCase();
  if (/e-?mail/.test(hint)) return v.toLowerCase().replace(/\s+at\s+/g, '@').replace(/\s+dot\s+/g, '.').replace(/\s+/g, '');
  if (q.type === 'time') return timeFrom(v);
  if (q.type === 'date' || q.type === 'day') {
    const m = v.toLowerCase().replace(/(\d+)(st|nd|rd|th)/, '$1').replace(/\bof\b/g, ' ').match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    const month = m ? MONTHS.indexOf(m[2]) + 1 : 0;
    return month ? `${m[1].padStart(2, '0')}/${String(month).padStart(2, '0')}/${m[3]}` : (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(v) ? v : null);
  }
  if (q.type === 'number') return numberFrom(v);
  if (/\b(tel|number|phone|mobile|aadhaar|pin ?code|account)\b/.test(hint)) {
    const digits = v.toLowerCase().split(/[\s-]+/).map(w => DIGITS[w] ?? w).join('');
    if (/^\+?\d+$/.test(digits)) return digits;
  }
  if (/\b(pan|ifsc)\b/.test(hint)) return v.replace(/\s+/g, '').toUpperCase();
  return v;
}

export function pickChoice(said, choices) {
  const t = said.trim().toLowerCase().replace(/[.?!]+$/, '');
  const exact = choices.find(c => c.label.toLowerCase() === t);
  if (exact) return exact;
  const n = toNumber(t.replace(/^(number|option) /, ''));
  if (n) return choices[n - 1] || null;
  const found = best(t, choices, c => c.label, 2, 0.5);
  return found.length === 1 ? found[0] : null;
}

// Read digits and codes one character at a time so mistakes can be heard.
export const readBack = v => {
  const date = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const time = v.match(/^(\d{2}):(\d{2})$/);
  if (time) return `${time[1] % 12 || 12}:${time[2]} ${time[1] < 12 ? 'AM' : 'PM'}`;
  if (date) return `${+date[1]} ${MONTHS[date[2] - 1]} ${date[3]}`;
  return !/\s/.test(v) && /\d{4,}|^[A-Z0-9]{8,}$/.test(v) ? v.split('').join(' ') : v;
};
