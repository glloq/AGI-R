import { describe, expect, it } from 'vitest';
import { compactPlacement, faceUv, FILL, fitWithoutStretch, mirrored } from '../src/content/uv';
import { faces, type Face } from '../src/content/surface-materials';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';

/** UV of the corner of a 2 × 1 m face seen from outside: (−1, −1) bottom-left … (1, 1) top-right. */
const seen = (face: Face, x: number, y: number, placement = FILL) => {
  const [mu, mv] = mirrored[face];
  const local: [number, number] = [x * (mu ? -1 : 1), y * 0.5 * (mv ? -1 : 1)];
  return faceUv(face, { local, world: local }, [2, 1], 1, 0, placement).map(value => Number(value.toFixed(6)));
};

describe('placement des textures (UV)', () => {
  it('« Remplir la face » met l’image entière à l’endroit sur chaque face vue de l’extérieur', () => {
    for (const face of faces) {
      expect(seen(face, -1, -1)).toEqual([0, 0]);
      expect(seen(face, 1, 1)).toEqual([1, 1]);
      expect(seen(face, 1, -1)).toEqual([1, 0]);
    }
  });

  it('le motif répété reste celui d’avant : mètres du monde, quart de tour', () => {
    expect(faceUv('south', { local: [0, 0], world: [1.5, 0.6] }, [3, 2], 0.5, 0)).toEqual([3, 1.2]);
    expect(faceUv('south', { local: [0, 0], world: [1.5, 0.6] }, [3, 2], 0.5, 90)).toEqual([-1.2, 3]);
  });

  it('décalage, échelle, angle et miroir déplacent l’image comme on la voit', () => {
    // Shifted right by a quarter of the face: the left edge now shows u = −0.25.
    expect(seen('south', -1, 0, { mode: 'fit', offset: [0.25, 0] })[0]).toBeCloseTo(-0.25, 6);
    // Twice as big: the face shows the middle half of the picture.
    expect(seen('south', -1, 0, { mode: 'fit', scale: [2, 2] })[0]).toBeCloseTo(0.25, 6);
    // Mirrored horizontally: the left edge shows the right of the picture.
    expect(seen('north', -1, -1, { mode: 'fit', flip: [true, false] })).toEqual([1, 0]);
    // A half turn: bottom-left shows the top-right.
    expect(seen('east', -1, -1, { mode: 'fit', angle: 180 })).toEqual([1, 1]);
  });

  it('« Ajuster sans déformer » garde les proportions de l’image ; seul ce qui change est enregistré', () => {
    expect(fitWithoutStretch([2, 1], [1, 1])).toEqual({ mode: 'fit', scale: [0.5, 1] });
    expect(fitWithoutStretch([1, 2], [1, 1])).toEqual({ mode: 'fit', scale: [1, 0.5] });
    expect(compactPlacement({ mode: 'tile', offset: [0, 0], scale: [1, 1], angle: 0, flip: [false, false] })).toBeUndefined();
    expect(compactPlacement({ mode: 'fit', angle: 12.34567 })).toEqual({ mode: 'fit', angle: 12.346 });
  });

  it('schéma v8 : une face garde son placement ; une salle v7 migre sans changement', () => {
    const room = createClosedRoom('uv', 'UV', { width: 4, depth: 4, height: 2.4 });
    const wall = room.entities.find(entity => entity.id === 'north')!;
    const placed = { ...wall, surface: { material: 'concrete', faces: { south: { material: 'brick', uv: { mode: 'fit' as const, angle: 15 } } } } };
    expect(roomSchema.safeParse({ ...room, entities: room.entities.map(entity => entity.id === 'north' ? placed : entity) }).success).toBe(true);
    const old = migrateRoom({ ...room, schemaVersion: 7 }) as { schemaVersion: number };
    expect(old.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(8);
  });
});
