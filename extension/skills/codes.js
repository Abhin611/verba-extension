// One-time codes (OTPs): spoken, or found in an open Gmail or Google Messages tab when asked.
// A code is read back, needs a yes, goes only into a one-time code box, and is never saved or shown on screen.
import { codeBoxes, codeFrom, moneyIn, newestCode } from '../details/codes.js';
import { hostOf } from '../data/sites.js';
import { activeTab } from '../browser/tabs.js';

const INBOX = { gmail: ['Gmail', 'https://mail.google.com/*'], messages: ['Google Messages', 'https://messages.google.com/*'] };
const CARE = 'Never give a code to someone who calls you.';

export function codes(ctx) {
  const { speak, page, dialogue, online } = ctx;
  const spaced = code => code.split('').join(' ');
  // Why a code cannot be taken on this page, or nothing if it can.
  function refusal(tab) {
    if (online()) return 'Turn off online speech first. Codes must stay on this computer.';
    const url = new URL(tab.url);
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return 'This page is not secure, so I will not enter a code here.';
  }
  // The words to ask before entering a code, and the answer that is needed. "shown" is the same without the code.
  async function question(code, box, tab, intro = 'I heard') {
    if (box.ids.length > 1 && box.ids.length !== code.length) return { problem: `This page wants ${box.ids.length} digits, and I have ${code.length}. Please say the code again.` };
    const money = moneyIn(await page('about', { id: box.ids[0] }, tab));
    const rest = money ? `This page mentions ${money}, so the code may approve a payment. Say "confirm payment" to enter it, or say no.`
      : `Enter it on ${hostOf(tab.url)}? Say yes or no.`;
    return { text: `${intro} ${spaced(code)}. ${rest}`, shown: `${intro} (hidden). ${rest}`, word: money ? 'confirm_payment' : 'yes' };
  }
  async function put(code, box, tab) {
    const items = box.ids.length > 1 ? box.ids.map((id, i) => ({ id, value: code[i] })) : [{ id: box.ids[0], value: code }];
    if ((await page('fill', { items }, tab)).every(Boolean)) return true;
    // Some pages move on by themselves after the last digit, taking the boxes with them.
    const now = await activeTab();
    return now.id === tab.id && (now.url !== tab.url || !codeBoxes(await page('fields', {}, now).catch(() => []) || []));
  }
  // Looks for a code in the tabs that are already open. Returns {code, intro} or {problem}.
  async function find(from, tab) {
    const wanted = from ? [INBOX[from]] : Object.values(INBOX);
    let open = 0;
    for (const [name, url] of wanted) {
      for (const t of await chrome.tabs.query({ url })) {
        if (t.discarded) continue;
        open++;
        const best = newestCode(await page('inbox', {}, t).catch(() => []), hostOf(tab.url));
        if (best) return { code: best.code, intro: `${name} has a message from ${best.from}.${best.known ? '' : ` It does not mention ${hostOf(tab.url)}, so check that you expected it.`} The code is` };
      }
    }
    const names = wanted.map(w => w[0]).join(' or ');
    return { problem: open ? `I found no new code in ${names}. Wait a moment and ask again, or say the code.` : `Open ${names} in another tab and sign in, then ask again. Or say the code.` };
  }
  ctx.codes = { question, put, find };

  async function place() {
    const tab = await activeTab();
    const problem = refusal(tab);
    if (problem) return { problem };
    const box = codeBoxes(await page('fields', {}, tab) || []);
    return box ? { tab, box } : { problem: 'I see no box for a one-time code on this page. I never enter PINs, passwords or CVV numbers by voice.' };
  }
  async function confirm(code, { tab, box }, intro) {
    const q = await question(code, box, tab, intro);
    if (q.problem) return speak(q.problem);
    return dialogue.confirm(q.text, async now => {
      speak(await put(code, box, now) ? 'Entered the code. Say "click" and the button name when you are ready.' : 'The page did not take the code. Please type it yourself.');
    }, q.word, q.shown);
  }
  function wait() {
    dialogue.hold({ kind: 'code', answer: async said => {
      const code = codeFrom(said);
      if (!code) return speak('Please say only the digits of the code, four to eight of them, or say cancel.');
      dialogue.clear();
      const at = await place();
      return at.problem ? speak(at.problem) : confirm(code, at);
    } });
    speak(`Say the code, one digit at a time. ${CARE}`);
  }
  return {
    code: async c => {
      const at = await place();
      if (at.problem) return speak(at.problem);
      const code = codeFrom(c.said);
      return code ? confirm(code, at) : wait();
    },
    mail_code: async c => {
      const at = await place();
      if (at.problem) return speak(at.problem);
      const got = await find(c.from, at.tab);
      return got.problem ? speak(got.problem) : confirm(got.code, at, got.intro);
    },
  };
}
