// Sends a request to the page, including embedded frames. Ids look like "frame:element".
import { activeTab } from './tabs.js';
import { hostOf } from '../data/sites.js';

const SCRIPTS = ['page/dom.js', 'page/covered.js', 'page/dates.js', 'page/elements.js', 'page/search.js', 'page/reading.js', 'page/inbox.js', 'page/actions.js', 'page/router.js'];
const LISTS = ['elements', 'fields', 'links', 'headings', 'videos'];
const SLOW = ['elements', 'fields', 'videos', 'results']; // worth a second look if empty

// Heavy pages can have frames that never finish loading, so nothing here waits for ever.
const within = (ms, promise) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('page-slow')), ms))]);
const inject = (tabId, allFrames) => within(5000, chrome.scripting.executeScript({ target: { tabId, allFrames }, files: SCRIPTS, injectImmediately: true }));
// Video controls go to every frame, as players are often embedded.
const EVERY_FRAME = ['media', 'skip_ad'];

let lastFrame = null; // where a box was last changed, for undo
async function once(action, data, tab) {
  const frames = await inject(tab.id, true).catch(() => inject(tab.id, false));
  const send = (frameId, extra) => within(4000, chrome.tabs.sendMessage(tab.id, { action, ...data, ...extra }, { frameId })).catch(() => null);
  const split = id => String(id).split(':');
  if (['click', 'check', 'clear', 'focus', 'about'].includes(action)) {
    const [frame, id] = split(data.id), result = await send(Number(frame), { id });
    if (result && ['check', 'clear'].includes(action)) lastFrame = { tab: tab.id, frame: Number(frame) };
    return result;
  }
  if (action === 'undo') return lastFrame?.tab === tab.id ? send(lastFrame.frame) : null;
  if (action === 'fill') {
    const out = [];
    for (const item of data.items) {
      const [frame, id] = split(item.id), one = { items: [{ id, value: item.value }] };
      let ok = (await send(Number(frame), one))?.[0] ?? false;
      if (ok) {
        // Some sites put their own value back, or open a list to choose from, just after typing.
        await new Promise(r => setTimeout(r, 300));
        ok = (await within(4000, chrome.tabs.sendMessage(tab.id, { action: 'settle', ...one }, { frameId: Number(frame) })).catch(() => null))?.[0] ?? false;
      }
      // Date boxes that want another style, or only take a day chosen in their calendar.
      if (!ok && /^\d{2}\/\d{2}\/\d{4}$/.test(item.value))
        ok = await within(12000, chrome.tabs.sendMessage(tab.id, { action: 'date', id, value: item.value }, { frameId: Number(frame) })).catch(() => false) || false;
      if (ok) {
        lastFrame = { tab: tab.id, frame: Number(frame) };
        await within(4000, chrome.tabs.sendMessage(tab.id, { action: 'mark', id }, { frameId: Number(frame) })).catch(() => null);
      }
      out.push(ok);
    }
    return out;
  }
  if (EVERY_FRAME.includes(action)) {
    for (const f of frames) if (await send(f.frameId)) return true;
    return false;
  }
  if (!LISTS.includes(action)) return send(0);
  // Typed values only go to frames from the same site as the page itself.
  const host = hostOf(tab.url), out = [];
  for (const f of frames) {
    if (action === 'fields' && f.frameId !== 0) {
      const url = await within(4000, chrome.tabs.sendMessage(tab.id, { action: 'where' }, { frameId: f.frameId })).catch(() => '');
      if (hostOf(url) !== host) continue;
    }
    for (const x of (await send(f.frameId)) || []) out.push(x?.id ? { ...x, id: `${f.frameId}:${x.id}`, frame: f.frameId } : x);
  }
  return out;
}

export async function page(action, data = {}, tab) {
  tab ||= await activeTab();
  const result = await once(action, data, tab);
  if (!SLOW.includes(action) || result?.length) return result;
  await new Promise(r => setTimeout(r, 1200)); // some sites draw their content late
  return once(action, data, tab);
}
