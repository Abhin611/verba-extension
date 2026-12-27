import * as vault from '../../vault/store.js';
import * as passkey from '../../vault/passkey.js';
import * as voice from '../../vault/voice-unlock.js';
import { SCHEMA } from '../../details/schema.js';

const $ = id => document.getElementById(id);
const exists = !!await vault.load();
let session = null, editing = null, editingLogin = null, dirty = false, timer;
$('gatekey').hidden = !await passkey.enrolled();
if (!exists) { $('gatelabel').textContent = 'Choose a passphrase (at least 8 characters)'; $('gatebtn').textContent = 'Create'; $('again').hidden = false; }

const note = m => { $('msg').textContent = m; clearTimeout(timer); timer = setTimeout(() => ($('msg').textContent = ''), 3000); };
const sites = v => v.split(',').map(s => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]).filter(Boolean);

function inputs(box, type, prefix) {
  box.replaceChildren(...Object.entries(SCHEMA[type]).map(([key, [label]]) => {
    const l = document.createElement('label'), i = document.createElement('input');
    l.textContent = label; i.name = key; i.id = prefix + key; i.autocomplete = 'off';
    if (/DD\/MM\/YYYY/.test(label)) { i.placeholder = 'DD/MM/YYYY'; i.pattern = '(0[1-9]|[12]\\d|3[01])/(0[1-9]|1[0-2])/\\d{4}'; i.title = 'Day/month/year, for example 05/09/1951'; }
    l.append(i);
    return l;
  }));
}
const values = box => Object.fromEntries([...box.querySelectorAll('input')].filter(i => i.value.trim()).map(i => [i.name, i.value.trim()]));
const put = (box, data = {}) => box.querySelectorAll('input').forEach(i => (i.value = data[i.name] || ''));

// Older saves: several "personal" entries and ISO dates.
function tidy(entries) {
  const mine = entries.filter(e => e.type === 'personal');
  const data = Object.assign({}, ...mine.map(e => e.data));
  if (/^\d{4}-\d{2}-\d{2}$/.test(data.dob || '')) data.dob = data.dob.split('-').reverse().join('/');
  const me = mine.length ? [{ type: 'personal', name: 'Me', data, sites: [...new Set(mine.flatMap(e => e.sites || []))] }] : [];
  // Older log ins had one box for both user name and email.
  for (const e of entries) if (e.type === 'login' && e.data.username?.includes('@') && !e.data.email) e.data = { email: e.data.username, password: e.data.password };
  return [...me, ...entries.filter(e => e.type !== 'personal')];
}

async function store(entries, message) { await vault.update(session, entries); dirty = false; list(); note(message); }

function list() {
  for (const [type, box] of [['bank', 'banks'], ['login', 'logins']]) {
    $(box).replaceChildren(...session.entries.filter(e => e.type === type).map(entry => {
      const li = document.createElement('li');
      li.textContent = type === 'login' ? `${entry.name}: ${entry.data.username || entry.data.email} ` : entry.name + ' ';
      const button = (text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; li.append(b); };
      if (type === 'bank') button('Edit', () => { editing = entry; $('bname').value = entry.name; put($('bfields'), entry.data); $('bsites').value = entry.sites.join(', '); $('bname').focus(); });
      if (type === 'login') button('Edit', () => { editingLogin = entry; $('lsite').value = entry.name; $('luser').value = entry.data.username || ''; $('lemail').value = entry.data.email || ''; $('lpass').value = entry.data.password; $('luser').focus(); });
      button('Delete', () => { if (confirm(`Delete ${entry.name}?`)) store(session.entries.filter(e => e !== entry), 'Deleted.'); });
      return li;
    }));
  }
}

$('gate').onsubmit = async e => {
  e.preventDefault();
  if (!exists && $('pass').value !== $('pass2').value) { note('The two passphrases are not the same. Type them again.'); return; }
  try { session = exists ? await vault.unlock($('pass').value, true) : await vault.create($('pass').value); }
  catch { note('That passphrase is not right.'); return; }
  show();
};

