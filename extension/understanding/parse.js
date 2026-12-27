// Turns a sentence into {intent, ...details} by trying the rules in order.
import { clean } from './clean.js';
import { RULES } from './rules.js';

export function parse(text) {
  const t = clean(text);
  for (const rule of RULES) {
    const m = t.match(rule.re);
    if (!m) continue;
    const args = rule.args(m);
    if (args === null) continue;
    return { intent: rule.intent, ...args };
  }
  return { intent: 'unknown', text: t };
}
