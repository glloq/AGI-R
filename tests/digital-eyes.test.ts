import { expect, test } from 'vitest';
import { digitalEmotion, digitalStage } from '../src/rendering/console/digital-eyes';

test('IA-4 : chaque visage du terminal a son émotion numérique, le calme sinon', () => {
  expect(digitalEmotion('happy')).toBe('happy');
  expect(digitalEmotion('mischief')).toBe('amused');
  expect(digitalEmotion('scanning')).toBe('thinking');
  expect(digitalEmotion('error')).toBe('panic');
  expect(digitalEmotion('friendly')).toBe('neutral');
  expect(digitalEmotion(undefined)).toBe('neutral');
});

test('IA-4 : « réfléchit » balaie, charge puis calcule, et recommence ; « fière » coche une fois puis reste', () => {
  expect(digitalStage('thinking', 0.5)).toMatchObject({ a: 'scanA', b: 'scanA' });
  expect(digitalStage('thinking', 2.2).a).toBe('loadA');
  expect(digitalStage('thinking', 3.2).a).toBe('computeA');
  expect(digitalStage('thinking', 3.85 + 0.5).a).toBe('scanA');
  expect(digitalStage('proud', 20)).toEqual({ a: 'proud', b: 'proud', f: 0 });
  expect(digitalStage('neutral', 5)).toEqual({ a: 'neutral', b: 'neutral', f: 0 });
});
