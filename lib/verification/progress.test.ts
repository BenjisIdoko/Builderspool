import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLevelNeeds } from './progress';
import type { TierFacts } from './tiers';

const none: TierFacts = { emailVerified: false, hasPhone: false, hasBank: false, bankNameMismatch: false, identityVerified: false, kycApproved: false };

test('nextLevelNeeds lists what is missing to start selling, in order', () => {
  const r = nextLevelNeeds(0, none);
  assert.equal(r?.goal, 'Start selling');
  assert.deepEqual(r?.missing, ['Confirm your email', 'Add your phone number', 'Add your bank account']);
});

test('nextLevelNeeds drops what is already done', () => {
  const r = nextLevelNeeds(0, { ...none, emailVerified: true, hasPhone: true });
  assert.deepEqual(r?.missing, ['Add your bank account']);
});

test('nextLevelNeeds asks for the NIN or BVN once tier 0 is complete', () => {
  const r = nextLevelNeeds(0, { ...none, emailVerified: true, hasPhone: true, hasBank: true });
  assert.equal(r?.goal, 'Reach Tier 1');
  assert.deepEqual(r?.missing, ['Add your NIN or BVN']);
});

test('nextLevelNeeds asks for business documents at tier 1 and nothing at tier 3', () => {
  assert.deepEqual(nextLevelNeeds(1, none)?.missing, ['Submit your business documents (CAC, Tax ID)']);
  assert.equal(nextLevelNeeds(3, none), null);
});
