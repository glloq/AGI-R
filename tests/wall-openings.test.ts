// Ouvertures dans les murets et les cloisons (question 3192, docs/206) : portillon, fente, passage bas.
import { describe, expect, it } from 'vitest';
import type { Entity, FloorPlanInput, Room, WallOpening } from '../src/content/room';
import { barrierSchema, type Barrier } from '../src/content/route-schema';
import { applyFloorPlan, floorPlanEntities } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { barrierBodies, withSolidBodies } from '../src/content/tube-solid';
import { newGate, withWallGates } from '../src/content/wall-gates';
import { freePlace, holesOf, panelsOf } from '../src/content/wall-openings';
import { finishedWalls, isFinishedWall, withDrawnFinish } from '../src/rendering/low-wall-mesh';
import { World } from '../src/runtime/world';

const gate: WallOpening = { at: 2, width: 0.9, from: 0, to: 2, gate: 'porte' }, slot: WallOpening = { at: 3.2, width: 0.6, from: 0.4, to: 0.5 }, crawl: WallOpening = { at: 0.8, width: 0.6, from: 0, to: 0.33 };
const wall = (openings: WallOpening[], extra: object = {}): Barrier => barrierSchema.parse({ id: 'muret', profile: 'barrier', kind: 'low-wall', color: 'white', radius: 0.05, height: 1, solid: true, points: [[-2, 0, 0], [2, 0, 0]], openings, ...extra });
const area = (panels: readonly { s0: number; s1: number; y0: number; y1: number }[]) => panels.reduce((sum, p) => sum + (p.s1 - p.s0) * (p.y1 - p.y0), 0);

describe('le calcul', () => {
  it('ce qui reste du mur et ses ouvertures font le mur entier', () => {
    const [holes] = holesOf([4], 1, [gate, slot, crawl]);
    expect(holes).toHaveLength(3);
    expect(area(panelsOf(4, 1, holes!)) + area(holes!)).toBeCloseTo(4);
    expect(holes!.find(hole => hole.index === 0)).toMatchObject({ s0: 1.55, s1: 2.45, y0: 0, y1: 1 });
  });
  it('une ouverture reste dans sa partie, et n’en recouvre jamais une autre', () => {
    expect(holesOf([2, 2], 1, [{ at: 2.1, width: 1, from: 0, to: 1 }])).toMatchObject([[], [{ s0: 0.05, s1: 1.05 }]]);
    expect(holesOf([4], 1, [gate, { ...slot, at: 2 }])[0]).toHaveLength(1);
    // Two slots one over the other.
    expect(holesOf([4], 1, [{ ...slot, at: 2 }, { ...slot, at: 2, from: 0.7, to: 0.8 }])[0]).toHaveLength(2);
  });
  it('une nouvelle ouverture va au milieu du plus long mur libre, ou nulle part', () => {
    expect(freePlace([4], 1, undefined, 1)).toBe(2);
    expect(freePlace([4], 1, [{ at: 1, width: 1, from: 0, to: 1 }], 1)).toBeCloseTo(2.75);
    expect(freePlace([0.8], 1, undefined, 1)).toBeUndefined();
  });
});

