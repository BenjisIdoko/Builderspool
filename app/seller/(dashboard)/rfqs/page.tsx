import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSellerIdFromSession } from '@/lib/seller/session';
import { getSellerRfqs } from '@/lib/queries/sheets';
import { EmptyState } from '@/components/empty-state/empty-state';
import { EmptyListIllustration } from '@/components/empty-state/illustrations';
import { SellerRfqList } from '@/components/seller/rfq-list';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'RFQs' };

export default async function SellerRfqsPage() {
  const sellerId = await getSellerIdFromSession();
  if (!sellerId) redirect('/seller/login');
  const rfqs = await getSellerRfqs(sellerId);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20 [&>*]:max-w-5xl">
      <h1 className="mb-6 text-heading-lg text-ink">RFQs</h1>

      {rfqs.length === 0 ? (
        <div className="rounded-lg bg-card-alt">
          <EmptyState
            illustration={EmptyListIllustration}
            variant="inline"
            as="p"
            title="No requests right now"
            description="You get requests for the categories and delivery zones BuildersPool has approved for you. Ask for more in Settings."
          >
            <Button asChild variant="outline">
              <Link href="/seller/settings">Open Settings</Link>
            </Button>
          </EmptyState>
        </div>
      ) : (
        <SellerRfqList rfqs={rfqs} />
      )}
    </div>
  );
}
