import { readBack } from '../extension/details/questions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../extension/understanding/parse.js';
import { parseChoice } from '../extension/understanding/clean.js';
import { matchFields } from '../extension/details/field-matching.js';
import { forbidden } from '../extension/details/schema.js';
import { knownSite, trusted } from '../extension/data/sites.js';
import * as vault from '../extension/vault/store.js';
import * as cryptoBox from '../extension/vault/crypto.js';

const cases = [
  ['Take me to website: passport seva', { intent: 'site', name: 'passport seva' }],
  ['Can you take me to the page that does tax filing?', { intent: 'find_page', topic: 'tax filing' }],
  ["What's on this page?", { intent: 'summarise' }],
  ['fill out using account details of HDFC', { intent: 'fill', type: 'bank', name: 'HDFC' }],
  ['fill this form using my SBI bank account', { intent: 'fill', type: 'bank', name: 'SBI' }],
  ['fill in my personal details', { intent: 'fill', type: 'personal' }],
  ['search YouTube for old Hindi songs', { intent: 'youtube', query: 'old Hindi songs' }],
  ['play the second video', { intent: 'video', n: 2 }],
  ['click number three', { intent: 'click_number', n: 3 }],
  ['click on Apply Now', { intent: 'click_text', text: 'Apply Now' }],
  ['please scroll down', { intent: 'scroll', dir: 'down' }],
  ['type Pune into the city field', { intent: 'type', text: 'Pune', field: 'city' }],
  ['go back', { intent: 'back' }],
  ['stop', { intent: 'stop' }],
  ['the weather is nice', { intent: 'unknown' }],
];
for (const [said, want] of cases) test(`understands "${said}"`, () => {
  const got = parse(said);
  for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, JSON.stringify(got));
});

test('choices', () => {
  assert.equal(parseChoice('the second one'), 2);
  assert.equal(parseChoice('number 3'), 3);
  assert.equal(parseChoice('to'), 2);
  assert.equal(parseChoice('scroll down'), null);
});

test('secrets are never filled, PIN code is', () => {
  for (const label of ['OTP', 'CVV', 'UPI PIN', 'Enter your PIN', 'Password', 'Enter captcha']) assert.ok(forbidden({ label }), label);
  assert.ok(!forbidden({ label: 'PIN code' }));
  assert.ok(!forbidden({ label: 'PAN number' }));
});

test('field matching', () => {
  const f = (id, label) => ({ id, label, inputType: 'text' });
  const bank = matchFields('bank', [f(1, 'Account holder name'), f(2, 'Account Number'), f(3, 'IFSC Code'), f(4, 'OTP')]);
  assert.deepEqual(bank.map(m => m.key), ['holder', 'account', 'ifsc']);
  const me = matchFields('personal', [f(1, 'Full Name'), f(2, 'Email Address'), f(3, 'PIN Code'), f(4, "Father's name"), f(5, 'State')]);
  assert.deepEqual(me.map(m => m.key), ['fullName', 'email', 'pincode', 'state']);
});

test('sites', () => {
  assert.equal(knownSite('the HDFC bank website').url, 'https://www.hdfc.bank.in/');
  assert.ok(trusted('https://onlinesbi.sbi.bank.in/x'));
  assert.ok(!trusted('https://hdfc-bank-in.example.com/'));
  assert.ok(!trusted('https://incometax.gov.in.example.com/'));
});

test('vault encrypts, and only the right key opens it', async () => {
  const salt = cryptoBox.randomBytes(16);
  const dataKey = await cryptoBox.newDataKey();
  const sealed = await cryptoBox.encryptJson(dataKey, [{ name: 'HDFC', data: { account: '50100123456789' } }]);
  assert.ok(!JSON.stringify(sealed).includes('50100123456789'));
  const wrapped = await cryptoBox.wrap(await cryptoBox.passphraseKey('correct horse battery', salt), dataKey);
  const back = await cryptoBox.unwrap(await cryptoBox.passphraseKey('correct horse battery', salt), wrapped);
  assert.equal((await cryptoBox.decryptJson(back, sealed))[0].name, 'HDFC');
  await assert.rejects(cryptoBox.unwrap(await cryptoBox.passphraseKey('wrong passphrase', salt), wrapped));
  assert.ok(!vault.siteAllowed({ sites: ['hdfc.bank.in'] }, 'evilhdfc.bank.in.example.com'));
});

