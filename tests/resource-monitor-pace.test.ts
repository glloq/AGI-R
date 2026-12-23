import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ResourceMonitor } from '../src/apps/resource-monitor/monitor';
import { usineRoom } from '../src/content/maps/usine';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('Resource Monitor : une image qui se charge n’est pas analysée à chaque texture, une salle modifiée l’est aussitôt', () => {
  let room = usineRoom();
  let textures = 0;
  const key = {};
  const monitor = new ResourceMonitor({
    room: () => room,
    view: () => ({ key, content: String(textures), roots: () => ({ scene: undefined }) }),
    diagnostics: () => undefined,
    playing: () => true,
  } as unknown as ConstructorParameters<typeof ResourceMonitor>[0]);
  monitor.analyse();
  expect(monitor.cost.analyses).toBe(1);
  // Twice a second, as the running view says so, with a new texture each time.
  for (let turn = 0; turn < 12; turn++) {
    textures++;
    monitor.invalidate();
    vi.advanceTimersByTime(500);
  }
  expect(monitor.cost.analyses).toBeGreaterThan(2);
  expect(monitor.cost.analyses).toBeLessThanOrEqual(5);
  // The last picture is analysed without being asked again.
  const before = monitor.cost.analyses;
  textures++;
  monitor.invalidate();
  vi.advanceTimersByTime(2000);
  expect(monitor.cost.analyses).toBe(before + 1);
  room = { ...room };
  monitor.invalidate();
  vi.advanceTimersByTime(260);
  expect(monitor.cost.analyses).toBe(before + 2);
  monitor.dispose();
});
