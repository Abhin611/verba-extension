// Remembers what VERBA is waiting for: a number, a yes, or a form answer.
import { activeTab } from '../browser/tabs.js';

const SIZE = 3; // choices read out at a time

export function createDialogue(speak, show = () => {}) {
  let pending = null;
  function present(intro) {
    const p = pending;
    p.items = p.all.slice(p.at, p.at + SIZE);
    show(p.items.map(p.label)); // stays on screen while the conversation moves on
    const more = p.at + SIZE < p.all.length ? ' Say a number, more options, or cancel.' : ' Say a number, or cancel.';
    speak(`${intro} ${p.items.map((x, i) => `${i + 1}: ${p.label(x)}.`).join(' ')}${more}`);
  }
  return {
    get pending() { return pending; },
    hold: p => { pending = p; show([]); },
    clear: () => { pending = null; show([]); },
    offer(intro, items, label, run) {
      pending = { kind: 'choose', all: items, at: 0, items: [], label, run };
      present(intro);
    },
    // step is 1 for the next few choices, -1 for the earlier ones.
    page(step) {
      const at = pending.at + step * SIZE;
      if (at >= pending.all.length) return speak('There are no more options. Say previous options, or cancel.');
      if (at < 0) return speak('These are the first options.');
      pending.at = at;
      present('Here are more.');
    },
    // A confirmation is valid only while the same page is still showing.
    async confirm(question, run, word = 'yes', shown = question) {
      const tab = await activeTab();
      show([]);
      pending = { kind: 'confirm', word, run: async () => {
        const now = await activeTab();
        if (now.id !== tab.id || now.url !== tab.url) return speak('The page changed, so I did not do that.');
        await run(now);
      } };
      speak(question, shown);
    },
  };
}