// Sentences from real use.
import { fromUser } from '../extension/voice/echo.js';
import { redact } from '../extension/ui/redact.js';
import { asEmail } from '../extension/details/login-fields.js';
import { forField } from '../extension/details/field-matching.js';
const reported = [
  ['Pinterest go and search for oranges', { intent: 'search_here', site: 'pinterest', query: 'oranges' }],
  ['No this is not what I meant what I meant is in Pinterest go and search for oranges', { intent: 'search_here', site: 'pinterest', query: 'oranges' }],
  ['Search for Spanish songs', { intent: 'search_here', site: '', query: 'Spanish songs' }],
  ['search the web for oranges', { intent: 'search', query: 'oranges' }],
  ['Tell me the summary of this page', { intent: 'summarise' }],
  ['Actually take me to the tax filling website', { intent: 'site', name: 'tax filing' }],
  ['Find the web page for tax filling', { intent: 'find_page', topic: 'tax filing' }],
  ['find the webpage for tax file', { intent: 'find_page', topic: 'tax file' }],
  ['Say help to hear examples find the webpage for tax file', { intent: 'find_page', topic: 'tax file' }],
  ['Find Pinterest search bar', { intent: 'focus_search' }],
  ['Ender email as Google gmail.com and password as gogo123456789', { intent: 'credentials' }],
  ['Enter email as Google gmail.com and password as gogo123456789', { intent: 'credentials', email: 'Google gmail.com', password: 'gogo123456789' }],
  ['stop listening', { intent: 'sleep' }], ['start listening', { intent: 'wake' }], ['stop the video', { intent: 'media', action: 'pause' }],
  ['no', { intent: 'no' }],
];
for (const [said, want] of reported) test(`reported: "${said}"`, () => {
  const got = parse(said);
  for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, JSON.stringify(got));
});

test('does not obey its own voice', () => {
  const sorry = ['Sorry, I did not understand. Say "help" to hear examples.'];
  for (const echo of ['sorry I did not understand say help to hear examples', 'say help to hear examples', 'help'])
    assert.equal(fromUser(echo, sorry, true), null, echo);
  assert.equal(fromUser('say help to hear examples', sorry, false), null);
  assert.equal(fromUser('say help to hear examples go back', sorry, true), 'go back');
  assert.equal(fromUser('confirm payment', ['Say "confirm payment" to press it, or cancel.'], true), null);
});

test('lets the user interrupt', () => {
  const list = ['Top results. 1: Top 100 Spanish songs, at youtube.com. 2: Apple Music. Say a number, or cancel.'];
  assert.equal(fromUser('number one', list, true), 'number one');
  assert.equal(fromUser('stop', list, true), 'stop');
  assert.equal(fromUser('scroll down', list, true), 'scroll down');
  assert.equal(fromUser('Verba open pinterest', list, true), 'open pinterest');
  assert.equal(fromUser('yes', ['Say yes or no.'], false), 'yes');
});

test('passwords, emails and dates', () => {
  assert.ok(!redact('enter email as a@b.com and password as gogo123').includes('gogo123'));
  assert.equal(asEmail('Google gmail.com'), 'google@gmail.com');
  assert.equal(forField('05/09/1951', 'date'), '1951-09-05');
  assert.equal(forField('05/09/1951', 'text'), '05/09/1951');
  const got = matchFields('personal', ['Aadhaar Number', 'Passport No', 'Voter ID', 'Driving Licence Number', 'Date of expiry'].map((label, id) => ({ id, label, inputType: 'text' })));
  assert.deepEqual(got.map(m => m.key), ['aadhaar', 'passport', 'voterId', 'licence', 'passportExpiry']);
});

