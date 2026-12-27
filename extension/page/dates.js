// Dates arrive as DD/MM/YYYY. This writes them the way the box wants, or picks them in the site's own calendar.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, deep, byId, setValue } = V;
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const two = n => String(n).padStart(2, '0');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const parts = v => { const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m && { d: +m[1], m: +m[2], y: +m[3] }; };
  const short = ({ d, m, y }) => `${two(d)} ${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1, 3)} ${y}`;

  // The order the box asks for, from its example text or label.
  V.asDate = (el, value) => {
    const p = parts(value);
    if (!p || el.tagName !== 'INPUT') return value;
    const hint = `${el.placeholder} ${el.title} ${V.labelOf(el)}`.toLowerCase();
    const order = [[/\bmm([-/. ])dd\1yy/, s => [two(p.m), two(p.d), p.y].join(s)], [/\byyyy([-/. ])mm\1dd/, s => [p.y, two(p.m), two(p.d)].join(s)],
      [/\bdd([-/. ])mmm/, s => short(p).split(' ').join(s)], [/\bdd([-/. ])mm\1yy/, s => [two(p.d), two(p.m), p.y].join(s)]];
    for (const [re, make] of order) { const m = hint.match(re); if (m) return make(m[1]); }
    return value;
  };
  // Does the box now show this very date? 05/09 and 09/05 are told apart by the order the box asks for.
  const shows = (el, p) => {
    const v = el.value.toLowerCase(), nums = (v.match(/\d+/g) || []).map(Number);
    if (!nums.includes(p.y) || !nums.includes(p.d)) return false;
    if (/[a-z]{3}/.test(v)) return v.includes(MONTHS[p.m - 1].slice(0, 3));
    return v.replace(/\D/g, '') === V.asDate(el, `${two(p.d)}/${two(p.m)}/${p.y}`).replace(/\D/g, '') || v.startsWith(`${p.y}-${two(p.m)}-${two(p.d)}`);
  };

  const OUTSIDE = /outside|other-?month|disabled|\b(old|new|prev\w*|next\w*)\b/i;
  const cells = root => deep('td, [role=gridcell], [role=option], [class*=day]', root).filter(c => visible(c) && /^\d{1,2}$/.test(text(c)));
  const calendar = () => deep('.react-datepicker, .ui-datepicker, .flatpickr-calendar, [class*=datepicker], [class*=calendar], [role=dialog]')
    .filter(c => visible(c) && new Set(cells(c).map(text)).size >= 28).sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
  const choose = async (list, i) => {
    list.selectedIndex = i;
    list.dispatchEvent(new Event('input', { bubbles: true })); list.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(80);
  };
  async function turnTo(p) {
    const lists = () => [...(calendar()?.querySelectorAll('select') || [])].filter(visible);
    const years = () => lists().find(s => [...s.options].some(o => /^(19|20)\d\d$/.test(o.text.trim())));
    if (years()) {
      // Some lists only reach ten years either way, so go in steps.
      for (let tries = 0; tries < 12; tries++) {
        const list = years(), all = [...list.options].map(o => Number(o.text));
        const near = all.reduce((best, y, i) => (Math.abs(y - p.y) < Math.abs(all[best] - p.y) ? i : best), 0);
        if (list.selectedIndex === near) break;
        await choose(list, near);
      }
      const months = lists().find(s => s !== years()), at = [...(months?.options || [])].findIndex(o => o.text.trim().toLowerCase().startsWith(MONTHS[p.m - 1].slice(0, 3)));
      if (at >= 0) { await choose(months, at); return Number(years().selectedOptions[0].text) === p.y; }
    }
    // Otherwise press the arrows, for dates within three years.
    for (let presses = 0; presses <= 36; presses++) {
      const cal = calendar(), m = cal && text(cal).toLowerCase().match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\W+((?:19|20)\d\d)\b/);
      if (!m) return false;
      const away = (p.y - m[2]) * 12 + p.m - 1 - MONTHS.findIndex(x => x.startsWith(m[1]));
      if (!away) return true;
      if (Math.abs(away) > 36) return false;
      const arrow = deep('button, a, [role=button], [class*=prev], [class*=next]', cal).filter(visible)
        .find(b => (away < 0 ? /prev/i : /next/i).test(`${b.getAttribute('aria-label')} ${b.title} ${b.className} ${text(b)}`) && !/year/i.test(`${b.getAttribute('aria-label')} ${b.className}`));
      if (!arrow) return false;
      arrow.click();
      await sleep(40);
    }
    return false;
  }

  // Calendars often stay open after a date is typed, covering what is below. Some open again by themselves.
  const close = async el => {
    for (let tries = 0; tries < 3; tries++) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
      await sleep(150);
      if (!calendar()) return;
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); // as if pressing beside it
      await sleep(150);
    }
  };
  V.actions.date = async m => {
    const el = byId(m.id), done = await setDate(m);
    if (el) await close(el);
    return done;
  };
  const setDate = async m => {
    const el = byId(m.id), p = parts(m.value);
    if (!el || !p) return false;
    const before = el.value;
    if (!el.readOnly) {
      for (const style of [short(p), `${p.y}-${two(p.m)}-${two(p.d)}`]) {
        setValue(el, style); await sleep(200);
        V.leave(el); await sleep(100);
        if (shows(el, p)) return true;
      }
    }
    el.focus();
    for (const type of ['mousedown', 'mouseup']) el.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    el.click(); await sleep(300);
    if (calendar() && await turnTo(p)) {
      const cell = cells(calendar()).find(c => text(c) === String(p.d) && !OUTSIDE.test(`${c.className} ${c.parentElement.className}`));
      if (cell) { (cell.querySelector('a, button') || cell).click(); await sleep(200); }
    }
    if (shows(el, p)) return true;
    if (el.value !== before) setValue(el, before); // leave no half-chosen date behind
    return false;
  };
  V.isDate = v => /^\d{1,2}([-/. ])(\d{1,2}|[a-z]{3,9})\1(19|20)\d\d$|^(19|20)\d\d-\d\d-\d\d$/i.test(v || '');
  // Boxes that cannot be typed in, but open a calendar.
  V.opensCalendar = el => el.tagName === 'INPUT' && el.type === 'text' && /\bdate|\bdob\b|birth|calend|date-?picker|dd[-/. ]mm/i.test(`${el.placeholder} ${el.className} ${el.name} ${el.id} ${V.labelOf(el)}`);
})();
