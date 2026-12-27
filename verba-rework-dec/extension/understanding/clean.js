// Tidies what was said: politeness, corrections, spoken numbers and numbered choices.
const NUMBERS = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5,
  six: 6, sixth: 6, seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10 };

export function toNumber(word) {
  if (/^\d{1,3}(st|nd|rd|th)?$/.test(word)) return parseInt(word, 10);
  return NUMBERS[word] ?? null;
}

// Strip politeness and fillers, keeping the words that carry meaning.
export function clean(text) {
  let t = text.trim().replace(/[?!,:;]+/g, ' ').replace(/\.+(\s|$)/g, '$1').replace(/\s+/g, ' ');
  const lead = /^(hey |ok |okay )?(verba[ ]+)?(um+ |uh+ )?(please |kindly )?((can|could|will|would) you |i want to |i would like to |i'd like to |help me )?(please )?/i;
  // Corrections and fillers: "no, what I meant is ...", "actually ...".
  const filler = /^(no |not that |that's not what i meant |this is not what i meant |what i meant (is |was )?(that )?|i meant |actually |instead |so |then |now |also |and |uh+ |um+ |hmm+ |er+ |like |well |say help to hear examples )/i;
  let before;
  do { before = t; t = t.replace(filler, '').replace(lead, ''); } while (t !== before);
  t = t.replace(/\b(?!(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)\b)([a-z]+)( \1\b)+/gi, '$1'); // "scroll scroll up", but not "four four"
  return t.replace(/\b(tax|return) filling\b/gi, '$1 filing').replace(/\s+(please|for me|thank you|thanks)$/i, '').trim();
}


// A spoken reply while VERBA is offering numbered choices.
export function parseChoice(text) {
  const t = clean(text).toLowerCase()
    .replace(/^(open |choose |select |pick |take |go with )/, '')
    .replace(/^(the )?(number |option |choice )?/, '')
    .replace(/ (one|option|result|link|website)$/, '');
  return asNumber(t);
}
const HEARD = { to: 2, too: 2, for: 4, won: 1, wan: 1, van: 1, tree: 3, free: 3, ate: 8 };
export const asNumber = word => toNumber(word) ?? HEARD[word] ?? null;

// Which listed choice was meant? Survives extra words such as "speaking slower option one".
export function chooseFrom(text, labels, byName = true) {
  const said = [...clean(text).toLowerCase().matchAll(/\b(?:option|number|choice|open|select|pick)\s+(?:number\s+)?([a-z0-9]+)/g)]
    .map(m => asNumber(m[1])).filter(n => n !== null);
  const n = said.at(-1) ?? parseChoice(text);
  if (n !== null && n <= labels.length && n > 0) return n - 1;
  if (!byName) return null;
  const words = s => String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const want = words(clean(text));
  const hits = labels.map((l, i) => (want.length && want.every(w => words(l).includes(w)) ? i : -1)).filter(i => i >= 0);
  return hits.length === 1 ? hits[0] : null;
}
