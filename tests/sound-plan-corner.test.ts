import { expect, test } from 'vitest';
import { storeyChip } from '../src/apps/sound-editor/plan-corner';

test('Sons : les étages du plan ont un nom court (RDC, +1, +2)', () => {
  expect([0, 1, 2].map(storeyChip)).toEqual(['RDC', '+1', '+2']);
});
