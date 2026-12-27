// Filling ordinary forms: question by question, typing into one box, reading the questions.
import { best } from '../understanding/match.js';
import { clean } from '../understanding/clean.js';
import { questions, spokenValue, pickChoice, readBack } from '../details/questions.js';
import { forbidden } from '../details/schema.js';
import { codeFrom } from '../details/codes.js';
import { parse } from '../understanding/parse.js';
import { hostOf } from '../data/sites.js';
import { forField } from '../details/field-matching.js';
import { activeTab } from '../browser/tabs.js';
import { hush } from '../voice/speak.js';

// What to say when an answer does not suit the box.
const DATE = 'Say the day, the month by name, and the full year.';
const NEEDS = { date: DATE, day: DATE, number: 'Say a number.', time: 'Say the time, and whether it is morning or evening, for example 3 30 PM.' };

export function forms(ctx) {
  const { speak, page, dialogue, online } = ctx;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pathOf = url => url.replace(/[?#].*$/, '');
  const keyOf = q => `${q.id || q.choices[0].id} ${q.label}`;
  let finished = null; // the last form whose questions were all asked, in case it has another step

  // Looks at the page again: boxes can appear or go after an answer. What was already asked is kept.
  async function refresh(form, tab) {
    const old = new Map(form.list.map(q => [keyOf(q), q]));
    const now = questions(await page('fields', {}, tab));
    const list = now.map(q => Object.assign(q, { done: old.get(keyOf(q))?.done }));
    const added = list.some(q => !old.has(keyOf(q)) && !q.filled);
    return { list, added };
  }
  // The press led to another page of the same website. Its questions are offered, not started unasked.
  async function newPage(form, tab, message) {
    finished = null;
    if (hostOf(tab.url) !== hostOf(form.url)) return false;
    const list = questions(await page('fields', {}, tab).catch(() => []) || []).filter(q => !q.filled);
    if (!list.length) return false;
    await dialogue.confirm(`${message} This is a new page with ${list.length === 1 ? 'one question' : `${list.length} questions`}. Shall I go on? Say yes or no.`, guided);
    return true;
  }
  // After a press: carries on if the same page now shows new questions. Returns whether it did.
  ctx.moreQuestions = async (message, on) => {
    const form = finished;
    if (!form) return false;
    for (let tries = 0; tries < 4; tries++) {
      await sleep(400);
      const tab = await activeTab().catch(() => null);
      if (!tab || (on && on.id !== tab.id) || tab.id !== form.tab) { finished = null; return false; }
      if (pathOf(tab.url) !== pathOf(form.url)) return newPage(form, tab, message);
      const { list, added } = await refresh(form, tab);
      if (!added) continue;
      finished = null;
      form.list = list; form.url = tab.url;
      form.i = list.findIndex(q => !q.filled && !q.done);
      ask(form, `${message} There are more questions. `);
      return true;
    }
    return false;
  };
  function ask(form, intro = '') {
    const tell = m => speak(intro + m);
    const q = form.list[form.i];
    if (!q) { finished = form; dialogue.clear(); return tell('That was the last question. Please check the form. Say "click" and the button name when you are ready to send it.'); }
    dialogue.hold(form); form.value = null;
    const name = q.label.replace(/[*:]+$/, '');
    if (q.kind === 'code') { page('focus', { id: q.id }); return tell(`${name}. Say the code, one digit at a time. Or say "get the code from Gmail", or type it and say next. Never give a code to someone who calls you.`); }
    if (q.kind === 'secret') { page('focus', { id: q.id }); return tell(`${name} is a secret. Type it yourself, then say next.`); }
    if (q.kind === 'checkbox') return tell(`${name}. Should I tick this? Yes or no.`);
    if (q.choices) return tell(`${name}. Choose one: ${q.choices.slice(0, 8).map((c, i) => `${i + 1}, ${c.label}`).join('. ')}${q.choices.length > 8 ? '. There are more; say the name.' : ''}`);
    page('focus', { id: q.id });
    tell(`What is your ${name}?${q.type === 'date' ? ' Say day, month and year.' : ''}`);
  }
  async function answer(form, said) {
    const q = form.list[form.i], t = clean(said).toLowerCase();
    // The next box still empty, coming back to earlier ones that were jumped over.
    const next = async () => {
      q.done = true;
      await sleep(250); // time for the page to react to the answer
      const { list } = await refresh(form).catch(() => form);
      const at = list.findIndex(x => keyOf(x) === keyOf(q));
      if (at >= 0) { form.list = list; form.i = at; } // otherwise the page is redrawing, so keep what was known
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
    if (q.kind === 'code') {
      const tab = await activeTab();
      if (form.value !== null) {
        const code = form.value;
        if (form.word === 'yes' ? /\b(yes|yeah|yep|correct)$/.test(t) : t === 'confirm payment') {
          form.value = null;
          if (!await ctx.codes.put(code, q, tab)) return speak('The page did not take the code. Say it again, or type it and say next.');
          return next();
        }
        if (/^(no|nope|wrong)\b/.test(t)) { form.value = null; return speak('Please say the code again.'); }
        if (/^(yes|yeah|yep|correct)$/.test(t)) return speak('This may approve a payment. Say "confirm payment" to enter the code, or say no.');
      }
      const cmd = parse(said);
      const got = cmd.intent === 'mail_code' ? await ctx.codes.find(cmd.from, tab) : { code: codeFrom(cmd.intent === 'code' ? cmd.said : said) };
      if (!got.code) return speak(got.problem || 'Please say only the digits of the code, or say skip.');
      const ask = await ctx.codes.question(got.code, q, tab, got.intro);
      if (ask.problem) return speak(ask.problem);
      form.value = got.code; form.word = ask.word;
      return speak(ask.text, ask.shown);
    }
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
    if (!value) return speak(NEEDS[q.type] || 'Please say it again.');
    form.value = value;
    speak(`I heard ${readBack(value)}. Say yes, or say it again.`);
  }
  async function guided() {
    if (online()) return speak('Turn off online speech first. Form answers must stay on this computer.');
    const tab = await activeTab();
    const list = questions(await page('fields', {}, tab));
    if (!list.length) return speak('I see no form fields.');
    const i = list.findIndex(q => !q.filled), done = list.filter(q => q.filled).length;
    if (i < 0) return speak('Every box already has something in it. To change one, say for example: type Pune into city.');
    const form = { kind: 'form', list, i, url: tab.url, tab: tab.id };
    finished = null;
    form.answer = said => answer(form, said);
    ask(form, `This form has ${list.length} questions${done ? `, ${done} already filled` : ''}. Say skip, previous, stop, or "go to" and a box name. You can also say "use my saved details". `);
  }
  return {
    guided,
    type: async c => {
      const fields = (await page('fields')).filter(f => !forbidden(f) && !['hidden', 'file', 'checkbox', 'radio', 'submit', 'button'].includes(f.inputType));
      const target = c.field ? best(c.field, fields, f => `${f.label} ${f.name} ${f.placeholder}`, 1, 0.5)[0]
        : fields.find(f => f.inputType === 'search' || /search/i.test(f.label + f.name)) || (fields.length === 1 ? fields[0] : null);
      if (!target) return speak(c.field ? `I cannot find a ${c.field} field that I am allowed to fill.` : 'Say which field, for example: type Pune into city.');
      const q = questions([target])[0], name = target.label || target.name;
      const value = q.choices ? pickChoice(c.text, q.choices)?.label : spokenValue(c.text, q);
      if (!value && q.choices) return speak(`${c.text} is not one of the choices for ${name}.`);
      const [ok] = value ? await page('fill', { items: [{ id: target.id, value: forField(value, q.type) }] }) : [false];
      speak(ok ? `Typed into ${name}.` : `${name} did not accept that.${NEEDS[q.type] ? ' ' + NEEDS[q.type] : ''}`);
    },
    list_fields: async () => {
      const f = (await page('fields')).filter(x => !['hidden', 'submit', 'button'].includes(x.inputType));
      speak(f.length ? `This form asks for: ${f.map(x => x.label || x.name).join(', ')}.` : 'I see no form fields.');
    },
  };
}
