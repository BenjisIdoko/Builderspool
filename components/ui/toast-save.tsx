'use client';

import { AnimatePresence, motion } from 'motion/react';
import { CheckCircleIcon, CircleNotchIcon, InfoIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';

// Adapted from 21st.dev/@yadwinder/components/toast-save. It floats, so appearing never
// moves the page. Its Save button submits the form it sits in.
export function ToastSave({ state, onReset }: { state: 'hidden' | 'initial' | 'loading' | 'success'; onReset: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))]">
      <AnimatePresence>
        {state !== 'hidden' && (
          <motion.div
            className="pointer-events-auto flex min-h-14 items-center gap-4 rounded-card border border-hairline bg-surface py-2 pr-2 pl-4 shadow-lg"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <p role="status" className="flex items-center gap-2 pr-2 text-sm font-semibold whitespace-nowrap text-ink">
              {state === 'loading' ? (
                <CircleNotchIcon className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
              ) : state === 'success' ? (
                <CheckCircleIcon weight="fill" className="size-5 text-success" aria-hidden />
              ) : (
                <InfoIcon className="size-5 text-slate" aria-hidden />
              )}
              {state === 'loading' ? 'Saving' : state === 'success' ? 'Changes saved' : 'Unsaved changes'}
            </p>
            {state === 'initial' && (
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" onClick={onReset}>
                  Reset
                </Button>
                <Button type="submit">Save</Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
