// Reads the words out of a PDF, on this computer, using the bundled pdf.js library.
const MAX_PAGES = 30;
export const looksLikePdf = url => { try { return /\.pdf$/i.test(new URL(url).pathname); } catch { return false; } };

// Returns the text, '' for a scanned (picture only) PDF, or null if the address is not a PDF.
export async function pdfText(url) {
  const res = await fetch(url, { credentials: 'include', signal: AbortSignal.timeout(20000) });
  if (!looksLikePdf(url) && !/pdf/i.test(res.headers.get('content-type') || '')) return null;
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('vendor/pdfjs/pdf.worker.min.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()), isEvalSupported: false }).promise;
  let text = '';
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const items = (await (await doc.getPage(n)).getTextContent()).items;
    text += items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('') + '\n';
  }
  return text.trim();
}
