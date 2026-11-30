import { expect, test } from 'vitest';
import { hitHorizontal, pickEntity, rayBox, snap } from '../src/runtime/editor-pick';
import { createPiece, pieceOptions } from '../src/content/pieces';
import { materialsRoom } from '../src/content/materials-lab';
import { roomSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';

test('un rayon touche la boîte la plus proche devant lui, jamais derrière', () => {
  expect(rayBox([0, 0, 5], [0, 0, -1], [0, 0, 0], [1, 1, 1])).toBeCloseTo(4.5);
  expect(rayBox([0, 0, 5], [0, 0, 1], [0, 0, 0], [1, 1, 1])).toBeUndefined();
  expect(rayBox([3, 0, 5], [0, 0, -1], [0, 0, 0], [1, 1, 1])).toBeUndefined();
  const room = materialsRoom();
  // From inside the room, looking at the north wall low: the crate is not in the way, the wall is.
  expect(pickEntity(room, [0, 0.4, 1], [0, 0, -1])?.id).toBe('uv-mark');
  expect(pickEntity(room, [0, 1.6, 1], [0, 0, -1])?.id).toBe('north');
  expect(pickEntity(room, [-1.6, 2, -1.5], [0, -1, 0])?.id).toBe('crate');
  expect(pickEntity(room, [0, 1.2, 0], [0, 1, 0])?.id).toBe('ceiling-lamp');
});

test('le glisser suit le plan horizontal de l’objet et s’aligne sur la grille', () => {
  expect(hitHorizontal([0, 2, 0], [0, -1, 0], 0.5)).toEqual([0, 0.5, 0]);
  expect(hitHorizontal([0, 2, 0], [1, 0, 0], 0.5)).toBeUndefined();
  expect(hitHorizontal([0, 0, 0], [0, -1, 0], 0.5)).toBeUndefined();
  expect(snap(0.37, 0.25)).toBe(0.25);
  expect(snap(-1.13, 0.1)).toBe(-1.1);
  expect(snap(0.1234, 0)).toBe(0.123);
  expect(snap(250, 0.25)).toBe(100);
});

test('chaque élément de la palette commune donne une salle valide, avec un identifiant libre', () => {
  let room = createClosedRoom('p', 'P', { width: 4, depth: 4, height: 2.4 });
  for (const [choice] of pieceOptions()) {
    const piece = createPiece(room, choice, 0.5, 0.5);
    const parsed = roomSchema.safeParse({ ...room, entities: [...room.entities, piece] });
    expect(parsed.success, choice).toBe(true);
    if (parsed.success) room = parsed.data;
  }
  const first = createPiece(room, 'block');
  expect(room.entities.some(entity => entity.id === first.id)).toBe(false);
  expect(() => createPiece(room, 'kit:inconnu')).toThrow();
  expect(() => createPiece(room, 'rien')).toThrow();
});

test('éditer puis jouer sans modification redonne exactement chaque scène du Sandbox', async () => {
  const { loadLabScenes } = await import('./lab-scenes');
  const { World } = await import('../src/runtime/world');
  const { rotateEntity } = await import('../src/content/room-edit');
  const scenes = await loadLabScenes();
  expect(scenes.length).toBeGreaterThanOrEqual(29);
  for (const scene of scenes) {
    const room = roomSchema.parse(scene.room);
    // Entering edit mode clones the running document; « Jouer » validates and restarts from it.
    const replayed = roomSchema.parse(structuredClone(room));
    expect(replayed, scene.key).toEqual(room);
    expect(new World(replayed).snapshot(), scene.key).toEqual(new World(room).snapshot());
    // Four quarter turns of any entity give the document back (no drift in the editor).
    for (const entity of room.entities) expect(rotateEntity(entity, 4), `${scene.key}/${entity.id}`).toEqual(entity);
  }
});
