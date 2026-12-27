// Puts a saved user name, email and password into the right log in boxes.
export const asEmail = said => {
  const v = said.toLowerCase().replace(/\s+at\s+/g, '@').replace(/\s+dot\s+/g, '.').replace(/g mail/g, 'gmail');
  const m = !v.includes('@') && v.match(/^(.+?)\s+((gmail|yahoo|outlook|hotmail)\.(com|in))$/);
  return (m ? `${m[1]}@${m[2]}` : v).replace(/\s+/g, '');
};


// Which saved log in value goes in which box. Sites that ask for one thing per page work too.
export function loginItems(fields, data) {
  const about = f => `${f.label} ${f.name} ${f.autocomplete || ''} ${f.placeholder || ''}`.toLowerCase();
  const pass = fields.find(f => f.inputType === 'password');
  const items = [];
  for (const f of fields) {
    if (!['text', 'email', 'tel'].includes(f.inputType) || /search|otp|captcha|code/.test(about(f))) continue;
    const wantsMail = f.inputType === 'email' || /e-?mail/.test(about(f));
    const wantsUser = /user|login|log in|member|\bid\b/.test(about(f));
    if (!wantsMail && !wantsUser) continue;
    // "Email or username" takes whichever is saved, email first.
    const [first, second] = wantsMail ? ['email', 'username'] : ['username', 'email'];
    const both = wantsMail && wantsUser;
    const value = data[first] || (both || f.inputType !== 'email' ? data[second] : '');
    if (value && !items.length) items.push({ id: f.id, value, what: value === data.email ? 'email' : 'username' });
  }
  if (pass && data.password) items.push({ id: pass.id, value: data.password, what: 'password' });
  return items;
}
