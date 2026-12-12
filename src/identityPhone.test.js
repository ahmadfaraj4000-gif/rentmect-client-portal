import assert from 'node:assert/strict';
import test from 'node:test';
import { isDesktopIdentityDevice } from './identityPhone.js';

test('text handoff is available on desktop and never replaces phone or tablet checkout', () => {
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
