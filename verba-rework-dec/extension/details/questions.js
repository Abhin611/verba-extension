// Question-by-question form filling: turns fields into questions and speech into values.
import { forbidden } from './schema.js';
import { best } from '../understanding/match.js';
import { toNumber } from '../understanding/clean.js';

const SKIP = ['hidden', 'file', 'submit', 'button', 'reset', 'image'];

export function questions(fields) {
  const out = [], radios = new Map();
  for (const f of fields) {
    if (SKIP.includes(f.inputType)) continue;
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
    else out.push({ kind: 'text', id: f.id, label, type: f.inputType });
    if (f.inputType !== 'radio') done();
  }
  return out;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DIGITS = { zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };

export function spokenValue(said, q) {
  let v = said.trim().replace(/[.?!]+$/, '');
  const hint = `${q.label} ${q.type || ''}`.toLowerCase();
  if (/e-?mail/.test(hint)) return v.toLowerCase().replace(/\s+at\s+/g, '@').replace(/\s+dot\s+/g, '.').replace(/\s+/g, '');
  if (q.type === 'date') {
    const m = v.toLowerCase().replace(/(\d+)(st|nd|rd|th)/, '$1').replace(/\bof\b/g, ' ').match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    const month = m ? MONTHS.indexOf(m[2]) + 1 : 0;
    return month ? `${m[1].padStart(2, '0')}/${String(month).padStart(2, '0')}/${m[3]}` : (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(v) ? v : null);
  }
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
  if (date) return `${+date[1]} ${MONTHS[date[2] - 1]} ${date[3]}`;
  return !/\s/.test(v) && /\d{4,}|^[A-Z0-9]{8,}$/.test(v) ? v.split('').join(' ') : v;
};