describe('un muret', () => {
  it('ses boîtes laissent le passage libre, en biais aussi', () => {
    const bodies = barrierBodies(wall([gate]));
    expect(bodies).toHaveLength(2);
    expect(bodies.map(body => [body.position[0] - body.size[0] / 2, body.position[0] + body.size[0] / 2])).toEqual([[-2.05, -0.45], [0.45, 2.05]].map(pair => pair.map(value => expect.closeTo(value, 2))));
    const askew = barrierBodies(wall([gate], { points: [[-1.5, 0, -1.5], [1.5, 0, 1.5]] }));
    for (const { position, size } of askew) expect(Math.abs(position[0]) > size[0] / 2 || Math.abs(position[2]) > size[2] / 2).toBe(true);
  });
  it('chaque face regarde dehors, le dessin garde la surface attendue, avec ou sans matière', () => {
    for (const route of [wall([gate, slot, crawl]), wall([gate, slot, crawl], { finish: { material: 'brick' } }), wall([slot], { points: [[-1, 0, 0], [1, 0, 0], [1, 0, 2.5]] })]) {
      const drawn = withDrawnFinish(route);
      expect(isFinishedWall(drawn)).toBe(true);
      const geometry = finishedWalls([drawn as never])[0]!.geometry, at = geometry.getAttribute('position').array, normal = geometry.getAttribute('normal').array;
      for (let k = 0; k < at.length; k += 9) {
        const [a, b, c] = [0, 3, 6].map(o => [at[k + o]!, at[k + o + 1]!, at[k + o + 2]!]) as [number[], number[], number[]];
        const u = b.map((v, i) => v - a[i]!), v = c.map((w, i) => w - a[i]!);
        const cross = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], size = Math.hypot(...cross);
        expect(size).toBeGreaterThan(1e-6);
        for (const i of [0, 1, 2]) expect(cross[i]! / size).toBeCloseTo(normal[k + i]!, 4);
      }
    }
    // Without openings, a plain low wall is drawn as before.
    const plain = wall([gate]);
    delete (plain as { openings?: unknown }).openings;
    expect(withDrawnFinish(plain)).toBe(plain);
  });
  const level = (openings: WallOpening[], extra: Entity[] = []): Room => {
    const room = createClosedRoom('murets', 'Murets', { width: 8, depth: 8, height: 3 });
    return withWallGates(withSolidBodies({ ...room, spawn: [0, 0, 1.5], entities: [...room.entities, ...extra], routes: [wall(openings, { points: [[-3.9, 0, 0], [3.9, 0, 0]] })] as Room['routes'] }));
  };
  const cross = (world: World) => { for (let tick = 0; tick < 150; tick++) world.step(0, -1, 1 / 30); return world.player[2]; };
  it('R-01 bute contre le muret, passe par son ouverture, et attend devant son portillon', () => {
    const middle = { ...gate, at: 3.9 };
    expect(cross(new World(level([{ ...slot, at: 3.9 }])))).toBeGreaterThan(0);
    expect(cross(new World(level([{ at: 3.9, width: 0.9, from: 0, to: 2 }])))).toBeLessThan(-0.5);
    const shut = level([middle], [newGate('porte')]), leaf = shut.entities.find(entity => entity.id === 'porte')!;
    expect(leaf.position).toEqual([0, 0.5, 0]);
    expect(leaf.size[0]).toBeCloseTo(0.9);
    // It slides into the wall, which hides it whole.
    expect(leaf.mechanism).toMatchObject({ travel: [0.88, 0, 0] });
    expect(cross(new World(shut))).toBeGreaterThan(0);
    const opened = new World(shut);
    expect(opened.force('porte', true)).toBe(true);
    for (let tick = 0; tick < 30; tick++) opened.step(0, 0, 1 / 30);
    expect(cross(opened)).toBeLessThan(-0.5);
  });
  it('le portillon suit son muret, s’enfonce si le mur est trop court, et part avec son ouverture', () => {
    const room = level([{ ...gate, at: 3.9 }], [newGate('porte')]);
    const moved = withWallGates({ ...room, routes: [wall([{ ...gate, at: 3.9 }], { points: [[-3.9, 0, 1], [3.9, 0, 1]] })] as Room['routes'] }, room);
    expect(moved.entities.find(entity => entity.id === 'porte')!.position[2]).toBe(1);
    const short = withWallGates({ ...room, routes: [wall([{ ...gate, at: 0.6 }], { points: [[-0.6, 0, 0], [0.6, 0, 0]] })] as Room['routes'] }, room);
    expect(short.entities.find(entity => entity.id === 'porte')!.mechanism).toMatchObject({ travel: [0, -1, 0] });
    const gone = withWallGates({ ...room, routes: undefined } as Room, room);
    expect(gone.entities.some(entity => entity.id === 'porte')).toBe(false);
    expect(withWallGates(room, room)).toBe(room);
  });
});

describe('une cloison', () => {
  const plan = (openings?: WallOpening[]): FloorPlanInput => ({ version: 1, height: 2.8, wall: 0.15, rooms: [{ id: 'piece', label: 'Pièce', x: 0, z: 0, width: 6, depth: 5, skirting: 'painted', floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } }], doors: [], partitions: [{ id: 'mur-1', points: [[3, 0], [3, 3], [5, 3]], ...(openings ? { openings } : {}) }] });
  const boxes = (input: FloorPlanInput) => floorPlanEntities(floorPlanSchema.parse(input)).filter(entity => entity.id.startsWith('plan-partition-'));
  const volume = (list: Entity[]) => list.reduce((sum, { size }) => sum + size[0] * size[1] * size[2], 0);
  it('sans ouverture, rien ne change ; avec, il manque juste l’ouverture', () => {
    expect(boxes(plan())).toHaveLength(2);
    const opened = boxes(plan([{ at: 1.5, width: 1, from: 0, to: 2.1 }]));
    expect(opened).toHaveLength(4);
    expect(volume(boxes(plan())) - volume(opened)).toBeCloseTo(1 * 2.1 * 0.15, 3);
  });
  it('la plinthe s’arrête au passage, pas sous une fente', () => {
    const skirts = (openings: WallOpening[]) => floorPlanEntities(floorPlanSchema.parse(plan(openings))).filter(entity => entity.id.startsWith('plan-skirting-')).reduce((sum, entity) => sum + (Array.isArray(entity.colliders) ? entity.colliders.length : 1), 0);
    expect(skirts([{ at: 1.5, width: 1, from: 0, to: 2.1 }])).toBeGreaterThanOrEqual(skirts([{ at: 1.5, width: 1, from: 1.2, to: 1.5 }]));
  });
  it('son portillon se pose à la bonne hauteur', () => {
    const base = createClosedRoom('cloison', 'Cloison', { width: 6, depth: 5, height: 2.8 });
    const room = applyFloorPlan({ ...base, entities: [...base.entities.filter(entity => !entity.structure), newGate('porte')], spawn: [1, 0, 1] }, plan([{ at: 1.5, width: 1, from: 0, to: 2.1, gate: 'porte' }]));
    const leaf = withWallGates(room).entities.find(entity => entity.id === 'porte')!;
    expect(leaf.position).toEqual([3, 1.05, 1.5]);
    expect(leaf.size[2]).toBeCloseTo(1);
  });
});
