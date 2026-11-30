import { expect, it } from 'vitest';
import { economyLoading } from '../src/core/loading';

const strong = { cores: 8, memory: 8, firstRenderMs: 12 };

it('sélectionne avec prudence lorsque les capacités sont absentes ou limitées', () => {
  expect(economyLoading('auto', { firstRenderMs: 10 })).toBe(true);
  expect(economyLoading('auto', { ...strong, cores: 4 })).toBe(true);
  expect(economyLoading('auto', { ...strong, memory: 4 })).toBe(true);
  expect(economyLoading('auto', { ...strong, saveData: true })).toBe(true);
  expect(economyLoading('auto', { ...strong, firstRenderMs: 40 })).toBe(true);
  expect(economyLoading('auto', strong)).toBe(false);
});

it('respecte le mode de chargement explicite', () => {
  expect(economyLoading('eco', strong)).toBe(true);
  expect(economyLoading('fast', { firstRenderMs: 70, saveData: true })).toBe(false);
});
