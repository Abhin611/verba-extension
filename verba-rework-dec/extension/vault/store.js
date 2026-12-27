// Saving and opening the vault in the browser's local storage.
import * as box from './crypto.js';
import { reseal } from './voice-box.js';

export const load = async () => (await chrome.storage.local.get('vault')).vault || null;
export const save = blob => chrome.storage.local.set({ vault: blob });

async function build(passphrase, entries) {
  const salt = box.randomBytes(16), dataKey = await box.newDataKey();
  const pass = { salt: box.b64(salt), ...await box.wrap(await box.passphraseKey(passphrase, salt), dataKey) };
  return { v: 2, ...await box.encryptJson(dataKey, entries), pass };
}

export async function create(passphrase) {
  await save(await build(passphrase, []));
  return unlock(passphrase, true);
}

// Throws on a wrong passphrase. "extractable" is needed only while adding a passkey.
export async function unlock(passphrase, extractable = false) {
  let blob = await load();
  if (!blob) throw new Error('No vault yet');
  if (blob.v === 1) { // saved by version 0.4 or earlier
    const old = await box.passphraseKey(passphrase, box.unb64(blob.salt), ['decrypt']);
    blob = await build(passphrase, await box.decryptJson(old, blob));
    await save(blob);
  }
  const key = await box.unwrap(await box.passphraseKey(passphrase, box.unb64(blob.pass.salt)), blob.pass, extractable);
  return open(key, blob);
}

// Every full unlock (typed or device) also gives spoken unlock its tries back.
export async function open(key, blob) {
  const entries = await box.decryptJson(key, blob);
  if (blob.voice?.fails) await save({ ...blob, voice: { ...blob.voice, fails: 0 } });
  return { key, entries };
}
export const refresh = async session => { session.entries = await box.decryptJson(session.key, await load()); };

export async function update(session, entries) {
  session.entries = entries;
  const blob = { ...await load(), ...await box.encryptJson(session.key, entries) };
  if (blob.voice) blob.voice = await reseal(blob.voice, session.key, entries);
  await save(blob);
}

export const siteAllowed = (entry, host) => (entry.sites || []).some(s => host === s || host.endsWith('.' + s));
