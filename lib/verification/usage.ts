import { AllocationStatus, DirectStatus, SheetAwardStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { formatNaira } from '@/lib/format';
import { tiersEnabled } from './access';
import { checkLimit, limitsForTier, usageLevel, WINDOW_DAYS, type Tier, type TierLimits } from './tiers';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What a seller has accepted in the last 30 days, in naira: Buy Direct lines, pool awards
 * (per-material cycles) and pool sheets. Same rolling window as isInWindow in tiers.ts.
 */
export async function getAcceptedValueLast30Days(sellerId: string, now: Date = new Date()): Promise<number> {
  const since = new Date(now.getTime() - WINDOW_DAYS * DAY_MS);
  const [direct, allocations, awards] = await Promise.all([
    prisma.directFulfilment.findMany({
      where: { sellerId, status: { in: [DirectStatus.ACCEPTED, DirectStatus.FULFILLED] }, acceptedAt: { gt: since } },
      select: { quantity: true, unitPrice: true },
    }),
    prisma.allocation.findMany({
      where: { bid: { sellerId }, status: { in: [AllocationStatus.CONFIRMED, AllocationStatus.FULFILLED] }, acceptedAt: { gt: since } },
      select: { quantityFilled: true, bid: { select: { unitPrice: true } } },
    }),
    prisma.sheetAward.findMany({
      where: { bid: { sellerId }, status: SheetAwardStatus.ACCEPTED, respondedAt: { gt: since } },
      select: { bid: { select: { totalAmount: true } } },
    }),
  ]);
  return (
    direct.reduce((t, d) => t + d.quantity * Number(d.unitPrice), 0) +
    allocations.reduce((t, a) => t + a.quantityFilled * Number(a.bid.unitPrice), 0) +
    awards.reduce((t, a) => t + Number(a.bid.totalAmount), 0)
  );
}

export type SellerLimitStatus = {
  enabled: boolean;
  tier: Tier;
  limits: TierLimits;
  used: number;
  level: 'OK' | 'WARN' | 'FULL';
};

export async function getSellerLimitStatus(sellerId: string, now: Date = new Date()): Promise<SellerLimitStatus> {
  const [enabled, settings, profile, used] = await Promise.all([
    tiersEnabled(),
    getSettings(),
    prisma.sellerProfile.findUniqueOrThrow({
      where: { userId: sellerId },
      select: { verificationTier: true, limitOverrideMonthly: true, limitOverrideSingle: true },
    }),
    getAcceptedValueLast30Days(sellerId, now),
  ]);
  const tier = profile.verificationTier as Tier;
  const limits = limitsForTier(tier, settings, { monthly: profile.limitOverrideMonthly, single: profile.limitOverrideSingle });
  return { enabled, tier, limits, used, level: usageLevel(used, limits.monthly, Number(settings['tiers.warnPercent'])) };
}

/** Throws a message the seller can act on when accepting this order would take them over their limit. No-op when tiers are off. */
export async function assertWithinSellerLimit(sellerId: string, orderValue: number): Promise<void> {
  const status = await getSellerLimitStatus(sellerId);
  if (!status.enabled) return;
  const result = checkLimit({ limits: status.limits, acceptedLast30Days: status.used, thisOrder: orderValue });
  if (result.ok) return;
  if (result.reason === 'SINGLE') {
    throw new Error(`This order is above the largest single order for your level, ${formatNaira(result.limit)}. Add more verification to raise it.`);
  }
  throw new Error(`This order is above your limit. You have ${formatNaira(result.remaining ?? 0)} left this month. Add more verification to raise it.`);
}
