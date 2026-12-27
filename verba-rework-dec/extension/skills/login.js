// Logging in with a saved or dictated user name, email and password.
import { loginItems, asEmail } from '../details/login-fields.js';
import * as vault from '../vault/store.js';
import { hostOf } from '../data/sites.js';
import { activeTab } from '../browser/tabs.js';

export function login(ctx) {
  const { speak, page, dialogue, session, online } = ctx;
  // Passwords are filled only on the website they were saved for.
  async function login() {
    const tab = await activeTab();
    const url = new URL(tab.url), host = hostOf(tab.url);
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
      return speak('This page is not secure, so I will not fill your password here.');
    const fields = await page('fields', {}, tab);
    if (!fields.some(f => ['password', 'email'].includes(f.inputType) || /user|e-?mail|login/i.test(f.label + f.name))) {
      const button = (await page('elements', {}, tab)).find(e => /^(log ?in|sign ?in)$/i.test(e.label));
      return button ? ctx.click(button) : speak('I see no log in form here.');
    }
    const open = await session.get();
    if (!open) return;
    const accounts = open.entries.filter(e => e.type === 'login' && vault.siteAllowed(e, host));
    if (!accounts.length) return speak(`I have no saved log in for ${host}.`);
    const use = async entry => {
      const items = loginItems(await page('fields'), entry.data);
      if (!items.length) return speak('I could not find where to put your log in.');
      const what = items.map(i => i.what).join(' and ');
      return dialogue.confirm(`Fill your ${what} for ${host}? Say yes or no.`, async now => {
        await page('fill', { items }, now);
        speak(items.some(i => i.what === 'password') ? 'Filled. Say "click log in" when you are ready.'
          : 'Filled. Go to the next step, then say "log me in" again for the password.');
      });
    };
    if (accounts.length > 1) return dialogue.offer('Which account?', accounts, e => e.data.username || e.data.email, use);
    return use(accounts[0]);
  }

  async function credentials({ email, password }) {
    if (online()) return speak('Turn off online speech first, so your password stays on this computer.');
    const fields = await page('fields');
    const pass = fields.find(f => f.inputType === 'password');
    const user = fields.find(f => f.inputType === 'email') || fields.find(f => /user|e-?mail|phone|mobile|login/i.test(f.label + f.name + f.autocomplete));
    if (email && user) await page('fill', { items: [{ id: user.id, value: asEmail(email) }] });
    if (password && pass) await page('fill', { items: [{ id: pass.id, value: password.replace(/\s+/g, '') }] });
    const done = [email && user && `email ${asEmail(email)}`, password && pass && 'password'].filter(Boolean);
    speak(done.length ? `Entered ${done.join(' and ')}.${password && !pass ? ' I see no password box yet.' : ' I will not read the password aloud.'}` : 'I cannot find a log in box here.');
  }
  return {
    login,
    credentials,
  };
}
