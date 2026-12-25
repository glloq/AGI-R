import { describe, expect, it } from 'vitest';
import { soundBarriers, soundPath } from '../src/audio/occlusion';
import { collisionBodies } from '../src/content/collision-bodies';
import { lineEntities, withConveyorLine, type ConveyorLine } from '../src/content/conveyor-line';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const LINE: ConveyorLine = { id: 'l', points: [[-4, 0.06, 0], [-3, 0.06, 0], [-1, 0.9, 0], [3, 0.9, 0], [3, 0.9, -3]] };
const room = (spawn: [number, number, number]) => {
  const made = withConveyorLine({ ...createClosedRoom('p', 'P', { width: 12, depth: 12, height: 3 }), spawn } as Room, LINE);
  if ('reason' in made) throw new Error(made.reason);
  return roomSchema.parse(made.room);
};
/** How far along z R-01 gets, driving from z = 1.5 across the line at `x`. */
const across = (x: number) => {
  const world = new World(room([x, 0, 1.5]));
  for (let t = 0; t < 150; t++) world.step(0, -1, 1 / 30);
  return world.player[2];
};

describe('pieds des convoyeurs en hauteur (greg 2026-12-24)', () => {
  it('une boîte mince par paire de pieds, du sol au lit, pente comprise', () => {
    const [start, slope, flat] = lineEntities(LINE);
    expect(collisionBodies([start!])).toHaveLength(1);
    const legs = collisionBodies([flat!]).slice(1);
    expect(legs).toHaveLength(4);
    for (const leg of legs) {
      expect(leg.position[1] - leg.size[1] / 2).toBeCloseTo(0, 3);
      expect(leg.position[1] + leg.size[1] / 2).toBeCloseTo(0.8, 2);
      expect(leg).toMatchObject({ id: 'l-3', solid: true, mesh: { camera: false, optics: false } });
      expect(leg.mechanism).toBeUndefined();
    }
    // Under the slope the legs follow the bed and never come out of the belt.
    for (const leg of collisionBodies([slope!]).slice(1)) {
      const belt = 0.06 + 0.84 * (leg.position[0] + 3) / 2;
      expect(leg.position[1] + leg.size[1] / 2).toBeLessThan(belt);
      expect(leg.position[1] - leg.size[1] / 2).toBeCloseTo(0, 3);
    }
  });

  it('joué : R-01 bute sur un pied, passe sous la bande entre deux paires', () => {
    const legs = collisionBodies([lineEntities(LINE)[2]!]).slice(1).map(leg => leg.position[0]);
    expect(across(legs[1]!)).toBeGreaterThan(0.3);
    expect(across((legs[1]! + legs[2]!) / 2)).toBeLessThan(-1);
  });

  it('joué : les pieds ne gênent pas R-01 porté de bout en bout', () => {
    const world = new World(room([-3.8, 0.06, 0]));
    let highest = 0;
    for (let t = 0; t < 30 * 30; t++) { world.step(0, 0, 1 / 30); highest = Math.max(highest, world.player[1]); }
    expect(highest).toBeGreaterThan(0.85);
    expect(world.player[2]).toBeLessThan(-2.5);
  });
});

it('Complexe : le tapis de la cage s’entend pareil sur les trois volées, jamais plus fort que sur les autres tapis', () => {
  const { entities } = complexeRoom();
  const flights = entities.filter(entity => entity.id.startsWith('plan-stairs-cage-volee-'));
  const motor = flights.find(entity => entity.soundEvents)!;
  const barriers = soundBarriers(entities);
  const heard = flights.map(({ position }) => soundPath(motor, position, barriers, () => false));
  expect(heard).toHaveLength(3);
  expect(heard.some(({ muffled }) => muffled)).toBe(false);
  const gains = heard.map(({ gain }) => gain);
  expect(Math.max(...gains)).toBeLessThanOrEqual(0.17);
  expect(Math.min(...gains)).toBeGreaterThan(0.6 * Math.max(...gains));
});
