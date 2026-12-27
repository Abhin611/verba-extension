// Opening websites and searching: the web, the current site, and YouTube.
import { best } from '../understanding/match.js';
import { knownSite, hostOf, trusted } from '../data/sites.js';
import { activeTab, go } from '../browser/tabs.js';

// Sites whose search address is known; all others use the search box on the page.
const SEARCH_URL = {
  pinterest: 'https://www.pinterest.com/search/pins/?q=', amazon: 'https://www.amazon.in/s?k=',
  flipkart: 'https://www.flipkart.com/search?q=', wikipedia: 'https://en.wikipedia.org/w/index.php?search=',
};


export function websites(ctx) {
  const { speak, page, dialogue } = ctx;
  const remembered = async () => (await chrome.storage.local.get('sites')).sites || {};
  const offline = () => !navigator.onLine && (speak('There is no internet connection, so I cannot do that now.'), true);
  async function webSearch(query, intro, { known, remember } = {}) {
    if (offline()) return;
    if (/\d{6,}/.test(query.replace(/\s/g, ''))) return speak('That looks like a private number, so I will not send it to a search engine.');
    const tabId = await go('https://html.duckduckgo.com/html/?kl=in-en&q=' + encodeURIComponent(query));
    let results = await page('results', {}, await chrome.tabs.get(tabId)).catch(() => []) || [];
    if (known) results = [{ title: known.name, url: known.url }, ...results.filter(r => hostOf(r.url) !== hostOf(known.url))].slice(0, 9);
    results.sort((a, b) => trusted(b.url) - trusted(a.url));
    // Looking for a website, one entry per site is enough.
    const key = r => (remember ? hostOf(r.url).replace(/^www\./, '') : r.url.replace(/[#?].*$/, '') + r.title);
    results = results.filter((r, i) => results.findIndex(o => key(o) === key(r)) === i);
    if (!results.length) return speak('I searched, but could not read the results. Say "show numbers" to choose one.');
    dialogue.offer(intro, results, r => `${r.title}, at ${hostOf(r.url)}${trusted(r.url) ? ', verified' : ', not verified'}`, async r => {
      speak(`Opening ${hostOf(r.url)}.`);
      if (remember) await chrome.storage.local.set({ sites: { ...await remembered(), [remember]: r.url } });
      await go(r.url);
    });
  }

  ctx.webSearch = webSearch;

  async function youtube(c) {
      if (offline()) return;
      const tabId = await go('https://www.youtube.com/results?search_query=' + encodeURIComponent(c.query));
      const videos = await page('videos', {}, await chrome.tabs.get(tabId));
      if (!videos.length) return speak('Results are on screen. Say "play the first video" in a moment.');
      dialogue.offer('Videos found.', videos.slice(0, 9), v => v.title, async v => { speak('Playing.'); await go(v.url); });
    }

  async function searchHere({ site, query }) {
    const tab = await activeTab().catch(() => null);
    const host = tab ? hostOf(tab.url) : '';
    const name = site || ['youtube', 'pinterest', 'amazon', 'flipkart', 'wikipedia'].find(s => host.includes(s)) || '';
    if (name === 'youtube') return youtube({ query });
    if (SEARCH_URL[name] && offline()) return;
    if (SEARCH_URL[name]) { speak(`Searching ${name} for ${query}.`); return go(SEARCH_URL[name] + encodeURIComponent(query)); }
    // A search engine results page is not "this site".
    if (tab && !host.includes('duckduckgo') && await page('site_search', { query }, tab).catch(() => false))
      return speak(`Searching this site for ${query}.`);
    return webSearch(query, 'Top results from the web.');
  }
  return {
    youtube,
    search_here: searchHere,
    focus_search: async () => speak(await page('focus_search') ? 'You are in the search box. Say "search for", then your words.' : 'I cannot find a search box on this page.'),
    site: async c => {
      const name = c.name.toLowerCase().replace(/\b(official|website|site|portal)\b/g, '').replace(/\s+/g, ' ').trim();
      if (offline()) return;
      const saved = (await remembered())[name];
      if (saved) { speak(`Opening ${hostOf(saved)}, which you chose before.`); return go(saved); }
      if (c.maybeLink) {
        const found = best(c.name, await page('elements').catch(() => []), e => e.label, 3, 0.8);
        if (found.length === 1) return ctx.click(found[0]);
      }
      await webSearch(name + ' official website', 'Here is what I found.', { known: knownSite(name), remember: name });
    },
    search: c => webSearch(c.query, 'Top results.'),
    forget: async c => {
      const all = await remembered(), key = Object.keys(all).find(k => k.includes(c.name.toLowerCase()));
      if (!key) return speak(`I have not remembered any website for ${c.name}.`);
      delete all[key];
      await chrome.storage.local.set({ sites: all });
      speak(`Forgotten. Next time I will search for ${key} again.`);
    },
    video: async c => {
      const v = (await page('videos'))[c.n - 1];
      if (!v) return speak('I cannot find that video.');
      speak(`Playing ${v.title}.`); await go(v.url);
    },
  };
}
