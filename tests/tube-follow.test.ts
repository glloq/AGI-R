import { describe, expect, it } from 'vitest';
import type { Entity, Room } from '../src/content/room';
import { routeIssues, routesOf, type Pipe } from '../src/content/route-schema';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { gameLevel } from '../src/content/game-export';
import { attachFor, followPoint, followTubes, withAttach } from '../src/content/tube-follow';

const box = (id: string, position: [number, number, number], size: [number, number, number], extra: Partial<Entity> = {}) =>
  ({ id, label: id, type: 'block', position, size, solid: true, ...extra }) as unknown as Entity;

const wall = box('mur', [-3, 1.4, 0], [0.15, 2.8, 6], { structure: 'wall' } as Partial<Entity>);
/** A tank 1 m wide, 1.6 m high, its top at y = 1.6. */
const tank = box('cuve', [0, 0.8, 0], [1, 1.6, 1]);
/** A pipe from the west wall to the top of the tank (r = 4 cm). */
const pipe: Pipe = { id: 'tuyau-1', profile: 'pipe', color: 'grey', radius: 0.04, clamps: false, points: [[-2.885, 2, 0, 1], [0, 2, 0], [0, 1.64, 0, 3]] };
const room = (entities: Entity[], routes: unknown[]) => ({ entities, routes }) as unknown as Room;

describe('tubes qui suivent leur objet (lot T3)', () => {
  it('attache les points posés sur un objet mobile, pas sur un mur ni en l’air', () => {
    expect(attachFor(pipe.points, pipe.radius, [wall, tank])).toEqual([{ point: 2, to: 'cuve' }]);
    expect(routeIssues([withAttach(pipe, [wall, tank])])).toEqual([]);
  });

  it('refuse une attache en double ou hors des points', () => {
    expect(routeIssues([{ ...pipe, attach: [{ point: 5, to: 'cuve' }] }])).toHaveLength(1);
    expect(routeIssues([{ ...pipe, attach: [{ point: 2, to: 'cuve' }, { point: 2, to: 'mur' }] }])).toHaveLength(1);
  });

  it('déplace, tourne et redimensionne avec l’objet, dans le même changement', () => {
    const before = room([wall, tank], [withAttach(pipe, [wall, tank])]);
    const moved = followTubes(before, room([wall, { ...tank, position: [1, 0.8, 0.5] }], before.routes!));
    // A pipe stays at right angles: corners where the last part went askew, the point that was
    // in the middle of the straight run dropped, the end still attached to the tank.
    const pipeMoved = routesOf(moved.routes)[0] as Pipe;
    expect(pipeMoved.points).toEqual([[-2.885, 2, 0, 1], [1, 2, 0], [1, 2, 0.5], [1, 1.64, 0.5, 3]]);
    expect(pipeMoved.attach).toEqual([{ point: 3, to: 'cuve' }]);
    // A bare cable goes through its points: moved, not squared.
    const cable = { id: 'cable-1', profile: 'cable', color: 'black', look: 'bare', sag: 0, radius: 0.03, points: [[-2.895, 2, 0, 1], [0, 2, 0], [0, 1.63, 0, 3]] } as unknown as Pipe;
    const cableBefore = room([wall, tank], [withAttach(cable, [wall, tank])]);
    const cableMoved = followTubes(cableBefore, room([wall, { ...tank, position: [1, 0.8, 0.5] }], cableBefore.routes!));
    expect(routesOf(cableMoved.routes)[0]!.points).toEqual([[-2.895, 2, 0, 1], [0, 2, 0], [1, 1.63, 0.5, 3]]);
    // Taller by 40 cm: the point stays a radius over the new top.
    const taller = followTubes(before, room([wall, { ...tank, position: [0, 1, 0], size: [1, 2, 1] }], before.routes!));
    expect(routesOf(taller.routes)[0]!.points[2]).toEqual([0, 2.04, 0, 3]);
    // Nothing moved: the same room.
    const same = room([wall, tank], before.routes!);
    expect(followTubes(before, same)).toBe(same);
  });

  it('un point sur le flanc tourne avec l’objet, et garde sa face aux quarts de tour', () => {
    const side = followPoint([0.54, 1, 0, 1], tank, { ...tank, angle: 90 });
    expect(side[0]).toBeCloseTo(0);
    expect(side[2]).toBeCloseTo(-0.54);
    expect(side[3]).toBe(6);
    // A free turn: no axis face any more.
    expect(followPoint([0.54, 1, 0, 1], tank, { ...tank, angle: 30 })).toHaveLength(3);
  });

  it('un objet supprimé libère ses points', () => {
    const before = room([wall, tank], [withAttach(pipe, [wall, tank])]);
    const gone = routesOf(followTubes(before, room([wall], before.routes!)).routes)[0]!;
    expect('attach' in gone).toBe(false);
    expect(gone.points).toEqual(pipe.points);
  });

  it('l’export du jeu retire les attaches (le jeu ne lit que les points)', () => {
    const shell = createClosedRoom('tubes', 'Tubes', { width: 8, depth: 6, height: 2.8 });
    const level = roomSchema.parse({ ...shell, entities: [...shell.entities, { id: 'cuve', label: 'Cuve', position: tank.position, size: tank.size, color: '#888888', solid: true }], routes: [withAttach(pipe, [wall, tank])] });
    expect(routesOf(level.routes)[0]).toHaveProperty('attach');
    const exported = gameLevel(level).room;
    expect(exported.routes![0]).not.toHaveProperty('attach');
    expect(routesOf(exported.routes)[0]!.points).toEqual(pipe.points);
  });
});
