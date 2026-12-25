// Lot PORTER-3 (docs/193 § 6) : R-01 ne reste plus coincé dans un meuble bas, et pousse plusieurs petits objets à la fois.
import { describe, expect, it } from 'vitest';
import { createPiece } from '../src/content/pieces';
import { pushPreset } from '../src/content/push-presets';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';

const DT = 1 / 30;
const box = (id: string, position: Entity['position'], size: Entity['size'], mass?: number) => ({
  id, label: id, color: '#886644', solid: true, position, size, mechanism: { type: 'push-block', weight: 5 }, ...(mass === undefined ? {} : { physics: { mass } }),
}) as unknown as Entity;
const cone = (id: string, x: number, z: number) => ({
  ...createPiece({ entities: [] }, 'kit:traffic-cone', x, z), id, solid: true, mechanism: { type: 'push-block', weight: 2 }, physics: pushPreset('traffic-cone'),
}) as Entity;
const WIDE = cone('mesure', 0, 0).size[0];

/** R-01 at (0, z = 3), looking towards −z. */
function start(entities: readonly Entity[], at: Entity['position'] = [0, 0, 3], heading = 0) {
  const shell = createClosedRoom('porter-3', 'Porter 3', { width: 9, depth: 10, height: 2.8 });
  const world = new World(roomSchema.parse({ ...shell, spawn: [0, 0, 3], spawnHeading: 0, entities: [...shell.entities, ...entities], links: [] }));
  world.body.mode = 'tall';
  world.player.splice(0, 3, ...at);
  world.heading = heading;
  return world;
}
const run = (world: World, seconds: number, throttle: number, steering = 0) => {
  for (let i = 0; i < seconds / DT; i++) world.drive(throttle, steering, DT);
};
const of = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
/** Whether the hull is in a block. */
const inside = (world: World, id: string) => {
  const inner = world as unknown as { hits(entity: Entity, x: number, z: number, floor: number): boolean };
  return inner.hits(world.room.entities.find(entity => entity.id === id)!, world.player[0], world.player[2], world.player[1]);
};

describe('PORTER-3 : R-01 sort d’un meuble où sa coque se trouve', () => {
  const table = (mass = 30) => box('table', [0, 0.21, 0], [1, 0.42, 0.55], mass);

  it('descend du bord d’une table basse, tourné de biais, sans y rester pris', () => {
    for (const along of [-0.3, 0, 0.3]) {
      // Just past the edge that held it up: a corner of its hull is still over the table.
      const world = start([table()], [along, 0.42, 0.48], Math.PI / 4);
      run(world, 1, 0);
      expect(world.player[1]).toBeCloseTo(0, 5);
      expect(inside(world, 'table')).toBe(false);
      const [x, , z] = world.player;
      run(world, 1, -1);
      expect(Math.hypot(world.player[0] - x, world.player[2] - z)).toBeGreaterThan(0.2);
    }
  });

  it('une partie reprise dans la table se libère, puis avance et tourne', () => {
    const world = start([table()], [0, 0, 0.4], Math.PI / 4);
    expect(inside(world, 'table')).toBe(true);
    run(world, 0.5, 0);
    expect(inside(world, 'table')).toBe(false);
    // The table did not have to move.
    expect(of(world, 'table')).toEqual([0, 0.21, 0]);
    const heading = world.heading;
    run(world, 1, 0, 1);
    expect(world.heading).not.toBeCloseTo(heading, 1);
  });

  it('dos au mur, c’est la table qui s’écarte', () => {
    const wall = 5 - 0.2;
    const world = start([box('table', [0, 0.21, wall - 0.2 - 0.27], [1, 0.42, 0.55], 30)], [0, 0, wall - 0.05], 0);
    run(world, 1, 0);
    expect(inside(world, 'table')).toBe(false);
  });
});

it('PORTER-3 : un virage refusé ramène le meuble traîné avec R-01', () => {
  const world = start([{ ...box('table', [0, 0.21, 2.36], [1, 0.42, 0.55], 12), hold: { how: 'drag' } } as Entity]);
  world.apply({ type: 'arms' });
  expect(world.apply({ type: 'grip' })).toBe('picked');
  // Another block in the way of its hull.
  (world as unknown as { turnClear(): boolean }).turnClear = () => false;
  run(world, 1, 0, 1);
  expect(world.heading).toBe(0);
  expect(world.dragged?.entity.id).toBe('table');
  expect(of(world, 'table')[0]).toBeCloseTo(0, 6);
  expect(of(world, 'table')[2]).toBeCloseTo(2.36, 6);
});

describe('PORTER-3 : plusieurs petits objets à la fois', () => {
  it('pousse deux cônes côte à côte', () => {
    const world = start([cone('a', -WIDE / 2 - 0.01, 2), cone('b', WIDE / 2 + 0.01, 2)]);
    run(world, 3, 1);
    expect(of(world, 'a')[2]).toBeLessThan(1.5);
    expect(of(world, 'b')[2]).toBeLessThan(1.5);
  });

  it('pousse une file de trois cônes, qui ne se traversent pas', () => {
    const world = start([0, 1, 2].map(i => cone(`c${i}`, 0, 2.3 - i * (WIDE + 0.005))));
    run(world, 3, 1);
    const at = [0, 1, 2].map(i => of(world, `c${i}`)[2]);
    expect(at[2]).toBeLessThan(2.3 - 2 * WIDE - 0.4);
    expect(at[0]! - at[1]!).toBeGreaterThan(WIDE - 1e-3);
    expect(at[1]! - at[2]!).toBeGreaterThan(WIDE - 1e-3);
  });

  it('s’arrête quand la file touche le mur', () => {
    const world = start([cone('a', 0, 2), cone('b', 0, 1.5)]);
    run(world, 40, 1);
    const at = of(world, 'b')[2];
    expect(at - WIDE / 2).toBeGreaterThanOrEqual(-5 - 1e-6);
    run(world, 1, 1);
    expect(of(world, 'b')[2]).toBeCloseTo(at, 4);
    expect(inside(world, 'a')).toBe(false);
  });

  it('deux grosses caisses à la fois, ou l’une derrière l’autre, arrêtent toujours R-01', () => {
    const side = start([box('a', [-0.26, 0.25, 2], [0.5, 0.5, 0.5]), box('b', [0.26, 0.25, 2], [0.5, 0.5, 0.5])]);
    run(side, 3, 1);
    expect(of(side, 'a')[2]).toBe(2);
    const row = start([box('a', [0, 0.25, 2], [0.5, 0.5, 0.5]), box('b', [0, 0.25, 1.49], [0.5, 0.5, 0.5])]);
    run(row, 3, 1);
    expect(of(row, 'b')[2]).toBe(1.49);
  });

  it('trop lourds ensemble, ils restent ; un seul part', () => {
    const items = [0, 1, 2, 3, 4, 5].map(i => box(`m${i}`, [0, 0.15, 2.4 - i * 0.301], [0.3, 0.3, 0.3], 15));
    const world = start(items);
    world.body.mode = 'compact';
    run(world, 3, 1);
    expect(of(world, 'm0')[2]).toBe(2.4);
    const alone = start(items.slice(0, 1));
    alone.body.mode = 'compact';
    run(alone, 3, 1);
    expect(of(alone, 'm0')[2]).toBeLessThan(2.4);
  });
});
