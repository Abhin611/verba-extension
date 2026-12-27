// Which tab the person is on, and moving it to a new address.
export async function activeTab() {
  const own = chrome.runtime.getURL('');
  const win = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (!tab || tab.url.startsWith(own)) throw new Error('no-tab');
  return tab;
}

function loaded(tabId) {
  return new Promise(resolve => {
    const done = () => { chrome.tabs.onUpdated.removeListener(on); clearTimeout(timer); setTimeout(resolve, 400); };
    const on = (id, info) => { if (id === tabId && info.status === 'complete') done(); };
    const timer = setTimeout(done, 12000);
    chrome.tabs.onUpdated.addListener(on);
  });
}

export async function go(url) {
  const tab = await activeTab().catch(() => null);
  if (tab) { const wait = loaded(tab.id); await chrome.tabs.update(tab.id, { url }); await wait; return tab.id; }
  const made = await chrome.tabs.create({ url });
  await loaded(made.id);
  return made.id;
}
