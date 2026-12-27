// Small jobs on a form: undo, tick, clear, go to a box, empty the form, send it, find the file box.
import { best } from '../understanding/match.js';
import { activeTab } from '../browser/tabs.js';

const TICKS = ['checkbox', 'radio'];
const NOT_TYPED = [...TICKS, 'hidden', 'file', 'submit', 'button'];

export function boxes(ctx) {
  const { speak, page, dialogue } = ctx;
  const name = f => (f.label || f.name).replace(/[*:]+$/, '');
  const find = async (wanted, kind) => best(wanted, (await page('fields')).filter(kind), f => `${f.label} ${f.name}`, 1, 0.5)[0];
  const typed = f => !NOT_TYPED.includes(f.inputType);

  return {
    undo: async () => {
      const label = await page('undo');
      speak(label ? `Undid ${label.replace(/[*:]+$/, '')}. Say undo again to go one further back.` : 'There is nothing to undo on this page.');
    },
    tick: async c => {
      const box = await find(c.name, f => TICKS.includes(f.inputType));
      if (!box) return ctx.unknown(c);
      const ok = await page('check', { id: box.id, on: c.on });
      speak(ok ? `${c.on ? 'Ticked' : 'Unticked'} ${name(box)}.` : `${name(box)} did not change.`);
    },
    clear_box: async c => {
      const box = await find(c.name, typed);
      if (!box) return speak(`I cannot find a ${c.name} box.`);
      speak(await page('clear', { id: box.id }) ? `Cleared ${name(box)}. Say undo to put it back.` : `${name(box)} cannot be cleared.`);
    },
    focus_box: async c => {
      const box = await find(c.name, f => f.inputType !== 'hidden');
      if (!box) return speak(`I cannot find a ${c.name} box.`);
      await page('focus', { id: box.id });
      speak(`You are at ${name(box)}.`);
    },
    reset_form: () => dialogue.confirm('This empties everything you put in the form, and cannot be undone. Go on? Say yes or no.', async tab =>
      speak(await page('reset', {}, tab) ? 'The form is back to how it started.' : 'I see no form here.')),
    submit_form: async c => {
      const buttons = (await page('elements')).filter(e => e.submits);
      if (!buttons.length) return ctx.unknown(c);
      if (buttons.length === 1) return ctx.click(buttons[0]);
      dialogue.offer('Which button?', buttons, e => e.label, ctx.click);
    },
    // Only a person can pick a file, so this takes them to the place.
    upload: async c => {
      const files = (await page('fields')).filter(f => f.inputType === 'file');
      const box = best(c.name, files, f => `${f.label} ${f.name}`, 1, 0.5)[0] || (files.length === 1 ? files[0] : null);
      if (!box) return ctx.unknown(c);
      await page('focus', { id: box.id });
      const tab = await activeTab();
      await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
      speak(`This is the box for ${name(box)}. Press space or click it, and choose the file yourself.`);
    },
  };
}
