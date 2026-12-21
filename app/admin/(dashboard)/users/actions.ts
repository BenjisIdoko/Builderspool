'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { KycStatus } from '@prisma/client';
import { requireAdminUser } from '@/lib/admin/session';
import { recordAudit } from '@/lib/audit';
import { releasePendingAllocationsForSeller } from '@/lib/bidding/fallback';
import { publishDraftListingsForSeller } from '@/lib/listings/applyChecks';
import { safeAction } from '@/lib/actions/safe';
import { recalculateSellerTier } from '@/lib/verification/sync';
import { tiersEnabled } from '@/lib/verification/access';

async function approveKycActionImpl(formData: FormData) {
  const admin = await requireAdminUser();

  const userId = formData.get('userId');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');

  // Only a pending submission can be approved — a suspended seller is
  // reactivated explicitly (reactivateSellerAction), never by approving again.
  const { count } = await prisma.sellerProfile.updateMany({
    where: { userId, kycStatus: KycStatus.PENDING },
    data: { kycStatus: KycStatus.APPROVED, kycReviewedAt: new Date(), kycRejectionReason: null },
  });
  if (count === 0) throw new Error('Only a pending submission can be approved.');

  // Listings the seller saved before approval were held as drafts: check them again and let the good ones go live.
  const listings = await publishDraftListingsForSeller(userId);
  await recalculateSellerTier(userId, admin.id);
  await recordAudit({
    actor: { id: admin.id, role: admin.role },
    action: 'kyc.approved',
    entityType: 'SellerProfile',
    entityId: userId,
    summary: `Approved a seller KYC submission${listings.live + listings.inReview + listings.needFixing > 0 ? ` (listings: ${listings.live} live, ${listings.inReview} sent to review, ${listings.needFixing} need fixing)` : ''}`,
  });

  revalidatePath('/admin/users');
  revalidatePath('/admin/verification');
  revalidatePath('/admin/sellers');
  revalidatePath('/admin/listings');
  revalidatePath('/seller/listings');
}

async function rejectKycActionImpl(formData: FormData) {
  const admin = await requireAdminUser();

  const userId = formData.get('userId');
  const reason = formData.get('reason');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Enter a reason for rejecting this submission.');

  const { count } = await prisma.sellerProfile.updateMany({
    where: { userId, kycStatus: KycStatus.PENDING },
    data: { kycStatus: KycStatus.REJECTED, kycReviewedAt: new Date(), kycRejectionReason: reason.trim() },
  });
  if (count === 0) throw new Error('Only a pending submission can be rejected.');
  await recordAudit({ actor: { id: admin.id, role: admin.role }, action: 'kyc.rejected', entityType: 'SellerProfile', entityId: userId, summary: `Rejected a seller KYC submission — ${reason.trim()}` });

  revalidatePath('/admin/users');
  revalidatePath('/admin/verification');
}

// Pauses an approved seller: they keep their login but can no longer bid or be
// awarded (isSellerEligible requires APPROVED), including bids already placed
// in a cycle that hasn't been awarded yet.
async function suspendSellerActionImpl(formData: FormData) {
  const admin = await requireAdminUser();

  const userId = formData.get('userId');
  const reason = formData.get('reason');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Enter a reason for suspending this seller.');

  const { count: approved } = await prisma.sellerProfile.updateMany({
    where: { userId, kycStatus: KycStatus.APPROVED },
    data: { kycStatus: KycStatus.SUSPENDED, suspendedAt: new Date(), suspensionReason: reason.trim() },
  });
  if (approved === 0) {
    // With tiers on, a seller who is not KYC-approved sells too, so they can be suspended too.
    // Their KYC status stays as it is; suspendedAt alone stops them selling.
    const { count: other } = (await tiersEnabled())
      ? await prisma.sellerProfile.updateMany({
          where: { userId, suspendedAt: null, kycStatus: { not: KycStatus.SUSPENDED } },
          data: { suspendedAt: new Date(), suspensionReason: reason.trim() },
        })
      : { count: 0 };
    if (other === 0) throw new Error('Only an approved seller can be suspended.');
  }

  // Awards the seller hasn't accepted yet pass to the next-ranked bids.
  const released = await releasePendingAllocationsForSeller(userId, 'SELLER_SUSPENDED');

  await recordAudit({
    actor: { id: admin.id, role: admin.role },
    action: 'seller.suspended',
    entityType: 'SellerProfile',
    entityId: userId,
    summary: `Suspended a seller — ${reason.trim()}${released > 0 ? ` (${released} unaccepted award${released === 1 ? '' : 's'} passed on)` : ''}`,
  });
  revalidatePath('/admin/users');
  revalidatePath('/admin/verification');
  revalidatePath('/admin/sellers');
  revalidatePath('/seller', 'layout');
}

