'use client';

import { confirmIdentityAction, rejectIdentityAction } from '@/app/admin/(dashboard)/users/actions';
import { ActionForm } from '@/components/ui/action-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatLagosDateTime } from '@/lib/format';
import type { PendingIdentity } from '@/lib/queries/adminVerification';

// One Tier 1 identity waiting for an admin. The number is only shown here.
export function IdentityCheckCard({ item }: { item: PendingIdentity }) {
  const name = item.user.businessName ?? item.user.name;
  return (
    <li className="rounded-card bg-card-alt p-5 shadow-[0_0_0_1px_var(--color-hairline)]">
      <h3 className="text-heading-sm text-ink">{name}</h3>
      <p className="mb-3 text-caption tabular-nums text-muted-foreground">
        Sent {item.identitySubmittedAt ? formatLagosDateTime(item.identitySubmittedAt) : ''} · {item.user.email}
      </p>
      <p className="mb-4 text-sm text-ink">
        {item.idType}: <span className="font-mono tabular-nums">{item.idNumber}</span>
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <ActionForm action={confirmIdentityAction} successMessage="Identity confirmed.">
          <input type="hidden" name="userId" value={item.userId} />
          <Button type="submit">Confirm identity</Button>
        </ActionForm>
        <ActionForm action={rejectIdentityAction} className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
          <input type="hidden" name="userId" value={item.userId} />
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor={`reject-${item.userId}`}>Reason if it does not check out</Label>
            <Input id={`reject-${item.userId}`} name="reason" required />
          </div>
          <Button type="submit" variant="outline">
            Reject
          </Button>
        </ActionForm>
      </div>
    </li>
  );
}
