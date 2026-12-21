'use server';

import { revalidatePath } from 'next/cache';
import { getSellerActor } from '@/lib/seller/session';
import { acceptDirect, declineDirect } from '@/lib/direct';
import { recordAudit } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { assertSellerMaySell } from '@/lib/verification/access';
import { withSellerAcceptLock } from '@/lib/verification/lock';
import { assertWithinSellerLimit } from '@/lib/verification/usage';

type Result = { error: string } | { ok: true };

// A seller (owner or staff) answers a Buy Direct order line. Both calls are
// compare-and-swap on the line's status, so a double click or a late answer
// after the window closed changes nothing.
export async function answerDirectOrderAction(formData: FormData): Promise<Result> {
  const actor = await getSellerActor();
  if (!actor) return { error: 'Log in again to continue.' };

  const id = String(formData.get('id') ?? '');
  const decision = String(formData.get('decision') ?? '');
  const reason = String(formData.get('reason') ?? '');

  let done = false;
  if (decision === 'accept') {
    try {
      // One accept at a time per seller, so two at once cannot both pass the limit check.
      done = await withSellerAcceptLock(actor.sellerId, async () => {
        const line = await prisma.directFulfilment.findFirst({ where: { id, sellerId: actor.sellerId }, select: { quantity: true, unitPrice: true } });
        if (line) {
          await assertSellerMaySell(actor.sellerId);
          await assertWithinSellerLimit(actor.sellerId, line.quantity * Number(line.unitPrice));
        }
        return acceptDirect(id, actor.sellerId);
      });
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'You cannot accept this order right now.' };
    }
  } else if (decision === 'decline') {
    done = await declineDirect(id, actor.sellerId, reason);
  }
  if (!done) return { error: 'This order line can no longer be answered. Its window may have closed.' };

  await recordAudit({
    actor: { id: actor.userId, role: actor.isOwner ? 'SELLER' : 'SELLER_STAFF' },
    action: decision === 'accept' ? 'direct.accepted' : 'direct.declined',
    entityType: 'DirectFulfilment',
    entityId: id,
    summary: decision === 'accept' ? 'Accepted a Buy Direct order line' : `Declined a Buy Direct order line${reason ? `: ${reason}` : ''}`,
  });
  revalidatePath('/seller/orders');
  revalidatePath('/admin/direct');
  return { ok: true };
}
