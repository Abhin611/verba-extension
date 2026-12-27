// Sites VERBA can vouch for. Indian banks use .bank.in (RBI directive, 2025).
export const SITES = [
  ['YouTube', 'https://www.youtube.com/', ['youtube', 'you tube']],
  ['Google', 'https://www.google.com/', ['google']],
  ['Wikipedia', 'https://en.wikipedia.org/', ['wikipedia']],
  ['Income Tax e-Filing', 'https://www.incometax.gov.in/', ['income tax', 'tax filing', 'e filing', 'itr']],
  ['Passport Seva', 'https://www.passportindia.gov.in/', ['passport', 'passport seva']],
  ['Aadhaar (UIDAI)', 'https://uidai.gov.in/', ['aadhaar', 'aadhar', 'uidai']],
  ['DigiLocker', 'https://www.digilocker.gov.in/', ['digilocker', 'digi locker']],
  ['EPFO', 'https://www.epfindia.gov.in/', ['epfo', 'provident fund', 'pf']],
  ['GST Portal', 'https://www.gst.gov.in/', ['gst']],
  ['IRCTC', 'https://www.irctc.co.in/', ['irctc', 'railway', 'train tickets']],
  ['State Bank of India', 'https://sbi.bank.in/', ['sbi', 'state bank', 'state bank of india']],
  ['HDFC Bank', 'https://www.hdfc.bank.in/', ['hdfc', 'hdfc bank']],
  ['ICICI Bank', 'https://www.icici.bank.in/', ['icici', 'icici bank']],
  ['Axis Bank', 'https://www.axis.bank.in/', ['axis', 'axis bank']],
  ['Punjab National Bank', 'https://pnb.bank.in/', ['pnb', 'punjab national bank']],
  ['Kotak Mahindra Bank', 'https://www.kotak.bank.in/', ['kotak', 'kotak bank']],
].map(([name, url, aliases]) => ({ name, url, aliases }));

export function knownSite(spoken) {
  const s = spoken.toLowerCase().replace(/\b(the|official|website|site|portal)\b/g, '').replace(/\s+/g, ' ').trim();
  return SITES.find(x => x.aliases.includes(s) || x.name.toLowerCase() === s) || null;
}

export const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

// .gov.in, .nic.in and .bank.in are restricted registrations.
export const trusted = url => /\.(gov|nic|bank)\.in$/.test(hostOf(url)) || SITES.some(s => hostOf(s.url) === hostOf(url));
