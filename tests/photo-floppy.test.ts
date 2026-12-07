import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { campaignRooms } from '../src/content/campaign';
import manifest from '../src/content/connection-campaign.json';
import { Journey } from '../src/runtime/journey';
import { projectedInFrame, RobotProjector } from '../src/runtime/robot-projector';
import { World } from '../src/runtime/world';
import { roomSchema } from '../src/content/room-migrations';

const disk = (id: string, extra: Record<string, unknown> = {}) => ({
  id, label: id.toUpperCase(), position: [1.2, 0.01, 1.2], size: [0.12, 0.02, 0.12], color: '#d83a3a', solid: false,
  mechanism: { type: 'item', disk: { kind: 'photo', label: 'PHOTO', ...extra } },
});

function fixture() {
  const room = insertPrefab(
    { ...createClosedRoom('photo-floppy', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'photo-lock', [0, 0, 0],
  );
  const code = room.entities.find(entity => entity.mechanism?.type === 'photo-clue')!.mechanism as { code: string };
  return {
    ...room,
    entities: [
      ...room.entities,
      disk('blank'),
      disk('archive', { photo: { image: 'img-share-4-a', code: code.code }, writeProtected: true }),
    ],
  };
}

/** The world with the robot carrying `inventory` (restored state: no walking needed). */
function carrying(room: unknown, inventory: string[]) {
  const world = new World(room);
  return World.restore(room, { ...world.snapshot(), inventory })!;
}

const photo = (code?: string) => ({ ...(code ? { code } : {}), images: [], throwRatio: 1.1, aspect: 4 / 3 });

it('une disquette photo préenregistrée garde sa photo, projetable seulement quand le robot la porte', () => {
  const room = fixture();
  const world = new World(room);
  expect(world.projector.disks.get('archive')?.content.images[0]?.image).toBe('img-share-4-a');
  expect(world.projector.projected).toBeUndefined();
  expect(world.apply({ type: 'projector', on: true })).toBe(false);
  const carried = carrying(room, ['archive']);
  expect(carried.projector.activeDisk).toBe('archive');
  expect(carried.projector.projectedSlot).toBe('memory');
  expect(carried.apply({ type: 'projector', on: true })).toBe(true);
  // Projected on the reader, the recorded photo of the clue opens the door.
  carried.heading = -Math.PI / 2;
  carried.step(0, 0, 1 / 30);
  expect(carried.active('photo-lock-1-door')).toBe(true);
});

it('une disquette posée garde sa photo mais le projecteur ne peut plus la lire', () => {
  const room = fixture();
  const world = carrying(room, ['archive']);
  world.apply({ type: 'projector', on: true });
  const dropped = World.restore(room, { ...world.snapshot(), inventory: [] });
  // The snapshot says « on » but nothing is readable any more: refused as a whole.
  expect(dropped).toBeUndefined();
  const off = World.restore(room, { ...world.snapshot(), inventory: [], projector: { ...world.projector.state, on: false } })!;
  expect(off.projector.disks.get('archive')).toBeDefined();
  expect(off.projector.projected).toBeUndefined();
});

it('une seule photo par disquette : l’enregistrement remplace, une annulation la rend, la protection refuse', () => {
  const room = fixture();
  const world = carrying(room, ['blank', 'archive']);
  expect(world.apply({ type: 'memorize' })).toBe(false);
  world.apply({ type: 'photo', content: photo('premiere') });
  expect(world.projector.activeDisk).toBe('blank');
  expect(world.apply({ type: 'memorize' })).toBe(true);
  world.apply({ type: 'photo', content: photo('seconde') });
  expect(world.apply({ type: 'memorize' })).toBe(true);
  expect(world.projector.disks.get('blank')?.content.code).toBe('seconde');
  expect(world.projector.disks.get('blank')?.revision).toBe(2);
  expect(world.apply({ type: 'photo-undo', slot: 'memory' })).toBe(true);
  expect(world.projector.disks.get('blank')?.content.code).toBe('premiere');
  // One undo only.
  expect(world.apply({ type: 'photo-undo', slot: 'memory' })).toBe(false);
  // The camera's last photo has its own undo.
  expect(world.apply({ type: 'photo-undo', slot: 'last' })).toBe(true);
  expect(world.projector.last?.content.code).toBe('premiere');
  // The protected floppy refuses to record.
  expect(world.apply({ type: 'projector', disk: 'archive' })).toBe(true);
  expect(world.projector.canMemorize).toBe(false);
  expect(world.apply({ type: 'memorize' })).toBe(false);
  expect(world.projector.disks.get('archive')?.content.code).not.toBe('premiere');
});

it('le projecteur s’éteint quand la disquette projetée quitte le robot', () => {
  let carried = ['red'];
  const projector = new RobotProjector({ carried: () => carried, writeProtected: () => false });
  projector.takePhoto(photo('a'));
  expect(projector.memorize()).toBe(true);
  projector.change({ slot: 'memory', on: true });
  expect(projector.projectedSlot).toBe('memory');
  carried = [];
  // The last photo is still there: the projector falls back to it.
  expect(projector.settle()).toBe(false);
  expect(projector.projectedSlot).toBe('last');
  projector.last = undefined;
  expect(projector.settle()).toBe(true);
  expect(projector.on).toBe(false);
  // Put back in the robot's hands, the floppy has kept its photo.
  carried = ['red'];
  expect(projector.projected?.code).toBe('a');
});

it('seule une disquette photo porte une photo ou une protection', () => {
  const room = fixture();
  const wrong = { ...room, entities: [...room.entities, { ...disk('memo'), mechanism: { type: 'item', disk: { kind: 'memory', label: 'M', writeProtected: true } } }] };
  expect(roomSchema.safeParse(wrong).success).toBe(false);
});

it('photographier une projection garde les images projetées, centrées et mises à l’échelle', () => {
  const projected = { images: [{ image: 'img-share-4-a', entity: 'a', rect: [0.25, 0.25, 0.75, 0.75] as [number, number, number, number] }], throwRatio: 1.5, aspect: 4 / 3 };
  // Same throw: the projection fills the frame as it did in the first photo.
  expect(projectedInFrame(projected, 1.5, 1.5, 4 / 3, [false, false])[0]?.rect).toEqual([0.25, 0.25, 0.75, 0.75]);
  // A wider projection (smaller throw ratio) is larger in the new frame.
  const wide = projectedInFrame(projected, 1, 0.75, 4 / 3, [false, false])[0]!.rect;
  expect(wide[2] - wide[0]).toBeCloseTo(0.375, 9);
  // Mirrored slide: the image moves to the other side.
  const shifted = { ...projected, images: [{ ...projected.images[0]!, rect: [0.1, 0.4, 0.3, 0.6] as [number, number, number, number] }] };
  expect(projectedInFrame(shifted, 1.5, 1.5, 4 / 3, [true, false])[0]?.rect[0]).toBeCloseTo(0.7, 9);
  // Too large for the frame: not in the new photo.
  expect(projectedInFrame(projected, 0.5, 1.5, 4 / 3, [false, false])).toEqual([]);
});

it('une sauvegarde v2 avec mémoire photo devient v3, la photo allant sur la première disquette photo', async () => {
  // The campaign's photo floppy lies in the first room and travels (key `photo-floppy`).
  const rooms = campaignRooms;
  const source = new Journey(rooms, manifest);
  const v3 = source.checkpoint();
  expect(v3.version).toBe(3);
  const legacy = { image: 'data:image/jpeg;base64,AAAA', images: [], throwRatio: 1.4, code: 'indice' };
  const { photos: _photos, ...rest } = v3;
  void _photos;
  const v2 = { ...rest, version: 2, photoMemory: legacy };
  const restored = new Journey(rooms, manifest);
  expect(await restored.resume(v2)).toEqual({ state: 'restored' });
  expect(restored.legacyPhoto).toEqual({ disk: 'photo-floppy', data: legacy });
  expect(restored.checkpoint().version).toBe(3);
  // One photo per floppy: a new record replaces the one before.
  const saved = (revision: number) => ({ disk: 'photo-floppy', revision, width: 4, height: 3, content: { images: [], throwRatio: 1.4, aspect: 4 / 3 } });
  expect(restored.keepDiskPhoto(saved(1))).toBe(true);
  expect(restored.keepDiskPhoto(saved(2))).toBe(true);
  expect(restored.checkpoint().photos).toEqual([saved(2)]);
  expect(restored.keepDiskPhoto({ ...saved(3), disk: 'Mauvaise clé' })).toBe(false);
  const again = new Journey(rooms, manifest);
  expect(again.restore(restored.checkpoint())).toBe(true);
  expect(again.photos.get('photo-floppy')?.revision).toBe(2);
});
