// Matches a page's form fields to saved details, and formats values for them.
import { SCHEMA, forbidden, aboutOthers, norm } from './schema.js';

// Returns [{id, key, label}] for fields this entry type can fill.
export function matchFields(type, fields) {
  const out = [];
  // Specific keys first, so "account holder name" is not taken as an account number.
  const order = type === 'bank' ? ['holder', 'ifsc', 'account', 'bankName', 'branch']
    : ['firstName', 'lastName', 'email', 'pincode', 'dob', 'phone', 'passportExpiry', 'licenceExpiry', 'aadhaar', 'passport', 'voterId', 'licence', 'pan', 'city', 'state', 'address', 'fullName'];
  for (const f of fields) {
    if (forbidden(f) || aboutOthers(f) || ['hidden', 'file', 'checkbox', 'radio', 'submit', 'button'].includes(f.inputType)) continue;
    // The visible label decides; name and autocomplete are fallbacks.
    let key;
    for (const source of [f.label, f.autocomplete, f.name, f.placeholder]) {
      // "Name as per PAN" asks for the name, not the PAN.
      const text = norm(source).replace(/\(?\bas (per|on|in|mentioned|printed|given)\b.*$/, '').trim();
      if (text) key = order.find(k => SCHEMA[type][k][1].test(text));
      if (key) break;
    }
    if (key) out.push({ id: f.id, key, label: f.label || SCHEMA[type][key][0], inputType: f.inputType });
  }
  return out;
}

export function mask(key, value) {
  const v = String(value);
  if (['account', 'phone', 'pan', 'aadhaar', 'passport', 'voterId', 'licence'].includes(key)) return 'ending ' + v.slice(-4).split('').join(' ');
  return 'saved value';
}

// Dates are kept as DD/MM/YYYY; browser date pickers need YYYY-MM-DD.
export const forField = (value, inputType) => {
  const m = inputType === 'date' && String(value).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : value;
};
