import { Skeleton } from '@/components/ui/skeleton';
import { KpiRowSkeleton, TableSkeleton } from '@/components/skeletons';

export default function AdminCatalogueReferenceLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20">
      <Skeleton className="mb-8 h-7 w-72" />
      <KpiRowSkeleton count={3} />
      <TableSkeleton rows={7} cols={6} />
    </div>
  );
}
