// Lists what is on the page: buttons, links, fields, headings and number labels.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, idOf, deep, byId, labelOf } = V;
  const CLICKABLE = 'a[href], button, input[type=submit], input[type=button], input[type=checkbox], input[type=radio], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [onclick], [tabindex="0"], summary, select';
  const pointers = () => deep('div, span, li, img, svg').slice(0, 4000).filter(el => getComputedStyle(el).cursor === 'pointer'
    && getComputedStyle(el.parentElement || el).cursor !== 'pointer' && !el.closest(CLICKABLE) && !el.querySelector(CLICKABLE));
  const elements = () => [...new Set([...deep(CLICKABLE), ...pointers()])].filter(visible).map(el => ({
    id: idOf(el), label: el.tagName === 'SELECT' ? `${labelOf(el) || 'drop down'}, now ${el.selectedOptions[0]?.text.trim() || 'empty'}` : labelOf(el), href: el.href || '',
    submits: el.matches('input[type=submit], button:not([type]), button[type=submit]') && !!el.closest('form'),
    inView: el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight,
  })).filter(e => e.label);
  // Field descriptions only. Current values are never read back.
  const fields = () => deep('input, textarea, select').filter(el => visible(el) && !el.disabled && !el.readOnly)
    .map(el => ({ id: idOf(el), label: labelOf(el),
      question: text(el.closest('fieldset')?.querySelector('legend')), required: el.required,
      // Only whether something is there, never what.
      filled: el.type === 'radio' ? el.checked : el.tagName === 'SELECT' ? el.selectedIndex > 0 : el.type !== 'checkbox' && el.value !== '',
      options: el.tagName === 'SELECT' ? [...el.options].filter(o => o.value !== '').map(o => o.text.trim()) : [], name: el.name || el.id || '', placeholder: el.placeholder || '',
      autocomplete: el.getAttribute('autocomplete') || '', inputType: el.type || el.tagName.toLowerCase() }));

  const badges = show => {
    document.querySelectorAll('.verba-badge').forEach(b => b.remove());
    if (!show) return [];
    const list = elements().filter(e => e.inView).slice(0, 80);
    list.forEach((e, i) => {
      const r = byId(e.id).getBoundingClientRect(), b = document.createElement('div');
      b.className = 'verba-badge';
      b.textContent = i + 1;
      b.setAttribute('aria-hidden', 'true');
      b.style.cssText = `position:absolute;z-index:2147483647;left:${r.left + scrollX}px;top:${Math.max(0, r.top + scrollY - 8)}px;background:#ffe14d;color:#000;border:2px solid #000;border-radius:4px;font:bold 14px sans-serif;padding:0 4px;pointer-events:none`;
      document.body.appendChild(b);
    });
    return list;
  };

  // Includes links inside closed menus, which matter when looking for a page.
  // "Know more" says nothing, so such links borrow the words around them.
  const VAGUE = /^(know|read|learn|view|see) (more|details|all)$|^(click here|here|more|details|view|apply now)$/i;
  const about = (a, label) => {
    for (let n = a.parentElement, depth = 0; n && depth < 4; n = n.parentElement, depth++) {
      const around = (n.querySelector('h1, h2, h3, h4, h5, strong')?.textContent || n.textContent || '').replace(label, '').replace(/\s+/g, ' ').trim();
      if (around.length > 3) return `${around.slice(0, 70)}: ${label}`;
    }
    return label;
  };
  const named = (a, label) => (VAGUE.test(label) ? about(a, label) : label);
  const links = () => deep('a[href]').map(a => ({ href: a.href, label: named(a, (a.getAttribute('aria-label') || a.textContent || a.title || '').replace(/\s+/g, ' ').trim()).slice(0, 120) }))
    .filter(l => l.label && l.href.startsWith('http'));
  Object.assign(V, { elements });
  Object.assign(V.actions, { elements, fields, links, badges: m => badges(m.show), where: () => location.href,
    headings: () => [...document.querySelectorAll('h1, h2, h3')].filter(visible).map(text).filter(Boolean).slice(0, 12) });
})();
