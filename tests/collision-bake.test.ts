import { expect, test } from 'vitest';
import { bakeEntity, kitTriangles, lodBoxes, refitColliders } from '../src/apps/collision-geometry';
import { meshIssues, toKind } from '../src/content/mesh-config';
import { bakeColliders, MAX_BAKED_BOXES, reduceBoxes } from '../src/content/collision-bake';
import { collisionBodies } from '../src/content/collision-bodies';
import { kitColliders } from '../src/content/asset-kit';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { animatedRoom } from './animation-helpers';

const table: Entity = { id: 't', label: 'Table', position: [0, 0.375, 0], size: [1.2, 0.75, 0.6], color: '#8a6440', solid: true, model: 'table' };
const inside = (colliders: NonNullable<Entity['colliders']>, point: [number, number, number]) =>
  colliders.some(({ min, max }) => point.every((value, k) => value > min[k]! && value < max[k]!));

test('table : le maillage simplifié et précis gardent le dessous libre, le plateau couvert', () => {
  for (const lod of ['simplified', 'precise'] as const) {
    const boxes = bakeEntity(table, lod)!;
    expect(boxes.length).toBeGreaterThan(1);
    expect(boxes.length).toBeLessThanOrEqual(MAX_BAKED_BOXES);
    // R-01 (38 cm) drives under the middle of the table; the top stops what falls on it.
    expect(inside(boxes, [0.5, 0.3, 0.5]), lod).toBe(false);
    expect(inside(boxes, [0.5, 0.97, 0.5]), lod).toBe(true);
    for (const { min, max } of boxes) for (let k = 0; k < 3; k++) {
      expect(min[k]).toBeGreaterThanOrEqual(0);
      expect(max[k]).toBeLessThanOrEqual(1);
      expect(min[k]).toBeLessThan(max[k]!);
    }
  }
  // The precise grid follows the legs more closely than the simplified one.
  const cover = (lod: 'simplified' | 'precise') => bakeEntity(table, lod)!.reduce((sum, { min, max }) => sum + (max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2]), 0);
  expect(cover('precise')).toBeLessThan(cover('simplified'));
});

test('enveloppe : des tranches empilées du sol au sommet, au plus douze', () => {
  const boxes = bakeEntity(table, 'hull')!;
  expect(boxes.length).toBeLessThanOrEqual(MAX_BAKED_BOXES);
  expect(Math.min(...boxes.map(box => box.min[1]))).toBe(0);
  expect(Math.max(...boxes.map(box => box.max[1]))).toBe(1);
});

test('un cube plein donne une seule boîte, et le résultat est déterministe', () => {
  const crate: Entity = { ...table, id: 'c', model: 'block', size: [0.4, 0.4, 0.4] };
  expect(bakeEntity(crate, 'simplified')).toEqual([{ min: [0, 0, 0], max: [1, 1, 1] }]);
  expect(bakeEntity(table, 'precise')).toEqual(bakeEntity(table, 'precise'));
  expect(bakeColliders([], [1, 1, 1], 'precise')).toEqual([{ min: [0, 0, 0], max: [1, 1, 1] }]);
});

test('une table tournée d’un quart de tour garde ses boîtes dans les axes de la salle', () => {
  const turned: Entity = { ...table, yaw: 1, size: [0.6, 0.75, 1.2] };
  const boxes = bakeEntity(turned, 'simplified')!;
  expect(inside(boxes, [0.5, 0.3, 0.5])).toBe(false);
  expect(kitTriangles({ ...table, importedModel: 'm-abcdef' } as Entity)).toBeUndefined();
});

test('les boîtes cuites sont des colliders valides, que le moteur découpe comme les autres', () => {
  const colliders = bakeEntity(table, 'precise')!;
  const room = animatedRoom({ entities: [{ ...table, position: [1, 0.375, 1], colliders, mesh: { geometric: true, lod: 'precise' } }] });
  expect(roomSchema.safeParse(room).success).toBe(true);
  expect(collisionBodies([{ ...table, colliders }])).toHaveLength(colliders.length);
  // The hand-made preset of the kit stays the « primitives combinées » of a table.
  expect(kitColliders('table', table.size)!.length).toBe(5);
  expect(reduceBoxes([{ min: [0, 0, 0], max: [0.1, 0.1, 0.1] }, { min: [0.9, 0, 0], max: [1, 0.1, 0.1] }, { min: [0, 0.9, 0], max: [0.1, 1, 0.1] }], 2)).toHaveLength(2);
});

test('changement de modèle : le même LOD est recalculé ; verrouillé et impossible, il est refusé', () => {
  const geometric = toKind(table, 'geometric', bakeEntity(table, 'precise'));
  const precise = { ...geometric, mesh: { ...geometric.mesh, lod: 'precise' as const } };
  const desk = refitColliders({ ...precise, model: 'desk' });
  expect(desk.mesh?.lod).toBe('precise');
  expect(desk.colliders).toEqual(bakeEntity({ ...desk }, 'precise'));
  expect(meshIssues(desk)).toEqual([]);
  // A model without kit geometry: unlocked, back to a simple mesh; locked, the change is refused.
  const bare = { ...precise, model: undefined };
  expect(lodBoxes(bare, 'precise')).toBeUndefined();
  expect(refitColliders(bare).mesh?.geometric).toBeUndefined();
  expect(() => refitColliders({ ...bare, mesh: { ...bare.mesh, lock: true } })).toThrow(/verrouillé/);
});
