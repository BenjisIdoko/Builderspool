import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldOpenRow } from './rowAction';

const plainCell = { closest: () => null };
const onAButton = { closest: () => ({}) };

test('a click on plain cell text opens the row', () => assert.equal(shouldOpenRow(plainCell, ''), true));
test('a click on a control leaves the row alone', () => assert.equal(shouldOpenRow(onAButton, ''), false));
test('selecting text to copy does not open the row', () => assert.equal(shouldOpenRow(plainCell, 'ORD-1'), false));
