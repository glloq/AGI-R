import { expect, it } from 'vitest';
import { photoMatrixRoom } from './fixtures/scenes/mask-scenes';
import { insertPrefab } from '../src/content/prefabs';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { compareNumber, comparisonText } from '../src/content/signal-compare';
import { explain } from '../src/runtime/explain';
import { PushBlocks } from '../src/runtime/push-blocks';
import { World } from '../src/runtime/world';
import { detectorLines, whyLines } from '../src/apps/why';
import { loadLabScenes } from './lab-scenes';

const labScenes = await loadLabScenes();
const scene = (key: string) => labScenes.find(entry => entry.key === key)!.room;
const texts = (world: World, id: string) => {
  const tree = explain(world.room, item => world.signalValue(item), id, true)!;
  return whyLines(world.room, tree, { detector: node => world.detectorReason(node.id) }).map(line => [line.state, line.text]);
};

function photoLock(settings?: Room['settings']) {
  const room = insertPrefab(
    { ...createClosedRoom('photo-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'photo-lock', [0, 0, 0],
  );
  return settings ? { ...room, settings } : room;
}
const clue = (world: World) => world.room.entities.find(entity => entity.mechanism?.type === 'photo-clue')!;
const photo = (code?: string) => ({ ...(code ? { code } : {}), images: [], throwRatio: 1.2, aspect: 4 / 3 });
const code = (world: World) => (clue(world).mechanism as { code: string }).code;
const READER = 'photo-lock-1-reader';

it('lecteur photo : la première chose qui manque, du robot au lecteur', () => {
  const world = new World(photoLock());
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'no-photo' });
  world.apply({ type: 'photo', content: photo() });
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'no-code' });
  world.apply({ type: 'photo', content: photo('autre-indice') });
  world.apply({ type: 'projector', on: true });
  world.heading = -Math.PI / 2;
  world.step(0, 0, 1 / 30);
  // Aimed at the reader with another clue: the photo is what is wrong.
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'wrong-code' });
  expect(world.active(READER)).toBe(false);
});

it('lecteur photo : bonne photo, projecteur éteint, puis visée ailleurs, puis lue', () => {
  const world = new World(photoLock());
  world.apply({ type: 'photo', content: photo(code(world)) });
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'projector-off' });
  world.apply({ type: 'projector', on: true });
  world.step(0, 0, 1 / 30);
  // The robot still faces the clue: the centre of the photo lands on it.
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'aimed-elsewhere', hit: clue(world).id });
  const lines = texts(world, 'photo-lock-1-door');
  expect(lines).toContainEqual(['plain', 'la bonne photo est projetée']);
  expect(lines).toContainEqual(['cause', `son centre tombe sur « ${clue(world).label} », pas sur le lecteur`]);
  world.heading = -Math.PI / 2;
  world.step(0, 0, 1 / 30);
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'read' });
  expect(texts(world, 'photo-lock-1-door')).toContainEqual(['ok', 'la bonne photo a été projetée dessus']);
});

it('lecteur photo : sans projecteur dans le niveau, c’est la raison donnée', () => {
  const world = new World(roomSchema.parse(photoLock({ capabilities: { lamp: 'start', jump: 'start', camera: 'start', projector: 'off', zoom: 'start', gripper: 'start', photoMemory: 'start', notebook: 'start' } })));
  expect(world.detectorReason(READER)).toEqual({ type: 'photo-reader', reason: 'no-projector' });
  expect(detectorLines(world.room, { id: READER }, world.detectorReason(READER)!)).toEqual([{ text: 'le robot n’a pas de projecteur dans ce niveau', ok: false }]);
});

it('matrice photo : les cellules qui diffèrent du motif, une à une', () => {
  const world = new World(photoMatrixRoom());
  // Nothing projected: only the centre, expected lit, differs.
  expect(world.detectorReason('matrix')).toEqual({ type: 'photo-matrix', projecting: false, cells: 9, wrong: [{ row: 1, column: 1, want: true }] });
  expect(texts(world, 'door')).toContainEqual(['cause', 'aucune photo n’est projetée']);
  expect(texts(world, 'door')).toContainEqual(['cause', '1 cellule sur 9 ne correspond pas : ligne 2 colonne 2 (sombre, attendue éclairée)']);
  world.apply({ type: 'photo', content: { images: [], throwRatio: 0.96, aspect: 4 / 3 } });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
  // The open picture lights cells that must stay dark; the tick and the diagnostic agree.
  const open = world.detectorReason('matrix')!;
  expect(open.type === 'photo-matrix' && open.projecting).toBe(true);
  expect(open.type === 'photo-matrix' && open.wrong.length).toBeGreaterThan(0);
  expect(open.type === 'photo-matrix' && open.wrong.every(cell => !cell.want)).toBe(true);
  expect(world.active('matrix')).toBe(false);
  world.player.splice(0, 3, 0.6, 0, 1.0);
  expect(world.apply({ type: 'set-step', entity: 'lever', index: 1 })).toBe(true);
  world.player.splice(0, 3, 0, 0, 1.0);
  world.step(0, 0, 1 / 30);
  expect(world.detectorReason('matrix')).toEqual({ type: 'photo-matrix', projecting: true, cells: 9, wrong: [] });
  expect(world.active('matrix')).toBe(true);
});

