import { describe, expect, it } from 'vitest';
import { CommandBus, EventBus } from '../src/core/bus';
import { EngineClock } from '../src/core/clock';

describe('cadence', () => {
  for (const hz of [60, 75, 120, 144]) {
    for (const rate of [20, 30] as const) {
      it(`${rate} FPS sur écran ${hz} Hz`, () => {
        const clock = new EngineClock();
        let frames = 0;
        for (let frame = 0; frame < hz * 120; frame++) {
          if (clock.advance(frame * 1000 / hz, rate, () => {})) frames++;
        }
        expect(frames).toBe(rate * 120);
        expect(clock.ticks).toBeGreaterThanOrEqual(3599);
        expect(clock.lostTicks).toBe(0);
      });
    }
  }

  it('borne le rattrapage et ignore le temps passé en pause', () => {
    const clock = new EngineClock();
    clock.advance(0, 20, () => {});
    expect(clock.advance(1000, 20, () => {})).toBe(true);
    expect(clock.ticks).toBe(3);
    expect(clock.lostTicks).toBe(27);
    expect(clock.advance(1000, 30, () => {})).toBe(false);
    clock.pause();
    expect(clock.advance(1001, 30, () => {})).toBe(false);
    expect(clock.advance(5000, 20, () => {})).toBe(true);
    expect(clock.ticks).toBe(6);
  });
});

it('livre les événements dans l’ordre, borne les cascades et libère les abonnements', () => {
  const bus = new EventBus<number>();
  const values: number[] = [];
  const unsubscribe = bus.subscribe(value => {
    values.push(value);
    if (value < 3) bus.emit(value + 1);
  });
  bus.emit(1);
  bus.flush();
  expect(values).toEqual([1, 2, 3]);
  unsubscribe();
  const stop = bus.subscribe(value => bus.emit(value));
  bus.emit(5);
  expect(() => bus.flush(2)).toThrow(/Limite/);
  stop();
  bus.flush();
  expect(values).toEqual([1, 2, 3]);
});

it('route les commandes et laisse le domaine refuser une commande', () => {
  const bus = new CommandBus<{ type: 'move'; distance: number }>();
  bus.register('move', command => command.distance >= 0);
  expect(bus.dispatch({ type: 'move', distance: -1 })).toBe(false);
  expect(bus.dispatch({ type: 'move', distance: 2 })).toBe(true);
  expect(() => bus.register('move', () => true)).toThrow();
});

it('sépare le rendu, la pause logique et le pas manuel', () => {
  const clock = new EngineClock();
  const seconds: number[] = [];
  const tick = (dt: number) => seconds.push(dt);
  expect(clock.advance(0, 20, tick, false)).toBe(true);
  expect(clock.advance(50, 20, tick, false)).toBe(true);
  expect(clock.advance(2000, 20, tick, false)).toBe(true);
  expect(clock.ticks).toBe(0);
  clock.step(tick);
  expect(seconds).toEqual([1 / 30]);
  clock.resetSimulation();
  clock.advance(2030, 20, tick);
  expect(clock.ticks).toBe(1);
  clock.advance(2064, 20, tick);
  expect(clock.ticks).toBe(2);
  expect(clock.lostTicks).toBe(0);
});

it('ignore la pause de rendu volontaire dans les intervalles mesurés', async () => {
  const { Metrics } = await import('../src/rendering/metrics');
  const metrics = new Metrics();
  for (let frame = 0; frame < 5; frame++) metrics.record(frame * 50, 2);
  metrics.interrupt();
  for (let frame = 0; frame < 5; frame++) metrics.record(10_000 + frame * 50, 2);
  const report = metrics.report();
  expect(report.fps).toBeCloseTo(20, 5);
  expect(report.intervalP99).toBe(50);
});

it('horloge : le temps restant avant la prochaine passe de rendu suit l’échéance', () => {
  const clock = new EngineClock();
  // Nothing planned before the first turn.
  expect(clock.untilRender(0)).toBe(0);
  expect(clock.advance(1000, 20, () => undefined)).toBe(true);
  expect(clock.untilRender(1000)).toBeCloseTo(50, 5);
  expect(clock.untilRender(1030)).toBeCloseTo(20, 5);
  // Due, or late: never negative.
  expect(clock.untilRender(1080)).toBe(0);
  // A late turn keeps the grid of deadlines: the next pass is at 1100, not 50 ms after this one.
  expect(clock.advance(1080, 20, () => undefined)).toBe(true);
  expect(clock.untilRender(1080)).toBeCloseTo(20, 5);
});
