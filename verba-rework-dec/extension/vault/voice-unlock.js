// Unlock by saying a passphrase. Weaker than typing, so it is off unless switched on,
// opens name and address only, and stops after three wrong tries.
import * as box from './crypto.js';
import * as store from './store.js';
import { basicOnly } from './voice-box.js';
import { toNumber } from '../understanding/clean.js';

export const MIN_WORDS = 4;
const TRIES = 3;

export const words = phrase => String(phrase).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
// Speech recognition varies spacing, capitals and "five" or "5", so ignore those.
export const normalise = phrase => words(phrase).map(w => toNumber(w) ?? w).join('');

export async function state() {
  const voice = (await store.load())?.voice;
  return !voice ? 'off' : voice.fails >= TRIES ? 'blocked' : 'on';
}

// Needs an unlocked session.
export async function enrol(session, phrase) {
  if (words(phrase).length < MIN_WORDS) throw new Error(`Use at least ${MIN_WORDS} words.`);
  const salt = box.randomBytes(16), key = await box.newDataKey();
  const wrapped = await box.wrap(await box.passphraseKey(normalise(phrase), salt), key);
  const raw = box.b64(await crypto.subtle.exportKey('raw', key));
  const voice = { salt: box.b64(salt), ...wrapped, fails: 0,
    owner: await box.encryptJson(session.key, raw), box: await box.encryptJson(key, basicOnly(session.entries)) };
  await store.save({ ...await store.load(), voice });
}

// Returns a limited session, or null for a wrong phrase.
export async function unlock(phrase) {
  const blob = await store.load();
  if (await state() !== 'on') return null;
  const { voice } = blob;
  // Count the try before checking it, so closing the window does not give extra tries.
  await store.save({ ...blob, voice: { ...voice, fails: voice.fails + 1 } });
  let entries;
  try {
    const key = await box.unwrap(await box.passphraseKey(normalise(phrase), box.unb64(voice.salt)), voice);
    entries = await box.decryptJson(key, voice.box);
  } catch { return null; }
  await store.save({ ...blob, voice: { ...voice, fails: 0 } });
  return { limited: true, entries };
}

export async function remove() {
  const { voice, ...rest } = await store.load();
  await store.save(rest);
}
