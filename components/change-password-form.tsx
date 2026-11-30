'use client';

import { useRef } from 'react';
import { ActionForm } from '@/components/ui/action-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Current password, then the new one twice. Fields clear after a successful
// change so the passwords don't sit in the page.
export function ChangePasswordForm({ action }: { action: (formData: FormData) => Promise<unknown> }) {
  const wrap = useRef<HTMLDivElement>(null);

  return (
    <div ref={wrap}>
      <ActionForm
        action={action}
        successMessage="Password changed. Your other devices are signed out."
        onSuccess={() => wrap.current?.querySelectorAll('input').forEach((input) => (input.value = ''))}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="flex flex-col gap-1.5 sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <Input id="newPassword" name="newPassword" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input id="confirmPassword" name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        <p className="text-pretty text-sm text-muted-foreground sm:col-span-2">At least 8 characters.</p>
        <div className="sm:col-span-2">
          <Button type="submit">Change password</Button>
        </div>
      </ActionForm>
    </div>
  );
}
