import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createPiece } from '../src/content/pieces';
import { beltLine, extendBelt, sideOfFlow, withLineSpeed } from '../src/content/belt-chain';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('p', 'P', { width: 8, depth: 8, height: 2.6 });

describe('tapis roulant par points (lot PF-6, docs/92)', () => {
  it('un tapis prolongé tout droit puis tourné porte R-01 jusqu’au bout, coin compris', () => {
    const first = { ...createPiece({ entities: [] }, 'floor-belt', -2, 1), id: 'tapis-0' };
    expect(sideOfFlow(first)).toBe('east');
    const second = extendBelt({ entities: [first] }, first, 'east', 1)!;
    const third = extendBelt({ entities: [first, second] }, second, 'north', 1.5)!;
    expect(extendBelt({ entities: [first] }, first, 'west')).toBeUndefined();
    const room = roomSchema.parse({ ...shell(), spawn: [-2.8, 0.06, 1], entities: [...shell().entities, first, second, third] });
    expect(beltLine(room, third).map(item => item.id)).toEqual(['tapis-0', second.id, third.id]);
    const world = new World(room);
    world.placeRobot(-2.8, 1, Math.PI / 2);
    for (let i = 0; i < 30 * 12; i++) world.step(0, 0, 1 / 30);
    // Carried east 3 m, round the corner, then north.
    expect(world.player[0]).toBeCloseTo(third.position[0], 1);
    expect(world.player[2]).toBeLessThan(1 - 0.8);
  });

  it('vitesse et sens changés pour toute la ligne', () => {
    const first = { ...createPiece({ entities: [] }, 'floor-belt', 0, 0), id: 'tapis-0' };
    const second = extendBelt({ entities: [first] }, first, 'south')!;
    const room = roomSchema.parse({ ...shell(), entities: [...shell().entities, first, second] });
    const faster = withLineSpeed(room, second, { speed: 1.2 });
    expect(faster.entities.filter(item => item.mechanism?.type === 'conveyor').map(item => (item.mechanism as { speed: number }).speed)).toEqual([1.2, 1.2]);
    const back = withLineSpeed(room, first, { reverse: true });
    expect(back.entities.filter(item => item.mechanism?.type === 'conveyor').map(item => (item.mechanism as { speed: number }).speed)).toEqual([-0.6, -0.6]);
  });
});

describe('tapis en pente (réponse 704)', () => {
  it('monte puis repart à plat en haut ; R-01 porté jusqu’en haut', () => {
    const first = { ...createPiece({ entities: [] }, 'floor-belt', -2.5, 0), id: 'tapis-0' };
    const up = extendBelt({ entities: [first] }, first, 'east', 1.5, 'up')!;
    expect(up).toMatchObject({ shape: 'ramp', slope: '+x', parent: 'tapis-0' });
    expect(extendBelt({ entities: [first, up] }, up, 'north')).toBeUndefined();
    const top = extendBelt({ entities: [first, up] }, up, 'east', 1)!;
    expect(top.position[1] + top.size[1] / 2).toBeCloseTo(0.06 + 1.75 * 0.3, 2);
    expect(extendBelt({ entities: [first] }, first, 'east', 1.5, 'down')).toBeUndefined();
    const room = roomSchema.parse({ ...shell(), spawn: [-3.3, 0.06, 0], entities: [...shell().entities, first, up, top] });
    const world = new World(room);
    world.placeRobot(-3.3, 0, Math.PI / 2);
    for (let i = 0; i < 30 * 8; i++) world.step(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(0.585, 2);
  });
});
