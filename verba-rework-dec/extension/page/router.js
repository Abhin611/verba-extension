// Receives requests from the VERBA window and runs the matching page action. Loaded last.
(() => {
  const V = globalThis.__verba;
  if (V.ready) return;
  V.ready = true;
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !V.actions[m.action]) return;
    const result = V.actions[m.action](m);
    if (!(result instanceof Promise)) { reply(result); return; }
    result.then(reply, () => reply(null));
    return true; // the answer comes later
  });
})();
