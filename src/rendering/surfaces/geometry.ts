import { grainLevelSchema, type GrainLevel } from '../../content/material-grain';
import type { Entity } from '../../content/room';
import { surfaceMaterials, type Face } from '../../content/surface-materials';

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
  /**
   * A slanted side (CONDUITS-13): per vertex, its height above the face's bottom edge and below
   * its top edge (two floats), for the foot line and the line under the roof along the slope.
   */
  readonly edges?: number[];
  /** Height of the foot line over the entity's own base (m): a wall of a duct laid higher than the rest of its shell (CONDUITS-28). */
  readonly base?: number;
}

/** Outward normal and in-plane axes (u, v) of each face, in world axes. */
export const layout: Record<Face, { normal: Vec3; u: 0 | 1 | 2; v: 0 | 1 | 2 }> = {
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
export function materialKey({ material, roughness, emission, metalness, relief, grain }: { material: string; roughness?: number; emission?: number; metalness?: number; relief?: number; grain?: GrainLevel }) {
  if (roughness === undefined && !emission && metalness === undefined && !relief && !grain) return material;
  const key = `${material}|${roughness ?? ''}|${emission ?? ''}`;
  // Every level, « Aucun » included: an absent grain gets the default one (surface-preview.ts).
  if (grain) return `${key}|${metalness ?? ''}|${relief ?? ''}|${grain}`;
  // Relief (MS-5) last: the keys written before it stay the same.
  if (relief) return `${key}|${metalness ?? ''}|${relief}`;
  return metalness === undefined ? key : `${key}|${metalness}`;
}

export function parseMaterialKey(key: string) {
  const [material, roughness, emission, metalness, relief, grain] = key.split('|');
  const read = (value: string | undefined) => (value ? Number(value) : undefined);
  return { material: material!, roughness: read(roughness), emission: read(emission), metalness: read(metalness), relief: read(relief), grain: grain ? grainLevelSchema.safeParse(grain).data : undefined };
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
    relief: override?.relief ?? surface.relief,
    grain: override?.grain ?? surface.grain,
    uv: override?.uv ?? surface.uv,
  };
}
