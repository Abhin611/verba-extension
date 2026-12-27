// Keeps one VERBA listener window open: on browser start, toolbar click, or Alt+Shift+V.
const URL_ = chrome.runtime.getURL('ui/listener.html');

async function openListener(focus) {
  const tabs = await chrome.tabs.query({});
  const found = tabs.find(t => t.url === URL_);
  if (found) {
    if (focus) await chrome.windows.update(found.windowId, { focused: true });
    return;
  }
  await chrome.windows.create({ url: URL_, type: 'popup', width: 440, height: 720, focused: focus });
}

chrome.runtime.onStartup.addListener(() => openListener(true));
chrome.runtime.onInstalled.addListener(() => openListener(true));
chrome.action.onClicked.addListener(() => openListener(true));
chrome.commands.onCommand.addListener(c => { if (c === 'open-verba') openListener(true); });
