// Filling ordinary forms: question by question, typing into one box, reading the questions.
import { best } from '../understanding/match.js';
import { clean } from '../understanding/clean.js';
import { questions, spokenValue, pickChoice, readBack } from '../details/questions.js';
import { forbidden } from '../details/schema.js';
import { forField } from '../details/field-matching.js';
import { activeTab } from '../browser/tabs.js';
import { hush } from '../voice/speak.js';

export function forms(ctx) {
  const { speak, page, dialogue, online } = ctx;
  function ask(form, intro = '') {
    const tell = m => speak(intro + m);
    const q = form.list[form.i];
    if (!q) { dialogue.clear(); return tell('That was the last question. Please check the form. Say "click" and the button name when you are ready to send it.'); }
    dialogue.hold(form); form.value = null;
    const name = q.label.replace(/[*:]+$/, '');
    if (q.kind === 'secret') { page('focus', { id: q.id }); return tell(`${name} is a secret. Type it yourself, then say next.`); }
    if (q.kind === 'checkbox') return tell(`${name}. Should I tick this? Yes or no.`);
    if (q.choices) return tell(`${name}. Choose one: ${q.choices.slice(0, 8).map((c, i) => `${i + 1}, ${c.label}`).join('. ')}${q.choices.length > 8 ? '. There are more; say the name.' : ''}`);
    page('focus', { id: q.id });
    tell(`What is your ${name}?${q.type === 'date' ? ' Say day, month and year.' : ''}`);
  }
  async function answer(form, said) {
    const q = form.list[form.i], t = clean(said).toLowerCase();
    // The next box still empty, coming back to earlier ones that were jumped over.
    const next = () => {
      q.done = true;
      const open = x => !x.filled && !x.done, after = form.list.findIndex((x, i) => i > form.i && open(x));
      const i = after >= 0 ? after : form.list.findIndex(open);
      form.i = i >= 0 ? i : form.list.length;
      ask(form);
    };
    // Words from VERBA's own question, picked up by the microphone, are not an answer.
    if (/\b(say yes|i heard|what is your)\b/.test(t) && !/\b(yes|yeah)$/.test(t)) return;
    const wanted = t.match(/^(?:go to|skip to|jump to|move to)(?: the)? (.+?)(?: field| box)?$/)?.[1];
    const named = form.list.findIndex(f => f.label.toLowerCase().replace(/[*:]+$/, '') === (wanted || t));
    const near = wanted && named < 0 ? best(wanted, form.list, f => f.label, 1, 0.5)[0] : null;
    if (named >= 0 || near) { form.i = near ? form.list.indexOf(near) : named; return ask(form); }
    if (wanted) return speak(`I see no ${wanted} box.`);
    if (/^(stop|cancel|stop filling|exit)$/.test(t)) { dialogue.clear(); hush(); return speak('Stopped filling the form. Nothing was submitted.'); }
    if ((await activeTab()).url !== form.url) { dialogue.clear(); return speak('The page changed, so I stopped filling the form.'); }
    if (/^(skip|next|next question)$/.test(t)) return next();
    if (/^(previous|previous question|go back)$/.test(t)) { form.i = Math.max(0, form.i - 1); return ask(form); }
    if (t === 'repeat') return speak(ctx.last());
    if (q.kind === 'secret') return speak('I will not take secrets by voice. Type it, then say next.');
    if (q.kind === 'checkbox') {
      if (!/^(yes|no|yeah|nope)$/.test(t)) return speak('Say yes or no.');
      await page('check', { id: q.id, on: t.startsWith('y') }); return next();
    }
    if (q.choices) {
      const c = pickChoice(said, q.choices);
      if (!c) return speak('I did not catch which one. Say its number.');
      if (q.kind === 'radio') await page('check', { id: c.id, on: true });
      else await page('fill', { items: [{ id: q.id, value: c.label }] });
      speak(`${c.label}.`); return next();
    }
    if (form.value !== null && /\b(yes|yeah|yep|correct)$/.test(t)) {
      const [ok] = await page('fill', { items: [{ id: q.id, value: forField(form.value, q.type) }] });
      if (!ok) { form.value = null; return speak('The page did not accept that. Please say it again, or say skip.'); }
      return next();
    }
    if (form.value !== null && /^(no|nope|wrong)\b/.test(t)) { form.value = null; return speak('Please say it again.'); }
    const value = spokenValue(said, q);
    if (!value) return speak('Say the day, the month by name, and the full year.');
    form.value = value;
    speak(`I heard ${readBack(value)}. Say yes, or say it again.`);
  }
  return {
    guided: async () => {
      if (online()) return speak('Turn off online speech first. Form answers must stay on this computer.');
      const tab = await activeTab();
      const list = questions(await page('fields', {}, tab));
      if (!list.length) return speak('I see no form fields.');
      const i = list.findIndex(q => !q.filled), done = list.filter(q => q.filled).length;
      if (i < 0) return speak('Every box already has something in it. To change one, say for example: type Pune into city.');
      const form = { kind: 'form', list, i, url: tab.url };
      form.answer = said => answer(form, said);
      ask(form, `This form has ${list.length} questions${done ? `, ${done} already filled` : ''}. Say skip, previous, stop, or "go to" and a box name. You can also say "use my saved details". `);
    },
    type: async c => {
      const fields = (await page('fields')).filter(f => !forbidden(f) && !['hidden', 'file', 'checkbox', 'radio', 'submit', 'button'].includes(f.inputType));
      const target = c.field ? best(c.field, fields, f => `${f.label} ${f.name} ${f.placeholder}`, 1, 0.5)[0]
        : fields.find(f => f.inputType === 'search' || /search/i.test(f.label + f.name)) || (fields.length === 1 ? fields[0] : null);
      if (!target) return speak(c.field ? `I cannot find a ${c.field} field that I am allowed to fill.` : 'Say which field, for example: type Pune into city.');
      await page('fill', { items: [{ id: target.id, value: c.text }] });
      speak(`Typed into ${target.label || target.name}.`);
    },
    list_fields: async () => {
      const f = (await page('fields')).filter(x => !['hidden', 'submit', 'button'].includes(x.inputType));
      speak(f.length ? `This form asks for: ${f.map(x => x.label || x.name).join(', ')}.` : 'I see no form fields.');
    },
  };
}
