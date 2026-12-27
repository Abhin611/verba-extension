// What can be saved, how forms tend to name it, and what is never stored or filled.
export const SCHEMA = {
  personal: {
    fullName: ['Full name', /\b(full ?name|applicant'?s? name|your name|^name)\b/],
    firstName: ['First name', /\b(first|given) ?name\b/],
    lastName: ['Last name', /\b(last ?name|surname|family ?name)\b/],
    dob: ['Date of birth (DD/MM/YYYY)', /\b(date of birth|birth ?date|dob|bday)\b/],
    email: ['Email', /\be-?mail\b/],
    phone: ['Mobile number', /\b(mobile|phone|contact) ?(number|no)?\b|\btel\b/],
    address: ['Address', /\b(address|street)\b/],
    city: ['City', /\b(city|town|district|address-level2)\b/],
    state: ['State', /\b(state|address-level1)\b/],
    pincode: ['PIN code', /\b(pin ?code|postal[- ]?code|zip)\b/],
    pan: ['PAN', /\bpan( ?(number|no|card))?\b/],
    aadhaar: ['Aadhaar number', /\b(aa?dh?aa?r|uidai?)\b/],
    passport: ['Passport number', /\bpassport ?(number|no\b|num)|^passport$/],
    passportExpiry: ['Passport expiry (DD/MM/YYYY)', /\bpassport.*(expiry|valid)|date of expiry/],
    voterId: ['Voter ID number', /\b(voter|epic ?(no|number))/],
    licence: ['Driving licence number', /\b(driving|driver'?s?) ?licen[cs]e(?!.*(expiry|valid))|\bdl ?(no\b|number)/],
    licenceExpiry: ['Licence expiry (DD/MM/YYYY)', /\blicen[cs]e.*(expiry|valid)/],
  },
  bank: {
    holder: ['Account holder name', /\b(account ?holder|beneficiary)('?s)?( ?name)?\b/],
    account: ['Account number', /\b(account|a\/c|acct) ?(number|no\b|num)/],
    ifsc: ['IFSC code', /\bifsc\b/],
    bankName: ['Bank name', /\bbank ?name\b/],
    branch: ['Branch', /\bbranch\b/],
  },
};

// Secrets VERBA never stores or fills. "PIN code" (postal) is allowed.
const FORBIDDEN = /\b(otp|one[- ]?time|cvv|cvc|csc|captcha|password|passcode|mpin|(atm|upi|transaction|card|login) ?pin)\b|\bpin\b(?![- ]?code)/;

export const norm = s => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[_*]+/g, ' ').replace(/\s+/g, ' ').trim();

export const forbidden = f => f.inputType === 'password' || [f.label, f.name, f.autocomplete].some(s => FORBIDDEN.test(norm(s)));
