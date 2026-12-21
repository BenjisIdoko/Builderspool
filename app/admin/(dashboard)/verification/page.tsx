import { EmptyState } from '@/components/empty-state/empty-state';
import { NoResultsIllustration } from '@/components/empty-state/illustrations';
import Link from 'next/link';
import { ShieldCheckIcon, ClockIcon, XCircleIcon, IdentificationCardIcon } from '@phosphor-icons/react/ssr';
import { getPendingIdentityChecks, getSellersForVerification } from '@/lib/queries/adminVerification';
import { IdentityCheckCard } from '@/components/admin/identity-check-card';
import { getSettings } from '@/lib/settings';
import { prisma } from '@/lib/prisma';
import { SellerKycReview } from '@/components/admin/seller-kyc-review';
import { BankChangeReviewCard } from '@/components/admin/bank-change-review';
import { getBankChangeQueue } from '@/lib/queries/adminBank';
import { Avatar } from '@/components/avatar';
import { KpiCard } from '@/components/kpi-card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { KycStatus } from '@prisma/client';
import { formatLagosDate } from '@/lib/format';
import { KYC_LABEL_OPS as STATUS_LABEL } from '@/lib/labels';

const STATUS_FILTERS = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED', 'NOT_SUBMITTED'] as const;

export default async function AdminVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const validStatus = status && (STATUS_FILTERS as readonly string[]).includes(status) ? (status as KycStatus) : undefined;

  const [allSellers, settings, acceptances, bankQueue, identityQueue] = await Promise.all([
    getSellersForVerification(),
    getSettings(),
    prisma.sellerTermsAcceptance.findMany({ orderBy: { acceptedAt: 'desc' } }),
    getBankChangeQueue(),
    getPendingIdentityChecks(),
  ]);
  const currentTermsVersion = String(settings['accounts.termsVersion']);
  const expiryWarnDays = Number(settings['accounts.documentExpiryWarnDays']);
  // Latest acceptance per seller (rows arrive newest-first).
  const latestTerms = new Map<string, { version: string; at: Date }>();
  for (const a of acceptances) if (!latestTerms.has(a.sellerUserId)) latestTerms.set(a.sellerUserId, { version: a.version, at: a.acceptedAt });
  const sellers = validStatus ? allSellers.filter((s) => s.sellerProfile!.kycStatus === validStatus) : allSellers;
  const pendingCount = allSellers.filter((s) => s.sellerProfile!.kycStatus === 'PENDING').length;

  const kpiCards = [
    {
      label: 'Pending review',
      value: String(pendingCount),
      icon: ClockIcon,
      tone: pendingCount > 0 ? ('warning' as const) : ('success' as const),
      chip: pendingCount > 0 ? 'Needs action' : 'All clear',
    },
    {
      label: 'Verified',
      value: String(allSellers.filter((s) => s.sellerProfile!.kycStatus === 'APPROVED').length),
      icon: ShieldCheckIcon,
      tone: 'success' as const,
      chip: 'Eligible to bid',
    },
    {
      label: 'Rejected',
      value: String(allSellers.filter((s) => s.sellerProfile!.kycStatus === 'REJECTED').length),
      icon: XCircleIcon,
      tone: 'danger' as const,
      chip: 'Needs resubmission',
    },
    {
      label: 'Not submitted',
      value: String(allSellers.filter((s) => s.sellerProfile!.kycStatus === 'NOT_SUBMITTED').length),
      icon: IdentificationCardIcon,
      tone: 'neutral' as const,
      chip: 'No submission yet',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
      <div className="mb-1 text-xs text-muted-foreground">Admin · ops desk</div>
      <h1 className="mb-1 text-heading-lg text-ink">Vendor verification</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        Every seller&apos;s real KYC submission, reviewed here instead of buried in the general user
        directory — sellers still awaiting review are listed first.
      </p>

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {kpiCards.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} size="compact" />
        ))}
      </div>

      <section aria-labelledby="identity-queue-heading" className="mb-8">
        <h2 id="identity-queue-heading" className="mb-1 text-heading-sm text-ink">
          Identity checks <span className="font-normal text-muted-foreground tabular-nums">({identityQueue.length} waiting)</span>
        </h2>
        <p className="mb-3 max-w-[64ch] text-pretty text-sm text-muted-foreground">
          A seller sent a NIN or BVN for Tier 1. Confirm it once you have checked it. Payments to that seller are held until you do.
        </p>
        {identityQueue.length === 0 ? (
          <p className="rounded-md bg-card-alt px-4 py-3 text-sm text-muted-foreground">Nothing waiting for review.</p>
        ) : (
          <ul className="space-y-4">
            {identityQueue.map((i) => (
              <IdentityCheckCard key={i.userId} item={i} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="bank-queue-heading" className="mb-8">
        <h2 id="bank-queue-heading" className="mb-1 text-heading-sm text-ink">
          Bank-detail changes <span className="font-normal text-muted-foreground tabular-nums">({bankQueue.waiting.length} waiting)</span>
        </h2>
        <p className="mb-3 max-w-[64ch] text-pretty text-sm text-muted-foreground">
          An approved seller asked to change where payouts go and confirmed the emailed code. Payouts to that seller are held until you decide. You can require a confirmation call first.
          {bankQueue.openCodes > 0 && ` ${bankQueue.openCodes} more ${bankQueue.openCodes === 1 ? 'is' : 'are'} waiting for the seller to enter the code.`}
        </p>
        {bankQueue.waiting.length === 0 ? (
          <p className="rounded-md bg-card-alt px-4 py-3 text-sm text-muted-foreground">Nothing waiting for review.</p>
        ) : (
          <ul className="space-y-4">
            {bankQueue.waiting.map((r) => (
              <BankChangeReviewCard key={r.id} request={r} />
            ))}
          </ul>
        )}
      </section>

      <div className="mb-6 flex flex-wrap gap-1">
        <Link href="/admin/verification">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              !validStatus ? 'bg-ink text-canvas' : 'text-slate hover:bg-well hover:text-ink'
            }`}
          >
            All ({allSellers.length})
          </span>
        </Link>
        {STATUS_FILTERS.map((s) => (
          <Link key={s} href={`/admin/verification?status=${s}`}>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                validStatus === s ? 'bg-ink text-canvas' : 'text-slate hover:bg-well hover:text-ink'
              }`}
            >
              {STATUS_LABEL[s]} ({allSellers.filter((sel) => sel.sellerProfile!.kycStatus === s).length})
            </span>
          </Link>
        ))}
      </div>

      {sellers.length === 0 ? (
        <div className="rounded-lg bg-card-alt">
          <EmptyState illustration={NoResultsIllustration} variant="inline" as="p" title="No sellers match this filter" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg bg-card-alt">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seller</TableHead>
                <TableHead>Regions served</TableHead>
                <TableHead>Trust score</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>KYC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sellers.map((seller) => {
                const profile = seller.sellerProfile!;
                return (
                  <TableRow key={seller.id}>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={seller.name} className="size-8 shrink-0 text-xs" />
                        <div className="min-w-0">
                          <div className="max-w-48 truncate font-medium text-ink">
                            {seller.businessName ?? seller.name}
                          </div>
                          <div className="max-w-48 truncate text-xs text-muted-foreground">{seller.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-ink">{profile.regionsServed.join(', ')}</TableCell>
                    <TableCell className="py-3 text-ink">{profile.trustScore.toFixed(0)}</TableCell>
                    <TableCell className="py-3 text-muted-foreground">
                      {profile.kycSubmittedAt
                        ? formatLagosDate(profile.kycSubmittedAt)
                        : '—'}
                    </TableCell>
                    <TableCell className="py-3">
                      <SellerKycReview
                        sellerName={seller.businessName ?? seller.name}
                        accountBusinessName={seller.businessName}
                        profile={profile}
                        termsAccepted={latestTerms.get(seller.id) ?? null}
                        currentTermsVersion={currentTermsVersion}
                        expiryWarnDays={expiryWarnDays}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
