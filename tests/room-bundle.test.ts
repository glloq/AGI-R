import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Room } from '../src/content/room';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { fromBase64, isRoomBundle, packRoomBundle, textureIdsOf, toBase64, unpackRoomBundle } from '../src/content/room-bundle';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3]);
const A = 'tex-0123456789abcdef';
const B = 'tex-fedcba9876543210';

function room(): Room {
  const shell = createClosedRoom('bundle', 'Salle à images', { width: 4, depth: 4, height: 2.6 });
  const [floor, ...rest] = shell.entities;
  return roomSchema.parse({
    ...shell,
    entities: [
      { ...floor!, surface: { material: 'concrete', faces: { top: { material: A } } } },
      ...rest,
      { id: 'poster', label: 'Affiche', position: [0, 1.2, -1.99], size: [0.6, 0.4, 0.01], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'texture', texture: B, frame: 'none', clue: false, reveal: 'always' } },
    ],
  });
}

describe('salle + images (E7)', () => {
  it('liste les textures importées utilisées par la salle (faces et marquages)', () => {
    expect(textureIdsOf(room())).toEqual([A, B].sort());
  });

  it('base64 aller-retour, y compris au-delà d’un bloc de 32 Kio', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => (i * 37) & 255);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  });

  it('emballe la salle avec ses images, ignore les autres, signale les absentes', () => {
    const { bundle, missing } = packRoomBundle(room(), [
      { id: A, label: 'Sol', bytes: PNG },
      { id: 'tex-1111111111111111', label: 'Autre', bytes: PNG },
    ]);
    expect(isRoomBundle(bundle)).toBe(true);
    expect(bundle.images.map(image => image.id)).toEqual([A]);
    expect(missing).toEqual([B]);
    const read = unpackRoomBundle(JSON.parse(JSON.stringify(bundle)), readRoom);
    expect(read.room.id).toBe('bundle');
    expect(read.images[0]!.bytes).toEqual(PNG);
    expect(read.missing).toEqual([B]);
  });

  it('refuse un fichier altéré : format, image non utilisée, type inconnu, salle invalide', () => {
    const { bundle } = packRoomBundle(room(), [{ id: A, label: 'Sol', bytes: PNG }]);
    expect(() => unpackRoomBundle({ ...bundle, version: 3 }, readRoom)).toThrow();
    expect(() => unpackRoomBundle({ ...bundle, images: [{ id: 'tex-1111111111111111', label: 'X', data: toBase64(PNG) }] }, readRoom)).toThrow(/pas utilisée/);
    expect(() => unpackRoomBundle({ ...bundle, images: [{ id: A, label: 'Sol', data: toBase64(new Uint8Array([1, 2, 3, 4])) }] }, readRoom)).toThrow(/PNG, JPEG ou WebP/);
    expect(() => unpackRoomBundle({ ...bundle, room: { ...bundle.room as object, entities: 'non' } }, readRoom)).toThrow();
    expect(isRoomBundle(room())).toBe(false);
  });
});
