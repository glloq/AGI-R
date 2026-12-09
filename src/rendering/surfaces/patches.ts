import { Color } from 'three';
import type { Entity } from '../../content/room';
import type { Face } from '../../content/surface-materials';
import { faceUv } from '../../content/uv';
import { faceSurface, layout, materialKey, type FacePatch } from './geometry';

type Vec3 = [number, number, number];

/**
 * The six faces of a surfaced entity box, each with its own material. The box is the collision
 * box (world axes), so painting follows the collider exactly. Triangles are wound outward. With
 * colliders (a duct's shell, PL-18), each collision box is painted instead of the whole box.
 */
export function surfacePatches(entity: Pick<Entity, 'surface' | 'size' | 'position'> & { readonly colliders?: Entity['colliders'] }): FacePatch[] {
  if (!entity.colliders) return boxPatches(entity, [0, 0, 0]);
  return entity.colliders.flatMap(({ min, max }) => {
    const offset = [0, 1, 2].map(axis => ((min[axis]! + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as Vec3;
    const size = [0, 1, 2].map(axis => (max[axis]! - min[axis]!) * entity.size[axis]!) as Vec3;
    return boxPatches({ surface: entity.surface, size, position: entity.position.map((value, axis) => value + offset[axis]!) as Vec3 }, offset);
  });
}

/** The faces of one box (`entity`, world centre), positions relative to that centre plus `offset`. */
function boxPatches(entity: Pick<Entity, 'surface' | 'size' | 'position'>, offset: Vec3): FacePatch[] {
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
      positions.push(point[0] + offset[0], point[1] + offset[1], point[2] + offset[2]);
      normals.push(...normal);
      // Same placement as the « Placement de la texture » preview (content/uv.ts).
      uvs.push(...faceUv(face, { local: [point[u]!, point[v]!], world: [point[u]! + entity.position[u]!, point[v]! + entity.position[v]!] },
        faceSize, surface.scale, surface.rotation, surface.uv));
    }
    patches.push({ face, material: materialKey(surface), tint: [tint.r, tint.g, tint.b], positions, normals, uvs });
  }
  return patches;
}
