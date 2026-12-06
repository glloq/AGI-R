import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Room } from '../src/content/room';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import { isLevelContainer, LEVEL_CONTAINER_VERSION, packLevelContainer, unpackLevelContainer } from '../src/content/level-container';
import { packRoomBundle } from '../src/content/room-bundle';

const A = 'tex-0123456789abcdef';
const B = 'tex-fedcba9876543210';
const POSTER = new Uint8Array(readFileSync('tests/fixtures/images/affiche.png'));
const PHOTO = new Uint8Array(readFileSync('tests/fixtures/images/chat.jpg'));

function room(): Room {
  const shell = createClosedRoom('binaire', 'Salle à images', { width: 4, depth: 4, height: 2.6 });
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

const images = [{ id: A, label: 'Sol', bytes: PHOTO }, { id: B, label: 'Affiche', bytes: POSTER }];

describe('fichier de niveau binaire .agir (ADR 0100)', () => {
  it('aller-retour exact : salle, images octet pour octet, alignées sur 4 octets', () => {
    const bytes = packLevelContainer(room(), images);
    expect(isLevelContainer(bytes)).toBe(true);
    expect(bytes.byteLength % 4).toBe(0);
    const read = unpackLevelContainer(bytes, readRoom);
    expect(read.room).toEqual(room());
    expect(read.images.map(image => [image.id, image.label])).toEqual([[A, 'Sol'], [B, 'Affiche']]);
    expect(read.images[0]!.bytes).toEqual(PHOTO);
    expect(read.images[1]!.bytes).toEqual(POSTER);
    expect(read.missing).toEqual([]);
    // Same input, same bytes.
    expect(packLevelContainer(room(), images)).toEqual(bytes);
  });

  it('pèse le quart de moins que le JSON en base64', () => {
    const binary = packLevelContainer(room(), images).byteLength;
    const json = new TextEncoder().encode(JSON.stringify(packRoomBundle(room(), images).bundle)).byteLength;
    expect(binary).toBeLessThan(json * 0.8);
  });

  it('une salle sans ressource n’a pas de bloc binaire', () => {
    const plain = roomSchema.parse(createClosedRoom('vide', 'Vide', { width: 4, depth: 4, height: 2.6 }));
    expect(unpackLevelContainer(packLevelContainer(plain, []), readRoom).room.id).toBe('vide');
  });

  it('refuse un fichier altéré avant d’en utiliser un octet', () => {
    const good = packLevelContainer(room(), images);
    const altered = (change: (view: DataView, bytes: Uint8Array) => void) => {
      const copy = good.slice();
      change(new DataView(copy.buffer), copy);
      return copy;
    };
    expect(() => unpackLevelContainer(new TextEncoder().encode('{"format":"agi-r-room-bundle"}'), readRoom)).toThrow(/en-tête/);
    expect(() => unpackLevelContainer(altered(view => view.setUint32(4, LEVEL_CONTAINER_VERSION + 1, true)), readRoom)).toThrow(/version/);
    expect(() => unpackLevelContainer(good.subarray(0, good.byteLength - 4), readRoom)).toThrow(/longueur/);
    expect(() => unpackLevelContainer(altered(view => view.setUint32(12, 3, true)), readRoom)).toThrow(/bloc JSON/);
    // An image that points past the end of the binary chunk.
    const json = JSON.parse(new TextDecoder().decode(good.subarray(20, 20 + new DataView(good.buffer).getUint32(12, true))));
    json.images[1].length += 1_000_000;
    const text = new TextEncoder().encode(JSON.stringify(json));
    const bin = good.subarray(20 + new DataView(good.buffer).getUint32(12, true));
    const padded = Math.ceil(text.byteLength / 4) * 4;
    const forged = new Uint8Array(20 + padded + bin.byteLength).fill(0x20, 20, 20 + padded);
    forged.set(good.subarray(0, 20));
    forged.set(text, 20);
    forged.set(bin, 20 + padded);
    new DataView(forged.buffer).setUint32(8, forged.byteLength, true);
    new DataView(forged.buffer).setUint32(12, padded, true);
    expect(() => unpackLevelContainer(forged, readRoom)).toThrow(/hors du fichier/);
    // Same checks as the JSON bundle: unknown bytes, image the room does not use.
    expect(() => unpackLevelContainer(packLevelContainer(room(), [{ id: A, label: 'Sol', bytes: new Uint8Array([1, 2, 3, 4]) }]), readRoom)).toThrow(/PNG, JPEG ou WebP/);
    expect(() => unpackLevelContainer(packLevelContainer(room(), [{ id: 'tex-1111111111111111', label: 'X', bytes: POSTER }]), readRoom)).toThrow(/pas utilisée/);
  });
});
