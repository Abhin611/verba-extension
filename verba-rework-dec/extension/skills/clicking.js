// Numbering, clicking by number or name, and asking before anything risky.
import { best } from '../understanding/match.js';

const RISKY = /\b(submit|pay|payment|confirm|buy|purchase|order|delete|remove|transfer|send|withdraw|donate|subscribe|e-?verify)\b/i;
const MONEY = /\b(pay|payment|buy|purchase|transfer|withdraw|donate)\b/i;

// Why a press did not happen, in words.
const REFUSED = {
  covered: 'Something is covering that, so I did not press it. Say "close the pop-up", then try again.',
  hidden: 'That is hidden now, so I did not press it. Say "show numbers" to see what you can press.',
  gone: 'That is no longer on the page. Say "show numbers" again.',
};

export function clicking(ctx) {
  const { speak, page, dialogue } = ctx;
  // Presses and then says so, or says why not.
  async function press(el, message, tab) {
    const result = await page('click', { id: el.id }, tab);
    // A drop-down cannot be opened by a script, so its entries are offered instead.
    if (result?.options) return dialogue.offer('This is a drop-down list.', result.options, o => o, async o => {
      await page('fill', { items: [{ id: `${el.id.split(':')[0]}:${result.id}`, value: o }] }, tab);
      speak(`Chose ${o}.`);
    });
    if (REFUSED[result]) return speak(REFUSED[result]);
    // In a form with steps, this press may have brought up the next questions.
    if (!await ctx.moreQuestions(message, tab)) speak(message);
  }
  async function click(el) {
    if (el.submits || RISKY.test(el.label)) {
      const money = MONEY.test(el.label);
      return dialogue.confirm(`"${el.label}" may send or change something. Say "${money ? 'confirm payment' : 'yes'}" to press it, or cancel.`,
        tab => press(el, `Pressed ${el.label}.`, tab), money ? 'confirm_payment' : 'yes');
    }
    await press(el, `Opening ${el.label}.`);
  }

  ctx.click = click;
  let numbered = [];
  return {
    numbers: async c => { numbered = (await page('badges', { show: c.show }) || []).map(e => ({ ...e, id: '0:' + e.id })); speak(c.show ? `${numbered.length} items numbered. Say click and a number.` : 'Numbers hidden.'); },
    click_number: async c => {
      if (c.bare && !numbered.length) return speak('Say "show numbers" first.');
      if (!numbered.length) numbered = (await page('badges', { show: true })).map(e => ({ ...e, id: '0:' + e.id }));
      const el = numbered[c.n - 1];
      if (!el) return speak('I do not have that number.');
      // Look the element up again, so a changed page cannot reuse an old number.
      const now = (await page('elements')).find(e => e.id === el.id && e.label === el.label);
      if (!now) { numbered = []; return speak('The page changed. Say "show numbers" again.'); }
      await click(now);
    },
    click_text: async c => {
      const found = best(c.text, await page('elements'), e => e.label, 9, 0.5);
      if (!found.length) return speak(`I cannot find "${c.text}" on this page.`);
      const exact = found.filter(e => e.label.toLowerCase() === c.text.toLowerCase());
      if (exact.length === 1 || found.length === 1) return click(exact[0] || found[0]);
      dialogue.offer('I found more than one.', found, e => e.label, click);
    },
    // A command that is exactly a button's or link's name presses it.
    unknown: async c => {
      const plain = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      const said = plain(c.text || '');
      const found = said && (await page('elements').catch(() => []).catch(() => [])).find(e => plain(e.label) === said);
      if (found) return click(found);
      if (c.quiet || await ctx.fallback(c.text)) return;
      return speak('Sorry, I did not understand. Say "help" to hear examples.');
    },
  };
}
