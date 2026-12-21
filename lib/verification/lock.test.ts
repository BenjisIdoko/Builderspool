import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withSellerAcceptLock, type LockClient } from './lock';

function fakeClient(log: string[]): LockClient {
  return {
    $transaction: async (fn) => {
      log.push('begin');
      try {
        return await fn({ $executeRaw: async () => { log.push('lock'); return 1; } });
      } finally {
        log.push('end');
      }
    },
  };
}

test('withSellerAcceptLock takes the seller lock before the work runs, and holds it until the work is done', async () => {
  const log: string[] = [];
  const out = await withSellerAcceptLock('seller-1', async () => { log.push('work'); return 42; }, fakeClient(log));
  assert.equal(out, 42);
  assert.deepEqual(log, ['begin', 'lock', 'work', 'end']);
});

test('withSellerAcceptLock lets an error from the work through and still releases the lock', async () => {
  const log: string[] = [];
  await assert.rejects(withSellerAcceptLock('seller-1', async () => { throw new Error('over the limit'); }, fakeClient(log)), /over the limit/);
  assert.deepEqual(log, ['begin', 'lock', 'end']);
});
