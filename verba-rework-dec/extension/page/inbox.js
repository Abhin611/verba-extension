// Reads the newest messages from an open Gmail or Google Messages tab, only when the person asks for a code.
(() => {
  const V = (globalThis.__verba ||= { actions: {} });
  if (V.ready) return;
  const { visible, text, deep } = V;
  V.actions.inbox = () => {
    if (location.hostname === 'mail.google.com') {
      const rows = deep('tr[role=row], tr.zA').filter(visible).slice(0, 15);
      if (rows.length) return rows.map(r => {
        const who = r.querySelector('[email]');
        return { from: (who?.getAttribute('name') || text(who) || 'an unknown sender').slice(0, 60), text: text(r).slice(0, 400), when: text(r.querySelector('.xW') || r.cells[r.cells.length - 1]) };
      });
      const mail = deep('.a3s').filter(visible).at(-1), who = deep('[email]').filter(visible).at(-1);
      return mail ? [{ from: (who?.getAttribute('name') || text(who) || 'an unknown sender').slice(0, 60), text: text(mail).slice(0, 3000), when: 'open' }] : [];
    }
    if (location.hostname === 'messages.google.com') return deep('mws-conversation-list-item').filter(visible).slice(0, 15).map(r => ({
      from: (text(r.querySelector('h2, h3, .name')) || 'an unknown sender').slice(0, 60), text: text(r).slice(0, 400), when: text(r.querySelector('mws-relative-timestamp, .timestamp')) }));
    return [];
  };
  // The words around a box, to tell the person what a code is for. Typed values are not included.
  V.actions.about = m => {
    let n = V.byId(m.id);
    while (n?.parentElement && !n.matches('form, main, [role=dialog], body')) n = n.parentElement;
    return text(n).slice(0, 2000);
  };
})();
