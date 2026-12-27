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
    for (let n = el, depth = 0; n && depth < 5; n = n.parentElement, depth++) {
      let before = n.previousElementSibling;
      while (before?.matches('style, script, noscript, template')) before = before.previousElementSibling;
      if (before && !before.querySelector('input, select, textarea') && text(before)) return text(before).slice(0, 80);
      if ([...n.parentElement?.querySelectorAll('input, select, textarea') || []].filter(visible).length > 1) break;
    }
    return '';
  };
  // A label wrapped around its box would otherwise include every entry of a drop-down.
  const labelText = label => {
    if (!label.querySelector('select, textarea')) return text(label);
    const copy = label.cloneNode(true);
    copy.querySelectorAll('select, textarea').forEach(n => n.remove());
    return text(copy);
  };
  // Did the box keep what was typed? Sites may add their own spaces or dashes.
  const plain = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  // "name@example.com" or "e.g. 98765" shows how to answer. It is not what the box is called.
  const example = s => /^\S+@\S+\.\w+$|^(e\.? ?g\.?|ex\.|example|for example)[\s:,]/i.test((s || '').trim());
  const labelOf = el => {
    const by = el.getAttribute('aria-labelledby');
    const isField = el.matches('input:not([type=submit]):not([type=button]), textarea, select');
    const raw = el.getAttribute('aria-label')
      || (by && by.split(' ').map(i => text(el.getRootNode().getElementById?.(i))).join(' '))
      || (el.labels?.[0] && labelText(el.labels[0]))
      || (isField ? '' : text(el) || el.value || el.querySelector('img')?.alt)
      || el.getAttribute('title') || (example(el.placeholder) ? '' : el.getAttribute('placeholder')) || (isField ? nearby(el) : '') || el.name || el.getAttribute('placeholder') || '';
    return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
  };
  // A green line shows which boxes VERBA filled. It goes when the person types there. Only a line: a new background could hide the words.
  const lined = new Map();
  const LINE = ['outline', 'outline-offset'];
  const lineOn = el => (visible(el) ? el : el.labels?.[0] || el);
  const mark = box => {
    const el = lineOn(box);
    if (!lined.has(el)) lined.set(el, LINE.map(p => el.style.getPropertyValue(p)));
    el.style.setProperty('outline', '3px solid #16a34a', 'important');
    el.style.setProperty('outline-offset', '1px', 'important');
  };
  const unmark = box => {
    const el = lineOn(box), was = lined.get(el);
    if (!was) return;
    LINE.forEach((p, i) => { el.style.removeProperty(p); if (was[i]) el.style.setProperty(p, was[i]); });
    lined.delete(el);
  };
  const unmarkAll = () => [...lined.keys()].forEach(unmark);
  document.addEventListener('input', e => { if (e.isTrusted) unmark(e.composedPath()[0]); }, true);

  // What each box held before VERBA changed it. It stays in this page and is never passed on.
  let changes = [];
  const chosen = el => (el.type === 'radio' ? deep('input[type=radio]').find(r => r.name === el.name && r.form === el.form && r.checked) : null);
  const state = el => (/^(radio|checkbox)$/.test(el.type) ? el.checked : el.value);
  const remember = el => { changes.push({ el, was: state(el), before: chosen(el) }); changes = changes.slice(-50); };
  const forget = () => { changes = []; };
  const undo = () => {
    while (changes.length) {
      const { el, was, before } = changes.pop();
      if (!el.isConnected || state(el) === was) continue; // gone, or never really changed
      if (el.type === 'checkbox') el.click();
      else if (before) before.click();
      else {
        if (el.type === 'radio') el.checked = false; else write(el, was);
        tell(el);
      }
      unmark(el);
      return labelOf(el) || 'that box';
    }
    return null;
  };

  // The native setter keeps React and similar frameworks in step.
  const write = (el, value) => {
    const proto = { TEXTAREA: HTMLTextAreaElement, SELECT: HTMLSelectElement }[el.tagName] || HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
  };
  const tell = el => ['input', 'change'].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
  const setValue = (el, value) => {
    if (el.readOnly) return false;
    el.focus();
    if (el.tagName === 'SELECT') {
      const want = value.toLowerCase();
      const opt = [...el.options].find(o => o.text.trim().toLowerCase() === want || o.value.toLowerCase() === want);
      if (!opt) return false;
      el.value = opt.value;
      value = opt.value;
    } else write(el, value);
    tell(el);
    return kept(el, value);
  };
  const kept = (el, value) => el.value !== '' && plain(el.value) === plain(value);
  Object.assign(V, { visible, text, idOf, deep, byId, labelOf, setValue, kept, mark, unmark, unmarkAll, remember, forget, undo });
})();
