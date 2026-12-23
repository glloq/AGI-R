import { expect, test } from 'vitest';
import { hitHorizontal, MIN_SCALE_EXTENT, pickEntity, rayBox, scaleBoxes, scaleFactor, snap } from '../src/runtime/editor-pick';
import { createPiece, pieceOptions } from '../src/content/pieces';
import { materialsRoom } from './fixtures/scenes/materials-lab';
import { roomSchema } from '../src/content/room-migrations';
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
  const fresh = () => createClosedRoom('p', 'P', { width: 4, depth: 4, height: 2.4 });
  let room = fresh();
  for (const [choice] of pieceOptions()) {
    // The palette outgrows one room (150 entities at most): carry on in a new one.
    if (room.entities.length >= 140) room = fresh();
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

test('éditer puis jouer sans modification redonne exactement chaque scène du Sandbox', { timeout: 20_000 }, async () => {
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

test('relier dans la vue choisit la première entrée libre et compatible, sinon explique le refus', async () => {
  const { proposeLink } = await import('../src/content/room-edit');
  const { buildTemplate } = await import('../src/content/room-templates');
  const { createPiece } = await import('../src/content/pieces');
  const lab = buildTemplate('optics-lab', { width: 5, depth: 5, height: 2.5 });
  const and = createPiece(lab, 'and');
  const lever = createPiece(lab, 'lever');
  const room = { ...lab, entities: [...lab.entities, and, lever], links: [] };
  expect(proposeLink(room, 'receiver', 'indicator')).toEqual({ link: { from: 'receiver', to: 'indicator', input: 'in' } });
  // An AND gate has two boolean inputs: the second wire takes the free one.
  const first = proposeLink(room, 'receiver', and.id);
  expect(first).toEqual({ link: { from: 'receiver', to: and.id, input: 'a' } });
  const wired = { ...room, links: [(first as { link: { from: string; to: string; input: string } }).link] };
  expect(proposeLink(wired, 'receiver', and.id)).toMatchObject({ reason: expect.stringMatching(/déjà reliés/) });
  expect(proposeLink(room, 'indicator', 'receiver')).toMatchObject({ reason: expect.stringMatching(/n’émet pas/) });
  expect(proposeLink(room, 'receiver', 'mirror')).toMatchObject({ reason: expect.stringMatching(/incompatible|ne reçoit pas/) });
  expect(proposeLink(room, lever.id, 'indicator')).toMatchObject({ reason: expect.stringMatching(/incompatible/) });
  expect(proposeLink(room, 'receiver', 'receiver')).toMatchObject({ reason: expect.stringMatching(/autre objet/) });
});

test('poignées de l’outil : flèche visée, paramètre le long de l’axe, anneau de rotation', async () => {
  const { arrowAt, rayAxis, ringAt } = await import('../src/runtime/editor-pick');
  const center = [0, 1, 0] as const;
  // Looking down the −Z direction from the front, slightly above: the X arrow is to the right.
  expect(arrowAt([0.6, 1, 5], [0, 0, -1], center, 1, 0.05)).toBe('x');
  expect(arrowAt([0, 1.6, 5], [0, 0, -1], center, 1, 0.05)).toBe('y');
  expect(arrowAt([2, 1, 5], [0, 0, -1], center, 1, 0.05)).toBeUndefined();
  // From above, the vertical arrow points at the eye and covers the object: it is not caught, the others are.
  expect(arrowAt([0, 6, 0], [0.02, -1, 0], center, 1, 0.12)).toBeUndefined();
  expect(arrowAt([0, 6, 0], [0.12, -1, 0], center, 1, 0.12)).toBe('x');
  // Dragging along Y: the parameter is the height reached on the vertical axis.
  expect(rayAxis([3, 1.7, 0], [-1, 0, 0], center, 'y')!.t).toBeCloseTo(0.7, 9);
  expect(rayAxis([0, 5, 0], [0, -1, 0], center, 'y')).toBeUndefined();
  // Ring about Y (horizontal circle of radius 1), seen from above.
  expect(ringAt([1, 6, 0], [0, -1, 0], center, 1, 0.05)).toBe('y');
  expect(ringAt([0.5, 6, 0], [0, -1, 0], center, 1, 0.05)).toBeUndefined();
});

test('les poignées d’échelle étirent un axe depuis la face opposée, posé au sol en hauteur', () => {
  const crate = { position: [1, 0.25, 0], size: [0.5, 0.5, 0.4] };
  const box = { min: [0.75, 0, -0.2], size: [0.5, 0.5, 0.4] };
  // +10 cm in X: the west face stays, the east face follows the handle.
  const [wider] = scaleBoxes([crate], box, 'x', scaleFactor(0.5, 0.1), false);
  expect(wider!.size).toEqual([0.6, 0.5, 0.4]);
  expect(wider!.position).toEqual([1.05, 0.25, 0]);
  // Taller: the crate stays on the floor.
  const [taller] = scaleBoxes([crate], box, 'y', scaleFactor(0.5, 0.5), false);
  expect(taller!.size).toEqual([0.5, 1, 0.4]);
  expect(taller!.position).toEqual([1, 0.5, 0]);
  // Proportions kept: the three axes together, centred in X/Z beside the dragged axis.
  const [uniform] = scaleBoxes([crate], box, 'z', 2, true);
  expect(uniform!.size).toEqual([1, 1, 0.8]);
  expect(uniform!.position).toEqual([1, 0.5, 0.2]);
});

test('une poignée d’échelle ne réduit jamais une boîte sous un centimètre', () => {
  expect(scaleFactor(0.5, -2)).toBeCloseTo(MIN_SCALE_EXTENT / 0.5);
  expect(scaleFactor(0, 1)).toBe(1);
  const [flat] = scaleBoxes([{ position: [0, 0.5, 0], size: [1, 1, 1] }], { min: [-0.5, 0, -0.5], size: [1, 1, 1] }, 'y', scaleFactor(1, -5), false);
  expect(flat!.size[1]).toBeCloseTo(MIN_SCALE_EXTENT);
  expect(flat!.position[1]).toBeCloseTo(MIN_SCALE_EXTENT / 2);
});
