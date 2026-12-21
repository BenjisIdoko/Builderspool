import Link from 'next/link';
import { CheckCircleIcon, CircleIcon } from '@phosphor-icons/react/ssr';
import { formatNaira } from '@/lib/format';
import { nextLevelNeeds } from '@/lib/verification/progress';
import type { Tier, TierFacts, TierLimits } from '@/lib/verification/tiers';
import { LimitMeter } from '@/components/seller/limit-meter';

const CARD = 'rounded-card bg-card-alt p-5 shadow-[0_0_0_1px_var(--color-hairline)] sm:p-6';

// Where a seller stands: their level, what it lets them sell, and what moves them up.
export function VerificationLevelCard({
  tier,
  facts,
  limits,
  used,
  level,
  detailsHref = '/seller/settings',
  verifyHref = '/seller/kyc',
}: {
  tier: Tier;
  facts: TierFacts;
  limits: TierLimits;
  used: number;
  level: 'OK' | 'WARN' | 'FULL';
  detailsHref?: string;
  verifyHref?: string;
}) {
  const needs = nextLevelNeeds(tier, facts);
  const startingOut = tier === 0 && needs?.goal === 'Start selling';
  return (
    <section aria-labelledby="level-heading" className={CARD}>
      <h2 id="level-heading" className="mb-1 text-heading-sm text-ink">
        Your verification level: Tier {tier}
      </h2>
      <p className="mb-4 max-w-[64ch] text-pretty text-sm text-muted-foreground">
        {limits.single === null && limits.monthly === null
          ? 'No sales limit applies to you.'
          : `You can accept up to ${limits.monthly === null ? 'any amount' : formatNaira(limits.monthly)} in 30 days, and up to ${limits.single === null ? 'any amount' : formatNaira(limits.single)} in one order.`}
      </p>
      {limits.monthly !== null && (
        <div className="mb-5">
          <LimitMeter used={used} monthly={limits.monthly} level={level} />
        </div>
      )}

      {needs && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">{needs.goal}</h3>
          <ul className="mb-3 flex flex-col gap-1.5">
            {needs.missing.length === 0 ? (
              <li className="flex items-center gap-2 text-sm text-ink">
                <CheckCircleIcon aria-hidden weight="fill" className="size-4 text-success" />
                Nothing left to add.
              </li>
            ) : (
              needs.missing.map((m) => (
                <li key={m} className="flex items-center gap-2 text-sm text-ink">
                  <CircleIcon aria-hidden className="size-4 text-muted-foreground" />
                  {m}
                </li>
              ))
            )}
          </ul>
          <Link
            href={startingOut ? detailsHref : verifyHref}
            className="rounded-sm text-sm font-semibold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {startingOut ? 'Add your details' : 'Open verification'}
          </Link>
        </div>
      )}
    </section>
  );
}
