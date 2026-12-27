// Receives requests from the VERBA window and runs the matching page action. Loaded last.
(() => {
  const V = globalThis.__verba;
  if (V.ready) return;
  V.ready = true;
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !V.actions[m.action]) return;
    reply(V.actions[m.action](m));
  });
})();
