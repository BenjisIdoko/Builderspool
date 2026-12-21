'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdminUser } from '@/lib/admin/session';
import { recordAudit } from '@/lib/audit';
import { safeAction } from '@/lib/actions/safe';
import { releaseManualTier, setTierManually } from '@/lib/verification/sync';
import type { Tier } from '@/lib/verification/tiers';

// An admin sets a seller's verification level by hand (Tier 3 for a site visit or MOU, or a
// lower level than they earned). The level then stays until it is returned to automatic.
export const setSellerTierAction = safeAction(async (formData: FormData) => {
  const admin = await requireAdminUser();
  const userId = formData.get('userId');
  const tier = Number(formData.get('tier'));
  const reason = formData.get('reason');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  if (![0, 1, 2, 3].includes(tier)) throw new Error('Choose a level from 0 to 3.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Give a reason for the change.');
  await setTierManually({ sellerId: userId, tier: tier as Tier, reason, actorId: admin.id });
  await recordAudit({
    actor: { id: admin.id, role: admin.role },
    action: 'tier.set',
    entityType: 'SellerProfile',
    entityId: userId,
    summary: `Set a seller to Tier ${tier}: ${reason.trim()}`,
  });
  revalidatePath('/admin/users');
  revalidatePath('/admin/sellers');
  revalidatePath('/admin/verification');
  revalidatePath('/seller', 'layout');
  return { ok: true as const };
});

export const releaseSellerTierAction = safeAction(async (formData: FormData) => {
  const admin = await requireAdminUser();
  const userId = formData.get('userId');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  const tier = await releaseManualTier(userId, admin.id);
  await recordAudit({
    actor: { id: admin.id, role: admin.role },
    action: 'tier.released',
    entityType: 'SellerProfile',
    entityId: userId,
    summary: `Returned a seller to automatic verification (now Tier ${tier})`,
  });
  revalidatePath('/admin/users');
  revalidatePath('/admin/sellers');
  revalidatePath('/admin/verification');
  revalidatePath('/seller', 'layout');
  return { ok: true as const };
});

// A per-seller limit that replaces the level's default (Tier 3 has no default). Leave a box empty to clear it.
export const setSellerLimitOverrideAction = safeAction(async (formData: FormData) => {
  const admin = await requireAdminUser();
  const userId = formData.get('userId');
  if (typeof userId !== 'string') throw new Error('Missing seller id.');
  const read = (key: string): number | null => {
    const raw = String(formData.get(key) ?? '').replace(/[,\s]/g, '');
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) throw new Error('Enter limits as whole naira amounts, or leave a box empty.');
    return n;
  };
  const monthly = read('monthly');
  const single = read('single');
  await prisma.sellerProfile.update({ where: { userId }, data: { limitOverrideMonthly: monthly, limitOverrideSingle: single } });
  await recordAudit({
    actor: { id: admin.id, role: admin.role },
    action: 'tier.limit_override',
    entityType: 'SellerProfile',
    entityId: userId,
    summary: `Set a seller's own limits: monthly ${monthly ?? 'level default'}, single order ${single ?? 'level default'}`,
  });
  revalidatePath('/admin/sellers');
  revalidatePath('/seller', 'layout');
  return { ok: true as const };
});
