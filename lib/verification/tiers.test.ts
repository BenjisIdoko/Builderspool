import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLimit, earnedTier, isInWindow, isSellable, limitsForTier, mayBePaid, needsTier0Mark, usageLevel, type TierFacts } from './tiers';

const none: TierFacts = {
  emailVerified: false,
  hasPhone: false,
  hasBank: false,
  bankNameMismatch: false,
  identityVerified: false,
  kycApproved: false,
};
const tier0: TierFacts = { ...none, emailVerified: true, hasPhone: true, hasBank: true };

const settings = {
  'tiers.limit.0.monthly': 1000000,
  'tiers.limit.0.single': 500000,
  'tiers.limit.1.monthly': 10000000,
  'tiers.limit.1.single': 5000000,
  'tiers.limit.2.monthly': 100000000,
  'tiers.limit.2.single': 30000000,
};
const noOverride = { monthly: null, single: null };

test('checkLimit allows an order that lands exactly on the monthly limit', () => {
  const r = checkLimit({ limits: { monthly: 1000000, single: null }, acceptedLast30Days: 500000, thisOrder: 500000 });
  assert.equal(r.ok, true);
});

test('checkLimit refuses one naira over and reports the amount left', () => {
  const r = checkLimit({ limits: { monthly: 1000000, single: null }, acceptedLast30Days: 500000, thisOrder: 500001 });
  assert.deepEqual(r, { ok: false, reason: 'MONTHLY', limit: 1000000, remaining: 500000 });
});

test('checkLimit refuses a single order above the single cap before checking the month', () => {
  const r = checkLimit({ limits: { monthly: 1000000, single: 500000 }, acceptedLast30Days: 0, thisOrder: 500001 });
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, 'SINGLE');
});

test('checkLimit with null limits always allows', () => {
  const r = checkLimit({ limits: noOverride, acceptedLast30Days: 999999999, thisOrder: 999999999 });
  assert.deepEqual(r, { ok: true, remainingMonthly: null });
});

test('earnedTier gives 2 to an approved seller even with no other facts', () => {
  assert.equal(earnedTier({ ...none, kycApproved: true }), 2);
});

test('earnedTier gives 0 to a seller with a bank-name mismatch and 0 when email is unverified', () => {
  assert.equal(earnedTier({ ...tier0, bankNameMismatch: true, identityVerified: true }), 0);
  assert.equal(earnedTier({ ...tier0, emailVerified: false, identityVerified: true }), 0);
});

test('earnedTier gives 1 only when tier 0 is complete and identity verified', () => {
  assert.equal(earnedTier({ ...tier0, identityVerified: true }), 1);
  assert.equal(earnedTier({ ...none, identityVerified: true }), 0);
  assert.equal(earnedTier(tier0), 0);
});

test('limitsForTier reads settings for tiers 0-2, leaves tier 3 open, and lets a non-null override win', () => {
  assert.deepEqual(limitsForTier(0, settings, noOverride), { monthly: 1000000, single: 500000 });
  assert.deepEqual(limitsForTier(2, settings, noOverride), { monthly: 100000000, single: 30000000 });
  assert.deepEqual(limitsForTier(3, settings, noOverride), { monthly: null, single: null });
  assert.deepEqual(limitsForTier(3, settings, { monthly: 250000000, single: null }), { monthly: 250000000, single: null });
  assert.deepEqual(limitsForTier(1, settings, { monthly: 20000000, single: null }), { monthly: 20000000, single: 5000000 });
});

test('usageLevel is OK at 79%, WARN at 80% and 99%, FULL at 100%, and OK with no limit', () => {
  assert.equal(usageLevel(790, 1000, 80), 'OK');
  assert.equal(usageLevel(800, 1000, 80), 'WARN');
  assert.equal(usageLevel(990, 1000, 80), 'WARN');
  assert.equal(usageLevel(1000, 1000, 80), 'FULL');
  assert.equal(usageLevel(5, null, 80), 'OK');
});

test('a 30-day window excludes an order accepted 30 days and one second ago', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  assert.equal(isInWindow(new Date('2026-12-01T12:00:01Z'), now), true);
  assert.equal(isInWindow(new Date('2026-12-01T11:59:59Z'), now), false);
});

const t0Done = new Date('2026-12-01T00:00:00Z');
const active = { disabledAt: null, kycStatus: 'NOT_SUBMITTED', suspendedAt: null, tier0CompletedAt: t0Done };

test('isSellable with tiers on lets a seller with tier 0 complete sell even without KYC approval', () => {
  assert.equal(isSellable(active, true), true);
  assert.equal(isSellable({ ...active, tier0CompletedAt: null }, true), false);
});

test('isSellable with tiers off keeps the old rule: only KYC-approved sellers sell', () => {
  assert.equal(isSellable(active, false), false);
  assert.equal(isSellable({ ...active, kycStatus: 'APPROVED' }, false), true);
});

test('isSellable refuses a suspended, SUSPENDED-status or disabled seller whatever their tier', () => {
  const approved = { ...active, kycStatus: 'APPROVED' };
  for (const on of [true, false]) {
    assert.equal(isSellable({ ...approved, suspendedAt: new Date() }, on), false);
    assert.equal(isSellable({ ...approved, kycStatus: 'SUSPENDED' }, on), false);
    assert.equal(isSellable({ ...approved, disabledAt: new Date() }, on), false);
  }
});

test('isSellable with tiers on keeps an approved seller selling even if they have no tier 0 mark', () => {
  assert.equal(isSellable({ ...active, kycStatus: 'APPROVED', tier0CompletedAt: null }, true), true);
});

test('mayBePaid needs Tier 1 or an approved KYC, whether tiers are on or off', () => {
  assert.equal(mayBePaid({ tier: 0, kycApproved: false }), false);
  assert.equal(mayBePaid({ tier: 1, kycApproved: false }), true);
  assert.equal(mayBePaid({ tier: 0, kycApproved: true }), true);
});

test('needsTier0Mark is true when an admin sets Tier 1 or higher on a seller with no mark', () => {
  assert.equal(needsTier0Mark(0, null), false);
  assert.equal(needsTier0Mark(3, null), true);
  assert.equal(needsTier0Mark(3, t0Done), false);
});
