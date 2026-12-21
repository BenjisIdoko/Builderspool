'use server';

import { revalidatePath } from 'next/cache';
import { CoverageStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireSellerOwner, getSellerActor, SELLER_COOKIE } from '@/lib/seller/session';
import { changeOwnPassword } from '@/lib/auth/changePassword';
import { recordAudit } from '@/lib/audit';
import { safeAction } from '@/lib/actions/safe';
import { recalculateSellerTier } from '@/lib/verification/sync';
import { saveNotificationPreferences } from '@/lib/notifications/preferences';

// The owner asks to cover the ticked zones. Ticking a zone creates (or
// renews) a request that ops approve; unticking a request still waiting
// withdraws it. An approved zone is not removed here: ops revoke those, so a
// seller cannot silently drop coverage they were awarded work in.
export async function saveZoneCoverageAction(formData: FormData): Promise<{ error: string } | { ok: true }> {
  const owner = await requireSellerOwner();
  try {
    const wanted = new Set(formData.getAll('zoneId').filter((v): v is string => typeof v === 'string'));

    const [zones, existing] = await Promise.all([
      prisma.deliveryZone.findMany({ where: { active: true }, select: { id: true, name: true } }),
      prisma.sellerZoneCoverage.findMany({ where: { sellerId: owner.sellerId } }),
    ]);
    const byZone = new Map(existing.map((e) => [e.zoneId, e]));

    for (const zone of zones) {
      const row = byZone.get(zone.id);
      const wants = wanted.has(zone.id);

      if (wants && !row) {
        await prisma.sellerZoneCoverage.create({ data: { sellerId: owner.sellerId, zoneId: zone.id } });
        await recordAudit({
          actor: { id: owner.userId, role: 'SELLER' },
          action: 'areas.coverage_requested',
          entityType: 'DeliveryZone',
          entityId: zone.id,
          summary: `Requested coverage of ${zone.name}`,
        });
      } else if (wants && row?.status === CoverageStatus.REVOKED) {
        await prisma.sellerZoneCoverage.update({ where: { id: row.id }, data: { status: CoverageStatus.PENDING, decidedAt: null, decidedById: null } });
        await recordAudit({
          actor: { id: owner.userId, role: 'SELLER' },
          action: 'areas.coverage_requested',
          entityType: 'DeliveryZone',
          entityId: zone.id,
          summary: `Asked again to cover ${zone.name}`,
        });
      } else if (!wants && row?.status === CoverageStatus.PENDING) {
        await prisma.sellerZoneCoverage.delete({ where: { id: row.id } });
      }
    }

    revalidatePath('/seller/settings');
    revalidatePath('/admin/areas');
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not save your delivery zones.' };
  }
}

// The owner asks to bid for the ticked categories. Same rules as delivery zones:
// ticking creates (or renews) a request that ops approve, unticking a request
// still waiting withdraws it, and an approved category is removed by ops only.
export async function saveCategoriesAction(formData: FormData): Promise<{ error: string } | { ok: true }> {
  const owner = await requireSellerOwner();
  try {
    const wanted = new Set(formData.getAll('category').filter((v): v is string => typeof v === 'string'));

    const [known, existing] = await Promise.all([
      prisma.material.findMany({ where: { retired: false, needsPriceReview: false }, distinct: ['category'], select: { category: true } }),
      prisma.sellerCategory.findMany({ where: { sellerId: owner.sellerId } }),
    ]);
    const valid = new Set(known.map((k) => k.category));
    const byCategory = new Map(existing.map((e) => [e.category, e]));

    for (const category of valid) {
      const row = byCategory.get(category);
      const wants = wanted.has(category);

      if (wants && !row) {
        await prisma.sellerCategory.create({ data: { sellerId: owner.sellerId, category } });
        await recordAudit({
          actor: { id: owner.userId, role: 'SELLER' },
          action: 'sheets.category_requested',
          entityType: 'SellerCategory',
          entityId: category,
          summary: `Requested to bid for ${category}`,
        });
      } else if (wants && row?.status === CoverageStatus.REVOKED) {
        await prisma.sellerCategory.update({ where: { id: row.id }, data: { status: CoverageStatus.PENDING, decidedAt: null, decidedById: null } });
        await recordAudit({
          actor: { id: owner.userId, role: 'SELLER' },
          action: 'sheets.category_requested',
          entityType: 'SellerCategory',
          entityId: category,
          summary: `Asked again to bid for ${category}`,
        });
      } else if (!wants && row?.status === CoverageStatus.PENDING) {
        await prisma.sellerCategory.delete({ where: { id: row.id } });
      }
    }

    revalidatePath('/seller/settings');
    revalidatePath('/admin/sheets');
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not save your categories.' };
  }
}

// The owner chooses where the account's alerts go. Alerts are addressed to the owner's account.
async function saveSellerNotificationPreferencesImpl(formData: FormData) {
  const owner = await requireSellerOwner();
  await saveNotificationPreferences(owner.sellerId, formData);
  await recalculateSellerTier(owner.sellerId, owner.userId); // the phone number lives in this form too
  revalidatePath('/seller/settings');
}

export const saveSellerNotificationPreferencesAction = safeAction(saveSellerNotificationPreferencesImpl);

// Owner or staff: each person changes their own password.
export const changeSellerPasswordAction = safeAction(async (formData: FormData) => {
  const actor = await getSellerActor();
  if (!actor) throw new Error('Sign in again to change your password.');
  await changeOwnPassword(actor.userId, SELLER_COOKIE, formData);
  return { ok: true as const };
});
