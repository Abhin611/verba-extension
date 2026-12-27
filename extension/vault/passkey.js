// Unlock with face, fingerprint or device PIN (WebAuthn with the PRF extension).
// A voice is not used as a password: it can be recorded or copied.
import * as box from './crypto.js';
import * as store from './store.js';

export const enrolled = async () => !!(await store.load())?.passkey;

async function secretFrom(id, salt) {
  const got = await navigator.credentials.get({ publicKey: {
    challenge: box.randomBytes(32), userVerification: 'required',
    allowCredentials: [{ type: 'public-key', id }],
    extensions: { prf: { eval: { first: salt } } },
  } });
  const secret = got.getClientExtensionResults().prf?.results?.first;
  if (!secret) throw new Error('This device cannot unlock the vault this way.');
  return secret;
}

// Needs a session opened with the passphrase, with an extractable key.
export async function enrol(session) {
  const salt = box.randomBytes(32);
  const made = await navigator.credentials.create({ publicKey: {
    rp: { name: 'VERBA' },
    user: { id: box.randomBytes(16), name: 'verba-vault', displayName: 'VERBA saved details' },
    challenge: box.randomBytes(32),
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
    extensions: { prf: { eval: { first: salt } } },
  } });
  const wrapper = await box.passkeyKey(await secretFrom(made.rawId, salt), salt);
  const passkey = { id: box.b64(made.rawId), salt: box.b64(salt), ...await box.wrap(wrapper, session.key) };
  await store.save({ ...await store.load(), passkey });
}

export async function unlock() {
  const blob = await store.load();
  if (!blob?.passkey) throw new Error('No passkey yet');
  const salt = box.unb64(blob.passkey.salt);
  const wrapper = await box.passkeyKey(await secretFrom(box.unb64(blob.passkey.id), salt), salt);
  return store.open(await box.unwrap(wrapper, blob.passkey), blob);
}

export async function remove() {
  const { passkey, ...rest } = await store.load();
  await store.save(rest);
}
