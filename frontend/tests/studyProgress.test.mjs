import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentage } from '../src/utils/studyProgress.ts';

test('empty session and before first answer', () => {
  assert.equal(percentage(0, 0), 0);
  assert.equal(percentage(0, 3), 0);
});
test('progress and correct answers are rounded independently', () => {
  assert.equal(percentage(1, 3), 33);
  assert.equal(percentage(2, 3), 67);
  assert.equal(percentage(3, 3), 100);
  assert.equal(percentage(1, 2), 50);
});
