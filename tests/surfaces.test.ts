import { expect, test } from 'vitest';
import { proceduralMaterialIds, surfaceMaterials } from '../src/content/surface-materials';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { faceSurface, materialKey, parseMaterialKey } from '../src/rendering/surfaces/geometry';
import { surfacePatches } from '../src/rendering/surfaces/patches';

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
  expect(faceSurface(wall, 'north')).toMatchObject({ material: 'concrete', tint: '#ffffff', scale: surfaceMaterials.concrete.tile, rotation: 0 });
  expect(faceSurface(wall, 'south')).toMatchObject({ material: 'tiles', tint: '#ff0000', scale: 0.3, rotation: 0 });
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
  expect(proceduralMaterialIds.length).toBe(27);
});

test('rotation du motif par quart de tour, rugosité et émission par face (S4)', () => {
  const plain = surfacePatches(wall).find(patch => patch.face === 'north')!;
  const turned = surfacePatches({ ...wall, surface: { material: 'concrete', rotation: 90 as const, roughness: 0.2, emission: 0.5 } })
    .find(patch => patch.face === 'north')!;
  // A quarter turn swaps the axes: (s, t) → (−t, s).
  for (let i = 0; i < plain.uvs.length; i += 2) {
    expect(turned.uvs[i]).toBeCloseTo(-plain.uvs[i + 1]!, 9);
    expect(turned.uvs[i + 1]).toBeCloseTo(plain.uvs[i]!, 9);
  }
  expect(turned.material).toBe('concrete|0.2|0.5');
  expect(plain.material).toBe('concrete');
  expect(parseMaterialKey(turned.material)).toEqual({ material: 'concrete', roughness: 0.2, emission: 0.5 });
  expect(parseMaterialKey('tiles')).toEqual({ material: 'tiles', roughness: undefined, emission: undefined });
  const half = surfacePatches({ ...wall, surface: { material: 'concrete', rotation: 180 as const } }).find(patch => patch.face === 'north')!;
  for (let i = 0; i < plain.uvs.length; i++) expect(half.uvs[i]).toBeCloseTo(-plain.uvs[i]!, 9);
  expect(materialKey({ material: 'wood', roughness: 0 })).toBe('wood|0|');
});

test('le schéma refuse une rotation hors quart de tour et une émission excessive', () => {
  const room = (surface: unknown) => ({ schemaVersion: 5, id: 's4', title: 'S4', spawn: [0, 0, 0], links: [],
    entities: [{ id: 'w', label: 'Mur', color: '#888888', position: [0, 0.5, 0], size: [1, 1, 1], solid: true, surface }] });
  expect(roomSchema.safeParse(room({ material: 'wood', rotation: 90, roughness: 0.4, emission: 1 })).success).toBe(true);
  expect(roomSchema.safeParse(room({ material: 'wood', rotation: 45 })).success).toBe(false);
  expect(roomSchema.safeParse(room({ material: 'wood', emission: 3 })).success).toBe(false);
  expect(roomSchema.safeParse(room({ material: 'wood', faces: { top: { material: 'tiles', rotation: 270, roughness: 1 } } })).success).toBe(true);
});

// greg, 2026-12-25 (niveau 1) : une rampe peinte était dessinée comme un bloc plein, R-01 semblait entrer dans un mur.
test('une rampe et un escalier peints suivent leur pente', () => {
  const size = [1.4, 0.4, 0.9] as [number, number, number];
  const at = (patches: ReturnType<typeof surfacePatches>, face?: string) => patches.filter(patch => !face || patch.face === face)
    .flatMap(patch => Array.from({ length: patch.positions.length / 3 }, (_, k) => patch.positions.slice(k * 3, k * 3 + 3) as [number, number, number]));
  for (const slope of ['+x', '-x', '+z', '-z'] as const) {
    const [axis, way] = [slope[1] === 'x' ? 0 : 2, slope[0] === '+' ? 1 : -1];
    const ramp = surfacePatches({ position: [0, 0.2, 0], size, shape: 'ramp', slope, surface: { material: 'carpet' } });
    // No upright face at the foot, and nothing above the slope R-01 drives on.
    expect(ramp).toHaveLength(5);
    for (const point of at(ramp)) expect(point[1]).toBeLessThanOrEqual(way * point[axis]! / size[axis]! * size[1] + 1e-9);
    for (const point of at(ramp, 'top')) expect(point[1]).toBeCloseTo(way * point[axis]! / size[axis]! * size[1]);
    const top = ramp.find(patch => patch.face === 'top')!;
    expect(Math.hypot(top.normals[0]!, top.normals[1]!, top.normals[2]!)).toBeCloseTo(1);
    expect(top.normals[axis]! * way).toBeLessThan(0);
    const stairs = surfacePatches({ position: [0, 0.2, 0], size, shape: 'stairs', slope, surface: { material: 'carpet' } });
    expect(new Set(at(stairs, 'top').map(point => point[1].toFixed(4))).size).toBe(7);
    for (const point of at(stairs, 'top')) expect(point[1]).toBeGreaterThanOrEqual(way * point[axis]! / size[axis]! * size[1] - 1e-9);
  }
  const slab = surfacePatches({ position: [0, 1, 0], size: [3, 2, 1], shape: 'ramp', slope: '+x', open: true, surface: { material: 'carpet' } });
  expect(Math.min(...at(slab, 'bottom').filter(point => point[0] > 0).map(point => point[1]))).toBeGreaterThan(0.5);
});