$('gatekey').onclick = async () => {
  try { session = await passkey.unlock(); } catch { note('That did not unlock. Type your passphrase instead.'); return; }
  show();
};

async function keyState() {
  const on = await passkey.enrolled();
  $('keystate').textContent = on ? 'Device unlock is on.' : 'Off. You type your passphrase each time.';
  $('addkey').hidden = on; $('dropkey').hidden = !on;
}
$('addkey').onclick = async () => {
  // Adding a passkey needs the passphrase, not an earlier passkey.
  if (!session.key.extractable) return note('Reload this page, unlock with your passphrase, then try again.');
  try { await passkey.enrol(session); note('Turned on.'); }
  catch (e) { note('Could not turn it on: ' + e.message); }
  keyState();
};
$('dropkey').onclick = async () => { await passkey.remove(); note('Turned off.'); keyState(); };

async function voiceState() {
  const now = await voice.state();
  $('voicestate').textContent = { on: 'Spoken unlock is on.', off: 'Off.', blocked: 'Blocked after three wrong tries. Unlocking with your PIN or passphrase resets it.' }[now];
  $('dropvoice').hidden = now === 'off';
}
$('voiceform').onsubmit = async e => {
  e.preventDefault();
  const phrase = $('vphrase').value;
  if (phrase !== $('vphrase2').value) return note('The two entries are not the same. Type them again.');
  // It must not be the main passphrase, which would then be spoken aloud.
  const isMain = await vault.unlock(phrase).then(() => true, () => false);
  if (isMain) return note('Choose words different from your main passphrase.');
  try { await voice.enrol(session, phrase); $('vphrase').value = $('vphrase2').value = ''; note('Spoken unlock is on.'); }
  catch (err) { note(err.message); }
  voiceState();
};
$('dropvoice').onclick = async () => { await voice.remove(); note('Turned off.'); voiceState(); };

function show() {
  keyState();
  voiceState();
  $('pass').value = $('pass2').value = ''; $('gate').hidden = true; $('main').hidden = false;
  session.entries = tidy(session.entries);
  inputs($('pfields'), 'personal', 'p_'); inputs($('bfields'), 'bank', 'b_');
  const me = session.entries.find(x => x.type === 'personal');
  put($('pfields'), me?.data); $('psites').value = me?.sites.join(', ') || '';
  list();
};

$('personal').onsubmit = e => {
  e.preventDefault();
  const me = { type: 'personal', name: 'Me', data: values($('pfields')), sites: sites($('psites').value) };
  store([me, ...session.entries.filter(x => x.type !== 'personal')], 'Your details are saved.');
};
$('bank').onsubmit = e => {
  e.preventDefault();
  const account = { type: 'bank', name: $('bname').value.trim(), data: values($('bfields')), sites: sites($('bsites').value) };
  const rest = session.entries.filter(x => x !== editing);
  editing = null; $('bank').reset();
  store([...rest, account], `${account.name} saved.`);
};
$('bank').onreset = () => { editing = null; };
$('login').onsubmit = e => {
  e.preventDefault();
  const host = sites($('lsite').value)[0];
  const username = $('luser').value.trim(), email = $('lemail').value.trim();
  if (!username && !email) return note('Add a user name or an email.');
  const entry = { type: 'login', name: host, data: { username, email, password: $('lpass').value }, sites: [host] };
  // Saving the same account again replaces it; a different one is added.
  const same = x => x === editingLogin || (x.type === 'login' && x.name === host && x.data.username === username && x.data.email === email);
  const rest = session.entries.filter(x => !same(x));
  $('login').reset();
  store([...rest, entry], `Log in for ${host} saved.`);
};
$('login').onreset = () => { editingLogin = null; };
$('main').addEventListener('input', () => { dirty = true; });
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
