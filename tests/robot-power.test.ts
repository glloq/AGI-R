import { describe, expect, it } from 'vitest';
import { CAPSULE_BATTERY } from '../src/content/capsule';
import { complexeRoom } from '../src/content/maps/complexe';
import { n1Room } from '../src/content/maps/une-piece';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';
import { POWER_LEVELS, powerLevel, type BatteryConfig } from '../src/runtime/robot-body';

// greg, 2026-12-22: every change of posture of R-01 costs more than the one before, and shows so.
const TICK = 1 / 30;
const room = (battery: BatteryConfig, start = 'tall') => {
  const base = createClosedRoom('conso', 'Conso', { width: 6, depth: 8, height: 2.4 });
  return { ...base, spawn: [0, 0, 2], battery, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start } }, entities: [...base.entities,
    { id: 'box', label: 'Boîte', position: [0, 0.03, 1.6], size: [0.06, 0.06, 0.06], color: '#d0603a', solid: false, grippable: true },
  ] };
};
const run = (world: World, seconds: number, throttle = 0, boost = false) => {
  for (let i = 0; i < Math.round(seconds / TICK); i++) world.drive(throttle, 0, TICK, boost);
};
/** Spent per second over 2 s, and the notch shown at the end. */
const measure = (world: World, battery: BatteryConfig, throttle = 0, boost = false) => {
  run(world, 3, 0);
  const before = world.body.charge!;
  run(world, 2, throttle, boost);
  return { cost: (before - world.body.charge!) / 2, notch: powerLevel(battery, world.body.power) };
};

describe('consommation de R-01 selon sa forme', () => {
  for (const [name, battery] of [['batterie par défaut', CAPSULE_BATTERY], ['Complexe', complexeRoom().battery!], ['N1', n1Room().battery!]] as const) {
    it(`${name} : chaque étape coûte plus et allume un cran de plus, à l’arrêt`, () => {
      const world = new World(room(battery, 'compact'));
      const steps = [measure(world, battery)];
      const then = (...actions: Parameters<World['apply']>[0][]) => {
        for (const action of actions) expect(world.apply(action), JSON.stringify(action)).toBeTruthy();
        steps.push(measure(world, battery));
      };
      then({ type: 'lamp' });
      then({ type: 'lamp' }, { type: 'mode', mode: 'tall' });
      then({ type: 'lamp' });
      then({ type: 'arms' });
      then({ type: 'grip' });
      expect(world.heldObject).toBeTruthy();
      const held = steps.at(-1)!;
      then({ type: 'mode', mode: 'humanoid' });
      expect(steps.at(-1)!.cost).toBeGreaterThan(held.cost);
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i]!.cost, `étape ${i}`).toBeGreaterThan(steps[i - 1]!.cost);
        expect(steps[i]!.notch, `étape ${i}`).toBeGreaterThan(steps[i - 1]!.notch);
      }
      expect(steps[0]!.notch).toBe(1);
      // Humanoid alone, then its arms, then a thing held.
      const bare = new World(room(battery, 'humanoid'));
      const alone = measure(bare, battery);
      bare.apply({ type: 'arms' });
      const arms = measure(bare, battery);
      expect(arms.cost).toBeGreaterThan(alone.cost);
      expect(arms.notch).toBeGreaterThan(alone.notch);
      // Standing by never empties the battery in a few minutes, even in the dearest posture.
      expect(battery.capacity / steps.at(-1)!.cost).toBeGreaterThan(10 * 60);
    });

    it(`${name} : rouler se voit au-dessus du repos, le boost encore plus`, () => {
      const rolling = (mode: string, boost = false) => measure(new World(room(battery, mode)), battery, 1, boost);
      const compact = rolling('compact');
      const tall = rolling('tall');
      const boosted = rolling('tall', true);
      expect(compact.notch).toBeGreaterThan(1);
      expect(tall.notch).toBeGreaterThan(compact.notch);
      expect(tall.notch).toBeLessThan(POWER_LEVELS);
      expect(boosted.notch).toBe(POWER_LEVELS);
      expect(boosted.cost).toBeGreaterThan(tall.cost);
    });
  }

  it('repos gratuit (ancien niveau) : rien ne s’affiche immobile, l’indicateur retombe après un trajet', () => {
    const battery = { ...CAPSULE_BATTERY, idlePerSecond: 0 };
    const world = new World(room(battery));
    expect(measure(world, battery).notch).toBe(0);
    expect(measure(world, battery, 1).notch).toBeGreaterThan(0);
    expect(measure(world, battery).notch).toBe(0);
  });

  it('parts réglées par l’auteur, instantané sans champ de plus', () => {
    const battery = { ...CAPSULE_BATTERY, humanoidFactor: 3, armsShare: 1, carryShare: 0 };
    const world = new World(room(battery, 'humanoid'));
    expect(measure(world, battery).cost).toBeCloseTo(0.18, 5);
    world.apply({ type: 'arms' });
    expect(measure(world, battery).cost).toBeCloseTo(0.36, 5);
    expect(Object.keys(world.snapshot().body!).sort()).toEqual(['aim', 'charge', 'head', 'lamp', 'mode']);
  });
});
