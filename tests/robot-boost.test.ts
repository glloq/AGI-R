import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { robotDimensions } from '../src/runtime/robot';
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
    const heading = world.heading;
    // Out of control the keys do nothing for a moment, the hull keeps spinning.
    if (world.motion.lost) {
      drive(world, 0.1, 1, -1, true);
      expect(world.heading).not.toBe(heading);
    }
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
