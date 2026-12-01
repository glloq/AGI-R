import { Color } from 'three';
import type { Entity } from '../../content/room';
import { surfaceMaterials, type Face } from '../../content/surface-materials';
import { faceUv } from '../../content/uv';

type Vec3 = [number, number, number];

export interface FacePatch {
  readonly face: Face;
  readonly material: string;
  /** Linear tint multiplied with the texture (vertex colour). */
  readonly tint: [number, number, number];
  /** Two triangles, positions relative to the entity centre. */
  readonly positions: number[];
  readonly normals: number[];
  /** UVs in texture repeats, from world coordinates: patterns continue across neighbours. */
  readonly uvs: number[];
}

/** Outward normal and in-plane axes (u, v) of each face, in world axes. */
const layout: Record<Face, { normal: Vec3; u: 0 | 1 | 2; v: 0 | 1 | 2 }> = {
  top: { normal: [0, 1, 0], u: 0, v: 2 },
  bottom: { normal: [0, -1, 0], u: 0, v: 2 },
  north: { normal: [0, 0, -1], u: 0, v: 1 },
  south: { normal: [0, 0, 1], u: 0, v: 1 },
  east: { normal: [1, 0, 0], u: 2, v: 1 },
  west: { normal: [-1, 0, 0], u: 2, v: 1 },
};

/** Width and height of a face along its two axes, and its centre along them (world, m). */
export function faceFrame(entity: Pick<Entity, 'size' | 'position'>, face: Face) {
  const { u, v } = layout[face];
  return { size: [entity.size[u]!, entity.size[v]!] as const, centre: [entity.position[u]!, entity.position[v]!] as const };
}

/** The largest face of a box (shown when « Toutes les faces » is chosen). */
export function largestFace(entity: Pick<Entity, 'size'>): Face {
  const area = (face: Face) => entity.size[layout[face].u]! * entity.size[layout[face].v]!;
  return (['south', 'east', 'top', 'north', 'west', 'bottom'] as Face[]).reduce((best, face) => (area(face) > area(best) + 1e-9 ? face : best));
}

/**
 * Material variant key: the surface id plus roughness and emission when set. Faces sharing a key
 * share one material (and batch together); every variant shares the texture of its id.
 */
export function materialKey({ material, roughness, emission, metalness }: { material: string; roughness?: number; emission?: number; metalness?: number }) {
  if (roughness === undefined && !emission && metalness === undefined) return material;
  const key = `${material}|${roughness ?? ''}|${emission ?? ''}`;
  return metalness === undefined ? key : `${key}|${metalness}`;
}

export function parseMaterialKey(key: string) {
  const [material, roughness, emission, metalness] = key.split('|');
  const read = (value: string | undefined) => (value ? Number(value) : undefined);
  return { material: material!, roughness: read(roughness), emission: read(emission), metalness: read(metalness) };
}

export function defaultTile(material: string) {
  return Object.hasOwn(surfaceMaterials, material) ? surfaceMaterials[material as keyof typeof surfaceMaterials].tile : 1;
}

/** Material, tint and scale of one face, or undefined when the entity has no surface. */
export function faceSurface(entity: Pick<Entity, 'surface'>, face: Face) {
  const surface = entity.surface;
  if (!surface) return undefined;
  const override = surface.faces?.[face];
  const material = override?.material ?? surface.material;
  return {
    material,
    tint: override?.tint ?? surface.tint ?? '#ffffff',
    scale: override?.scale ?? surface.scale ?? defaultTile(material),
    rotation: override?.rotation ?? surface.rotation ?? 0,
    roughness: override?.roughness ?? surface.roughness,
    emission: override?.emission ?? surface.emission,
    metalness: override?.metalness ?? surface.metalness,
    uv: override?.uv ?? surface.uv,
  };
}

/**
 * The six faces of a surfaced entity box, each with its own material. The box is the collision
 * box (world axes), so painting follows the collider exactly. Triangles are wound outward.
 */
export function surfacePatches(entity: Pick<Entity, 'surface' | 'size' | 'position'>): FacePatch[] {
  const patches: FacePatch[] = [];
  const half = entity.size.map(value => value / 2) as Vec3;
  for (const face of Object.keys(layout) as Face[]) {
    const surface = faceSurface(entity, face);
    if (!surface) continue;
    const { normal, u, v } = layout[face];
    const axis = normal.findIndex(value => value !== 0) as 0 | 1 | 2;
    const sign = normal[axis]!;
    const corner = (su: number, sv: number): Vec3 => {
      const point: Vec3 = [0, 0, 0];
      point[axis] = sign * half[axis]!;
      point[u] = su * half[u]!;
      point[v] = sv * half[v]!;
      return point;
    };
    let corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => corner(a!, b!));
    // Keep triangles counter-clockwise seen from outside (front faces are culled otherwise).
    const [p0, p1, p2] = corners as [Vec3, Vec3, Vec3];
    const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const facing = (e1[1]! * e2[2]! - e1[2]! * e2[1]!) * normal[0] + (e1[2]! * e2[0]! - e1[0]! * e2[2]!) * normal[1] +
      (e1[0]! * e2[1]! - e1[1]! * e2[0]!) * normal[2];
    if (facing < 0) corners = corners.reverse();
    const tint = new Color(surface.tint);
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const faceSize = [entity.size[u]!, entity.size[v]!] as const;
    for (const index of [0, 1, 2, 0, 2, 3]) {
      const point = corners[index]!;
      positions.push(...point);
      normals.push(...normal);
      // Same placement as the « Placement de la texture » preview (content/uv.ts).
      uvs.push(...faceUv(face, { local: [point[u]!, point[v]!], world: [point[u]! + entity.position[u]!, point[v]! + entity.position[v]!] },
        faceSize, surface.scale, surface.rotation, surface.uv));
    }
    patches.push({ face, material: materialKey(surface), tint: [tint.r, tint.g, tint.b], positions, normals, uvs });
  }
  return patches;
}
