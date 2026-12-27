import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { readCurrentRoom, ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { packLevelContainer } from '../src/content/level-container';
import { MAX_LEVEL_FILE_BYTES, MAX_ROOM_JSON_BYTES, openLevel } from '../src/content/level-loader';
import { packRoomBundle } from '../src/content/room-bundle';
import legacy from './fixtures/legacy-v1/angle-lab.json';

// Lot G1, C4 (ADR 0102): one loader for every level file, with the room reader of its caller.
const A = 'tex-0123456789abcdef';
const PHOTO = new Uint8Array(readFileSync('tests/fixtures/images/chat.jpg'));
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

function room(): Room {
  const shell = createClosedRoom('chargeur', 'Salle du chargeur', { width: 4, depth: 4, height: 2.6 });
  const [floor, ...rest] = shell.entities;
  return roomSchema.parse({ ...shell, entities: [{ ...floor!, surface: { material: 'concrete', faces: { top: { material: A } } } }, ...rest] });
}

describe('chargeur de niveau unique', () => {
  it('lit les trois formats et dit lequel : .agir, paquet JSON, salle seule', () => {
    const images = [{ id: A, label: 'Sol', bytes: PHOTO }];
    const agir = openLevel(packLevelContainer(room(), images), readRoom);
    expect(agir.format).toBe('agir');
    expect(agir.room).toEqual(room());
    expect(agir.images[0]!.bytes).toEqual(PHOTO);
    const bundle = openLevel(encode(packRoomBundle(room(), images).bundle), readRoom);
    expect(bundle.format).toBe('bundle');
    expect(bundle.room).toEqual(room());
    expect(bundle.images[0]!.bytes).toEqual(PHOTO);
    const plain = openLevel(encode(room()), readCurrentRoom);
    expect(plain).toMatchObject({ format: 'room', images: [], models: [], missing: [], missingModels: [] });
    expect(plain.room).toEqual(room());
  });

  it('le Studio migre un ancien fichier ; le lecteur du jeu le refuse (ADR 0101 DP3)', () => {
    expect(openLevel(encode(legacy), readRoom).room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(() => openLevel(encode(legacy), readCurrentRoom)).toThrow();
  });

  it('refuse un fichier trop lourd, une salle JSON de plus de 8 Mio, des octets illisibles', () => {
    expect(() => openLevel(new Uint8Array(MAX_LEVEL_FILE_BYTES + 1), readRoom)).toThrow(/48 Mio/);
    const padded = new TextEncoder().encode(JSON.stringify(room()) + ' '.repeat(MAX_ROOM_JSON_BYTES));
    expect(() => openLevel(padded, readRoom)).toThrow(/8 Mio/);
    expect(() => openLevel(new Uint8Array([0xff, 0xfe, 0x00, 0x41]), readRoom)).toThrow(/illisible/);
  });
});
