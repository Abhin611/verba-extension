// One-time codes, dates and times. Run: node --test tests/codes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { codeFrom, isCodeBox, codeBoxes, codeIn, moneyIn, newestCode } from '../extension/details/codes.js';
import { questions, spokenValue, readBack } from '../extension/details/questions.js';
import { parse } from '../extension/understanding/parse.js';
import { maySend } from '../extension/understanding/guard.js';

test('spoken digits become a code', () => {
  for (const [said, want] of [['4 8 2 9 1 3', '482913'], ['482913', '482913'], ['four eight two nine one three', '482913'], ['four four two nine one one', '442911'],
    ['double four two nine triple one', '4429111'], ['forty eight twenty nine thirteen', '482913'], ['48 29 13', '482913'], ['482-913.', '482913'], ['four to for one', '4241'], ['oh one zero two', '0102']])
    assert.equal(codeFrom(said), want, said);
  for (const said of ['yes', 'call me at four', '12', 'one two three', '123456789', 'to for', '']) assert.equal(codeFrom(said), null, said);
});
test('one-time code boxes are recognised, and other secrets never are', () => {
  for (const label of ['OTP', 'Enter OTP', 'Mobile OTP', 'One Time Password', 'One-time PIN', 'Verification code', 'Enter the 6-digit code', 'Code sent to your mobile'])
    assert.ok(isCodeBox({ label, inputType: 'text' }), label);
  assert.ok(isCodeBox({ label: 'Enter OTP', inputType: 'password' }), 'sites often hide the digits');
  assert.ok(isCodeBox({ label: '', name: 'txtOTP', inputType: 'tel' }));
  assert.ok(isCodeBox({ label: 'Code', autocomplete: 'one-time-code', inputType: 'text' }));
  for (const label of ['UPI PIN', 'Enter UPI PIN', 'MPIN', 'ATM PIN', 'PIN', 'CVV', 'Security code', 'Card verification code', 'Password', 'OTP or password', 'CAPTCHA', 'Verification code shown in the image',
    'PIN code', 'Promo code', 'IFSC code', 'Mobile number to receive OTP'])
    assert.ok(!isCodeBox({ label, inputType: 'text' }), label);
  assert.ok(!isCodeBox({ label: 'Verification code', name: 'cvv', inputType: 'text' }), 'one sign of a card secret is enough to refuse');
});
const one = (id, around, extra) => ({ id, label: '', inputType: 'tel', max: 1, frame: 0, around, ...extra });
test('a code split over several small boxes is one question', () => {
  const six = [1, 2, 3, 4, 5, 6].map(i => one(`0:${i}`, 'Enter the OTP sent to your phone'));
  assert.deepEqual(codeBoxes([{ id: '0:9', label: 'Name', inputType: 'text', max: -1 }, ...six]).ids, six.map(f => f.id));
  const asked = questions(six);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].kind, 'code');
  assert.equal(codeBoxes([1, 2, 3, 4, 5, 6].map(i => one(`0:${i}`, 'Enter UPI PIN'))), null, 'a UPI PIN is never taken');
  assert.equal(codeBoxes([1, 2, 3, 4].map(i => one(`0:${i}`, 'Enter your details'))), null, 'nothing says it is a one-time code');
  assert.equal(questions([{ id: 1, label: 'UPI PIN', inputType: 'password' }])[0].kind, 'secret');
  assert.equal(questions([{ id: 1, label: 'OTP', inputType: 'text' }])[0].kind, 'code');
});
test('the code is found in a message, not other numbers', () => {
  for (const [text, want] of [['Your OTP is 482913. Do not share it.', '482913'], ['482913 is your verification code', '482913'], ['G-482913 is your Google verification code', '482913'],
    ['OTP for payment of Rs 5000 to RAVI is 771204. Valid till 10:45.', '771204'], ['Use code 123 456 to sign in', '123456'], ['Card ending 1234: your one-time password is 90817', '90817'],
    ['INR 2500 at SHOP. OTP: 4455', '4455']])
    assert.equal(codeIn(text), want, text);
  for (const text of ['Meeting at 1030 in room 2204', 'Your order 482913 has shipped', 'OTP was not requested', 'Never share your OTP. Pay Rs 5000 today']) assert.equal(codeIn(text), null, text);
  assert.equal(moneyIn('Paying ₹1,500.00 to Ravi'), '₹1,500.00');
  assert.equal(moneyIn('Sign in to your account'), null);
});
test('only the newest recent code is used, and a stranger is pointed out', () => {
  const old = { from: 'Bank', text: 'Your OTP is 111111', when: 'Dec 3' }, now = { from: 'Example Bank', text: 'Your OTP for example.com is 482913', when: '10:42 AM' };
  assert.equal(newestCode([old], 'example.com'), null);
  assert.deepEqual(newestCode([old, now, { ...now, text: 'Your OTP is 222222' }], 'www.example.com'), { code: '482913', from: 'Example Bank', known: true });
  assert.equal(newestCode([now], 'other.in').known, false);
  assert.equal(newestCode([{ ...now, text: 'Your OTP is 482911' }], '127.0.0.1').known, false, 'a bare number is not a name');
});
test('ways of giving a code', () => {
  for (const said of ['the code is 4 8 2 9 1 3', 'OTP is 482913', 'enter the OTP 482913', 'type 482913 into verification code', 'enter one time password 482913', 'my OTP is four four two nine one one'])
    assert.equal(parse(said).intent, 'code', said);
  assert.equal(codeFrom(parse('my OTP is four four two nine one one').said), '442911', 'repeated digits are kept');
  assert.deepEqual(parse('enter the code'), { intent: 'code', said: '' });
  for (const [said, from] of [['get the code from Gmail', 'gmail'], ['read the OTP from my email', 'gmail'], ['check my Gmail for the code', 'gmail'], ['get the code from my messages', 'messages'], ['read the code from the notification', '']])
    assert.deepEqual(parse(said), { intent: 'mail_code', from }, said);
  assert.equal(parse('type 689506 into pin code').intent, 'type');
  assert.equal(parse('type SAVE10 into promo code').intent, 'type');
  assert.equal(parse('open Gmail').intent, 'site');
  assert.ok(!maySend('the code is four eight two nine'), 'codes never go to the model');
});
test('dates in ordinary text boxes, and times', () => {
  const [day] = questions([{ id: 1, label: 'Date of Birth', inputType: 'text' }]), [time] = questions([{ id: 1, label: 'Appointment', inputType: 'time' }]);
  assert.equal(spokenValue('5 September 1951', day), '05/09/1951');
  assert.equal(spokenValue('hello', day), null);
  assert.equal(questions([{ id: 1, label: 'Joined on', inputType: 'text', dated: true }])[0].type, 'day');
  for (const [said, want] of [['3 30 pm', '15:30'], ['3:30 p.m.', '15:30'], ['half past three pm', '15:30'], ['quarter to five in the evening', '16:45'], ['ten fifteen am', '10:15'], ['twelve am', '00:00'], ['12 noon', '12:00'], ['3 o\'clock in the afternoon', '15:00'], ['15:30', '15:30']])
    assert.equal(spokenValue(said, time), want, said);
  for (const said of ['3 30', 'soon', '25:00', '3 75 pm']) assert.equal(spokenValue(said, time), null, said);
  assert.equal(readBack('15:30'), '3:30 PM');
});
