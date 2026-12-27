// Would a real mouse click reach this element? If not, VERBA must not claim to have pressed it.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible } = V;
  // What is on top at a point, looking inside shadow DOM too.
  const topAt = (x, y) => {
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  const inside = (node, box) => { for (let n = node; n; n = n.parentNode || n.host) if (n === box) return true; return false; };

  // Returns 'ok', 'hidden' or 'covered'. The element should already be scrolled into view.
  V.reach = el => {
    if (!visible(el)) return 'hidden';
    const r = el.getBoundingClientRect();
    // The centre and two other points, so a small badge on a button does not count as covering it.
    const points = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    const own = [el, el.closest('label, a, button'), ...(el.labels || [])].filter(Boolean);
    const reached = points.some(([x, y]) => { const top = topAt(x, y); return top && (own.some(o => inside(top, o)) || inside(el, top)); });
    return !points.length || reached ? 'ok' : 'covered';
  };
})();
