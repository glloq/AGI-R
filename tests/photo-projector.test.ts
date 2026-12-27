import { expect, it } from 'vitest';
import { levelIssues } from '../src/content/level-checks';
import { photoProjectorRoom } from './fixtures/scenes/photo-optics-scenes';
import { MAX_PHOTO_PROJECTORS, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { positionsOfDetents } from '../src/content/positions';
import { PHOTO_LIMITS } from '../src/runtime/optics/photo-path';
import { fixedProjectorFrame, shareProjections } from '../src/runtime/photo-projectors';
import { World } from '../src/runtime/world';
import { detectorLines } from '../src/apps/why';
import { use } from './hands-kit';

const EYE = 0.34;
const part = (id: string, position: number[], size: number[], solid: boolean, mechanism?: object) =>
  ({ id, label: id, position, size, color: '#888888', solid, ...(mechanism ? { mechanism } : {}) }) as unknown as Entity;
const floppy = (id: string, position: number[], photo?: { image: string; code?: string }) =>
  part(id, position, [0.12, 0.02, 0.12], false, { type: 'item', disk: { kind: 'photo', label: id.toUpperCase(), ...(photo ? { photo } : {}) } });
const projector = (id: string, position: number[], radians = 0, extra: object = {}) =>
  part(id, position, [0.3, 0.24, 0.34], true, { type: 'photo-projector', radians, throwRatio: 1.5, controlled: false, ...extra });
const reader = (id: string, position: number[], size: number[], code: string) => part(id, position, size, true, { type: 'photo-reader', code });

/** A world of `room` with these floppies carried, and those already in a slot. */
const carrying = (room: unknown, inventory: string[], photoProjectors?: Record<string, string | null>) => {
  const start = new World(room);
  return World.restore(room, { ...start.snapshot(), inventory, ...(photoProjectors ? { photoProjectors } : {}) })!;
};
/** Stands the robot within reach of an entity, south of it. */
const near = (world: World, id: string) => {
  const [x, , z] = world.room.entities.find(entity => entity.id === id)!.position;
  world.player.splice(0, 3, x, 0, z + 0.55);
};
const tick = (world: World) => world.step(0, 0, 1 / 30);

it('scène du Lab : la disquette insérée se projette sur le lecteur et ouvre la porte ; rendue, elle revient au robot', () => {
  const world = new World(photoProjectorRoom());
  tick(world);
  expect(world.active('slide')).toBe(false);
  expect(world.sharedProjections).toEqual([]);
  // Nothing to insert: the projector does not answer E.
  near(world, 'slide');
  expect(world.interactables().map(entity => entity.id)).not.toContain('slide');
  expect(use(world, 'slide')).toBe(false);
  near(world, 'archive');
  expect(use(world, 'archive')).toBe(true);
  near(world, 'slide');
  expect(world.interactables().map(entity => entity.id)).toContain('slide');
  expect(use(world, 'slide')).toBe(true);
  expect(world.slideDisk('slide')).toBe('archive');
  expect(world.carriedCount).toBe(0);
  expect(world.visible(world.room.entities.find(entity => entity.id === 'archive')!)).toBe(false);
  // The output is the projector's own: lit at once, read by the reader at the next tick.
  expect(world.active('slide')).toBe(true);
  expect(world.active('pilot')).toBe(true);
  tick(world);
  expect(world.sharedProjections.map(({ source, projection }) => [source.entity, source.disk, projection.via])).toEqual([['slide', 'archive', []]]);
  expect(world.projections).toHaveLength(1);
  expect(world.active('reader')).toBe(true);
  expect(world.active('door')).toBe(true);
  // The robot's own projector played no part.
  expect(world.projector.on).toBe(false);
  // E again gives the floppy back; the reader is a memory, the projector is dark.
  expect(use(world, 'slide')).toBe(true);
  expect(world.slideDisk('slide')).toBeUndefined();
  expect(world.carriedCount).toBe(1);
  tick(world);
  expect(world.active('slide')).toBe(false);
  expect(world.sharedProjections).toEqual([]);
  expect(world.active('door')).toBe(true);
});

it('une disquette vierge ne projette rien, et le diagnostic le dit', () => {
  const room = photoProjectorRoom();
  const world = carrying(room, ['blank']);
  near(world, 'slide');
  expect(use(world, 'slide')).toBe(true);
  tick(world);
  expect(world.slideDisk('slide')).toBe('blank');
  expect(world.active('slide')).toBe(false);
  expect(world.active('reader')).toBe(false);
  expect(world.detectorReason('reader')).toEqual({ type: 'photo-reader', reason: 'no-photo' });
  const loaded = carrying(room, [], { slide: 'archive' });
  // Before the first tick the projector has not lit yet: the right floppy is in, nothing else is missing.
  expect(loaded.detectorReason('reader')).toEqual({ type: 'photo-reader', reason: 'projector-off', source: 'slide' });
  expect(detectorLines(loaded.room, { id: 'reader' }, loaded.detectorReason('reader')!).map(line => line.text))
    .toEqual(['« Projecteur à disquette » : la bonne disquette est dans sa fente', '« Projecteur à disquette » est éteint : son entrée n’est pas active']);
  tick(loaded);
  expect(loaded.detectorReason('reader')).toEqual({ type: 'photo-reader', reason: 'read' });
});

/** A fixed projector aimed north at a reader, a floppy, and optionally what else the test needs. */
function bench(extra: Entity[] = [], links: Room['links'] = [], slide: object = {}) {
  const base = createClosedRoom('projector-bench', 'Banc', { width: 4, depth: 4, height: 2.4 });
  return roomSchema.parse({ ...base, spawn: [1.5, 0, 1.5], entities: [...base.entities,
    projector('slide', [0, EYE, 0], 0, slide),
    reader('reader', [0, EYE, -1.6], [0.9, 0.6, 0.11], 'plan'),
    floppy('plan', [1.2, 0.01, 1.2], { image: 'img-share-4-a', code: 'plan' }),
    ...extra,
  ], links: [...base.links, ...links] });
}

it('parité : le projecteur fixe et le robot, à pose égale, donnent la même projection et lisent le même lecteur', () => {
  const fixed = carrying(bench(), [], { slide: 'plan' });
  tick(fixed);
  expect(fixed.active('reader')).toBe(true);
  const [{ projection }] = fixed.sharedProjections as [typeof fixed.sharedProjections[number]];
  // The same room without the projector; the robot carries the floppy and stands where the lens was.
  const room = bench();
  const robot = carrying({ ...room, entities: room.entities.filter(entity => entity.id !== 'slide') }, ['plan']);
  expect(robot.apply({ type: 'projector', on: true })).toBe(true);
  robot.heading = 0;
  // The fixed projector sits at the eyes of the tall tank with its head at 0 (not one notch up).
  robot.apply({ type: 'head', direction: -1 });
  const eye = robot.projectorFrame.origin;
  robot.player.splice(0, 3, robot.player[0]! + projection.origin[0]! - eye[0]!, 0, robot.player[2]! + projection.origin[2]! - eye[2]!);
  const own = robot.projections[0]!;
  for (const key of ['origin', 'forward', 'up', 'right'] as const) {
    own[key].forEach((value, axis) => expect(value, key).toBeCloseTo(projection[key][axis]!, 6));
  }
  expect([own.throwRatio, own.aspect, own.intensity, own.via, own.mirrored]).toEqual([projection.throwRatio, projection.aspect, projection.intensity, projection.via, projection.mirrored]);
  tick(robot);
  expect(robot.active('reader')).toBe(true);
});

it('le projecteur fixe éclaire les capteurs de lumière et les matrices comme celui du robot', () => {
  const room = bench([
    part('cell', [0.2, EYE, -1.5], [0.12, 0.12, 0.05], false, { type: 'light-sensor', robotLamp: false, projector: true }),
    part('far', [1.6, EYE, -1.5], [0.12, 0.12, 0.05], false, { type: 'light-sensor', robotLamp: false, projector: true }),
    part('matrix', [-0.2, EYE, -1.52], [0.16, 0.16, 0.04], false, { type: 'photo-matrix', facing: '+z', columns: 2, rows: 2, pattern: '1111' }),
  ]);
  const world = carrying(room, [], { slide: 'plan' });
  expect(world.active('cell')).toBe(false);
  // The projector lights before the sensors of the same tick are read.
  tick(world);
  expect(world.active('cell')).toBe(true);
  expect(world.active('far')).toBe(false);
  expect(world.detectorReason('matrix')).toMatchObject({ projecting: true });
});

it('« allumé par son entrée » : la disquette ne se projette que sous tension', () => {
  const room = bench([part('power', [1.5, 0.4, 0.9], [0.2, 0.2, 0.1], false, { type: 'switch', initial: false })], [{ from: 'power', to: 'slide', input: 'in' }], { controlled: true });
  const world = carrying(room, [], { slide: 'plan' });
  tick(world);
  expect(world.active('slide')).toBe(false);
  expect(world.sharedProjections).toEqual([]);
  expect(world.detectorReason('reader')).toEqual({ type: 'photo-reader', reason: 'projector-off', source: 'slide' });
  near(world, 'power');
  expect(use(world, 'power')).toBe(true);
  tick(world);
  expect(world.active('slide')).toBe(true);
  tick(world);
  expect(world.active('reader')).toBe(true);
});

it('partage du plafond : une image directe par source d’abord, 3 projections au plus', () => {
  expect(shareProjections([['r0', 'r1', 'r2'], ['a0', 'a1'], ['b0']])).toEqual([{ source: 0, item: 'r0' }, { source: 1, item: 'a0' }, { source: 2, item: 'b0' }]);
  expect(shareProjections([['a0', 'a1', 'a2'], ['b0']])).toEqual([{ source: 0, item: 'a0' }, { source: 1, item: 'b0' }, { source: 0, item: 'a1' }]);
  expect(shareProjections([['r0', 'r1', 'r2']])).toHaveLength(PHOTO_LIMITS.reflections + 1);
  expect(shareProjections([])).toEqual([]);
});

/** Two fixed projectors, each facing a mirror that sends its light on, and the robot's own. */
function crowded() {
  const base = createClosedRoom('projector-cap', 'Plafond', { width: 6, depth: 6, height: 2.4 });
  const mirror = (id: string, position: number[]) => part(id, position, [0.5, 0.5, 0.03], false, { type: 'mirror', axis: 'y', positions: positionsOfDetents([0.6]) });
  return roomSchema.parse({ ...base, spawn: [0, 0, 2.2], entities: [...base.entities,
    projector('b-east', [1.5, EYE, 0.5]), mirror('mirror-east', [1.5, EYE, -1]),
    projector('a-west', [-1.5, EYE, 0.5]), mirror('mirror-west', [-1.5, EYE, -1]),
    mirror('mirror-robot', [0, EYE, 0.8]),
    floppy('one', [2, 0.01, 2], { image: 'img-share-4-a' }), floppy('two', [-2, 0.01, 2], { image: 'img-share-4-b' }), floppy('three', [0, 0.01, 2.6], { image: 'img-moire-7-a' }),
  ] });
}

it('plafond de la salle : deux projecteurs fixes et le robot devant des miroirs donnent exactement 3 projections', () => {
  const room = crowded();
  const world = carrying(room, ['three'], { 'a-west': 'one', 'b-east': 'two' });
  tick(world);
  // The two fixed projectors alone: both direct pictures, then the first mirror image, by identifier.
  expect(world.sharedProjections.map(({ source, projection }) => [source.entity, ...projection.via])).toEqual([['a-west'], ['b-east'], ['a-west', 'mirror-west']]);
  world.heading = 0;
  expect(world.apply({ type: 'projector', on: true })).toBe(true);
  tick(world);
  // The robot first; no source loses its direct picture to a mirror image.
  expect(world.sharedProjections.map(({ source, projection }) => [source.entity, ...projection.via])).toEqual([[undefined], ['a-west'], ['b-east']]);
  expect(world.projections).toHaveLength(PHOTO_LIMITS.reflections + 1);
  // The cap is a rule of the logic: no graphics profile enters it, and the order of the room document does not either.
  const reversed = carrying({ ...room, entities: [...room.entities].reverse() }, ['three'], { 'a-west': 'one', 'b-east': 'two' });
  tick(reversed);
  expect(reversed.sharedProjections.map(({ source, projection }) => [source.entity, ...projection.via])).toEqual([['a-west'], ['b-east'], ['a-west', 'mirror-west']]);
});

it('schéma : au plus deux projecteurs à disquette par salle, rapport de projection borné', () => {
  expect(MAX_PHOTO_PROJECTORS).toBe(PHOTO_LIMITS.reflections);
  const base = createClosedRoom('projector-count', 'Compte', { width: 6, depth: 6, height: 2.4 });
  const withProjectors = (count: number, extra: object = {}) => roomSchema.safeParse({ ...base, entities: [...base.entities,
    ...Array.from({ length: count }, (_, index) => projector(`slide-${index}`, [index - 1, EYE, 0], 0, extra))] });
  expect(withProjectors(2).success).toBe(true);
  const three = withProjectors(3);
  expect(three.success).toBe(false);
  expect(JSON.stringify(three.error?.issues)).toContain('Au plus 2 projecteurs à disquette par niveau');
  expect(withProjectors(1, { throwRatio: 0.2 }).success).toBe(false);
  expect(withProjectors(1, { accepts: [] }).success).toBe(false);
});

it('v21 → v22 : seule la version change ; une salle v21 ne peut pas contenir de projecteur à disquette', () => {
  const base = createClosedRoom('migration', 'Migration', { width: 4, depth: 4, height: 2.4 });
  const v21 = { ...base, schemaVersion: 21 };
  expect(migrateRoom(v21)).toEqual({ ...v21, schemaVersion: ROOM_SCHEMA_VERSION });
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(22);
  expect(roomSchema.safeParse(v21).success).toBe(true);
});

it('instantané : la disquette insérée est restaurée, un état impossible est refusé', () => {
  const room = photoProjectorRoom();
  const world = carrying(room, ['archive', 'blank']);
  near(world, 'slide');
  // The first photo floppy carried goes in.
  expect(use(world, 'slide')).toBe(true);
  expect(world.slideDisk('slide')).toBe('archive');
  tick(world);
  tick(world);
  const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(snapshot.photoProjectors).toEqual({ slide: 'archive' });
  const restored = World.restore(room, snapshot)!;
  expect(restored.snapshot()).toEqual(world.snapshot());
  expect(restored.sharedProjections.map(({ source }) => source.disk)).toEqual(['archive']);
  // Same ticks, same state.
  tick(world);
  tick(restored);
  expect(restored.snapshot()).toEqual(world.snapshot());
  // A floppy cannot be in the slot and in the inventory, nor an object that is no photo floppy.
  expect(World.restore(room, { ...snapshot, inventory: ['archive', 'blank'] })).toBeUndefined();
  expect(World.restore(room, { ...snapshot, photoProjectors: { slide: 'reader' } })).toBeUndefined();
  expect(World.restore(room, { ...snapshot, photoProjectors: { ghost: null } })).toBeUndefined();
  // A snapshot from before the projector existed: its slot is empty.
  const { photoProjectors: _slots, ...older } = { ...new World(room).snapshot() };
  void _slots;
  expect(World.restore(room, older)?.slideDisk('slide')).toBeUndefined();
  // A room without projectors writes nothing about them.
  expect('photoProjectors' in new World(createClosedRoom('vide', 'Vide', { width: 4, depth: 4, height: 2.4 })).snapshot()).toBe(false);
});

it('le projecteur vise depuis sa face avant, sans se faire d’ombre', () => {
  const entity = projector('slide', [0, EYE, 0], Math.PI / 2);
  const frame = fixedProjectorFrame(entity, [0, EYE, 0], 4 / 3);
  // Aimed east: the lens is on the east face of the box.
  expect(frame.origin[0]).toBeCloseTo(0.15 + 0.01, 9);
  expect(frame.forward[0]).toBeCloseTo(1, 9);
  expect(frame.up).toEqual([0, 1, 0]);
  const down = fixedProjectorFrame(projector('slide', [0, 2, 0], 0, { elevation: -Math.PI / 2 }), [0, 2, 0], 4 / 3);
  expect(down.origin[1]).toBeCloseTo(2 - 0.12 - 0.01, 9);
  expect(down.forward[1]).toBeCloseTo(-1, 9);
});

it('vérification d’auteur : projecteur sans disquette photo dans la salle, ou sous tension sans entrée reliée', () => {
  const base = createClosedRoom('checks', 'Vérifications', { width: 4, depth: 4, height: 2.4 });
  const room = (entities: Entity[]) => roomSchema.parse({ ...base, entities: [...base.entities, ...entities] });
  const texts = (entities: Entity[]) => levelIssues(room(entities)).map(issue => issue.text).filter(text => text.includes('slide'));
  expect(texts([projector('slide', [0, EYE, 0])])).toEqual(['« slide » attend une disquette photo : le niveau n’en contient aucune (elle peut venir d’un autre niveau de la campagne).']);
  expect(texts([projector('slide', [0, EYE, 0], 0, { controlled: true }), floppy('plan', [1, 0.01, 1])])).toEqual(['« slide » ne s’allume que par son entrée, et rien n’y est relié : il ne projettera jamais.']);
  expect(texts([projector('slide', [0, EYE, 0]), floppy('plan', [1, 0.01, 1])])).toEqual([]);
});