import { loginItems } from '../extension/details/login-fields.js';
test('log in values go in the right boxes', () => {
  const data = { username: 'asha_r', email: 'asha@example.com', password: 'pw' };
  const f = (id, label, inputType = 'text') => ({ id, label, name: '', inputType });
  const values = (fields, d = data) => loginItems(fields, d).map(i => i.value);
  assert.deepEqual(values([f(1, 'Username'), f(2, 'Password', 'password')]), ['asha_r', 'pw']);
  assert.deepEqual(values([f(1, 'Email', 'email'), f(2, 'Password', 'password')]), ['asha@example.com', 'pw']);
  assert.deepEqual(values([f(1, 'Email or username')]), ['asha@example.com']);
  assert.deepEqual(values([f(1, 'User ID')], { email: 'a@b.com', password: 'pw' }), ['a@b.com']);
  assert.deepEqual(values([f(1, 'Search'), f(2, 'OTP')]), []);
});

test('close the pop-up', () => { assert.equal(parse('close the popup').intent, 'close_popup'); assert.equal(parse('close this tab').intent, 'close_tab'); });

import * as voice from '../extension/vault/voice-unlock.js';
test('spoken unlock opens name and address only, and blocks after three wrong tries', async () => {
  const disk = {};
  globalThis.chrome = { storage: { local: { get: async k => structuredClone({ [k]: disk[k] }), set: async o => { Object.assign(disk, structuredClone(o)); } } } };
  const session = await vault.create('main passphrase');
  await vault.update(session, [{ type: 'personal', name: 'Me', data: { fullName: 'Asha Rao', aadhaar: '999988887777' }, sites: [] },
    { type: 'bank', name: 'HDFC', data: { account: '501001' }, sites: [] }]);
  await assert.rejects(voice.enrol(session, 'too short'));
  await voice.enrol(session, 'green mango river five');
  const got = await voice.unlock('Green Mango river 5.');
  assert.equal(got.limited, true);
  assert.deepEqual(got.entries.map(e => e.data), [{ fullName: 'Asha Rao' }]);
  await vault.update(session, [{ type: 'personal', name: 'Me', data: { fullName: 'Asha R' }, sites: [] }]);
  assert.equal((await voice.unlock('green mango river five')).entries[0].data.fullName, 'Asha R');
  for (let i = 0; i < 3; i++) assert.equal(await voice.unlock('one wrong set of words'), null);
  assert.equal(await voice.state(), 'blocked');
  assert.equal(await voice.unlock('green mango river five'), null);
  await vault.unlock('main passphrase');
  assert.equal(await voice.state(), 'on');
});

// Sentences from the first A to D test.
import { interrupts } from '../extension/voice/echo.js';
import { sentences, instructions } from '../extension/understanding/summary.js';
test('phrasings reported after the first test', () => {
  const want = {
    'close the pop-up': 'close_popup', 'close number 5': 'close_popup', 'close youtube': 'close_named', 'close video': 'back', 'skip ad': 'skip_ad',
    'full screen': 'media', 'minimize the window': 'window', 'find website hindustan times': 'site', 'find the sbi website': 'site',
    'find tax filing page': 'find_page', 'find page 2': 'page_number', 'set up offline speech': 'setup_speech', 'nice memory': 'thanks',
    'are you there': 'hello', 'scroll the chat up': 'chat_scroll', 'scroll up': 'scroll', 'forget youtube': 'forget', 'read the instructions': 'instructions',
    'find the search bar': 'focus_search', 'stop video': 'media', 'close this tab': 'close_tab',
  };
  for (const [said, intent] of Object.entries(want)) assert.equal(parse(said).intent, intent, said);
  assert.equal(parseChoice('van'), 1);
});
test('stop is heard over VERBA', () => {
  const said = ['Say a number, or say stop.', 'You can say scroll down.'];
  assert.ok(interrupts('you can stop', said));
  assert.ok(!interrupts('or say stop', said));
  assert.equal(fromUser('you can stop', said, true), 'stop');
});
test('instructions are picked out of a document', () => {
  const list = sentences('This form is for new applicants only. You must attach a copy of your address proof. The office is in Pune city centre.');
  assert.deepEqual(instructions(list), ['You must attach a copy of your address proof.']);
});

