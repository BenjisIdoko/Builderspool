import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanPhone } from './phone';

test('cleanPhone accepts a Nigerian number written with spaces or a country code and trims it', () => {
  assert.equal(cleanPhone(' 0801 234 5678 '), '0801 234 5678');
  assert.equal(cleanPhone('+234 801 234 5678'), '+234 801 234 5678');
});

test('cleanPhone rejects letters, too few digits and an empty value', () => {
  assert.equal(cleanPhone('call me'), null);
  assert.equal(cleanPhone('12345'), null);
  assert.equal(cleanPhone('   '), null);
});
