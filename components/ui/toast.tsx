'use client';

import { useSyncExternalStore } from 'react';
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';
import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { cn } from 'cn';

// Adapted from 21st.dev/@arunachalam/components/toast: same variants, action and dismiss,
// in the project's tokens and icons. Call showToast() from any client component.
const VARIANT = {
  default: { Icon: InfoIcon, border: 'border-hairline', tone: 'text-slate' },
  success: { Icon: CheckCircleIcon, border: 'border-success/40', tone: 'text-success' },
  error: { Icon: WarningCircleIcon, border: 'border-danger/40', tone: 'text-danger' },
  warning: { Icon: WarningIcon, border: 'border-warning/40', tone: 'text-warning-text' },
};

interface ToastOptions {
  title?: string;
  message: string;
  variant?: keyof typeof VARIANT;
  duration?: number;
  action?: { label: string; onClick: () => void };
}

export function showToast({ title, message, variant = 'default', duration = 4000, action }: ToastOptions) {
  const { Icon, border, tone } = VARIANT[variant];

  sonnerToast.custom(
    (id) => (
      <div className={cn('flex w-full items-center justify-between gap-3 rounded-card border bg-surface p-3 shadow-lg sm:w-80', border)}>
        <div className="flex items-start gap-2">
          <Icon weight="fill" className={cn('mt-0.5 size-5 shrink-0', tone)} aria-hidden />
          <div>
            {title && <p className={cn('text-sm font-semibold', tone)}>{title}</p>}
            <p className="text-sm text-ink">{message}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {action && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                action.onClick();
                sonnerToast.dismiss(id);
              }}
            >
              {action.label}
            </Button>
          )}
          <Button size="icon-sm" variant="ghost" aria-label="Dismiss notification" onClick={() => sonnerToast.dismiss(id)}>
            <XIcon aria-hidden />
          </Button>
        </div>
      </div>
    ),
    { duration },
  );
}

const PHONE = '(max-width: 767px)';
const onPhoneChange = (notify: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

/** Mounted once, in the root layout. On phones it sits at the top, clear of the tab bar and the save bar. */
export function Toaster() {
  const phone = useSyncExternalStore(onPhoneChange, () => window.matchMedia(PHONE).matches, () => false);
  return <SonnerToaster position={phone ? 'top-center' : 'bottom-right'} style={{ fontFamily: 'inherit' }} />;
}
