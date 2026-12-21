import { prisma } from '@/lib/prisma';

type Tx = { $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown> };
export type LockClient = { $transaction: <T>(fn: (tx: Tx) => Promise<T>, options?: { maxWait?: number; timeout?: number }) => Promise<T> };

/**
 * Runs `work` while holding a per-seller lock, so two accepts by the same seller cannot both read the
 * same 30-day total and together go over their limit. The lock is held until `work` has finished and
 * committed on its own connection, then released when this transaction ends.
 */
export async function withSellerAcceptLock<T>(sellerId: string, work: () => Promise<T>, client: LockClient = prisma as unknown as LockClient): Promise<T> {
  return client.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'seller-accept:' + sellerId}))`;
      return work();
    },
    { maxWait: 10000, timeout: 30000 },
  );
}
