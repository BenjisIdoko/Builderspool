'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireSellerOwner } from '@/lib/seller/session';
import { safeAction } from '@/lib/actions/safe';
import { recordAudit } from '@/lib/audit';
import { cleanIdentity } from '@/lib/verification/identity';

// Tier 1: the owner gives a NIN or BVN. An admin confirms it; nothing is checked automatically yet.
export const submitIdentityAction = safeAction(async (formData: FormData) => {
  const owner = await requireSellerOwner();
  const type = formData.get('identityType');
  const number = formData.get('identityNumber');
  const clean = cleanIdentity(typeof type === 'string' ? type : '', typeof number === 'string' ? number : '');
  if (!clean) throw new Error('Choose NIN or BVN and enter all 11 digits.');
  const profile = await prisma.sellerProfile.findUniqueOrThrow({ where: { userId: owner.sellerId }, select: { kycStatus: true, identityVerifiedAt: true } });
  // An approved KYC already carries a checked ID, and a confirmed identity stays confirmed: neither is overwritten here.
  if (profile.kycStatus === 'APPROVED' || profile.identityVerifiedAt) throw new Error('Your identity is already on file.');
  await prisma.sellerProfile.update({
    where: { userId: owner.sellerId },
    data: { idType: clean.type, idNumber: clean.number, identitySubmittedAt: new Date() },
  });
  await recordAudit({ actor: { id: owner.userId, role: 'SELLER' }, action: 'identity.submitted', entityType: 'SellerProfile', entityId: owner.sellerId, summary: `Submitted a ${clean.type} for Tier 1` });
  revalidatePath('/seller/kyc');
  revalidatePath('/admin/verification');
  return { ok: true as const };
});
