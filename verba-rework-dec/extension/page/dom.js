// Shared helpers for looking at a page: what is visible and what each thing is called.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  let next = 1;
  const visible = el => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!(r.width > 1 && r.height > 1) || s.visibility === 'hidden' || s.display === 'none') return false;
    if (r.right < 0 || r.left > innerWidth + 50) return false; // parked off the side of the screen
    // Pop-ups waiting to appear are often hidden by a parent element.
    for (let n = el; n; n = n.parentElement || n.getRootNode().host) {
      if (getComputedStyle(n).opacity === '0' || n.getAttribute('aria-hidden') === 'true' || n.inert) return false;
    }
    return true;
  };
  const text = el => (el?.innerText || el?.textContent || '').replace(/\s+/g, ' ').trim();
  const idOf = el => (el.dataset.verbaId ||= String(next++));
  const deep = (selector, root = document) => [...root.querySelectorAll(selector),
    ...[...root.querySelectorAll('*')].filter(e => e.shadowRoot).flatMap(e => deep(selector, e.shadowRoot))];
  const byId = id => deep(`[data-verba-id="${CSS.escape(String(id))}"]`)[0];
  // For fields with no label: the text just before them, as a sighted person would read it.
  const nearby = el => {
    for (let n = el, depth = 0; n && depth < 3; n = n.parentElement, depth++) {
      const before = n.previousElementSibling;
      if (before && !before.querySelector('input, select, textarea') && text(before)) return text(before).slice(0, 80);
      if (n.parentElement?.querySelectorAll('input, select, textarea').length > 1) break;
    }
    return '';
  };
  const labelOf = el => {
    const by = el.getAttribute('aria-labelledby');
    const isField = el.matches('input:not([type=submit]):not([type=button]), textarea, select');
    const raw = el.getAttribute('aria-label')
      || (by && by.split(' ').map(i => text(el.getRootNode().getElementById?.(i))).join(' '))
      || (el.labels?.[0] && text(el.labels[0]))
      || (isField ? '' : text(el) || el.value || el.querySelector('img')?.alt)
      || el.getAttribute('title') || el.getAttribute('placeholder') || (isField ? nearby(el) : '') || el.name || '';
    return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
  };
  const setValue = (el, value) => {
    el.focus();
    if (el.tagName === 'SELECT') {
      const want = value.toLowerCase();
      const opt = [...el.options].find(o => o.text.trim().toLowerCase() === want || o.value.toLowerCase() === want);
      if (!opt) return false;
      el.value = opt.value;
    } else {
      // The native setter keeps React and similar frameworks in step.
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value !== '';
  };
  Object.assign(V, { visible, text, idOf, deep, byId, labelOf, setValue });
})();
