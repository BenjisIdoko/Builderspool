import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupSteps, type ChecklistStep } from './types';

const step = (id: string, status: ChecklistStep['status'], waitingOn?: ChecklistStep['waitingOn']): ChecklistStep =>
  ({ id, title: id, detail: id, status, waitingOn });
const ids = (steps: ChecklistStep[]) => steps.map((s) => s.id);

test('the next step is a problem first, and finished or info rows are set aside', () => {
  const g = groupSteps([step('a', 'done'), step('b', 'todo'), step('c', 'problem'), step('d', 'info'), step('e', 'blocked')]);
  assert.equal(g.next?.id, 'c');
  assert.deepEqual(ids(g.later), ['b', 'e']);
  assert.deepEqual(ids(g.done), ['a']);
  assert.deepEqual(ids(g.notes), ['d']);
});

test('a step waiting on BuildersPool is never the next step', () => {
  const g = groupSteps([step('a', 'waiting', 'BuildersPool'), step('b', 'blocked'), step('c', 'waiting', 'you')]);
  assert.equal(g.next?.id, 'c');
  assert.deepEqual(ids(g.later), ['a', 'b']);
});

test('nothing to act on gives no next step', () => {
  assert.equal(groupSteps([step('a', 'waiting', 'BuildersPool'), step('b', 'done')]).next, undefined);
});
