// The centre: builds the skills, understands a sentence and hands it to the right one.
import { parse } from '../understanding/parse.js';
import { chooseFrom } from '../understanding/clean.js';
import { page } from '../browser/page.js';
import { createDialogue } from './dialogue.js';
import { createSession } from './session.js';
import { browsing } from '../skills/browsing.js';
import { reading } from '../skills/reading.js';
import { clicking } from '../skills/clicking.js';
import { websites } from '../skills/websites.js';
import { finding } from '../skills/finding.js';
import { boxes } from '../skills/boxes.js';
import { forms } from '../skills/forms.js';
import { private_fill } from '../skills/private-fill.js';
import { login } from '../skills/login.js';
import { codes } from '../skills/codes.js';
import { codeFrom } from '../details/codes.js';
import { talking } from '../skills/talking.js';
import { tabs_by_name } from '../skills/tabs-by-name.js';
import { understand as interpret } from '../understanding/understand.js';

export function createAssistant({ say, askUnlock, online = () => false, sleep = () => {}, wake = () => {},
  showChoices, scrollChat = () => {}, setupSpeech = async () => 'Press the set up button once.', note = () => {} }) {
  // "shown" is what goes on screen, when that must differ from what is spoken.
  let last = '', lastShown = '';
  const speak = (m, shown = m === last ? lastShown : m) => { last = m; lastShown = shown; say(m, shown); };
  const dialogue = createDialogue(speak, showChoices);
  const session = createSession({ speak, askUnlock, online });
  const ctx = { speak, page, dialogue, session, online, sleep, wake, scrollChat, setupSpeech, last: () => last };
  const understand = text => interpret(text, note);
  // These leave a list of choices waiting; anything that moves elsewhere replaces it.
  const KEEPS = ['help', 'rate', 'thanks', 'hello', 'chat_scroll', 'scroll', 'zoom', 'window', 'media', 'setup_speech'];
  // Order matters: finding needs the web search that websites provides.
  const act = {};
  for (const skill of [clicking, websites, browsing, reading, finding, forms, boxes, private_fill, login, codes, talking, tabs_by_name]) Object.assign(act, skill(ctx));
  ctx.unknown = c => act.unknown(c); // for commands that turn out to mean something else

  // "quiet" marks words heard while VERBA was talking, which may be its own echo.
  async function handle(text, { quiet = false } = {}) {
    try {
      let cmd = { ...parse(text), quiet };
      const p = dialogue.pending;
      if (p?.kind === 'form') {
        if (cmd.intent === 'undo') return await act.undo(cmd);
        // Asking for saved details ends the questions; everything else is an answer.
        if (!['fill', 'lock'].includes(cmd.intent)) return await p.answer(text);
        dialogue.clear();
      } else if (p?.kind === 'code' && !['code', 'mail_code', 'no', 'stop', 'repeat'].includes(cmd.intent)) {
        return await p.answer(text);
      } else if (p?.kind === 'choose') {
        if (cmd.intent === 'stop' && quiet) return; // only stop talking; the list stays
        if (cmd.intent === 'stop' || cmd.intent === 'no') return act[cmd.intent]();
        const i = chooseFrom(text, p.items.map(p.label), cmd.intent === 'unknown');
        if (i !== null) { dialogue.clear(); return await p.run(p.items[i]); }
        if (cmd.intent === 'repeat') return speak(last);
        if (['more_options', 'read_more', 'forward'].includes(cmd.intent)) return dialogue.page(1);
        if (['previous_options', 'back'].includes(cmd.intent) && p.at > 0) return dialogue.page(-1);
        // The model is not asked here: a wrong guess would throw the list away.
        if (cmd.intent === 'unknown') return quiet ? undefined : speak('I am still waiting. Say option one, two or three, more options, or cancel.');
        if (!KEEPS.includes(cmd.intent)) dialogue.clear();
      } else if (p?.kind === 'code') {
        if (cmd.intent !== 'repeat') dialogue.clear();
      } else if (p) {
        if (cmd.intent === 'stop' || cmd.intent === 'no') return act[cmd.intent]();
        dialogue.clear(); // one chance: anything but the exact word cancels
        if (cmd.intent === p.word) return await p.run();
        if (['yes', 'confirm_payment', 'approve', 'unknown'].includes(cmd.intent)) return speak('Not confirmed, so I did nothing.');
      }
      await (act[cmd.intent] || act.unknown)(cmd);
    } catch (e) {
      speak(e.message === 'page-slow' ? 'This page is not responding. Say reload, or try again.'
        : e.message === 'no-tab' ? 'Open a web page first, or say take me to a website.'
        : /Cannot access|cannot be scripted|chrome:\/\//i.test(e.message) ? 'Chrome does not let me work on this page.'
        : 'Sorry, that did not work on this page.');
      console.warn('VERBA', e.message);
    }
  }
  // Used by "unknown" when no button on the page has that name either.
  ctx.fallback = async text => {
    const meant = await understand(text);
    if (!meant) return false;
    await act[meant.intent](meant);
    return true;
  };
  // Is this sentence a one-time code? If so it is not written on screen.
  function hides(text) {
    if (parse(text).intent === 'code') return true;
    const p = dialogue.pending;
    return !!codeFrom(text) && (p?.kind !== 'form' || p.list[p.i]?.kind === 'code');
  }
  return { handle, hides };
}
