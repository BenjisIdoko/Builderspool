import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanIdentity } from './identity';

test('cleanIdentity accepts an 11-digit NIN or BVN and strips spaces', () => {
  assert.deepEqual(cleanIdentity('NIN', '123 4567 8901'), { type: 'NIN', number: '12345678901' });
  assert.deepEqual(cleanIdentity('BVN', '22222222222'), { type: 'BVN', number: '22222222222' });
});

test('cleanIdentity rejects a wrong length, letters and an unknown type', () => {
  assert.equal(cleanIdentity('NIN', '1234567890'), null);
  assert.equal(cleanIdentity('BVN', '1234567890a'), null);
  assert.equal(cleanIdentity('PASSPORT', '12345678901'), null);
});
