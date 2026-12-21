// Seller verification tiers: who has earned which level, and what each level may sell.
// Pure rules only (no database, no app imports) so they can be unit-tested.
export type Tier = 0 | 1 | 2 | 3;

export interface TierFacts {
  emailVerified: boolean;
  hasPhone: boolean;
  hasBank: boolean;
  bankNameMismatch: boolean;
  identityVerified: boolean;
  kycApproved: boolean;
}

export interface TierLimits {
  monthly: number | null; // null means no limit
  single: number | null;
}

export type LimitCheck =
  | { ok: true; remainingMonthly: number | null }
  | { ok: false; reason: 'SINGLE' | 'MONTHLY'; limit: number; remaining: number | null };

export const TIER_NAMES: Record<Tier, string> = { 0: 'Tier 0', 1: 'Tier 1', 2: 'Tier 2', 3: 'Tier 3' };

const DAY_MS = 24 * 60 * 60 * 1000;
export const WINDOW_DAYS = 30;

/** Email, phone and a bank account on file, with no bank-name mismatch. */
export function tier0Complete(f: TierFacts): boolean {
  return f.emailVerified && f.hasPhone && f.hasBank && !f.bankNameMismatch;
}

/** The tier a seller has earned on their own. Tier 3 is only ever granted by an admin. */
export function earnedTier(f: TierFacts): 0 | 1 | 2 {
  if (f.kycApproved) return 2;
  if (tier0Complete(f) && f.identityVerified) return 1;
  return 0;
}

type Settings = Record<string, string | number | boolean>;

function numberSetting(settings: Settings, key: string): number | null {
  const v = settings[key];
  return typeof v === 'number' ? v : null;
}

export function limitsForTier(tier: Tier, settings: Settings, override: TierLimits): TierLimits {
  const base: TierLimits =
    tier === 3
      ? { monthly: null, single: null }
      : { monthly: numberSetting(settings, `tiers.limit.${tier}.monthly`), single: numberSetting(settings, `tiers.limit.${tier}.single`) };
  return { monthly: override.monthly ?? base.monthly, single: override.single ?? base.single };
}

export function checkLimit(i: { limits: TierLimits; acceptedLast30Days: number; thisOrder: number }): LimitCheck {
  const { limits, acceptedLast30Days, thisOrder } = i;
  const remaining = limits.monthly === null ? null : Math.max(0, limits.monthly - acceptedLast30Days);
  if (limits.single !== null && thisOrder > limits.single) {
    return { ok: false, reason: 'SINGLE', limit: limits.single, remaining };
  }
  if (limits.monthly !== null && acceptedLast30Days + thisOrder > limits.monthly) {
    return { ok: false, reason: 'MONTHLY', limit: limits.monthly, remaining };
  }
  return { ok: true, remainingMonthly: remaining === null ? null : remaining - thisOrder };
}

export function usageLevel(used: number, monthly: number | null, warnPct: number): 'OK' | 'WARN' | 'FULL' {
  if (monthly === null || monthly <= 0) return 'OK';
  const pct = (used / monthly) * 100;
  if (pct >= 100) return 'FULL';
  return pct >= warnPct ? 'WARN' : 'OK';
}

/** True while an order accepted at `acceptedAt` still counts toward the rolling 30-day total. */
export function isInWindow(acceptedAt: Date, now: Date): boolean {
  return acceptedAt.getTime() > now.getTime() - WINDOW_DAYS * DAY_MS;
}

export interface SellableInput {
  disabledAt: Date | null;
  kycStatus: string;
  suspendedAt: Date | null;
  tier0CompletedAt: Date | null;
}

/**
 * May this seller sell? Suspended and disabled sellers never can. With tiers on, a seller
 * sells once email, phone and bank are on file; with tiers off, only a KYC-approved seller does.
 */
export function isSellable(s: SellableInput, tiersOn: boolean): boolean {
  if (s.disabledAt || s.suspendedAt || s.kycStatus === 'SUSPENDED') return false;
  if (s.kycStatus === 'APPROVED') return true; // approval already means tier 0 is done
  return tiersOn ? s.tier0CompletedAt !== null : false;
}

/** Money goes only to a seller who has Tier 1 (identity on file) or an approved KYC. Applies with tiers on or off. */
export function mayBePaid(s: { tier: number; kycApproved: boolean }): boolean {
  return s.tier >= 1 || s.kycApproved;
}

/** An admin setting Tier 1 or higher must also let the seller sell, so the tier 0 mark is set with it. */
export function needsTier0Mark(tier: number, tier0CompletedAt: Date | null): boolean {
  return tier >= 1 && tier0CompletedAt === null;
}
