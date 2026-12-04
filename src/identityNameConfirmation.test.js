import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('./final-overrides.css', import.meta.url), 'utf8');

test('Stripe Identity requires an explicit legal-name confirmation first', () => {
  assert.match(source, /setIdentityNameConfirmationOpen\(true\)/);
  assert.match(source, /function IdentityNameConfirmationModal/);
  assert.match(source, /Middle name or initial matters/);
  assert.match(source, /I checked my government ID/);
  assert.match(source, /disabled=\{!confirmed \|\| continuing\}/);
  assert.match(source, /callStripeIdentity\('create_identity_verification', true\)/);
});

test('the confirmation displays the saved name and birthday and offers an editor for each', () => {
  assert.match(source, /function editDetailsBeforeIdentity/);
  assert.match(source, /onEdit\('full_name'\)/);
  assert.match(source, /onEdit\('date_of_birth'\)/);
  assert.match(source, /birthday=\{identityProfile\?\.date_of_birth\}/);
  assert.match(source, /Confirm details & verify ID/);
  assert.match(styles, /\.identity-name-confirmation-modal/);
  assert.match(styles, /\.identity-name-confirm-checkbox/);
});
