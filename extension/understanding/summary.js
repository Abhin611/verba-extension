// Picks sentences out of a long text, without any AI model.
export const sentences = text => String(text).replace(/-\n/g, '').replace(/\n\s*\n/g, '. ').replace(/\s+/g, ' ')
  .split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 25 && s.length < 400);

const words = s => s.toLowerCase().match(/[a-z]{4,}/g) || [];
export function summary(list, count = 3) {
  const freq = {};
  list.forEach(s => words(s).forEach(w => (freq[w] = (freq[w] || 0) + 1)));
  return list.map((s, i) => ({ s, i, v: words(s).reduce((a, w) => a + freq[w], 0) / Math.sqrt(words(s).length || 1) + (i < 3 ? 2 : 0) }))
    .sort((a, b) => b.v - a.v).slice(0, count).sort((a, b) => a.i - b.i).map(x => x.s);
}

const TELLS = /\b(must|should|shall|required|require[sd]?|instructions?|attach|enclose|submit|last date|deadline|eligib\w+|do not|please|fill (in|up)|ensure|mandatory)\b/i;
export const instructions = list => list.filter(s => TELLS.test(s));
