'use client';

import { ActionForm } from '@/components/ui/action-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
  action: (formData: FormData) => Promise<unknown>;
  state: 'NONE' | 'WAITING' | 'CONFIRMED';
  idType: string | null;
  idNumberTail: string | null;
};

// Tier 1: a NIN or BVN. Once sent it waits for BuildersPool to confirm it.
export function IdentityForm({ action, state, idType, idNumberTail }: Props) {
  if (state === 'CONFIRMED') {
    return (
      <p className="text-sm text-ink">
        {idType} ending {idNumberTail} confirmed.
      </p>
    );
  }
  return (
    <ActionForm action={action} successMessage="Sent. We will confirm it shortly." className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {state === 'WAITING' && <p className="text-sm text-muted-foreground sm:basis-full">{idType} ending {idNumberTail} is waiting to be confirmed. Send it again to correct it.</p>}
      <div className="flex flex-col gap-1.5 sm:w-32">
        <Label htmlFor="identityType">ID type</Label>
        <select id="identityType" name="identityType" defaultValue="NIN" className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option value="NIN">NIN</option>
          <option value="BVN">BVN</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-64">
        <Label htmlFor="identityNumber">11-digit number</Label>
        <Input id="identityNumber" name="identityNumber" inputMode="numeric" required maxLength={13} autoComplete="off" />
      </div>
      <Button type="submit">{state === 'WAITING' ? 'Send again' : 'Send for confirmation'}</Button>
    </ActionForm>
  );
}
