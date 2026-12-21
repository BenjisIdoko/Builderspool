import { KycStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { publishDraftListingsForSeller } from '@/lib/listings/applyChecks';
import { earnedTier, needsTier0Mark, tier0Complete, type Tier, type TierFacts } from './tiers';
import { tiersEnabled } from './access';

const filled = (v: string | null | undefined) => typeof v === 'string' && v.trim().length > 0;

/** What is on file for a seller, as the tier rules see it. */
export async function loadTierFacts(sellerId: string): Promise<TierFacts> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: sellerId },
    select: {
      emailVerifiedAt: true,
      phone: true,
      sellerProfile: {
        select: { bankName: true, bankAccountNumber: true, bankAccountName: true, bankNameMatch: true, identityVerifiedAt: true, kycStatus: true },
      },
    },
  });
  const p = user.sellerProfile;
  return {
    emailVerified: user.emailVerifiedAt !== null,
    hasPhone: filled(user.phone),
    hasBank: !!p && filled(p.bankName) && filled(p.bankAccountNumber) && filled(p.bankAccountName),
    bankNameMismatch: p?.bankNameMatch === 'MISMATCH',
    identityVerified: !!p?.identityVerifiedAt,
    kycApproved: p?.kycStatus === KycStatus.APPROVED,
  };
}

/**
 * Re-works a seller's tier from what is on file. Call it after anything that can change a
 * fact: email verified, phone or bank saved, identity confirmed, KYC approved.
 * An admin-set tier (tierManual) is never changed here, but tier0CompletedAt still is.
 */
export async function recalculateSellerTier(sellerId: string, actorId?: string): Promise<Tier> {
  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: sellerId },
    select: { verificationTier: true, tierManual: true, tier0CompletedAt: true, kycStatus: true },
  });
  if (!profile) return 0;
  // A suspended seller's KYC status reads SUSPENDED, which would look like "not approved" and
  // lower their tier. Leave the tier alone until they are reinstated (which recalculates).
  if (profile.kycStatus === KycStatus.SUSPENDED) return profile.verificationTier as Tier;

  const facts = await loadTierFacts(sellerId);
  const earned = earnedTier(facts);
  const completeNow = tier0Complete(facts) || facts.kycApproved;
  const firstComplete = completeNow && !profile.tier0CompletedAt;
  const current = profile.verificationTier as Tier;
  const next: Tier = profile.tierManual ? current : earned;

  if (next !== current || firstComplete) {
    await prisma.$transaction(async (tx) => {
      await tx.sellerProfile.update({
        where: { userId: sellerId },
        data: { verificationTier: next, ...(firstComplete ? { tier0CompletedAt: new Date() } : {}) },
      });
      if (next !== current) {
        await tx.sellerTierEvent.create({
          data: { sellerId, fromTier: current, toTier: next, reason: 'automatic', actorId: actorId ?? null },
        });
      }
    });
  }

  if (firstComplete && (await tiersEnabled())) {
    const drafts = await prisma.sellerListing.count({ where: { sellerId, status: 'DRAFT' } });
    if (drafts > 0) await publishDraftListingsForSeller(sellerId);
  }
  return next;
}

/** An admin sets the tier by hand. The tier stays put until the admin returns it to automatic. */
export async function setTierManually(input: { sellerId: string; tier: Tier; reason: string; actorId: string }): Promise<void> {
  const reason = input.reason.trim();
  if (!reason) throw new Error('Give a reason for the change.');
  const profile = await prisma.sellerProfile.findUniqueOrThrow({ where: { userId: input.sellerId }, select: { verificationTier: true, tier0CompletedAt: true } });
  const mark = needsTier0Mark(input.tier, profile.tier0CompletedAt);
  await prisma.$transaction([
    prisma.sellerProfile.update({ where: { userId: input.sellerId }, data: { verificationTier: input.tier, tierManual: true, ...(mark ? { tier0CompletedAt: new Date() } : {}) } }),
    prisma.sellerTierEvent.create({
      data: { sellerId: input.sellerId, fromTier: profile.verificationTier, toTier: input.tier, reason, actorId: input.actorId },
    }),
  ]);
  if (mark && (await tiersEnabled())) {
    const drafts = await prisma.sellerListing.count({ where: { sellerId: input.sellerId, status: 'DRAFT' } });
    if (drafts > 0) await publishDraftListingsForSeller(input.sellerId);
  }
}

export async function releaseManualTier(sellerId: string, actorId: string): Promise<Tier> {
  await prisma.sellerProfile.update({ where: { userId: sellerId }, data: { tierManual: false } });
  return recalculateSellerTier(sellerId, actorId);
}
