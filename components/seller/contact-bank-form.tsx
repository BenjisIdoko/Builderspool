'use client';

import { ActionForm } from '@/components/ui/action-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Action = (formData: FormData) => Promise<unknown>;

// Tier 0 details: a phone number and a payout bank account. Each saves on its own.
// Once bank details exist they are shown, and changes go through the verified route.
export function ContactBankForm({
  phone,
  bank,
  phoneAction,
  bankAction,
  canEdit,
}: {
  phone: string | null;
  bank: { bankName: string; accountNumber: string; accountName: string } | null;
  phoneAction: Action;
  bankAction: Action;
  canEdit: boolean;
}) {
  return (
    <div className="flex flex-col gap-6">
      <ActionForm action={phoneAction} successMessage="Phone number saved." className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5 sm:w-72">
          <Label htmlFor="phone">Phone number</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={phone ?? ''} required autoComplete="tel" disabled={!canEdit} />
        </div>
        {canEdit && <Button type="submit">Save phone</Button>}
      </ActionForm>

      {bank ? (
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className="mb-1 text-xs text-muted-foreground">Bank</dt>
            <dd className="text-sm font-semibold text-ink">{bank.bankName}</dd>
          </div>
          <div>
            <dt className="mb-1 text-xs text-muted-foreground">Account number</dt>
            <dd className="font-mono text-sm font-semibold text-ink">{`•••• ${bank.accountNumber.slice(-4)}`}</dd>
          </div>
          <div>
            <dt className="mb-1 text-xs text-muted-foreground">Account name</dt>
            <dd className="text-sm font-semibold text-ink">{bank.accountName}</dd>
          </div>
        </dl>
      ) : canEdit ? (
        <ActionForm action={bankAction} successMessage="Bank details saved." className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bankName">Bank</Label>
            <Input id="bankName" name="bankName" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bankAccountNumber">Account number</Label>
            <Input id="bankAccountNumber" name="bankAccountNumber" inputMode="numeric" required maxLength={10} minLength={10} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bankAccountName">Account name</Label>
            <Input id="bankAccountName" name="bankAccountName" required />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit">Save bank details</Button>
          </div>
        </ActionForm>
      ) : (
        <p className="text-sm text-muted-foreground">The account owner adds the bank details.</p>
      )}
    </div>
  );
}
