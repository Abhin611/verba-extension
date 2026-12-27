// "Take me to the page that does ...": searches this site's links, then one level deeper.
import { best } from '../understanding/match.js';
import { hostOf } from '../data/sites.js';
import { activeTab, go } from '../browser/tabs.js';

// Downloads are offered only when asked for, or when nothing else matches.
const DOCUMENT = /\.(pdf|docx?|xlsx?|zip)($|\?)/i;

export function finding(ctx) {
  const { speak, page, dialogue, webSearch } = ctx;
  // Looks one step beyond this page, without cookies, when nothing here matches.
  async function lookDeeper(topic, links) {
    const found = [];
    for (const link of links.filter(l => !DOCUMENT.test(l.href)).slice(0, 8)) {
      try {
        const res = await fetch(link.href, { credentials: 'omit', signal: AbortSignal.timeout(4000) });
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        for (const a of doc.querySelectorAll('a[href]')) {
          const href = new URL(a.getAttribute('href'), link.href).href, label = a.textContent.replace(/\s+/g, ' ').trim();
          if (label && href.startsWith(new URL(link.href).origin)) found.push({ href, label });
        }
      } catch { /* skip pages that cannot be read */ }
    }
    return found;
  }
  return {
    find_page: async c => {
      const tab = await activeTab();
      const site = u => hostOf(u).split('.').slice(-3).join('.');
      const unique = links => [...new Map(links.filter(l => site(l.href) === site(tab.url) && l.href !== tab.url).map(l => [l.href, l])).values()];
      const text = l => l.label + ' ' + new URL(l.href).pathname;
      const here = unique(await page('links', {}, tab));
      const wanted = /\b(pdf|document|download|form)\b/i.test(c.topic);
      const match = links => best(c.topic, wanted ? links : links.filter(l => !DOCUMENT.test(l.href)), text, 9, 0.6);
      let found = match(here);
      if (!found.length) {
        speak('Looking further into this website.');
        // Menu pages such as "services" are the likeliest to lead there.
        const menus = [...here].sort((x, y) => /service|menu|help|all|more|apply|online/i.test(y.label) - /service|menu|help|all|more|apply|online/i.test(x.label));
        const all = unique([...here, ...await lookDeeper(c.topic, menus)]);
        found = match(all);
        if (!found.length) found = best(c.topic, all.filter(l => DOCUMENT.test(l.href)), text, 9, 0.6);
      }
      if (!found.length) return webSearch(`${c.topic} site:${hostOf(tab.url)}`, 'I did not find a link, so I searched this website.');
      dialogue.offer('These pages look right.', found, e => e.label + (DOCUMENT.test(e.href) ? ', a document' : ''), async e => { speak(`Opening ${e.label}.`); await go(e.href); });
    },
  };
}
