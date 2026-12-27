// Does things on the page: click, type, scroll, play, close pop-ups.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, deep, byId, labelOf, setValue, kept } = V;
  // idOf gives a drop-down inside a wrapper its own handle.

  // Many sites scroll a panel inside the page, so fall back to the largest one.
  const scroller = () => {
    const root = document.scrollingElement;
    if (root.scrollHeight > innerHeight + 5 && getComputedStyle(document.body).overflowY !== 'hidden') return root;
    return deep('*').filter(e => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY) && visible(e))
      .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || root;
  };
  // A page cannot go full screen without a real click, so stretch the player over the window instead.
  let filled = [];
  const unfill = () => { filled.forEach(([el, css]) => (el.style.cssText = css)); filled = []; };
  const fill = (player, video) => {
    unfill();
    const cover = 'position:fixed;left:0;top:0;width:100vw;height:100vh;max-width:none;max-height:none;z-index:2147483646;background:#000;object-fit:contain';
    for (const el of new Set([player, video])) { filled.push([el, el.style.cssText]); el.style.cssText += ';' + cover; }
  };
  // Closes a pop-up without agreeing to anything.
  const closePopup = () => {
    const boxes = deep('[role=dialog], [aria-modal=true], dialog[open], [class*=modal], [class*=popup], [class*=overlay]').filter(visible);
    const named = /^(close|dismiss|no thanks|not now|skip|maybe later|later|cancel|×|✕|x)$/i;
    for (const root of boxes) {
      const button = deep('button, [role=button], a, [aria-label]', root).filter(visible)
        .find(b => named.test(labelOf(b)) || /\bclose\b|dismiss/i.test(b.getAttribute('aria-label') || ''));
      if (button) { button.click(); return 'closed'; }
    }
    if (!boxes.length) return 'none';
    for (const target of [document.activeElement || document.body, document]) {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    }
    boxes.forEach(b => { if (b.tagName === 'DIALOG') b.close(); });
    return boxes.some(visible) ? 'stuck' : 'closed';
  };

  // Leaves the box as a person would. Chrome sends no "blur" while the VERBA window is in front, so it is sent here.
  const leave = el => {
    let told = false;
    el.addEventListener('blur', () => (told = true), { once: true });
    el.blur();
    if (told) return;
    el.dispatchEvent(new FocusEvent('blur'));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  };

  V.leave = leave;
  Object.assign(V.actions, {
    close_popup: closePopup,
    check: m => {
      const el = byId(m.id);
      if (!el) return false;
      if (el.checked !== m.on) { V.remember(el); el.click(); }
      if (el.checked !== m.on) return false;
      if (m.on) V.mark(el); else V.unmark(el);
      return true;
    },
    mark: m => { const el = byId(m.id); if (el) V.mark(el); return !!el; },
    undo: V.undo,
    clear: m => { const el = byId(m.id); if (!el) return false; V.remember(el); setValue(el, ''); V.unmark(el); return el.value === ''; },
    // Puts every form on the page back to how it was when the page opened.
    reset: () => { const all = deep('form'); all.forEach(f => f.reset()); V.unmarkAll(); V.forget(); return all.length > 0; },
    print: () => { setTimeout(() => window.print(), 300); return true; }, // after the answer has gone back
    // Selects the words and returns the sentence or paragraph they are in.
    find_text: m => {
      if (!window.find(m.text, false, false, true)) return null;
      const near = getSelection().anchorNode?.parentElement;
      near?.scrollIntoView({ block: 'center' });
      return { around: V.text(near?.closest('p, li, td, th, dd, h1, h2, h3, h4, label, a, button') || near).slice(0, 250) };
    },
    focus: m => { const el = byId(m.id); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.focus(); return true; },
    click: m => {
      const el = byId(m.id);
      if (!el) return 'gone';
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const reach = V.reach(el);
      const list = el.matches('select') ? el : el.querySelector('select');
      if (reach === 'ok' && list) return { id: V.idOf(list), options: [...list.options].map(o => o.text.trim()).filter(Boolean) };
      if (reach === 'ok') el.click();
      return reach;
    },
    fill: m => m.items.map(i => { const el = byId(i.id); if (!el) return false; V.remember(el); return setValue(el, V.asDate(el, i.value)); }),
    // A moment after filling: picks the entry in a list the site drew itself, and checks that nothing was put back.
    settle: m => Promise.all(m.items.map(async i => {
      const el = byId(i.id);
      if (!el) return false;
      if (el.getAttribute('role') === 'combobox' && el.type !== 'search' && el !== V.searchBox()) {
        const entry = deep('[role=option]').filter(visible).find(o => V.text(o).toLowerCase() === i.value.toLowerCase());
        if (entry) { entry.click(); return true; }
      }
      if (el.tagName === 'SELECT') return el.value !== '';
      leave(el);
      await new Promise(r => setTimeout(r, 100));
      return kept(el, V.asDate(el, i.value));
    })),
    scroll: m => {
      const el = scroller();
      if (m.dir === 'top') el.scrollTop = 0;
      else if (m.dir === 'bottom') el.scrollTop = el.scrollHeight;
      else el.scrollBy(0, (m.dir === 'down' ? 0.8 : -0.8) * Math.min(el.clientHeight || innerHeight, innerHeight));
      return true;
    },
    media: m => {
      const all = deep('video'), size = v => v.clientWidth * v.clientHeight;
      const v = all.find(x => !x.paused && size(x) > 0) || all.sort((a, b) => size(b) - size(a))[0];
      if (!v) return false;
      if (m.mode === 'play') v.play();
      else if (m.mode === 'pause') v.pause();
      else if (m.mode === 'mute') v.muted = true;
      else if (m.mode === 'unmute') v.muted = false;
      else if (m.mode === 'louder' || m.mode === 'quieter') { v.muted = false; v.volume = Math.min(1, Math.max(0, v.volume + (m.mode === 'louder' ? 0.2 : -0.2))); }
      else if (m.mode === 'full') fill(v.closest('#movie_player, .html5-video-player') || v, v);
      else if (m.mode === 'small') unfill();
      return true;
    },
    // Presses the player's own skip button, when it is showing.
    skip_ad: () => {
      const button = deep('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, button, [role=button]').filter(visible)
        .find(b => /ytp-(ad-)?skip/.test(b.className) || /^skip( ads?)?( ▶.*)?$/i.test(labelOf(b)));
      if (!button) return false;
      button.click(); return true;
    },
    escape: () => {
      for (const target of [document.activeElement || document.body, document]) {
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      }
      return true;
    },
  });
})();
