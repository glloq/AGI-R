import { expect, test } from 'vitest';
import { kitColliders } from '../src/content/asset-kit';
import type { Entity } from '../src/content/room';
import { localSize, orientationMatrix, rotateEntity, tiltEntity } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';

const plank: Entity = {
  id: 'plank', label: 'Planche', position: [0, 0.5, 0], size: [2, 0.1, 0.4], color: '#8a6440', solid: true,
  surface: { material: 'wood', faces: { top: { material: 'tiles' }, east: { material: 'brick' } } },
} as Entity;

test('coucher un objet autour de X ou Z échange ses dimensions et fait suivre ses faces', () => {
  const x = tiltEntity(plank, 'x', 1);
  // Rx(+90°): +Y goes to +Z, so height and depth swap and the top face becomes the south face.
  expect(x.size).toEqual([2, 0.4, 0.1]);
  expect(x.surface!.faces).toEqual({ south: { material: 'tiles' }, east: { material: 'brick' } });
  const z = tiltEntity(plank, 'z', 1);
  // Rz(+90°): +X goes to +Y: the east face points up.
  expect(z.size).toEqual([0.1, 2, 0.4]);
  expect(z.surface!.faces!.top).toEqual({ material: 'brick' });
  expect(z.surface!.faces!.west).toEqual({ material: 'tiles' });
  // Four turns give back the entity; the model size stays the original one.
  expect(tiltEntity(plank, 'x', 4)).toEqual(plank);
  expect(tiltEntity(tiltEntity(plank, 'z', 3), 'z', 1)).toEqual(plank);
  for (const turned of [x, z, rotateEntity(x, 1), tiltEntity(rotateEntity(plank, 1), 'x', 1)]) {
    expect(localSize(turned)).toEqual([2, 0.1, 0.4]);
  }
});

test('l’orientation visuelle se décompose en lacet + inclinaison, la boîte du monde reste exacte', () => {
  const lying = tiltEntity(rotateEntity(plank, 1), 'z', 1);
  const m = orientationMatrix(lying);
  // |M| · local size = world size.
  const local = localSize(lying);
  const world = [0, 1, 2].map(row => Math.abs(m[row * 3]!) * local[0] + Math.abs(m[row * 3 + 1]!) * local[1] + Math.abs(m[row * 3 + 2]!) * local[2]);
  world.forEach((value, k) => expect(value).toBeCloseTo(lying.size[k]!, 9));
  // A turn about Y of a lying prop re-decomposes its orientation (four give back the original).
  expect(rotateEntity(rotateEntity(lying, 2), 2)).toEqual(lying);
});

test('les boîtes de collision d’une table couchée suivent la rotation', () => {
  const size: Entity['size'] = [1.2, 0.75, 0.7];
  const table = { id: 't', label: 'Table', position: [0, 0.375, 0], size, color: '#888888', solid: true, model: 'table', colliders: kitColliders('table', size) } as Entity;
  const turned = tiltEntity(table, 'z', 1);
  // The top (y fraction 0.88..1) becomes the −X side after +X→+Y.
  const top = turned.colliders!.find(box => box.max[1] - box.min[1] > 0.9)!;
  expect(top.min[0]).toBeCloseTo(0, 6);
  expect(top.max[0]).toBeCloseTo(0.12, 6);
  expect(tiltEntity(turned, 'z', 3)).toEqual(table);
});

test('un mécanisme ne se couche pas ; le schéma refuse une inclinaison sur un mécanisme', () => {
  const lamp = { ...plank, id: 'lamp', surface: undefined, mechanism: { type: 'lamp' } } as Entity;
  expect(() => tiltEntity(lamp, 'x', 1)).toThrow(/sans mécanisme/);
  const room = createClosedRoom('o', 'Orientation', { width: 4, depth: 4, height: 2.5 });
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, tiltEntity(plank, 'x', 1)] }).success).toBe(true);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...lamp, tilt: [1, 0] }] }).success).toBe(false);
});
