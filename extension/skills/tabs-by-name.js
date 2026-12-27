import { activeTab } from '../browser/tabs.js';

// "Close <any website>" and "switch to <any website>": matched against the tabs that are open.
const plain = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

export function matching(tabs, name) {
  const want = plain(name);
  if (want.length < 2) return [];
  const host = t => { try { return new URL(t.url).hostname; } catch { return ''; } };
  return tabs.filter(t => plain(host(t)).includes(want) || plain(t.title).includes(want));
}

export function tabs_by_name(ctx) {
  const { speak, dialogue } = ctx;
  const find = async name => matching((await chrome.tabs.query({})).filter(t => !t.url.startsWith(chrome.runtime.getURL(''))), name);
  const choose = async (name, run) => {
    const found = await find(name);
    if (!found.length) return speak(`You have no website called ${name} open.`);
    if (found.length > 1) return dialogue.offer('Which one?', found, t => t.title, run);
    return run(found[0]);
  };
  const show = async tab => { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); };
  // Tabs are numbered from the left in the browser window being used.
  const inWindow = async () => {
    const now = await activeTab();
    return { now, tabs: (await chrome.tabs.query({ windowId: now.windowId })).sort((a, b) => a.index - b.index) };
  };
  const closing = async tab => {
    await show(tab);
    return dialogue.confirm(`Close ${tab.title}? Say yes or no.`, async now => { await chrome.tabs.remove(now.id); speak('Closed.'); });
  };
  return {
    tab_number: async c => {
      const { tabs } = await inWindow(), tab = tabs[c.n - 1];
      if (!tab) return speak(`There are only ${tabs.length} tabs.`);
      if (c.close) return closing(tab);
      await show(tab); speak(`Tab ${c.n}: ${tab.title}.`);
    },
    tab_step: async c => {
      const { now, tabs } = await inWindow();
      const i = (tabs.findIndex(t => t.id === now.id) + c.step + tabs.length) % tabs.length;
      await show(tabs[i]); speak(`Tab ${i + 1}: ${tabs[i].title}.`);
    },
    // The tab is brought to the front first, so the person can see what would be closed.
    close_named: c => choose(c.name, closing),
    switch_tab: c => choose(c.name, async tab => { await show(tab); speak(`Showing ${tab.title}.`); }),
  };
}
