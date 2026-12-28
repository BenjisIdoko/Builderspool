import { EmptyState } from '@/components/empty-state/empty-state';
import { EmptyListIllustration } from '@/components/empty-state/illustrations';
import Link from 'next/link';
import {
  AlarmIcon,
  ClockIcon,
  StackIcon,
  TrophyIcon,
  CheckCircleIcon,
  IdentificationCardIcon,
  WarningIcon,
  SealCheckIcon,
  ChartLineUpIcon,
  ArrowRightIcon,
} from '@phosphor-icons/react/ssr';
import { getSellerActor } from '@/lib/seller/session';
import { getSellerOnboarding } from '@/lib/onboarding/seller';
import { tiersEnabled } from '@/lib/verification/access';
import { getSellerLimitStatus } from '@/lib/verification/usage';
import { loadTierFacts } from '@/lib/verification/sync';
import { VerificationLevelCard } from '@/components/seller/verification-level-card';
import { ChecklistCard } from '@/components/checklist-card';
import { getSellerProfile, getOpenCyclesForSeller, getSellerBids, getSellerAllocations } from '@/lib/queries/sellerPortal';
import { formatNaira, formatLagosClock, formatLagosDateTime, formatQuantity } from '@/lib/format';
import { pillClass, payoutStatusTone } from '@/lib/statusColors';
import { BidDialog } from '@/components/seller/bid-dialog';
import { VerifyEmailBanner } from '@/components/verify-email-banner';
import { KpiCard } from '@/components/kpi-card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PAYOUT_LABEL } from '@/lib/labels';

const QUICK_ACTIONS = [
  { href: '/seller/rfqs', label: 'Answer open RFQs' },
  { href: '/seller/bids', label: 'Review my bids' },
  { href: '/seller/allocations', label: 'View payout schedule' },
];

