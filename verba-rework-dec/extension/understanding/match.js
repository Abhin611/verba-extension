// Word-overlap scoring used to find the page or button the person means.
const STOP = new Set('a an the to of for and or in on my i is it this that do does page section website with me you your can how where'.split(' '));
const SYNONYMS = [['file', 'filing', 'filling', 'efile', 'return', 'itr'], ['pay', 'payment', 'paying'], ['apply', 'application', 'register', 'registration'],
  ['renew', 'renewal', 'reissue', 're-issue'], ['login', 'log', 'signin', 'sign'], ['status', 'track', 'tracking'], ['contact', 'support', 'helpline', 'help'],
  ['download', 'downloads'], ['appointment', 'schedule', 'slot'], ['tax', 'taxes']];

export function tokens(s) {
  return (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w))
    .map(w => (w.length > 3 ? w.replace(/(ing|es|s)$/, '') : w));
}
const groups = SYNONYMS.map(g => new Set(g.flatMap(w => tokens(w))));

export function score(query, candidate) {
  const q = tokens(query), c = new Set(tokens(candidate));
  if (!q.length || !c.size) return 0;
  let hit = 0;
  for (const w of q) {
    if (c.has(w)) hit += 1;
    else if (groups.some(g => g.has(w) && [...c].some(x => g.has(x)))) hit += 0.7;
  }
  return hit / q.length - 0.005 * c.size;
}

export function best(query, items, textOf, limit = 3, floor = 0.3) {
  return items.map(item => ({ item, s: score(query, textOf(item)) }))
    .filter(x => x.s >= floor).sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.item);
}