async function reactivateSellerActionImpl(formData: FormData) {
  const admin = await requireAdminUser();

  const userId = formData.get('userId');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');

  const { count: wasApproved } = await prisma.sellerProfile.updateMany({
    where: { userId, kycStatus: KycStatus.SUSPENDED },
    data: { kycStatus: KycStatus.APPROVED, suspendedAt: null, suspensionReason: null },
  });
  if (wasApproved === 0) {
    const { count: other } = await prisma.sellerProfile.updateMany({
      where: { userId, suspendedAt: { not: null }, kycStatus: { not: KycStatus.SUSPENDED } },
      data: { suspendedAt: null, suspensionReason: null },
    });
    if (other === 0) throw new Error('Only a suspended seller can be reactivated.');
  }
  await recalculateSellerTier(userId, admin.id);

  await publishDraftListingsForSeller(userId);
  await recordAudit({ actor: { id: admin.id, role: admin.role }, action: 'seller.reactivated', entityType: 'SellerProfile', entityId: userId, summary: 'Reactivated a suspended seller' });
  revalidatePath('/admin/users');
  revalidatePath('/admin/verification');
  revalidatePath('/admin/sellers');
  revalidatePath('/seller', 'layout');
}

export const approveKycAction = safeAction(approveKycActionImpl);

export const rejectKycAction = safeAction(rejectKycActionImpl);

export const suspendSellerAction = safeAction(suspendSellerActionImpl);

export const reactivateSellerAction = safeAction(reactivateSellerActionImpl);


// Tier 1: an admin has checked the seller's NIN or BVN.
async function confirmIdentityActionImpl(formData: FormData) {
  const admin = await requireAdminUser();
  const userId = formData.get('userId');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  const { count } = await prisma.sellerProfile.updateMany({
    where: { userId, identitySubmittedAt: { not: null }, identityVerifiedAt: null },
    data: { identityVerifiedAt: new Date() },
  });
  if (count === 0) throw new Error('There is no identity waiting for this seller.');
  await recalculateSellerTier(userId, admin.id);
  await recordAudit({ actor: { id: admin.id, role: admin.role }, action: 'identity.confirmed', entityType: 'SellerProfile', entityId: userId, summary: 'Confirmed a seller NIN or BVN' });
  revalidatePath('/admin/verification');
  revalidatePath('/admin/users');
  revalidatePath('/seller', 'layout');
}

async function rejectIdentityActionImpl(formData: FormData) {
  const admin = await requireAdminUser();
  const userId = formData.get('userId');
  const reason = formData.get('reason');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Enter a reason for rejecting this identity.');
  const { count } = await prisma.sellerProfile.updateMany({
    where: { userId, identitySubmittedAt: { not: null }, identityVerifiedAt: null },
    data: { identitySubmittedAt: null },
  });
  if (count === 0) throw new Error('There is no identity waiting for this seller.');
  // Clear the number too, unless a KYC submission is using the same fields.
  await prisma.sellerProfile.updateMany({ where: { userId, kycStatus: 'NOT_SUBMITTED' }, data: { idType: null, idNumber: null } });
  await recordAudit({ actor: { id: admin.id, role: admin.role }, action: 'identity.rejected', entityType: 'SellerProfile', entityId: userId, summary: `Rejected a seller NIN or BVN: ${reason.trim()}` });
  revalidatePath('/admin/verification');
}

export const confirmIdentityAction = safeAction(confirmIdentityActionImpl);
export const rejectIdentityAction = safeAction(rejectIdentityActionImpl);
