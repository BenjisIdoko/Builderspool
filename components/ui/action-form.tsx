'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { showToast } from '@/components/ui/toast';
import { ToastSave } from '@/components/ui/toast-save';
import { isFormDirty } from '@/lib/formDirty';

export type ActionConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  /** Red confirm button, for something that can't be undone. */
  destructive?: boolean;
};

type ActionResult = { error?: string } | void | null | undefined | { ok?: boolean };

// A form that calls a server action and shows what went wrong beside its
// buttons, instead of leaving the person on an error page. With `confirm`, the
// submit first asks, in a dialog, before anything happens. Buttons and fields
// inside are disabled while the action runs. Success shows as a toast. With
// `saveBar`, a floating Save bar appears once a field changes and replaces the
// form's own submit button.
export function ActionForm({
  action,
  confirm,
  successMessage,
  onSuccess,
  saveBar,
  className,
  children,
}: {
  action: (formData: FormData) => Promise<ActionResult | unknown>;
  confirm?: ActionConfirm;
  /** Shown after the action succeeds. */
  successMessage?: string;
  /** Called once the action succeeds, for example to close a dialog it sits in. */
  onSuccess?: () => void;
  saveBar?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  const held = useRef<FormData | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  function run(fd: FormData) {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = (await action(fd)) as { error?: string } | undefined | null;
      if (result && typeof result === 'object' && typeof result.error === 'string') setError(result.error);
      else {
        if (saveBar) {
          setDirty(false);
          setSaved(true);
        } else if (successMessage) {
          showToast({ variant: 'success', message: successMessage });
        }
        onSuccess?.();
      }
      setOpen(false);
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (confirm) {
      held.current = fd;
      setOpen(true);
    } else {
      run(fd);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onInput={saveBar ? (e) => setDirty(isFormDirty(e.currentTarget)) : undefined}
      onReset={() => {
        setDirty(false);
        setError(null);
      }}
      className={className}
      aria-busy={isPending}
    >
      <fieldset disabled={isPending} className="contents">
        {children}
      </fieldset>
      {saveBar && (
        <ToastSave
          state={isPending ? 'loading' : saved ? 'success' : dirty ? 'initial' : 'hidden'}
          onReset={() => formRef.current?.reset()}
        />
      )}
      {error && !open && (
        <p role="alert" className="mt-1 basis-full text-pretty text-caption text-danger">
          {error}
        </p>
      )}
      {confirm && (
        <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{confirm.title}</DialogTitle>
              <DialogDescription className="text-pretty">{confirm.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant={confirm.destructive ? 'destructive' : 'default'}
                disabled={isPending}
                aria-busy={isPending}
                onClick={() => held.current && run(held.current)}
              >
                {isPending ? 'Working…' : confirm.confirmLabel}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </form>
  );
}
