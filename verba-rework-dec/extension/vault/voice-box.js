// The small second box that a spoken passphrase can open: name and address only.
// It has its own key, so speaking can never reach bank details, passwords or ID numbers.
import * as box from './crypto.js';

export const BASIC = ['fullName', 'firstName', 'lastName', 'address', 'city', 'state', 'pincode'];

export function basicOnly(entries) {
  return entries.filter(e => e.type === 'personal').map(e => ({ type: 'personal', name: e.name, sites: e.sites || [],
    data: Object.fromEntries(BASIC.filter(k => e.data[k]).map(k => [k, e.data[k]])) }));
}

// Rewrites the small box after the saved details change. Needs the main key.
export async function reseal(voice, mainKey, entries) {
  const raw = box.unb64(await box.decryptJson(mainKey, voice.owner));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return { ...voice, box: await box.encryptJson(key, basicOnly(entries)) };
}
