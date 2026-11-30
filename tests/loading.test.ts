import { expect, it } from 'vitest';
import { economyLoading, LoadingGovernor } from '../src/core/loading';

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

it('ralentit sur un pic et attend trois mesures stables avec temporisation', () => {
  const governor = new LoadingGovernor('auto', false);
  governor.observe(1000, 40, 55, 50, false, false);
  expect(governor.economy).toBe(true);
  for (const time of [1500, 2000, 2500]) governor.observe(time, 10, 50, 50, false, false);
  expect(governor.economy).toBe(true);
  governor.resetWindow();
  for (const time of [3500, 4000]) governor.observe(time, 10, 50, 50, false, false);
  expect(governor.economy).toBe(true);
  governor.observe(4500, 10, 50, 50, true, false);
  expect(governor.economy).toBe(true);
  governor.observe(5000, 10, 50, 50, false, false);
  expect(governor.economy).toBe(false);
  expect(governor.changes).toBe(2);
});