import { accept, maySend } from '../extension/understanding/guard.js';
import { matching } from '../extension/skills/tabs-by-name.js';
test('asking for more options and closing any website', () => {
  for (const said of ['more options', 'none of these', 'show me the rest', 'next']) assert.equal(parse(said).intent, 'more_options', said);
  assert.equal(parse('close hindustan times').intent, 'close_named');
  assert.equal(parse('close this tab').intent, 'close_tab');
  assert.equal(parse('close the video').intent, 'back');
  assert.equal(parse('close the pop-up').intent, 'close_popup');
  const tabs = [{ url: 'https://www.hindustantimes.com/x', title: 'News' }, { url: 'https://example.org', title: 'Water bills' }];
  assert.equal(matching(tabs, 'Hindustan Times')[0], tabs[0]);
  assert.equal(matching(tabs, 'water bills')[0], tabs[1]);
});
test('the model cannot confirm, invent or receive secrets', () => {
  assert.equal(accept('take me to the website irctc', 'i want to book on irctc').intent, 'site');
  assert.equal(accept('take me to the website evil bank', 'open my bank'), null);
  for (const bad of ['yes', 'confirm payment', 'approve this site', 'none']) assert.equal(accept(bad, bad), null, bad);
  assert.ok(!maySend('my password is gogo'));
  assert.ok(!maySend('account 50100123456789'));
});

// From the second round of testing (27 December).
import { chooseFrom } from '../extension/understanding/clean.js';
import { chatReply } from '../extension/understanding/guard.js';
import { endsInStop } from '../extension/voice/echo.js';
test('noisy choices are still understood', () => {
  const labels = ['Chris and friends - Christmas Story', 'Humpty Dumpty Grocery Store', 'Kids Make Healthy Ice Cream'];
  for (const [said, i] of [['Life Christ and friends option three', 2], ['Speaking slower option one', 0], ['Here it is one like open one one', 0], ['Uh open one', 0], ['number two', 1], ['humpty dumpty', 1]])
    assert.equal(chooseFrom(said, labels), i, said);
  assert.equal(chooseFrom('something slower', labels), null);
});
test('the model may not act on noise', () => {
  for (const [command, said] of [['speak slower', 'Something slower'], ['stop listening', 'Uh it'], ['new tab', 'Open'], ['scroll down', 'Number 24'],
    ['search for Past year', 'Past year'], ['speak slower', "We're no close"]]) assert.ok(!maySend(said) || accept(command, said) === null, `${command} <- ${said}`);
  assert.equal(chatReply('That is kind of you.'), 'That is kind of you.');
  assert.equal(chatReply('I have paid the bill.'), null);
});
test('tabs, numbers, drop-downs, saved details and stop', () => {
  assert.deepEqual(parse('Uh switch to tab two'), { intent: 'tab_number', n: 2 });
  assert.equal(parse('Switch tabs').intent, 'tab_step');
  assert.deepEqual(parse('Number 24'), { intent: 'click_number', n: 24 });
  assert.equal(parse('24').intent, 'click_number');
  assert.deepEqual(parse('Scroll scroll up chat'), { intent: 'chat_scroll', dir: 'up' });
  assert.equal(parse('se saved details of gogo to fill the form').intent, 'fill');
  assert.ok(endsInStop('Interest stop'));
  assert.ok(!endsInStop('search for the nearest bus stop'));
  assert.equal(readBack('26 September 2005'), '26 September 2005');
  assert.equal(readBack('05/09/1951'), '5 september 1951');
});

