import { formatNaira } from '@/lib/format';

// How much of the 30-day limit a seller has used. Text first, so it reads without the bar.
export function LimitMeter({ used, monthly, level }: { used: number; monthly: number | null; level: 'OK' | 'WARN' | 'FULL' }) {
  if (monthly === null) {
    return <p className="text-sm text-ink">No monthly limit on your account.</p>;
  }
  const pct = monthly > 0 ? Math.min(100, Math.round((used / monthly) * 100)) : 100;
  const bar = level === 'FULL' ? 'bg-danger' : level === 'WARN' ? 'bg-warning' : 'bg-brand';
  const note =
    level === 'FULL'
      ? 'You have reached this month’s limit. Add more verification to raise it.'
      : level === 'WARN'
        ? `You have used ${pct}% of this month’s limit. Add more verification to raise it.`
        : null;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-semibold text-ink tabular-nums">
          {formatNaira(used)} <span className="font-normal text-muted-foreground">of {formatNaira(monthly)}</span>
        </span>
        <span className="text-xs text-muted-foreground">accepted in the last 30 days</span>
      </div>
      <div
        role="progressbar"
        aria-label="Share of your 30-day limit used"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-hairline"
      >
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <p className="mt-2 text-pretty text-sm text-ink">{note}</p>}
    </div>
  );
}
