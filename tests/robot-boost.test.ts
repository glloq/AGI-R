import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { robotDimensions } from '../src/runtime/robot';
import { SPIN_STEPS } from '../src/runtime/tracked-drive';
import { replay } from '../src/runtime/replay';

/** Lot ROBOT (greg, 2026-12-16): the boost on Maj, the drift above the normal top speed, the loss of control. */
const TICK = 1 / 30;
type Vec = Entity['position'];
const tile = (id: string, material: string, position: [number, number], size: [number, number] = [11, 11]) =>
  ({ id, label: id, position: [position[0], 0.01, position[1]] as Vec, size: [size[0], 0.02, size[1]] as Vec, color: '#888888', solid: true, physics: { material } });

function room(entities: unknown[] = [], spawn: Vec = [0, 0, 5], settings?: unknown, extra: Record<string, unknown> = {}) {
  const shell = createClosedRoom('boost', 'Boost', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, ...entities], links: [], ...(settings ? { settings } : {}), ...extra });
}
const drive = (world: World, seconds: number, throttle = 1, steering = 0, boost = false) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK, boost);
};
const speed = (world: World) => Math.hypot(world.motion.forward, world.motion.lateral);

describe('boost du robot (lot ROBOT)', () => {
  it('Maj maintenue fait aller le tank plus vite, et revenir à la vitesse normale une fois lâchée', () => {
    const normal = new World(room());
    const boosted = new World(room());
    drive(normal, 2);
    drive(boosted, 2, 1, 0, true);
    expect(speed(normal)).toBeCloseTo(robotDimensions.speed, 2);
    expect(speed(boosted)).toBeGreaterThan(robotDimensions.speed * 1.6);
    expect(boosted.driveBoost).toBe(true);
    drive(boosted, 1.5);
    expect(boosted.driveBoost).toBe(false);
    expect(speed(boosted)).toBeCloseTo(robotDimensions.speed, 1);
  });

  it('sans Maj, rien ne change sur béton (le trajet de toujours)', () => {
    const a = new World(room());
    const b = new World(room());
    drive(a, 1, 1, 0.5);
    drive(b, 1, 1, 0.5, false);
    expect(b.snapshot()).toEqual(a.snapshot());
    expect(a.motion.sliding).toBe(false);
  });

  it('le boost ne marche ni en marche arrière, ni quand le niveau le coupe', () => {
    const back = new World(room());
    drive(back, 1.5, -1, 0, true);
    expect(back.driveBoost).toBe(false);
    const off = new World(room([], [0, 0, 5], { capabilities: { boost: 'off' } }));
    drive(off, 2, 1, 0, true);
    expect(off.driveBoost).toBe(false);
    expect(speed(off)).toBeCloseTo(robotDimensions.speed, 2);
  });

  it('RIG-16 (greg 2026-12-22) : Maj sur place accélère par paliers, jusqu’à 3 à 4 fois, dans chaque forme, sans déraper', () => {
    for (const start of ['compact', 'tall', 'humanoid'] as const) {
      const modes = { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start } };
      const normal = new World(room([], [0, 0, 0], modes)), boosted = new World(room([], [0, 0, 0], modes));
      drive(normal, 1, 0, 1);
      const usual = Math.abs(normal.motion.turn);
      const rates: number[] = [];
      let at = 0;
      for (const until of [1.2, 3.2, 5.5, 8.5, 12]) {
        drive(boosted, until - at, 0, 1, true);
        at = until;
        rates.push(Math.abs(boosted.motion.turn) / usual);
      }
      expect(rates.map(rate => Number(rate.toFixed(2))), start).toEqual(SPIN_STEPS.map(([, agility]) => agility));
      expect(boosted.controlLosses + Number(boosted.motion.sliding), start).toBe(0);
      expect(boosted.player, start).toEqual(normal.player);
      // The boost let go: the ordinary turn is back at once; the keys let go, it stops.
      drive(boosted, 0.2, 0, 1);
      expect(Math.abs(boosted.motion.turn), start).toBeLessThan(usual * 1.25);
      drive(boosted, 0.3);
      expect(boosted.motion.turn, start).toBe(0);
    }
  });

  it('RIG-16 : en vue du robot la rotation reste modérée ; une sauvegarde en pleine rotation reprend au même palier', () => {
    const eyes = new World(room([], [0, 0, 0])), out = new World(room([], [0, 0, 0]));
    for (let tick = 0; tick < 300; tick++) {
      eyes.drive(0, 1, TICK, true, true);
      out.drive(0, 1, TICK, true);
    }
    expect(Math.abs(eyes.motion.turn)).toBeLessThan(3);
    const back = World.restore(room([], [0, 0, 0]), out.snapshot())!;
    drive(back, 0.5, 0, 1, true);
    drive(out, 0.5, 0, 1, true);
    expect(back.snapshot()).toEqual(out.snapshot());
  });

  it('RIG-16 : à l’arrêt sans tourner, en marche arrière ou coupé par le niveau, pas de boost sur place ; il coûte le double', () => {
    const still = new World(room());
    drive(still, 0.5, 0, 0, true);
    expect(still.driveBoost).toBe(false);
    const off = new World(room([], [0, 0, 0], { capabilities: { boost: 'off' } })), plain = new World(room([], [0, 0, 0]));
    drive(off, 1, 0, 1, true);
    drive(plain, 1, 0, 1);
    expect(off.motion.turn).toBe(plain.motion.turn);
    const battery = { battery: { capacity: 100, perMetre: 0, perRadian: 1, lampPerSecond: 0, idlePerSecond: 0 } };
    const cost = (boost: boolean) => {
      const world = new World(room([], [0, 0, 0], undefined, battery));
      let turned = 0, last = world.heading;
      for (let tick = 0; tick < 30; tick++) {
        world.drive(0, 1, TICK, boost);
        turned += Math.abs(Math.atan2(Math.sin(world.heading - last), Math.cos(world.heading - last)));
        last = world.heading;
      }
      return (100 - world.body.charge!) / turned;
    };
    expect(cost(false)).toBeCloseTo(1, 5);
    expect(cost(true)).toBeCloseTo(2, 5);
  });

  it('en virage au boost le tank dérape : sa vitesse réelle part sur le côté', () => {
    const world = new World(room());
    drive(world, 1.5, 1, 0, true);
    let skid = 0;
    for (let tick = 0; tick < 15; tick++) {
      world.drive(1, 1, TICK, true);
      skid = Math.max(skid, Math.abs(world.motion.lateral));
    }
    expect(world.motion.sliding).toBe(true);
    expect(skid).toBeGreaterThan(0.2);
    expect(world.controlLosses).toBe(0);
  });

  it('au boost sur la glace un virage serré fait perdre le contrôle : le tank part en toupie', () => {
    const world = new World(room([tile('glace', 'ice', [0, 0])], [0, 0.02, 5]));
    drive(world, 2.5, 1, 0, true);
    const before = world.controlLosses;
    drive(world, 1, 1, 1, true);
    expect(world.controlLosses).toBeGreaterThan(before);
  });

  /** Ice, full boost, then a tight bend until the tank spins out; returns the world at that tick. */
  const spinning = () => {
    const world = new World(room([tile('glace', 'ice', [0, 0])], [0, 0.02, 5]));
    drive(world, 2.5, 1, 0, true);
    for (let tick = 0; tick < 60 && !world.motion.lost; tick++) world.drive(1, 1, TICK, true);
    expect(world.motion.lost).toBe(true);
    return world;
  };

  it('en virage serré la toupie part dans le sens du virage, jetée vers l’extérieur, et le trajet suit la courbe (greg 2026-12-24)', () => {
    for (const steering of [-1, 1]) {
      const world = new World(room([tile('huile', 'oily', [0, 0])], [0, 0.02, 5]));
      drive(world, 2, 1, 0, true);
      let turned = 0, last = world.heading, outwards = 0;
      for (let tick = 0; tick < 75; tick++) {
        const [x] = world.player;
        world.drive(1, steering, TICK, true);
        const turn = Math.atan2(Math.sin(world.heading - last), Math.cos(world.heading - last));
        last = world.heading;
        // The bend's side all along: right (steering 1) lowers the heading, left raises it.
        expect(turn * -steering).toBeGreaterThanOrEqual(0);
        if (!world.motion.lost) continue;
        turned += turn * -steering;
        outwards = Math.max(outwards, world.motion.lateral * -steering);
        expect((world.player[0] - x) * steering).toBeGreaterThan(-1e-3);
      }
      expect(world.controlLosses).toBe(1);
      // About half a turn while out of control, thrown outwards of the bend.
      expect(turned).toBeGreaterThan(2.4);
      expect(turned).toBeLessThan(5);
      expect(outwards).toBeGreaterThan(1);
    }
  });

  it('par les yeux de R-01 la toupie tourne moins vite', () => {
    const fastest = (eyes: boolean) => {
      const world = new World(room([tile('huile', 'oily', [0, 0])], [0, 0.02, 5]));
      let most = 0;
      for (let tick = 0; tick < 110; tick++) {
        world.drive(1, tick < 60 ? 0 : 1, TICK, true, eyes);
        most = Math.max(most, Math.abs(world.motion.turn));
      }
      expect(world.controlLosses).toBe(1);
      return most;
    };
    expect(fastest(true)).toBeLessThan(3.3);
    expect(fastest(false)).toBeGreaterThan(4.5);
  });

  it('en toupie les touches répondent encore (greg 2026-12-20) : contre-braquer arrête la vrille plus tôt', () => {
    const hands = spinning();
    const steer = World.restore(room([tile('glace', 'ice', [0, 0])], [0, 0.02, 5]), hands.snapshot())!;
    const spin = Math.abs(hands.snapshot().drive.angularSpeed);
    drive(hands, 0.3, 1, 0, true);
    const into = hands.snapshot().drive.angularSpeed;
    drive(steer, 0.3, 1, Math.sign(into), true);
    // Hands off the spin still shows; counter-steering takes it down faster.
    expect(Math.abs(into)).toBeGreaterThan(spin * 0.5);
    expect(Math.abs(steer.snapshot().drive.angularSpeed)).toBeLessThan(Math.abs(into));
  });

  it('en toupie le joueur garde l’accélérateur, et une vrille n’en enchaîne pas une autre aussitôt', () => {
    const world = spinning();
    const losses = world.controlLosses;
    const [x, , z] = world.player;
    drive(world, 1.5, 1, 1, true);
    expect(Math.hypot(world.player[0] - x, world.player[2] - z)).toBeGreaterThan(1);
    expect(world.controlLosses).toBe(losses);
  });

  it('l’humanoïde trébuche au lieu de tourner sur lui-même', () => {
    const world = new World(room([tile('glace', 'ice', [0, 0])], [0, 0.02, 5], { robotModes: { allowed: ['tall', 'humanoid'], start: 'humanoid' } }));
    expect(world.body.mode).toBe('humanoid');
    drive(world, 2.5, 1, 0, true);
    drive(world, 1, 1, 1, true);
    expect(world.controlLosses).toBeGreaterThan(0);
    expect(world.snapshot().drive.angularSpeed === 0 || Math.abs(world.snapshot().drive.angularSpeed) < 3).toBe(true);
  });

  it('le boost use la batterie deux fois plus vite par mètre', () => {
    const battery = { battery: { capacity: 100, perMetre: 1, perRadian: 0, lampPerSecond: 0, idlePerSecond: 0 } };
    const normal = new World(room([], [0, 0, 5], undefined, battery));
    const boosted = new World(room([], [0, 0, 5], undefined, battery));
    drive(normal, 2);
    drive(boosted, 1.2, 1, 0, true);
    const used = (world: World) => 1 - world.body.level;
    const metres = (world: World) => 5 - world.player[2];
    expect(used(boosted) / metres(boosted)).toBeGreaterThan(used(normal) / metres(normal) * 1.5);
  });

  it('le rejeu garde le boost et la perte de contrôle (instantané identique)', () => {
    const doc = room([tile('glace', 'ice', [0, 0])], [0, 0.02, 5]);
    const entries = [
      ...Array.from({ length: 75 }, (_, tick) => ({ tick, drive: [1, 0, 1] as const })),
      ...Array.from({ length: 30 }, (_, tick) => ({ tick: 75 + tick, drive: [1, 1, 1] as const })),
    ];
    const a = replay(doc, entries, 120);
    const b = replay(doc, entries, 120);
    expect(b.snapshot()).toEqual(a.snapshot());
    const restored = World.restore(doc, a.snapshot());
    expect(restored?.snapshot()).toEqual(a.snapshot());
  });
});
