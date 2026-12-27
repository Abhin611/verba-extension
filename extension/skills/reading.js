// Summaries, reading on, instructions and section headings, for web pages and PDFs.
import { best } from '../understanding/match.js';
import { activeTab } from '../browser/tabs.js';
import { looksLikePdf, pdfText } from '../browser/pdf.js';
import { sentences, summary, instructions } from '../understanding/summary.js';
import { state, summarise as modelSummary } from '../understanding/model.js';

export function reading(ctx) {
  const { speak, page } = ctx;
  let kept = { sentences: [], at: 0 };
  const keep = list => { kept = { sentences: list, at: 0 }; };

  // Returns true when the tab holds a PDF, after giving it to "use".
  async function asPdf(tab, use) {
    const text = await pdfText(tab.url).catch(() => (looksLikePdf(tab.url) ? false : null));
    if (text === null) return false;
    if (text === false) speak('I could not open this PDF. For a file on your computer, turn on "Allow access to file URLs" for VERBA.');
    else if (!text) speak('This PDF is only pictures of pages, so I cannot read it yet.');
    else await use(sentences(text));
    return true;
  }
  async function readPage(use) {
    const tab = await activeTab();
    if (looksLikePdf(tab.url) && await asPdf(tab, use)) return null;
    try { return await page('read', {}, tab); }
    catch (e) { if (await asPdf(tab, use)) return null; throw e; }
  }
  // The on-device model writes a better summary; picked sentences are the fallback.
  async function gist(list, fallback) {
    if (list.join(' ').length < 600 || await state() !== 'available') return fallback;
    speak('Summarising, one moment.');
    return await modelSummary(list.join(' ')).catch(() => null) || fallback;
  }
  const sayDocument = async list => { keep(list); speak(`This is a document. ${await gist(list, summary(list).join(' '))} Say "read more", or "read the instructions".`); };
  const sayInstructions = list => {
    const found = instructions(list);
    keep(found);
    speak(found.length ? `I found ${found.length} instructions. ${found.slice(0, 4).join(' ')}${found.length > 4 ? ' Say "read more" to hear them.' : ''}` : 'I found no instructions here.');
    kept.at = Math.min(4, found.length);
  };

  return {
    summarise: async () => {
      const r = await readPage(sayDocument);
      if (!r) return;
      keep(r.sentences);
      const parts = [`You are on ${r.title}.`];
      if (r.dialog) parts.push(`A pop-up is open: ${r.dialog}.`);
      if (r.thin) {
        parts.push(...r.summary); // what little writing there is
        if (r.hasSearch) parts.push('There is a search box.');
        if (r.names.length) parts.push(`You can choose: ${r.names.join(', ')}.`);
      } else parts.push(await gist(r.sentences, r.summary.join(' ')), 'Say "read more" to hear it from the start.');
      speak(parts.join(' '));
    },
    instructions: async () => {
      const r = await readPage(sayInstructions);
      if (r) sayInstructions(r.sentences);
    },
    read_more: () => {
      const part = kept.sentences.slice(kept.at, kept.at + 4);
      kept.at += part.length;
      speak(part.join(' ') || 'That is all. Say "what is on this page" first if you have not.');
    },
    read_section: async c => {
      const [name] = best(c.name, await page('headings', { all: true }), h => h, 1, 0.5);
      if (!name) return speak(`I see no section called ${c.name}. Say "read headings" to hear what there is.`);
      const parts = await page('section', { name }) || [];
      keep(parts); kept.at = Math.min(4, parts.length);
      speak(parts.length ? `${name}. ${parts.slice(0, 4).join(' ')}${parts.length > 4 ? ' Say "read more" to go on.' : ''}` : `There is nothing to read under ${name}.`);
    },
    find_text: async c => {
      const found = await page('find_text', { text: c.text });
      speak(found ? `Found it. ${found.around}` : `I do not see "${c.text}" on this page.`);
    },
    headings: async () => { const h = await page('headings'); speak(h.length ? 'Sections: ' + h.join('. ') : 'This page has no headings.'); },
  };
}