export default async function SellerDashboardPage() {
  const actor = (await getSellerActor())!;
  const sellerId = actor.sellerId;
  // The owner sees the setup checklist until it is complete; staff cannot do the owner-only steps.
  const onboarding = actor.isOwner ? await getSellerOnboarding(sellerId) : null;
  const showChecklist = !!onboarding && !onboarding.complete;
  const tiersOn = await tiersEnabled();
  const levelInfo = tiersOn ? await Promise.all([getSellerLimitStatus(sellerId), loadTierFacts(sellerId)]) : null;
  const [profile, cycles, bids, allocations] = await Promise.all([
    getSellerProfile(sellerId),
    getOpenCyclesForSeller(sellerId),
    getSellerBids(sellerId),
    getSellerAllocations(sellerId),
  ]);

  const today = new Date();
  const closingToday = cycles.filter((c) => {
    const cutoff = c.cutoffAt;
    return (
      cutoff.getFullYear() === today.getFullYear() &&
      cutoff.getMonth() === today.getMonth() &&
      cutoff.getDate() === today.getDate()
    );
  }).length;
  const openBids = bids.filter((b) => b.status === 'SUBMITTED').length;
  const pendingPayouts = allocations.filter((a) => a.payoutStatus !== 'PAID').length;

  const kpiCards = [
    {
      label: 'Open pools',
      value: String(cycles.length),
      icon: StackIcon,
      tone: 'info' as const,
      chip: `${cycles.filter((c) => c.myBid).length} bid on`,
    },
    {
      label: 'Closing today',
      value: String(closingToday),
      icon: AlarmIcon,
      tone: closingToday > 0 ? ('danger' as const) : ('success' as const),
      chip: closingToday > 0 ? 'Urgent' : 'None today',
    },
    {
      label: 'Bids submitted',
      value: String(bids.length),
      icon: ClockIcon,
      tone: 'info' as const,
      chip: `${openBids} still open`,
    },
    {
      label: 'Awarded',
      value: String(allocations.length),
      icon: TrophyIcon,
      tone: pendingPayouts > 0 ? ('warning' as const) : ('success' as const),
      chip: pendingPayouts > 0 ? `${pendingPayouts} pending payout` : 'All paid out',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        {tiersOn ? (
          <Link href="/seller/kyc" className="-my-2 inline-flex items-center rounded-full py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Badge variant="outline" className={pillClass(profile!.suspendedAt || profile!.kycStatus === 'SUSPENDED' ? 'danger' : 'info')}>
              <SealCheckIcon weight="fill" className="size-3" />
              {profile!.suspendedAt || profile!.kycStatus === 'SUSPENDED' ? 'Account suspended' : `Tier ${profile!.verificationTier}`}
            </Badge>
          </Link>
        ) : profile!.kycStatus === 'APPROVED' ? (
          <Badge variant="outline" className={pillClass('success')}>
            <SealCheckIcon weight="fill" className="size-3" />
            KYC verified
          </Badge>
        ) : (
          <Link href="/seller/kyc" className="-my-2 inline-flex items-center rounded-full py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Badge
              variant="outline"
              className={pillClass(
                profile!.kycStatus === 'PENDING'
                  ? 'warning'
                  : profile!.kycStatus === 'REJECTED' || profile!.kycStatus === 'SUSPENDED'
                    ? 'danger'
                    : 'neutral',
              )}
            >
              {profile!.kycStatus === 'PENDING'
                ? 'KYC pending review'
                : profile!.kycStatus === 'REJECTED'
                  ? 'KYC rejected — resubmit to bid'
                  : profile!.kycStatus === 'SUSPENDED'
                    ? 'Account suspended'
                    : 'Complete KYC to bid'}
            </Badge>
          </Link>
        )}
        <Badge variant="outline" className={pillClass('info')}>
          <ChartLineUpIcon weight="fill" className="size-3" />
          Trust score {profile!.trustScore}
        </Badge>
      </div>
      <h1 className="mb-1 text-heading-lg text-ink">
        {profile!.user.businessName ?? profile!.user.name}
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">Serving {profile!.regionsServed.join(', ')}</p>

      {/* Identity (badges, business name, region) renders first — the
          verify-email nudge is real but secondary, so it no longer sits
          above the seller's own name on a fresh page load. */}
      {!profile!.user.emailVerifiedAt && <VerifyEmailBanner />}

      {levelInfo && (
        <div className="mb-8">
          <VerificationLevelCard
            tier={levelInfo[0].tier}
            facts={levelInfo[1]}
            limits={levelInfo[0].limits}
            used={levelInfo[0].used}
            level={levelInfo[0].level}
          />
        </div>
      )}

      {showChecklist && onboarding && (
        <ChecklistCard
          title="Get ready to sell"
          intro="Five short steps before your first bid. Each row shows who has the next move."
          checklist={onboarding}
        />
      )}

      {!showChecklist && !tiersOn && profile!.kycStatus !== 'APPROVED' && (
        <Link
          href="/seller/kyc"
          className={`mb-8 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm transition-colors ${
            profile!.kycStatus === 'PENDING'
              ? 'border-warning/40 bg-warning-soft/60 text-warning-text hover:bg-warning-soft'
              : 'border-danger/40 bg-danger-soft/60 text-danger hover:bg-danger-soft'
          }`}
        >
          {profile!.kycStatus === 'PENDING' ? (
            <IdentificationCardIcon className="size-4 shrink-0" />
          ) : (
            <WarningIcon className="size-4 shrink-0" />
          )}
          {profile!.kycStatus === 'PENDING'
            ? 'Your KYC submission is pending admin review.'
            : profile!.kycStatus === 'REJECTED'
              ? `KYC rejected: ${profile!.kycRejectionReason ?? 'see details'} — resubmit to unlock payouts.`
              : 'Complete KYC verification to unlock payouts.'}
          <span className="ml-auto font-semibold underline">
            {profile!.kycStatus === 'NOT_SUBMITTED' ? 'Start now' : 'View'} →
          </span>
        </Link>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpiCards.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </div>

      <div className="mb-14 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_280px] lg:items-start">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-label text-slate uppercase">Recent awards</h2>
            <Link href="/seller/allocations" className="-my-3 rounded-sm py-3 text-sm font-semibold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              View all →
            </Link>
          </div>
          {allocations.length === 0 ? (
            <div className="rounded-card bg-card-alt px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">Nothing awarded to you yet.</p>
            </div>
          ) : (
            <>
            <div className="flex flex-col gap-2 md:hidden">
              {allocations.slice(0, 6).map((a) => (
                <div key={a.id} className="rounded-card bg-card-alt px-3.5 py-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">#{a.id.slice(-6).toUpperCase()}</span>
                    <Badge variant="outline" className={pillClass(payoutStatusTone(a.payoutStatus))}>
                      {PAYOUT_LABEL[a.payoutStatus]}
                    </Badge>
                  </div>
                  <div className="truncate text-xs text-slate">
                    {a.bid.material.name} · {formatQuantity(a.quantityFilled, a.bid.material.unit)}
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-ink">
                    {formatNaira(Number(a.bid.unitPrice) * a.quantityFilled)}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden overflow-hidden rounded-card bg-card-alt md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Material</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Payout</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allocations.slice(0, 6).map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="py-3 font-semibold text-ink" title={a.id}>
                        <Link data-row-action href="/seller/allocations" className="hover:underline">
                          #{a.id.slice(-6).toUpperCase()}
                        </Link>
                      </TableCell>
                      <TableCell className="py-3 text-ink">
                        <div className="max-w-40 truncate">{a.bid.material.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatQuantity(a.quantityFilled, a.bid.material.unit)}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-right font-semibold tabular-nums text-ink">
                        {formatNaira(Number(a.bid.unitPrice) * a.quantityFilled)}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge variant="outline" className={pillClass(payoutStatusTone(a.payoutStatus))}>
                          {PAYOUT_LABEL[a.payoutStatus]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </div>

        <div className="rounded-card bg-card-alt p-4.5">
          <div className="mb-3 text-xs font-semibold tracking-wide text-slate uppercase">Quick actions</div>
          <div className="flex flex-col">
            {QUICK_ACTIONS.map((action, i) => (
              <Link
                key={action.href}
                href={action.href}
                className={`-mx-2 flex min-h-11 items-center justify-between gap-2 rounded-md px-2 text-sm font-medium text-ink outline-none transition-colors duration-150 hover:bg-well focus-visible:ring-2 focus-visible:ring-ring ${
                  i < QUICK_ACTIONS.length - 1 ? 'border-b border-border rounded-b-none' : ''
                }`}
              >
                {action.label}
                <ArrowRightIcon className="size-3.5 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <h2 className="mb-1 text-heading-md text-ink">Open demand pools</h2>
      <p className="mb-6 max-w-[64ch] text-pretty text-sm text-muted-foreground">You won&rsquo;t see other bids or buyer names.</p>

      {cycles.length === 0 ? (
        <div className="rounded-lg bg-card-alt">
          <EmptyState
            illustration={EmptyListIllustration}
            variant="inline"
            as="p"
            title="No open demand pools right now"
            description="New pools in your regions appear here as buyers' orders are pooled."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {cycles.map((cycle) => (
            <div key={cycle.id} className="flex flex-col rounded-card bg-card-alt p-5">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate">
                  {cycle.region ?? 'National'}
                </span>
                <span className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                  <ClockIcon className="size-3" />
                  {cycle.canBid
                    ? `Bids close ${formatLagosClock(cycle.bidsCloseAt)}`
                    : cycle.poolClosesAt
                      ? `Pool closes ${formatLagosDateTime(cycle.poolClosesAt)}`
                      : formatLagosDateTime(cycle.cutoffAt)}
                </span>
              </div>

              <div className="mb-0.5 text-base font-semibold text-ink">{cycle.material.name}</div>
              <div className="mb-3.5 text-xs text-muted-foreground">{cycle.material.category}</div>
              {cycle.material.spec && (
                <div className="mb-4 text-xs leading-relaxed text-slate">{cycle.material.spec}</div>
              )}

              <div className="mb-1 flex justify-between text-sm">
                <span className="text-slate">Pooled demand</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatQuantity(cycle.totalQuantityRequested, cycle.material.unit)}
                </span>
              </div>

              {cycle.myBid && (
                <div className="mt-3 flex items-start gap-1.5 rounded-md bg-well px-3 py-2.5 text-xs tabular-nums text-ink">
                  <CheckCircleIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
                  <span>
                    Your bid: <span className="font-semibold">{formatNaira(cycle.myBid.unitPrice)}</span> for{' '}
                    <span className="font-semibold">
                      {formatQuantity(cycle.myBid.quantityOffered, cycle.material.unit)}
                    </span>
                  </span>
                </div>
              )}

              <div className="mt-auto pt-4">
                {cycle.canBid ? (
                  <BidDialog cycle={cycle} />
                ) : (
                  <p className="text-pretty text-xs text-muted-foreground">
                    Still collecting demand. Blind bidding opens when the pool closes
                    {cycle.poolClosesAt
                      ? ` at ${formatLagosClock(cycle.poolClosesAt)}`
                      : ''}
                    .
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
