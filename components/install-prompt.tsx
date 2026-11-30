'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ExportIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Chrome/Edge/Samsung on Android fire this before they would offer to install.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const HIDE_FOR_MS = 30 * 24 * 60 * 60 * 1000; // after "Not now", ask again in 30 days
const SHOW_AFTER_MS = 4000; // let the page settle before asking

function storageKey(app: string) {
  return `bp-install-dismissed:${app}`;
}

function recentlyDismissed(app: string): boolean {
  try {
    const at = Number(localStorage.getItem(storageKey(app)));
    return Number.isFinite(at) && at > 0 && Date.now() - at < HIDE_FOR_MS;
  } catch {
    return false;
  }
}

function rememberDismissed(app: string) {
  try {
    localStorage.setItem(storageKey(app), String(Date.now()));
  } catch {
    // Private mode: the prompt may come back next visit, which is fine.
  }
}

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isPhoneOrTablet(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

// iPhone/iPad Safari has no install event: people add the site from the Share
// menu. Other iOS browsers and in-app browsers (WhatsApp, Instagram) cannot.
function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|WhatsApp/.test(ua);
}

/**
 * A small card above the bottom tabs that offers to add the site to the home
 * screen. Phones and tablets only, never once installed, and "Not now" hides it
 * for 30 days. `app` keeps the shop and the seller portal separate.
 */
export function InstallPrompt({ app, name, className }: { app: string; name: string; className?: string }) {
  const [mode, setMode] = useState<'android' | 'ios' | null>(null);
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isInstalled() || !isPhoneOrTablet() || recentlyDismissed(app)) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const showSoon = (next: 'android' | 'ios') => {
      setMode(next);
      timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    };

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
      showSoon('android');
    };
    const onInstalled = () => {
      setVisible(false);
      setMode(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    if (isIosSafari()) showSoon('ios');

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [app]);

  if (!mode) return null;

  function dismiss() {
    rememberDismissed(app);
    setVisible(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'dismissed') rememberDismissed(app);
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-labelledby="install-title"
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        'fixed inset-x-3 z-50 mx-auto max-w-md rounded-card bg-surface p-4 shadow-[0_0_0_1px_var(--color-hairline),0_8px_24px_rgba(11,31,58,0.14)]',
        'transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={44}
          height={44}
          className="size-11 shrink-0 rounded-[10px] outline outline-1 -outline-offset-1 outline-black/10"
        />
        <div className="min-w-0 flex-1">
          <p id="install-title" className="text-body font-semibold text-ink text-balance">
            Add {name} to your home screen
          </p>
          {mode === 'ios' ? (
            <p className="mt-0.5 text-pretty text-body-sm text-muted-foreground">
              Tap <ExportIcon aria-label="Share" className="inline size-4 align-[-2px] text-ink" /> Share, then{' '}
              <span className="font-medium text-ink">Add to Home Screen</span>.
            </p>
          ) : (
            <p className="mt-0.5 text-pretty text-body-sm text-muted-foreground">Open it in one tap, like an app.</p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96]"
        >
          <XIcon className="size-5" />
        </button>
      </div>
      {mode === 'android' && (
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={dismiss}>
            Not now
          </Button>
          <Button type="button" onClick={install}>
            Add to home screen
          </Button>
        </div>
      )}
    </div>
  );
}
