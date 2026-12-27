// Shows and says when there is no internet, so a dead page is not mistaken for a broken browser.
export function watchNetwork(banner, tell) {
  const show = () => { banner.hidden = navigator.onLine; };
  addEventListener('offline', () => { show(); tell('The internet is disconnected.'); });
  addEventListener('online', () => { show(); tell('The internet is back.'); });
  show();
}
