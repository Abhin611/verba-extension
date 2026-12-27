// Fills saved personal and bank details, only after a yes and only on approved sites.
import { matchFields, mask, forField } from '../details/field-matching.js';
import { SCHEMA } from '../details/schema.js';
import * as vault from '../vault/store.js';
import { hostOf } from '../data/sites.js';
import { activeTab } from '../browser/tabs.js';

export function private_fill(ctx) {
  const { speak, page, dialogue, session } = ctx;
  async function fill({ type, name }) {
    const open = await session.get({ basic: type === 'personal' });
    if (!open) return;
    const entries = open.entries.filter(e => e.type === type && (!name || e.name.toLowerCase().includes(name.toLowerCase())));
    if (!entries.length) return speak(`I have no saved ${type} details${name ? ' called ' + name : ''}.`);
    if (entries.length > 1) return dialogue.offer('Which one?', entries, e => e.name, e => fillEntry(open, e));
    return fillEntry(open, entries[0]);
  }

  async function fillEntry(open, entry) {
    const tab = await activeTab();
    const url = new URL(tab.url), host = hostOf(tab.url);
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
      return speak('This page is not secure, so I will not fill private details here.');
    const matches = matchFields(entry.type, await page('fields', {}, tab)).filter(m => entry.data[m.key]);
    if (!matches.length) return speak(open.limited ? 'I found no name or address boxes here. Other details need your PIN or typed passphrase.'
      : 'I found no fields here that match those details.');
    const names = matches.map(m => SCHEMA[entry.type][m.key][0].replace(/ \(.*/, '')).join(', ');
    const run = async now => {
      const items = matches.map(m => ({ id: m.id, value: forField(entry.data[m.key], m.inputType) }));
      const ok = await page('fill', { items }, now);
      const done = matches.filter((_, i) => ok[i]);
      const missed = matches.filter((_, i) => !ok[i]).map(m => SCHEMA[entry.type][m.key][0].replace(/ \(.*/, ''));
      const account = done.find(m => m.key === 'account');
      speak(`Filled ${done.length} of ${matches.length} fields.${missed.length ? ` I could not fill ${missed.join(', ')}.` : ''}${account ? ' Account number ' + mask('account', entry.data.account) + '.' : ''} Please check them. Nothing has been submitted.${open.limited ? ' Only name and address are filled by spoken unlock.' : ''}`);
    };
    if (vault.siteAllowed(entry, host))
      return dialogue.confirm(`Fill ${names} on ${host} using ${entry.name}? Say yes or no.`, run);
    const spelled = host.split('').join(' ').replace(/\./g, 'dot');
    return dialogue.confirm(`Careful. ${entry.name} has not been used on ${host}. Spelled out: ${spelled}. Say "approve this site" only if you trust it, or say no.`,
      async now => {
        if (open.limited) return run(now); // approval is for this time only
        const entries = open.entries.map(e => (e === entry ? Object.assign(e, { sites: [...(e.sites || []), host] }) : e));
        await vault.update(open, entries);
        await run(now);
      }, 'approve');
  }
  return {
    fill,
    lock: () => { session.lock(); speak('Your saved details are locked.'); },
  };
}
