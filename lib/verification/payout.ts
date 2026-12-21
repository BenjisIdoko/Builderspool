import { prisma } from '@/lib/prisma';
import { tiersEnabled } from './access';

// Money is only released to a seller whose identity is on file (Tier 1 or higher).
// Earlier sales stay recorded and are paid once the seller reaches Tier 1.
// No-op while tiers are switched off. Called before every payout, next to the bank-change check.
export async function assertSellerCanBePaid(sellerId: string): Promise<void> {
  if (!(await tiersEnabled())) return;
  const profile = await prisma.sellerProfile.findUnique({ where: { userId: sellerId }, select: { verificationTier: true } });
  if (!profile || profile.verificationTier < 1) {
    throw new Error('This seller has not reached Tier 1, so payment is held. Once their NIN or BVN is confirmed, pay out again.');
  }
}
