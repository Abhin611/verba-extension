// Finds search boxes, search results and videos.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, deep, labelOf, setValue } = V;
  const searchBox = () => deep('input, textarea, [role=searchbox], [role=combobox]').filter(visible)
    .find(el => el.type === 'search' || el.getAttribute('role') === 'searchbox' || /\bsearch\b|^q$/i.test(`${labelOf(el)} ${el.name} ${el.id} ${el.placeholder || ''}`)
      && !['submit', 'button', 'checkbox'].includes(el.type));

  V.searchBox = searchBox;
  Object.assign(V.actions, {
    results: () => [...document.querySelectorAll('a.result__a')].slice(0, 14).map(a => {
      const u = new URL(a.href, location.href);
      return { title: text(a), url: u.searchParams.get('uddg') || u.href, ad: !!a.closest('.result--ad') || /\/y\.js/.test(u.pathname) };
    }).filter(r => !r.ad && !/duckduckgo\.com/.test(new URL(r.url).hostname)).slice(0, 9),
    // A video has several links (picture, time, title). Keep the one that reads like a title.
    videos: () => {
      const byId = new Map();
      const junk = /now playing|^[\d:\s]+|^(watch|shorts)$/gi;
      for (const a of deep('a[href*="/watch?v="]').filter(visible)) {
        const key = new URL(a.href).searchParams.get('v');
        const options = [a.id === 'video-title' && a.title, a.id === 'video-title' && text(a), a.closest('h3') && text(a), a.title, a.getAttribute('aria-label'), text(a)]
          .map(t => String(t || '').replace(junk, '').replace(/\s+/g, ' ').trim()).filter(t => t.length >= 8);
        const rank = a.id === 'video-title' || a.closest('h3') ? 2 : 1;
        if (options.length && !(byId.get(key)?.rank >= rank)) byId.set(key, { title: options[0].slice(0, 90), url: a.href, rank });
      }
      return [...byId.values()];
    },
    focus_search: () => { const el = searchBox(); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.focus(); el.click(); return true; },
    site_search: m => {
      const el = searchBox();
      if (!el) return false;
      setValue(el, m.query);
      const key = type => el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true }));
      const free = key('keydown'); key('keypress'); key('keyup');
      if (free && el.form) el.form.requestSubmit();
      return true;
    },
  });
})();
