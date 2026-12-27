// Everyday browser controls: back, scroll, tabs, zoom, video and pop-ups.
import { activeTab } from '../browser/tabs.js';

export function browsing(ctx) {
  const { speak, page, dialogue } = ctx;

  return {
    back: async () => { const { id } = await activeTab(); await chrome.tabs.goBack(id).then(() => speak('Going back.'), () => speak('There is no page to go back to.')); },
    forward: async () => { const { id } = await activeTab(); await chrome.tabs.goForward(id).then(() => speak('Going forward.'), () => speak('There is no page to go forward to.')); },
    reload: async () => { await chrome.tabs.reload((await activeTab()).id); speak('Reloading.'); },
    scroll: async c => { await page('scroll', { dir: c.dir }); },
    new_tab: async () => { await chrome.tabs.create({}); speak('New tab.'); },
    close_tab: () => dialogue.confirm('Close this tab? Say yes or no.', async tab => { await chrome.tabs.remove(tab.id); speak('Closed.'); }),
    print: async () => { speak('Opening the print window. Choose the printer yourself.'); await page('print'); },
    bookmark: async () => {
      const { title, url } = await activeTab();
      const old = await chrome.bookmarks.search({ url }).catch(() => []);
      if (old.length) return speak('This page is already bookmarked.');
      await chrome.bookmarks.create({ title, url });
      speak(`Bookmarked ${title}.`);
    },
    zoom: async c => {
      const tab = await activeTab();
      if (c.dir === 'reset') { await chrome.tabs.setZoom(tab.id, 0); return speak('Back to the normal size.'); }
      const z = await chrome.tabs.getZoom(tab.id);
      await chrome.tabs.setZoom(tab.id, Math.min(3, Math.max(0.5, z + (c.dir === 'in' ? 0.25 : -0.25))));
    },
    media: async c => {
      if (!await page('media', { mode: c.action })) return speak('There is no video here.');
      if (c.action === 'full' || c.action === 'small') await chrome.windows.update((await activeTab()).windowId, { state: c.action === 'full' ? 'fullscreen' : 'maximized' });
    },
    skip_ad: async () => speak(await page('skip_ad') ? 'Skipped.' : 'There is no skip button yet. Try again in a few seconds.'),
    window: async c => { await chrome.windows.update((await activeTab()).windowId, { state: c.state }); },
    page_number: async c => {
      const found = (await page('elements')).find(e => new RegExp(`^(page )?${c.n}$`, 'i').test(e.label.trim()));
      return found ? ctx.click(found) : speak(`I see no page ${c.n} button here. Say "scroll to the bottom", then try again.`);
    },
    close_popup: async c => {
      const r = await page('close_popup');
      // "Close" or "close number 5" may mean a panel that is not a pop-up: Escape shuts most of them.
      if (r === 'none' && c.general) { await page('escape'); return speak('I pressed Escape. If it is still open, say go back.'); }
      speak(r === 'closed' ? 'Closed the pop-up.' : r === 'stuck' ? 'I could not close it. Say "show numbers" to pick its button.' : 'I see no pop-up.');
    },
  };
}