it('plaque de poids : le poids posé, le poids attendu et les blocs comptés', () => {
  const world = new World(scene('weight'));
  expect(world.detectorReason('weigh')).toEqual({ type: 'weight-plate', weight: 0, threshold: 2, blocks: [] });
  expect(texts(world, 'gate')).toContainEqual(['cause', 'aucun bloc posé (poids attendu : 2)']);
  // The same load as the signal, on a plate that carries a stack.
  const entities = [
    { id: 'plate', label: 'Plaque', position: [0, 0.015, 1], size: [0.4, 0.03, 0.4], color: '#75d9af', solid: false, mechanism: { type: 'weight-plate', threshold: 4 } },
    { id: 'low', label: 'Bloc bas', position: [0, 0.17, 1], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true, mechanism: { type: 'push-block', weight: 2 } },
    { id: 'high', label: 'Bloc haut', position: [0, 0.45, 1], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true, mechanism: { type: 'push-block', weight: 1 } },
  ] as unknown as Room['entities'];
  const blocks = new PushBlocks(entities);
  expect(blocks.load('plate')).toEqual({ weight: 3, threshold: 4, blocks: ['low', 'high'] });
  expect(Object.fromEntries(blocks.signals()).plate).toBe(false);
  expect(detectorLines({ entities }, { id: 'plate' }, { type: 'weight-plate', ...blocks.load('plate')! }))
    .toEqual([{ text: 'poids posé : 3 pour 4 attendus (« Bloc bas », « Bloc haut »)', ok: false }]);
  expect(blocks.load('absente')).toBeUndefined();
});

it('séquence : les étapes reconnues et celle attendue ensuite', () => {
  const world = new World(scene('sequence'));
  const press = (id: string) => {
    const [x, , z] = world.room.entities.find(entity => entity.id === id)!.position;
    world.player.splice(0, 3, x, 0, z + 0.35);
    expect(world.interact(id), id).toBe(true);
    // The timed button falls back before the next one rises.
    for (let tick = 0; tick < 12; tick++) world.step(0, 0, 1 / 30);
  };
  expect(world.detectorReason('code')).toEqual({ type: 'sequence', progress: 0, steps: ['a', 'c', 'b'], reset: false });
  press('button-a');
  expect(world.detectorReason('code')).toMatchObject({ progress: 1 });
  expect(texts(world, 'gate')).toContainEqual(['cause', 'suite : 1 sur 3 reconnue, attend ensuite l’entrée c (ordre : entrée a, entrée c, entrée b)']);
  press('button-c');
  press('button-b');
  expect(world.detectorReason('code')).toMatchObject({ progress: 3 });
  expect(world.active('gate')).toBe(true);
  expect(texts(world, 'gate')).toContainEqual(['ok', 'suite reconnue (3 sur 3)']);
});

it('les objets sans raison propre n’en donnent pas, et le diagnostic ne change pas le monde', () => {
  const world = new World(scene('sequence'));
  expect(world.detectorReason('gate')).toBeUndefined();
  expect(world.detectorReason('absent')).toBeUndefined();
  const matrix = new World(photoMatrixRoom());
  const before = [JSON.stringify(matrix.snapshot()), matrix.revision];
  matrix.detectorReason('matrix');
  expect([JSON.stringify(matrix.snapshot()), matrix.revision]).toEqual(before);
});

it('comparateur « égal à » : exact sans tolérance, à la marge près avec', () => {
  expect(compareNumber({ mode: 'equal', value: 3 }, 3)).toBe(true);
  expect(compareNumber({ mode: 'equal', value: 3 }, 3.0001)).toBe(false);
  expect(compareNumber({ mode: 'equal', value: 3, tolerance: 0 }, 3.0001)).toBe(false);
  expect(compareNumber({ mode: 'equal', value: 3, tolerance: 0.5 }, 3.5)).toBe(true);
  expect(compareNumber({ mode: 'equal', value: 3, tolerance: 0.5 }, 2.5)).toBe(true);
  expect(compareNumber({ mode: 'equal', value: 3, tolerance: 0.5 }, 3.51)).toBe(false);
  expect(comparisonText({ mode: 'equal', value: 3, tolerance: 0.5 }, false)).toBe('vaut 3 à 0.5 près');
  expect(comparisonText({ mode: 'equal', value: 3 })).toBe('est au cran 3');
});

it('comparateur : la tolérance ne s’écrit que sur « égal à », et le monde la suit', () => {
  const base = createClosedRoom('tolerance', 'Tolérance', { width: 4, depth: 4, height: 2.4 });
  const piece = (id: string, mechanism: object) => ({ id, label: id, position: [0, 0.5, 0], size: [0.2, 0.2, 0.2], color: '#888888', solid: false, mechanism });
  const room = (compare: object) => ({
    ...base,
    entities: [...base.entities, piece('lever', { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] }), piece('gear', { type: 'gear', axis: 'z', ratio: 0.5, offset: 0.4 }), piece('compare', { type: 'compare', ...compare })],
    links: [...base.links, { from: 'lever', to: 'gear', input: 'in' }, { from: 'gear', to: 'compare', input: 'in' }],
  });
  expect(roomSchema.safeParse(room({ mode: 'equal', value: 1, tolerance: 0.5 })).success).toBe(true);
  expect(roomSchema.safeParse(room({ mode: 'at-least', value: 1, tolerance: 0.5 })).success).toBe(false);
  expect(roomSchema.safeParse(room({ mode: 'equal', value: 1, tolerance: -1 })).success).toBe(false);
  // The gear gives 0.9 for the first detent: equal to 1 only within a margin.
  const exact = new World(roomSchema.parse(room({ mode: 'equal', value: 1 })));
  expect(exact.signalValue('gear')).toBeCloseTo(0.9, 9);
  expect(exact.active('compare')).toBe(false);
  const near = new World(roomSchema.parse(room({ mode: 'equal', value: 1, tolerance: 0.2 })));
  expect(near.active('compare')).toBe(true);
});
