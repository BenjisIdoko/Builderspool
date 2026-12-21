import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchBankCode } from './resolveAccount';

const banks = [
  { name: 'Guaranty Trust Bank', code: '058' },
  { name: 'Access Bank', code: '044' },
  { name: 'Access Bank (Diamond)', code: '063' },
  { name: 'Zenith Bank', code: '057' },
];

test('matchBankCode finds a bank by exact name, ignoring case and spacing', () => {
  assert.equal(matchBankCode(banks, '  zenith   bank '), '057');
});

test('matchBankCode prefers the exact name over a longer name that contains it', () => {
  assert.equal(matchBankCode(banks, 'Access Bank'), '044');
});

test('matchBankCode accepts the common short form GTBank', () => {
  assert.equal(matchBankCode(banks, 'GTBank'), '058');
});

test('matchBankCode returns null when nothing matches, so the save falls back to what was typed', () => {
  assert.equal(matchBankCode(banks, 'Some Unknown Bank'), null);
  assert.equal(matchBankCode(banks, ''), null);
});
