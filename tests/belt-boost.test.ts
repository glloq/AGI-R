import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';

const BELT = 0.6;
const level = (belt: Partial<Entity>, speed: number, spawn: [number, number, number], heading: number) => {
  const shell = createClosedRoom('b', 'B', { width: 12, depth: 8, height: 4 });
  const entity = { id: 'belt', label: 'Tapis', color: '#333333', shape: 'box', mechanism: { type: 'conveyor', axis: 'x', speed, acceleration: 5, on: true }, ...belt };
  return { room: roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, entity] }), heading };
};
const flat = { position: [0, 0.03, 0], size: [11, 0.06, 1.2], solid: true } as Partial<Entity>;
/** The fastest R-01 goes over the floor (m/s), throttle held for `seconds`. */
const fastest = ({ room, heading }: ReturnType<typeof level>, boost: boolean, seconds: number, jump = false) => {
  const world = new World(room);
  world.heading = heading;
  let top = 0;
  for (let t = 0; t < seconds * 30; t++) {
    const [x, , z] = world.player;
    if (jump && t % 30 === 10) world.apply({ type: 'jump' });
    world.drive(1, 0, 1 / 30, boost);
    top = Math.max(top, Math.hypot(world.player[0] - x, world.player[2] - z) * 30);
  }
  return { top, world };
};

describe('boost et contresens sur un tapis : jamais éjecté (greg 2026-12-24)', () => {
  // Heading −π/2: towards +x.
  const ahead = -Math.PI / 2;
  it.each([{ way: 1, name: 'dans son sens' }, { way: -1, name: 'à contresens' }, { way: 0, name: 'tapis arrêté' }])('au boost, le tapis ajoute juste sa vitesse ($name)', ({ way }) => {
    const still = fastest(level(flat, 0, [-5, 0.06, 0], ahead), true, 1.5).top;
    const { top, world } = fastest(level(flat, way * BELT, [-5, 0.06, 0], ahead), true, 1.5);
    expect(top).toBeGreaterThan(0.5);
    expect(top).toBeLessThan(still + BELT + 0.05);
    expect(Math.abs(world.player[2])).toBeLessThan(0.05);
    expect(world.controlLosses).toBe(0);
  });
  it('en sautant à contresens non plus', () => {
    const { top } = fastest(level(flat, -BELT, [-3, 0.06, 0], ahead), false, 4, true);
    expect(top).toBeLessThan(new World(level(flat, 0, [0, 0, 0], 0).room).size.speed + BELT + 0.05);
  });
  it('sur un tapis qui descend, pris à contresens au boost', () => {
    const ramp = { position: [0, 0.6, 0], size: [4, 1.2, 1.2], solid: false, shape: 'ramp', slope: '+x' } as Partial<Entity>;
    const still = fastest(level(ramp, -0.06, [-4, 0, 0], ahead), true, 4).top;
    const { top } = fastest(level(ramp, -BELT, [-4, 0, 0], ahead), true, 4);
    expect(top).toBeLessThan(still + BELT + 0.1);
  });
});
