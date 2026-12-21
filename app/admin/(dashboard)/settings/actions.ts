'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdminUser, ADMIN_COOKIE } from '@/lib/admin/session';
import { changeOwnPassword } from '@/lib/auth/changePassword';
import { safeAction } from '@/lib/actions/safe';
import { recordAudit } from '@/lib/audit';
import { publishDraftListingsForSeller } from '@/lib/listings/applyChecks';
import { SETTING_DEFINITIONS } from '@/lib/settings/definitions';
import { getDeliveryReadiness } from '@/lib/delivery/readiness';
import { getSettings, parseSettingValue, validateSettingsSet, type SettingValues } from '@/lib/settings';

// Errors are returned as data (not thrown) so the form can show them — Next
// redacts a thrown Server Action message in production.
export async function updateSettingsAction(formData: FormData): Promise<{ error: string } | { saved: number }> {
  try {
    const admin = await requireAdminUser();

    const current = await getSettings();
    const next: SettingValues = {};
    for (const def of SETTING_DEFINITIONS) next[def.key] = parseSettingValue(def, formData.get(def.key));
    validateSettingsSet(next);

    // Distance pricing cannot go live while an input is missing, or buyers would be quoted from guesses.
    if (next['delivery.distancePricingEnabled'] && !current['delivery.distancePricingEnabled']) {
      const { checks, allReady } = await getDeliveryReadiness();
      if (!allReady) {
        const missing = checks.filter((c) => !c.ready).map((c) => c.label.toLowerCase());
        throw new Error(`Delivery pricing is not ready: ${missing.join(', ')}. See the Delivery pricing page.`);
      }
    }

    const changed = SETTING_DEFINITIONS.filter((d) => next[d.key] !== current[d.key]);
    if (changed.length === 0) return { saved: 0 };

    await prisma.$transaction(
      changed.map((d) =>
        prisma.adminSetting.upsert({
          where: { key: d.key },
          create: { key: d.key, value: next[d.key], updatedById: admin.id },
          update: { value: next[d.key], updatedById: admin.id },
        }),
      ),
    );

    await recordAudit({
      actor: { id: admin.id, role: admin.role },
      action: 'settings.updated',
      entityType: 'AdminSetting',
      summary: `Changed ${changed.map((d) => d.label).join('; ')}`,
      metadata: Object.fromEntries(changed.map((d) => [d.key, { from: current[d.key], to: next[d.key] }])),
    });

    // Switching tiers on makes sellers who completed their details earlier able to sell: publish the drafts they were holding.
    if (next['tiers.enabled'] === true && current['tiers.enabled'] !== true) {
      const waiting = await prisma.sellerListing.findMany({
        where: { status: 'DRAFT', seller: { sellerProfile: { is: { suspendedAt: null, OR: [{ tier0CompletedAt: { not: null } }, { kycStatus: 'APPROVED' }] } } } },
        select: { sellerId: true },
        distinct: ['sellerId'],
      });
      for (const w of waiting) await publishDraftListingsForSeller(w.sellerId).catch((err) => console.error('publish drafts failed', w.sellerId, err));
    }

    revalidatePath('/admin/settings');
    return { saved: changed.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not save settings.' };
  }
}

export const changeAdminPasswordAction = safeAction(async (formData: FormData) => {
  const admin = await requireAdminUser();
  await changeOwnPassword(admin.id, ADMIN_COOKIE, formData);
  return { ok: true as const };
});
