import Link from 'next/link';
import { CaretRightIcon, CheckCircleIcon, CircleIcon, ClockIcon, InfoIcon, MinusCircleIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { Button } from '@/components/ui/button';
import { groupSteps, type Checklist, type ChecklistStep, type StepStatus } from '@/lib/onboarding/types';

// One card for every onboarding checklist. It leads with the one step to do now, lists what is
// still open, and folds away what is finished. Every row links to the screen that fixes it.
const LOOK: Record<StepStatus, { Icon: typeof CircleIcon; weight: 'fill' | 'regular'; tone: string }> = {
  done: { Icon: CheckCircleIcon, weight: 'fill', tone: 'text-success' },
  todo: { Icon: CircleIcon, weight: 'regular', tone: 'text-brand' },
  waiting: { Icon: ClockIcon, weight: 'fill', tone: 'text-warning-text' },
  problem: { Icon: WarningIcon, weight: 'fill', tone: 'text-danger' },
  blocked: { Icon: MinusCircleIcon, weight: 'regular', tone: 'text-muted-foreground' },
  info: { Icon: InfoIcon, weight: 'fill', tone: 'text-slate' },
};

function statusLabel(step: ChecklistStep): string {
  switch (step.status) {
    case 'done':
      return 'Done';
    case 'todo':
      return 'To do';
    case 'waiting':
      return step.waitingOn === 'BuildersPool' ? 'Waiting on BuildersPool' : 'Waiting on you';
    case 'problem':
      return 'Needs attention';
    case 'blocked':
      return 'Next';
    default:
      return 'For your information';
  }
}

function StepRow({ step }: { step: ChecklistStep }) {
  const { Icon, weight, tone } = LOOK[step.status];
  const body = (
    <>
      <Icon weight={weight} className={`mt-0.5 size-5 shrink-0 ${tone}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">
          {step.title}
          <span className="sr-only">: {statusLabel(step)}</span>
        </span>
        <span className="block max-w-[64ch] text-sm text-muted-foreground">{step.detail}</span>
      </span>
      {step.href && <CaretRightIcon className="size-4 shrink-0 self-center text-muted-foreground" aria-hidden />}
    </>
  );
  const row = 'flex items-start gap-3 rounded-md px-2 py-3';

  return (
    <li>
      {step.href ? (
        <Link href={step.href} className={`${row} hover:bg-well`}>
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

export function ChecklistCard({ title, checklist }: { title: string; checklist: Checklist }) {
  const { next, later, done, notes } = groupSteps(checklist.steps);
  const left = checklist.total - checklist.done;
  const pct = checklist.total === 0 ? 0 : Math.round((checklist.done / checklist.total) * 100);
  const folded = [done.length && `${done.length} done`, notes.length && `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`]
    .filter(Boolean)
    .join(', ');

  return (
    <section aria-labelledby="checklist-heading" className="mb-8 rounded-card bg-card-alt p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="checklist-heading" className="text-heading-md text-ink">
          {title}
        </h2>
        <span className="text-sm font-semibold text-ink tabular-nums">{left} left</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${title}: ${pct}% done`}>
        <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
      </div>

      {next && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-md border border-hairline bg-surface p-4">
          <div className="min-w-0 flex-1 basis-60">
            <p className={`text-caption font-semibold ${LOOK[next.status].tone}`}>{next.status === 'problem' ? 'Fix this now' : 'Do this next'}</p>
            <h3 className="mt-1 text-body font-semibold text-ink">{next.title}</h3>
            <p className="max-w-[64ch] text-sm text-muted-foreground">{next.detail}</p>
          </div>
          {next.href && next.cta && (
            <Button asChild className="max-sm:w-full">
              <Link href={next.href}>{next.cta}</Link>
            </Button>
          )}
        </div>
      )}

      {later.length > 0 && (
        <ol className="mt-2 divide-y divide-hairline">
          {later.map((step) => (
            <StepRow key={step.id} step={step} />
          ))}
        </ol>
      )}

      {folded && (
        <details className="group mt-2 border-t border-hairline pt-2">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-2 text-sm font-semibold text-muted-foreground hover:bg-well [&::-webkit-details-marker]:hidden">
            <CaretRightIcon className="size-4 transition-transform group-open:rotate-90" aria-hidden />
            {folded}
          </summary>
          <ul className="divide-y divide-hairline">
            {[...done, ...notes].map((step) => (
              <StepRow key={step.id} step={step} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
