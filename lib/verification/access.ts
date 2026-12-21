import { KycStatus, type Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSetting } from '@/lib/settings';

// The single answer to "may this seller sell?". With tiers off it is today's rule (KYC
// approved and not suspended). With tiers on, a seller sells as soon as email, phone and
// bank are on file (tier0CompletedAt) and they are not suspended or disabled.
export async function tiersEnabled(): Promise<boolean> {
  return (await getSetting<boolean>('tiers.enabled')) === true;
}

/** A Prisma `where` for a User who is a seller buyers may buy from. */
export async function sellableSellerWhere(): Promise<Prisma.UserWhereInput> {
  if (await tiersEnabled()) {
    return {
      disabledAt: null,
      sellerProfile: {
        is: {
          suspendedAt: null,
          kycStatus: { not: KycStatus.SUSPENDED },
          OR: [{ tier0CompletedAt: { not: null } }, { kycStatus: KycStatus.APPROVED }],
        },
      },
    };
  }
  return { disabledAt: null, sellerProfile: { is: { kycStatus: KycStatus.APPROVED, suspendedAt: null } } };
}

export type MaySell = { ok: true } | { ok: false; message: string };

export async function sellerMaySell(sellerId: string): Promise<MaySell> {
  const [user, enabled] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sellerId },
      select: { disabledAt: true, sellerProfile: { select: { kycStatus: true, suspendedAt: true, tier0CompletedAt: true } } },
    }),
    tiersEnabled(),
  ]);
  const profile = user?.sellerProfile;
  if (!user || !profile || user.disabledAt) return { ok: false, message: 'This seller account is not active.' };
  if (profile.suspendedAt || profile.kycStatus === KycStatus.SUSPENDED) {
    return { ok: false, message: 'Your account is suspended, so you cannot bid. Contact BuildersPool support.' };
  }
  if (enabled) {
    if (!profile.tier0CompletedAt && profile.kycStatus !== KycStatus.APPROVED) {
      return { ok: false, message: 'Verify your email and add your phone number and bank account to start selling.' };
    }
    return { ok: true };
  }
  if (profile.kycStatus !== KycStatus.APPROVED) return { ok: false, message: 'Your account must pass KYC review before you can bid.' };
  return { ok: true };
}

export async function assertSellerMaySell(sellerId: string): Promise<void> {
  const r = await sellerMaySell(sellerId);
  if (!r.ok) throw new Error(r.message);
}
