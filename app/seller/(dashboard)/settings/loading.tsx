import { Skeleton } from '@/components/ui/skeleton';

export default function SellerSettingsLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8 sm:pt-8 sm:pb-20 [&>*]:max-w-[900px]">
      <Skeleton className="mb-6 h-8 w-32" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-52 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    </div>
  );
}