// P3: page scanning, field matching and filling.
import { spokenValue } from '../extension/details/questions.js';
const keyFor = (label, extra = {}) => matchFields('personal', [{ id: 1, label, inputType: 'text', ...extra }])[0]?.key;
test('saved details never go into boxes about somebody or something else', () => {
  for (const label of ['Name of father', 'Name of nominee', 'Nominee mobile number', 'Spouse date of birth', "Mother's first name",
    'IP address', 'Company address', 'Name of the institution', 'PAN of deductor', 'State of birth', 'Emergency contact number'])
    assert.equal(keyFor(label), undefined, label);
  assert.equal(keyFor('Full name', { question: "Father's details" }), undefined, 'the group heading counts too');
  assert.equal(keyFor('Name', { name: 'fatherName' }), undefined, 'the box name counts too');
});
test('the person\'s own boxes still match', () => {
  const own = { 'Name': 'fullName', 'Name of applicant': 'fullName', 'Name as per PAN': 'fullName', 'Full name (as on Aadhaar)': 'fullName',
    'Date of birth as per Aadhaar': 'dob', 'PAN': 'pan', 'Mobile No.': 'phone', 'Residential Address Line 2': 'address', 'State': 'state' };
  for (const [label, key] of Object.entries(own)) assert.equal(keyFor(label), key, label);
});
test('one-time and security codes are secret under any common name', () => {
  for (const label of ['Verification code', 'Enter the 6-digit code', 'Security code', 'Card security code', 'Authentication code', 'Code sent to your mobile', 'Passphrase'])
    assert.ok(forbidden({ label }), label);
  assert.ok(forbidden({ label: 'Code', name: 'verificationCode' }));
  assert.ok(forbidden({ label: 'Code', placeholder: 'Enter OTP' }));
  for (const label of ['PIN code', 'Enter 6-digit PIN code', 'Postal code', 'IFSC code', 'Country code', 'Promo code', 'Social security number'])
    assert.ok(!forbidden({ label }), label);
});
test('spoken numbers become digits in a number box', () => {
  const q = { label: 'Age', type: 'number' };
  for (const [said, want] of [['twenty', '20'], ['sixty five', '65'], ['two lakh fifty thousand', '250000'], ['one hundred and five', '105'], ['1,200', '1200'], ['nine eight seven', '987'], ['42', '42']])
    assert.equal(spokenValue(said, q), want, said);
  assert.equal(spokenValue('not sure', q), null);
});
// Found on real websites, 27 December.
test('boxes met on real websites', () => {
  assert.equal(keyFor('name@example.com', { name: 'userEmail' }), 'email', 'demoqa: an example address is not a name');
  assert.equal(keyFor('What are the details?', { name: 'contact[textdetails]', inputType: 'textarea' }), undefined, 'gov.uk: "contact" alone is not a phone');
  assert.equal(keyFor('Contact number'), 'phone');
  assert.equal(keyFor('Telephone:'), 'phone');
  assert.equal(keyFor('Customer name:'), 'fullName');
});

test('commands brought over from the October version', () => {
  const is = (said, intent, more = {}) => { const c = parse(said); assert.equal(c.intent, intent, said); for (const k in more) assert.equal(c[k], more[k], said); };
  is('undo', 'undo'); is('undo that', 'undo'); is('undo the last fill', 'undo');
  is('tick the terms checkbox', 'tick', { name: 'terms', on: true }); is('uncheck newsletter', 'tick', { name: 'newsletter', on: false });
  is('clear the name field', 'clear_box', { name: 'name' }); is('empty the phone number box', 'clear_box', { name: 'phone number' });
  is('reset the form', 'reset_form'); is('clear the form', 'reset_form'); is('submit the form', 'submit_form');
  is('go to the email field', 'focus_box', { name: 'email' }); is('go to the search box', 'focus_search');
  is('print this page', 'print'); is('bookmark this page', 'bookmark'); is('reset zoom', 'zoom', { dir: 'reset' });
  is('find eligibility on this page', 'find_text', { text: 'eligibility' }); is('read the fees section', 'read_section', { name: 'fees' });
  is('upload my resume', 'upload', { name: 'resume' });
  // Older meanings stay.
  is('check my gmail for the code', 'mail_code'); is('read the sections', 'headings'); is('read the instructions', 'instructions'); is('go to the page that does tax filing', 'find_page');
});
