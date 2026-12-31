import assert from 'node:assert/strict';
import test from 'node:test';
import {accountEmailStep, needsAccountEmail, requestPhoneCode, usLoginPhone, verifyPhoneLogin} from './phoneAccess.js';

const phone = '+18605550123';
const user = { id: 'original', email_confirmed_at: 'today' };

test('phone access recognizes equivalent US numbers and rejects invalid input', () => {
  for (const number of ['(860) 555-0123', '18605550123', phone]) assert.equal(usLoginPhone(number), phone);
  for (const number of ['', '+44 20 1234 5678', '8605550123 ext']) assert.equal(usLoginPhone(number), '');
});

test('phone sign-in never creates an account and only registration carries the booking', async () => {
  const auth = {signInWithOtp: args => args};
  const booking = {pending_booking_id:'hold'};
  assert.deepEqual(await requestPhoneCode(auth, 'signin', phone, null, booking), {phone, options:{shouldCreateUser:false}});
  assert.deepEqual(await requestPhoneCode(auth, 'signup', phone, null, booking), {phone, options:{shouldCreateUser:true, data:booking}});
});

test('enrollment updates the signed-in email owner and checks the confirmed identity', async () => {
  const auth = {
    getUser: async () => ({data:{user}}),
    updateUser: args => args,
    verifyOtp: async args => {
      assert.deepEqual(args, {phone, token:'123456', type:'phone_change'});
      return {data:{user:{...user, phone, phone_confirmed_at:'today'}}};
    },
  };
  await assert.rejects(requestPhoneCode(auth,'enroll',phone,'different'));
  assert.deepEqual(await requestPhoneCode(auth,'enroll',phone,user.id), {phone});
  assert.equal((await verifyPhoneLogin(auth,'enroll',phone,'123456',user.id)).id, user.id);
  await assert.rejects(verifyPhoneLogin(auth,'enroll',phone,'123456','different'));
});

test('an ordinary phone login requires a successful SMS verification for the requested number', async () => {
  const auth = {verifyOtp: async ({type}) => {
    assert.equal(type,'sms');
    return {data:{user:{...user,phone,phone_confirmed_at:'today'}}};
  }};
  assert.equal((await verifyPhoneLogin(auth,'signin',phone,'123456')).id,user.id);
  await assert.rejects(verifyPhoneLogin(auth,'signin','+18605550124','123456'));
});

const phoneOnly = {id:'renter', phone, phone_confirmed_at:'today'};
const email = 'renter@example.com';

test('phone accounts need a confirmed email even on a returning session', () => {
  assert.equal(needsAccountEmail(null), false);
  assert.equal(needsAccountEmail(user), false);
  assert.equal(needsAccountEmail(phoneOnly), true);
  assert.equal(needsAccountEmail({...phoneOnly, email}), true);
  assert.equal(needsAccountEmail({...phoneOnly, email, email_confirmed_at:'today'}), false);
});

test('email verification adds an address to the signed-in phone account', async () => {
  const calls = [];
  const auth = {
    getUser: async () => ({data:{user:phoneOnly}}),
    updateUser: async args => { calls.push(args); return {data:{user:phoneOnly}}; },
    verifyOtp: async args => {
      calls.push(args);
      return {data:{user:{...phoneOnly, email, email_confirmed_at:'today'}}};
    },
  };
  await accountEmailStep(auth, phoneOnly.id, ' Renter@example.com ');
  await accountEmailStep(auth, phoneOnly.id, email, '01234567');
  assert.deepEqual(calls, [{email}, {email, token:'01234567', type:'email_change'}]);
});

test('changed account, stale destination, invalid code and mismatched confirmations are rejected', async () => {
  const auth = {getUser: async () => ({data:{user:{...phoneOnly,new_email:email}}})};
  await assert.rejects(accountEmailStep(auth, 'other', email), /session changed/);
  await assert.rejects(accountEmailStep(auth, phoneOnly.id, 'other@example.com','11111111'), /address changed/);
  auth.updateUser = async () => ({error:{code:'email_exists'}});
  await assert.rejects(accountEmailStep(auth, phoneOnly.id, email), /email sign-in/);
  auth.verifyOtp = async () => ({error:{code:'otp_expired'}});
  await assert.rejects(accountEmailStep(auth, phoneOnly.id, email,'11111111'), /8 digits/);
  for (const patch of [{id:'other'},{email:'other@example.com'},{email_confirmed_at:null}]) {
    auth.verifyOtp = async () => ({data:{user:{...phoneOnly,email,email_confirmed_at:'today',...patch}}});
    await assert.rejects(accountEmailStep(auth, phoneOnly.id, email,'11111111'), /confirm this email/);
  }
});
