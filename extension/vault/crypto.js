// Encryption only. A random data key locks the details; that key is itself locked
// by the passphrase and, optionally, by a passkey (face, fingerprint or device PIN).
const enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));

const AES = { name: 'AES-GCM', length: 256 };

export async function passphraseKey(passphrase, salt, usages = ['wrapKey', 'unwrapKey']) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, AES, false, usages);
}
// The passkey gives a 32-byte secret that only this device and this person can produce.
export async function passkeyKey(secret, salt) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('verba-vault') }, base, AES, false, ['wrapKey', 'unwrapKey']);
}
export const newDataKey = () => crypto.subtle.generateKey(AES, true, ['encrypt', 'decrypt']);

export async function wrap(wrapper, dataKey) {
  const iv = randomBytes(12);
  return { iv: b64(iv), key: b64(await crypto.subtle.wrapKey('raw', dataKey, wrapper, { name: 'AES-GCM', iv })) };
}
export const unwrap = (wrapper, wrapped, extractable = false) => crypto.subtle.unwrapKey('raw', unb64(wrapped.key), wrapper,
  { name: 'AES-GCM', iv: unb64(wrapped.iv) }, AES, extractable, ['encrypt', 'decrypt']);

export async function encryptJson(key, value) {
  const iv = randomBytes(12);
  return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))) };
}
export const decryptJson = async (key, box) =>
  JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct))));
