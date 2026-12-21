'use client';

import { releaseSellerTierAction, setSellerLimitOverrideAction, setSellerTierAction } from '@/app/admin/(dashboard)/users/tier-actions';
import { reactivateSellerAction, suspendSellerAction } from '@/app/admin/(dashboard)/users/actions';
import { ActionForm } from '@/components/ui/action-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatLagosDate } from '@/lib/format';
import type { SellerDirectoryEntry } from '@/lib/queries/adminSellers';

// An admin's controls for one seller's verification level: set it by hand, hand it back to
// automatic, suspend or reinstate, and see the last few changes.
export function SellerTierPanel({ entry }: { entry: SellerDirectoryEntry }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <h3 className="text-heading-sm text-ink">
          Level: Tier {entry.tier}
          {entry.tierManual && <span className="ml-2 text-sm font-normal text-muted-foreground">set by hand</span>}
        </h3>
        <ActionForm action={setSellerTierAction} successMessage="Level saved." className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <input type="hidden" name="userId" value={entry.id} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`tier-${entry.id}`}>Set level</Label>
            <select id={`tier-${entry.id}`} name="tier" defaultValue={String(entry.tier)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              {[0, 1, 2, 3].map((t) => (
                <option key={t} value={t}>
                  Tier {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor={`tier-reason-${entry.id}`}>Reason</Label>
            <Input id={`tier-reason-${entry.id}`} name="reason" required placeholder="For example: site visit done" />
          </div>
          <Button type="submit">Save level</Button>
        </ActionForm>
        {entry.tierManual && (
          <ActionForm action={releaseSellerTierAction} successMessage="Back to automatic.">
            <input type="hidden" name="userId" value={entry.id} />
            <Button type="submit" variant="outline">
              Return to automatic
            </Button>
          </ActionForm>
        )}

        <ActionForm action={setSellerLimitOverrideAction} successMessage="Limits saved." className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <input type="hidden" name="userId" value={entry.id} />
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor={`lim-m-${entry.id}`}>Own limit per 30 days (₦)</Label>
            <Input id={`lim-m-${entry.id}`} name="monthly" inputMode="numeric" defaultValue={entry.limitOverrideMonthly ?? ''} placeholder="Level default" />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor={`lim-s-${entry.id}`}>Own limit per order (₦)</Label>
            <Input id={`lim-s-${entry.id}`} name="single" inputMode="numeric" defaultValue={entry.limitOverrideSingle ?? ''} placeholder="Level default" />
          </div>
          <Button type="submit" variant="outline">
            Save limits
          </Button>
        </ActionForm>

        {entry.suspended ? (
          <ActionForm
            action={reactivateSellerAction}
            confirm={{ title: `Reinstate ${entry.name}?`, description: 'They can sell again straight away.', confirmLabel: 'Reinstate seller' }}
          >
            <input type="hidden" name="userId" value={entry.id} />
            <Button type="submit" variant="outline">
              Reinstate seller
            </Button>
          </ActionForm>
        ) : (
          <ActionForm action={suspendSellerAction} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <input type="hidden" name="userId" value={entry.id} />
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor={`suspend-${entry.id}`}>Suspend this seller</Label>
              <Input id={`suspend-${entry.id}`} name="reason" required placeholder="Reason" />
            </div>
            <Button type="submit" variant="outline">
              Suspend
            </Button>
          </ActionForm>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Recent changes</h3>
        {entry.tierHistory.length === 0 ? (
          <p className="text-sm text-muted-foreground">No changes yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {entry.tierHistory.map((e, i) => (
              <li key={i} className="text-sm text-ink">
                <span className="tabular-nums text-muted-foreground">{formatLagosDate(e.createdAt)}</span> · Tier {e.fromTier} to Tier {e.toTier} · {e.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
