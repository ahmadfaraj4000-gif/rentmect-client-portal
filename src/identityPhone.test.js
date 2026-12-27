import assert from 'node:assert/strict';
import test from 'node:test';
import { isDesktopIdentityDevice } from './identityPhone.js';

test('Stripe QR guidance is desktop-only and excludes phones and tablets', () => {
  const fine = () => ({ matches: true });
  assert.equal(isDesktopIdentityDevice({ userAgent: 'Chrome', platform: 'Win32' }, fine), true);
  for (const device of [
    { userAgent: 'Android', platform: 'Linux' },
    { userAgent: 'iPhone', platform: 'iPhone' },
    { userAgent: 'Safari', platform: 'MacIntel', maxTouchPoints: 5 },
    { userAgent: 'Chrome', platform: 'Linux', userAgentData: { mobile: true } },
  ]) assert.equal(isDesktopIdentityDevice(device, fine), false);
  assert.equal(isDesktopIdentityDevice({ userAgent: 'Chrome', platform: 'Win32' }, () => ({ matches: false })), false);
});

test('both checkout layouts open hosted Stripe Identity without requesting an SMS', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const source = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8');
  assert.equal(source.match(/onConfirm=\{confirmIdentityVerification\}/g)?.length, 2);
  assert.match(source, /desktopIdentity && requiresInput && !configurationRequired && <small>[^<]+QR code/);
  assert.doesNotMatch(source, /identityPhoneRequest|Text me a verification link/);
  const actions = source.slice(source.indexOf('function startIdentityVerification('), source.indexOf('function editDetailsBeforeIdentity('));
  for (const desktopIdentity of [true, false]) {
    const calls = [];
    const flow = runInNewContext(actions + '\n({startIdentityVerification, confirmIdentityVerification})', {
      desktopIdentity,
      setIdentityNameConfirmationOpen: open => calls.push(open),
      callStripeIdentity: (...args) => calls.push(args),
    });
    await flow.startIdentityVerification();
    assert.deepEqual(calls, [true]);
    await flow.confirmIdentityVerification();
    assert.deepEqual(calls, [true, false, ['create_identity_verification', true]]);
  }
});
