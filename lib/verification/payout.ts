import { prisma } from '@/lib/prisma';
import { mayBePaid } from './tiers';

// Money is released only to a seller whose identity is on file (Tier 1 or higher) or whose KYC is
// approved. This applies whether tiers are on or off, so switching tiers off never releases a held
// payout. Earlier sales stay recorded and are paid once the seller qualifies. Called before every
// payout, next to the bank-change check.
export async function assertSellerCanBePaid(sellerId: string): Promise<void> {
  const profile = await prisma.sellerProfile.findUnique({ where: { userId: sellerId }, select: { verificationTier: true, kycStatus: true } });
  if (!profile || !mayBePaid({ tier: profile.verificationTier, kycApproved: profile.kycStatus === 'APPROVED' })) {
    throw new Error('This seller has not reached Tier 1, so payment is held. Once their NIN or BVN is confirmed, pay out again.');
  }
}
