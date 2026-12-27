// Lists what is on the page: buttons, links, fields, headings and number labels.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, idOf, deep, byId, labelOf } = V;
  const CLICKABLE = 'a[href], button, input[type=submit], input[type=button], input[type=checkbox], input[type=radio], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [onclick], [tabindex="0"], summary, select';
  const pointers = () => deep('div, span, li, img, svg, a:not([href])').slice(0, 4000).filter(el => getComputedStyle(el).cursor === 'pointer'
    && getComputedStyle(el.parentElement || el).cursor !== 'pointer' && !el.closest(CLICKABLE) && !el.querySelector(CLICKABLE));
  // The label stands in for a tick box or radio button that the site hides and draws itself.
  const drawn = () => deep('label').filter(l => /^(radio|checkbox)$/.test(l.control?.type) && !visible(l.control));
  const elements = () => [...new Set([...deep(CLICKABLE), ...pointers(), ...drawn()])].filter(visible).map(el => ({
    id: idOf(el), label: el.tagName === 'SELECT' ? `${labelOf(el) || 'drop down'}, now ${el.selectedOptions[0]?.text.trim() || 'empty'}` : labelOf(el), href: el.href || '',
    submits: el.matches('input[type=submit], button:not([type]), button[type=submit]') && !!el.closest('form'),
    inView: el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight,
  })).filter(e => e.label);
  // Sites often hide the real tick box or radio button and draw their own beside its label.
  const shown = el => visible(el) || (/^(radio|checkbox)$/.test(el.type) && [...(el.labels || [])].some(visible));
  // A box for one digit: it says so, or it is one of four to eight small boxes in a row.
  const single = el => el.tagName === 'INPUT' && (el.maxLength === 1 || (el.type === 'number' && el.max === '9')
    || (/^(text|tel|number|password)$/.test(el.type) && el.offsetWidth <= 70 && el.maxLength < 0 && small(el)));
  const small = el => { const row = [...el.parentElement?.querySelectorAll('input') || []]; return row.length >= 4 && row.length <= 8 && row.every(x => x.offsetWidth <= 70); };
  // Boxes for one digit each rarely have names, so they carry the words around them.
  const around = el => {
    for (let n = el.parentElement, depth = 0; n && depth < 5; n = n.parentElement, depth++) if (text(n).length > 5) return text(n).slice(0, 200);
    return '';
  };
  // Field descriptions only. Current values are never read back.
  const fields = () => deep('input, textarea, select').filter(el => shown(el) && !el.disabled && (!el.readOnly || V.opensCalendar(el)))
    .map(el => ({ id: idOf(el), label: labelOf(el),
      question: text(el.closest('fieldset')?.querySelector('legend')), required: el.required,
      // Only whether something is there, never what.
      filled: el.type === 'radio' ? el.checked : el.tagName === 'SELECT' ? el.selectedIndex > 0 : el.type !== 'checkbox' && el.value !== '',
      options: el.tagName === 'SELECT' ? [...el.options].filter(o => o.value !== '').map(o => o.text.trim()) : [], name: el.name || el.id || '', placeholder: el.placeholder || '',
      autocomplete: el.getAttribute('autocomplete') || '', inputType: el.type || el.tagName.toLowerCase(), max: single(el) ? 1 : -1,
      // Whether it holds or opens a date. The date itself is not passed on.
      ...((V.opensCalendar(el) || V.isDate(el.value)) && { dated: true }),
      ...(single(el) && { around: around(el) }) }));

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
    headings: m => [...document.querySelectorAll(m.all ? 'h1, h2, h3, h4' : 'h1, h2, h3')].filter(visible).map(text).filter(Boolean).slice(0, m.all ? 200 : 12) });
})();
