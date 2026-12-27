// Decides whether something suggested by the model is safe to run. The model is never trusted.
import { parse } from './parse.js';

// A command is accepted only if the person's own words give a reason for it. Anything not
// listed here (confirming, approving, secrets, going to sleep, speech speed) is never accepted.
const CUES = {
  site: /go|open|take|visit|site|want|need|book|bring|show/, search: /search|find|look|google|know about/,
  search_here: /search|find|look/, youtube: /youtube|video|watch|play|song|listen/,
  find_page: /page|where|how|want|need|find|take|pay|apply|file|book|check|renew|download/,
  summarise: /page|what|read|tell|summar|written|about|say/, read_more: /more|read|continue|rest|go on/,
  instructions: /instruction|how|steps|need to/, headings: /heading|section|topic/, numbers: /number|label/,
  click_text: /click|press|open|tap|select|choose|hit/, scroll: /scroll|down|up\b|lower|further|top|bottom/,
  back: /back|previous|return/, forward: /forward|ahead|next page/, reload: /reload|refresh/,
  close_popup: /close|pop|remove|rid|dismiss|box|advert/, close_named: /close|shut|remove|rid/, close_tab: /close|shut/,
  switch_tab: /switch|go to|back to|tab/, new_tab: /new|another/, zoom: /zoom|big|small|large|see|read/,
  media: /video|stop|pause|play|mute|volume|loud|quiet|sound|screen|hear/, skip_ad: /skip|\bads?\b|advert/,
  guided: /form|fill/, list_fields: /form|ask|field/, fill: /fill|detail|form/, login: /log|sign/,
  help: /help|can you|what can/,
};
// Words taken from the person (a site, a search, a field) must really have been said.
const SLOTS = ['name', 'query', 'topic', 'text', 'field'];
const PRIVATE = /password|passcode|passphrase|\botp\b|\bone[- ]?time\b|\bcode (is|was)\b|verification code|\bcvv\b|\bpin\b|\d[\d\s-]{5,}/i;

const words = s => String(s).toLowerCase().match(/[a-z0-9]+/g) || [];
// Single words such as "uh" or "it" are noise, not requests.
export const maySend = sentence => !PRIVATE.test(sentence) && words(sentence).length >= 2;

export function accept(command, sentence) {
  const cmd = parse(command);
  if (!CUES[cmd.intent] || !CUES[cmd.intent].test(sentence.toLowerCase())) return null;
  const said = words(sentence).join('');
  const invented = SLOTS.some(k => words(cmd[k] || '').some(w => !said.includes(w)));
  return invented ? null : cmd;
}

// Small talk is only spoken, never acted on. It must not claim to have done anything.
export function chatReply(reply) {
  const t = String(reply || '').replace(/\s+/g, ' ').trim();
  return t && t.length <= 160 && !/\b(i have|i've|done|opened|closed|sent|paid|filled|submitted)\b/i.test(t) ? t : null;
}
