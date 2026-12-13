import { expect, it } from 'vitest';
import { cueForSignal } from '../src/audio/cues';
import { createClosedRoom } from '../src/content/room-builder';
import { ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { announcementSeconds, TONE_SECONDS, TUNE_DELAY, tuneText } from '../src/runtime/announcements';
import { announcementNote } from '../src/runtime/notebook';
import { World } from '../src/runtime/world';

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};

/** A 6 × 6 m room: a wall speaker at R-01's height on the north wall, and a switch wired to it. */
function speakerRoom(speaker: Record<string, unknown> = {}): unknown {
  const shell = createClosedRoom('talk', 'Annonces', { width: 6, depth: 6, height: 2.4 });
  return {
    ...shell, spawn: [0, 0, 1],
    entities: [...shell.entities,
      part({ id: 'speaker', label: 'Enceinte', position: [0, 0.5, -2.9], size: [0.2, 0.3, 0.14], color: '#2c343a', solid: false, model: 'wall-speaker',
        mechanism: { type: 'speaker', message: 'Le code est 12.', seconds: 3, ...speaker } }),
      part({ id: 'go', label: 'Interrupteur', position: [2, 0.4, -2.95], size: [0.1, 0.1, 0.04], color: '#e1a555', solid: false, mechanism: { type: 'switch', initial: false } }),
    ],
    links: [{ from: 'go', to: 'speaker', input: 'in' }],
  };
}
const world = (speaker: Record<string, unknown> = {}) => new World(roomSchema.parse(speakerRoom(speaker)));
const flip = (target: World) => {
  target.player.splice(0, 3, 2, 0, -2.3);
  target.heading = 0;
  expect(target.interact('go')).toBe(true);
};

it('le haut-parleur annonce au front montant de son entrée, le temps prévu, sans recommencer en cours', () => {
  const room = world();
  expect(room.announcements()).toEqual([]);
  flip(room);
  room.step(0, 0, 1 / 30);
  expect(room.active('speaker')).toBe(true);
  const [current] = room.announcements();
  expect(current?.entity.id).toBe('speaker');
  expect(current?.message).toBe('Le code est 12.');
  settle(room, 2.8);
  expect(room.active('speaker')).toBe(true);
  settle(room, 0.3);
  expect(room.active('speaker')).toBe(false);
  expect(room.announcements()).toEqual([]);
  // Still on: no new rising edge, no new announcement; off then on again: it speaks again.
  settle(room, 1);
  expect(room.active('speaker')).toBe(false);
  flip(room);
  room.step(0, 0, 1 / 30);
  flip(room);
  room.step(0, 0, 1 / 30);
  expect(room.active('speaker')).toBe(true);
  expect(room.snapshot().speakers?.speaker?.plays).toBe(2);
});

it('E sur le haut-parleur refait l’annonce, à portée seulement et pas pendant qu’il parle', () => {
  const room = world();
  room.player.splice(0, 3, 0, 0, 0);
  expect(room.interact('speaker')).toBe(false);
  room.player.splice(0, 3, 0, 0, -2.3);
  room.heading = 0;
  expect(room.interact('speaker')).toBe(true);
  expect(room.active('speaker')).toBe(true);
  expect(room.interact('speaker')).toBe(false);
  settle(room, 3.1);
  expect(room.interact('speaker')).toBe(true);
});

it('une mélodie allonge l’annonce : carillon, une note par chiffre, puis une pause', () => {
  expect(announcementSeconds({ seconds: 1, tones: '3142' })).toBeCloseTo(TUNE_DELAY + 4 * TONE_SECONDS + 0.4);
  expect(announcementSeconds({ seconds: 6, tones: '31' })).toBe(6);
  expect(tuneText('3142')).toBe('♪ 3 · 1 · 4 · 2');
  expect(tuneText('')).toBe('');
  const room = world({ seconds: 1, tones: '3142' });
  flip(room);
  settle(room, 2.5);
  expect(room.active('speaker')).toBe(true);
  expect(room.announcements()[0]?.tones).toBe('3142');
  settle(room, 0.4);
  expect(room.active('speaker')).toBe(false);
});

it('l’annonce en cours se sauvegarde et se restaure', () => {
  const source = roomSchema.parse(speakerRoom());
  const room = new World(source);
  flip(room);
  settle(room, 1);
  const restored = World.restore(source, JSON.parse(JSON.stringify(room.snapshot())))!;
  expect(restored.active('speaker')).toBe(true);
  expect(restored.announcements()[0]?.progress).toBeCloseTo(room.announcements()[0]!.progress, 6);
  settle(restored, 2.1);
  expect(restored.active('speaker')).toBe(false);
});

it('validation : un message, des notes en chiffres (32 au plus)', () => {
  expect(roomSchema.safeParse(speakerRoom({ tones: '0123456789' })).success).toBe(true);
  expect(roomSchema.safeParse(speakerRoom({ tones: 'do-ré' })).success).toBe(false);
  // 32 notes since SO-M5 (the background music of an ambience), not one more.
  expect(roomSchema.safeParse(speakerRoom({ tones: '1234567890123' })).success).toBe(true);
  expect(roomSchema.safeParse(speakerRoom({ tones: '0123456789'.repeat(3) + '012' })).success).toBe(false);
  expect(roomSchema.safeParse(speakerRoom({ message: '' })).success).toBe(false);
});

it('carnet, son et sous-titre : le message et ses notes écrits, un carillon à l’annonce', () => {
  const entity = roomSchema.parse(speakerRoom({ tones: '42' })).entities.find(item => item.id === 'speaker')!;
  expect(announcementNote('talk', entity)).toEqual({ id: 'talk/speaker/heard', room: 'talk', kind: 'heard', title: 'Enceinte', text: 'Le code est 12.\nNotes : 4 2' });
  expect(cueForSignal(entity, true)).toBe('chime');
  expect(cueForSignal(entity, false)).toBeUndefined();
});

it('v29 → v30 : une salle plus ancienne est inchangée, à sa version près', () => {
  const shell = createClosedRoom('old', 'Ancienne', { width: 4, depth: 4, height: 2.4 });
  const migrated = migrateRoom({ ...shell, schemaVersion: 29 }) as Room;
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(30);
  expect(migrated.entities).toEqual(shell.entities);
});
