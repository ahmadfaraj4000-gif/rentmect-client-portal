import assert from 'node:assert/strict';
import test from 'node:test';
import {requestPhoneCode, usLoginPhone, verifyPhoneLogin} from './phoneAccess.js';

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
