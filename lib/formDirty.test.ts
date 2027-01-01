import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFormDirty } from './formDirty';

const form = (...elements: object[]) => ({ elements }) as unknown as HTMLFormElement;
const text = (value: string, defaultValue = value) => ({ type: 'text', name: 'n', value, defaultValue });
const box = (checked: boolean, defaultChecked = checked) => ({ type: 'checkbox', name: 'c', checked, defaultChecked });

test('an untouched form is clean', () => {
  assert.equal(isFormDirty(form(text('Ada'), box(true), { type: 'submit', name: '', value: 'Save' })), false);
});

test('a changed field or tick makes it dirty, and changing it back does not', () => {
  assert.equal(isFormDirty(form(text('Adaeze', 'Ada'))), true);
  assert.equal(isFormDirty(form(box(false, true))), true);
  assert.equal(isFormDirty(form(text('Ada', 'Ada'))), false);
});

test('fields that are not sent are ignored', () => {
  assert.equal(isFormDirty(form({ type: 'text', name: '', value: 'x', defaultValue: '' })), false);
});
