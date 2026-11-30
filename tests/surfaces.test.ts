import { expect, test } from 'vitest';
import { proceduralMaterialIds, surfaceMaterials } from '../src/content/surface-materials';
import { roomSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { faceSurface, surfacePatches } from '../src/rendering/surfaces/geometry';

const wall = {
  position: [0, 1.2, -2] as [number, number, number], size: [4, 2.4, 0.15] as [number, number, number],
  surface: { material: 'concrete', faces: { south: { material: 'tiles', tint: '#ff0000', scale: 0.3 } } },
};

test('chaque face est tournée vers l’extérieur et suit la boîte de collision', () => {
  const patches = surfacePatches(wall);
  expect(patches.map(patch => patch.face).sort()).toEqual(['bottom', 'east', 'north', 'south', 'top', 'west']);
  for (const patch of patches) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = patch.positions as number[];
    const e1 = [bx! - ax!, by! - ay!, bz! - az!];
    const e2 = [cx! - ax!, cy! - ay!, cz! - az!];
    const n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    expect(n[0]! * patch.normals[0]! + n[1]! * patch.normals[1]! + n[2]! * patch.normals[2]!, patch.face).toBeGreaterThan(0);
    for (let i = 0; i < patch.positions.length; i++) {
      expect(Math.abs(patch.positions[i]!)).toBeLessThanOrEqual(wall.size[i % 3]! / 2 + 1e-9);
    }
  }
});

test('une face peut avoir son propre matériau, sa teinte et sa taille de motif', () => {
  expect(faceSurface(wall, 'north')).toEqual({ material: 'concrete', tint: '#ffffff', scale: surfaceMaterials.concrete.tile });
  expect(faceSurface(wall, 'south')).toEqual({ material: 'tiles', tint: '#ff0000', scale: 0.3 });
  const south = surfacePatches(wall).find(patch => patch.face === 'south')!;
  expect(south.tint).toEqual([1, 0, 0]);
  // 4 m wide face with a 0.3 m tile: 13.3 repeats across.
  const us = south.uvs.filter((_, i) => i % 2 === 0);
  expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(4 / 0.3, 6);
});

test('les motifs se prolongent d’un mur au voisin (UV en coordonnées monde)', () => {
  const left = { position: [-1, 1, 0] as [number, number, number], size: [2, 2, 0.2] as [number, number, number], surface: { material: 'brick' } };
  const right = { ...left, position: [1, 1, 0] as [number, number, number] };
  const edge = (entity: typeof left, x: number) => {
    const patch = surfacePatches(entity).find(item => item.face === 'south')!;
    const index = patch.positions.findIndex((value, i) => i % 3 === 0 && Math.abs(value + entity.position[0] - x) < 1e-9);
    return patch.uvs[(index / 3) * 2];
  };
  expect(edge(left, 0)).toBeCloseTo(edge(right, 0)!, 9);
});

test('le schéma accepte les matériaux connus et refuse les autres', () => {
  const room = createClosedRoom('paint', 'Peinture', { width: 4, depth: 4, height: 2.4 });
  const painted = room.entities.map(entity => entity.id === 'floor' ? { ...entity, surface: { material: 'tiles', faces: { top: { material: 'hazard' } } } } : entity);
  expect(roomSchema.safeParse({ ...room, entities: painted }).success).toBe(true);
  const imported = room.entities.map(entity => entity.id === 'floor' ? { ...entity, surface: { material: 'tex-0123456789abcdef' } } : entity);
  expect(roomSchema.safeParse({ ...room, entities: imported }).success).toBe(true);
  const unknown = room.entities.map(entity => entity.id === 'floor' ? { ...entity, surface: { material: 'marbre' } } : entity);
  expect(roomSchema.safeParse({ ...room, entities: unknown }).success).toBe(false);
  expect(proceduralMaterialIds.length).toBe(10);
});
