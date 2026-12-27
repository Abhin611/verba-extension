// Reads and summarises the page without any AI model.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, deep, elements, searchBox } = V;
  // Extractive summary: picks the sentences that carry the page's most frequent words.
  const read = () => {
    const root = document.querySelector('main, article, [role=main]') || document.body;
    const blocks = [...root.querySelectorAll('p, li, h1, h2, h3, td')]
      .filter(el => visible(el) && !el.closest('nav, header, footer, aside, form') && !el.querySelector('p, li'))
      .map(text).filter(t => t.length > 40);
    const sentences = [...new Set((blocks.length ? blocks : [text(root)]).join('. ').split(/(?<=[.!?])\s+/))]
      .map(s => s.replace(/\.\.$/, '.').trim()).filter(s => s.length > 30 && s.length < 350);
    const words = s => (s.toLowerCase().match(/[a-z]{4,}/g) || []);
    const freq = {};
    sentences.forEach(s => words(s).forEach(w => (freq[w] = (freq[w] || 0) + 1)));
    const top = sentences.map((s, i) => ({ i, v: words(s).reduce((a, w) => a + freq[w], 0) / Math.sqrt(words(s).length || 1) + (i < 3 ? 2 : 0) }))
      .sort((a, b) => b.v - a.v).slice(0, 3).sort((a, b) => a.i - b.i).map(x => sentences[x.i]);
    // Pages with little writing are better described by what can be done on them.
    const shown = elements().filter(e => e.inView && e.label.length < 40);
    const names = [...new Set(shown.map(e => e.label))].slice(0, 10);
    const dialog = deep('[role=dialog], dialog[open]').find(visible);
    return { title: document.title, summary: top, sentences, names, hasSearch: !!searchBox(),
      dialog: dialog ? (dialog.getAttribute('aria-label') || text(dialog.querySelector('h1, h2, h3')) || text(dialog).slice(0, 80)) : '',
      thin: sentences.join(' ').length < 500 };
  };
  // Everything under one heading, up to the next heading of the same or a higher kind.
  const section = m => {
    const all = [...document.querySelectorAll('h1, h2, h3, h4, p, li, td, dd, pre')].filter(visible);
    const from = all.findIndex(e => /^H\d$/.test(e.tagName) && text(e) === m.name);
    if (from < 0) return [];
    const rest = all.slice(from + 1), end = rest.findIndex(e => /^H\d$/.test(e.tagName) && e.tagName <= all[from].tagName);
    const parts = (end < 0 ? rest : rest.slice(0, end)).filter(e => !e.querySelector('p, li, td')).map(text).filter(Boolean);
    return parts.length ? parts : [text(all[from].nextElementSibling)].filter(Boolean);
  };
  Object.assign(V.actions, { read, section });
})();
