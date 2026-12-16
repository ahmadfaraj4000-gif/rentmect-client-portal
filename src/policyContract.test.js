import test from 'node:test';
import assert from 'node:assert/strict';
import { AGREEMENT_TEXT, AGREEMENT_VERSION } from './rentalAgreement.js';

test('current agreement requires explicit approval instead of automatic late charges', () => {
  assert.equal(AGREEMENT_VERSION, 'rentmect-master-v2026-12-01-extensions');
  assert.match(AGREEMENT_TEXT, /There is no automatic late-return fee or automatic additional rental-day charge/);
  assert.match(AGREEMENT_TEXT, /until Company confirms its physical return/);
  assert.match(AGREEMENT_TEXT, /manually assess a twenty-five dollar \(\$25\) late return fee/);
  assert.match(AGREEMENT_TEXT, /may also manually assess one \(1\) additional full rental day/);
  assert.match(AGREEMENT_TEXT, /not assessed or collected automatically/);
  assert.match(AGREEMENT_TEXT, /must be explicitly approved by Company/);
});

test('current agreement includes 250 miles per rental day', () => {
  assert.match(AGREEMENT_TEXT, /Two hundred fifty \(250\) miles per day are included/);
  assert.match(AGREEMENT_TEXT, /Mileage Included: 250 miles\/day/);
  assert.doesNotMatch(AGREEMENT_TEXT, /Two hundred \(200\) miles per day|Mileage Included: 200 miles\/day/);
});

test('toll terms state package limits, excess and the one-time fee', () => {
  for (const clause of ['Daily costs $9.99', 'Weekly costs $39.99', 'only for a seven-day rental', 'Whole rental costs $99.99', 'one-time $9.99 administrative fee per rental', 'only the uncovered portion', 'without another package overage fee']) {
    assert.ok(AGREEMENT_TEXT.includes(clause), clause)
  }
})

test('weekly credit requires exactly seven days, including in the booking review', async () => {
  const {allowance} = await import('./workspace/rental.js')
  assert.equal(allowance('weekly', 7), 3999)
  for (const days of [1, 6, 8, 10, 14]) assert.throws(() => allowance('weekly', days))
  assert.equal(allowance('daily', 10), 9990)
  assert.equal(allowance('rental', 10), 9999)
})
