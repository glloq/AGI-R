import { Color } from 'three';
import type { Entity } from '../../content/room';
import type { Face } from '../../content/surface-materials';
import { OPEN_UNDERSIDE, stairSteps } from '../../runtime/terrain';
import { faceUv } from '../../content/uv';
import { faceSurface, layout, materialKey, type FacePatch } from './geometry';

type Vec3 = [number, number, number];

/**
 * The six faces of a surfaced entity box, each with its own material. The box is the collision
 * box (world axes), so painting follows the collider exactly. Triangles are wound outward. With
 * colliders (a duct's shell, PL-18), each collision box is painted instead of the whole box; those
 * an author drew (docs/208) change what stops R-01, never the look.
 */
export function surfacePatches(entity: Pick<Entity, 'surface' | 'size' | 'position'> & { readonly colliders?: Entity['colliders']; readonly shear?: Entity['shear']; readonly mesh?: Entity['mesh'] } & Pick<Entity, 'shape' | 'slope' | 'riser' | 'open'>): FacePatch[] {
  if (entity.shear) return sheared(entity, entity.shear);
  if (entity.slope && entity.shape === 'ramp') return ramped(entity, entity.slope);
  if (entity.slope && entity.shape === 'stairs') return stepped(entity, entity.slope);
  if (!entity.colliders || entity.mesh?.lod === 'drawn') return boxPatches(entity, [0, 0, 0]);
  return entity.colliders.flatMap(({ min, max }) => {
    const offset = [0, 1, 2].map(axis => ((min[axis]! + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as Vec3;
    const size = [0, 1, 2].map(axis => (max[axis]! - min[axis]!) * entity.size[axis]!) as Vec3;
    return boxPatches({ surface: entity.surface, size, position: entity.position.map((value, axis) => value + offset[axis]!) as Vec3 }, offset);
  });
}

/**
 * A slanted box (lot CONDUITS-5, a sloping duct's walls and roof): along `axis`, its bottom rises
 * by `rise` from the near end to the far one, its top by `top` (the same when absent: an affine
 * shear). With a different `top` (CONDUITS-13, a wall whose floor is flat but whose roof climbs),
 * the side faces are trapezoids: every face stays flat, only the top and bottom normals tilt. The
 * shape fills the world box `size` exactly.
 */
function sheared(entity: Pick<Entity, 'surface' | 'size' | 'position'>, shear: NonNullable<Entity['shear']>): FacePatch[] {
  const axis = shear.axis === 'x' ? 0 : 2;
  const length = entity.size[axis]!;
  const [low, high] = [shear.rise, shear.top ?? shear.rise];
  const tall = Math.max(0.001, entity.size[1] - (Math.abs(low) + Math.abs(high)) / 2);
  const shift = (Math.abs(low) - Math.abs(high)) / 4;
  const box: Vec3 = [entity.size[0], tall, entity.size[2]];
  return boxPatches({ surface: entity.surface, size: box, position: entity.position }, [0, 0, 0]).map(patch => {
    const positions = patch.positions.slice();
    for (let at = 0; at < positions.length; at += 3) {
      const share = (positions[at + 1]! + tall / 2) / tall;
      positions[at + 1] = positions[at + 1]! + shift + (low + (high - low) * share) * positions[at + axis]! / length;
    }
    const normals = patch.normals.slice();
    if (patch.face !== 'top' && patch.face !== 'bottom') {
      // Its edges are slanted: the foot and roof lines measure from them, not from a level.
      const edges: number[] = [];
      for (let at = 0; at < patch.positions.length; at += 3) {
        const share = (patch.positions[at + 1]! + tall / 2) / tall;
        const height = tall + (high - low) * patch.positions[at + axis]! / length;
        edges.push(share * height, (1 - share) * height);
      }
      return { ...patch, positions, normals, edges };
    }
    {
      const up = patch.face === 'top' ? 1 : -1;
      const lean = (patch.face === 'top' ? high : low) / length;
      const size = Math.hypot(lean, 1);
      for (let at = 0; at < normals.length; at += 3) {
        normals[at] = 0;
        normals[at + 1] = up / size;
        normals[at + 2] = 0;
        normals[at + axis] = -up * lean / size;
      }
    }
    return { ...patch, positions, normals };
  });
}

type Sloped = Pick<Entity, 'surface' | 'size' | 'position' | 'riser' | 'open'>;
type Slope = NonNullable<Entity['slope']>;

/** Along which axis a slope climbs, and which way. */
const climb = (slope: Slope) => [slope[1] === 'x' ? 0 : 2, slope[0] === '+' ? 1 : -1] as const;

/**
 * A painted ramp: the wedge R-01 drives on, its foot on the floor and its high end as tall as the
 * box; open underneath, a slab along the slope.
 */
function ramped(entity: Sloped, slope: Slope): FacePatch[] {
  const [axis, way] = climb(slope);
  const [height, length] = [entity.size[1], entity.size[axis]!];
  if (entity.open && height > OPEN_UNDERSIDE) return sheared(entity, { axis: axis === 0 ? 'x' : 'z', rise: way * (height - OPEN_UNDERSIDE) });
  const low: Face = axis === 0 ? (way > 0 ? 'west' : 'east') : way > 0 ? 'north' : 'south';
  const size = Math.hypot(height, length);
  const wedge = boxPatches(entity, [0, 0, 0], point => {
    if (point[1] > 0) point[1] = (way * point[axis]!) / length * height;
  });
  return wedge.filter(patch => patch.face !== low).map(patch => {
    if (patch.face === 'bottom') return patch;
    if (patch.face === 'top') {
      const normals = patch.normals.slice();
      for (let at = 0; at < normals.length; at += 3) {
        normals[at + 1] = length / size;
        normals[at + axis] = -way * height / size;
      }
      return { ...patch, normals };
    }
    // Its upper edge follows the slope: the foot line measures from the floor, as on any side.
    const edges: number[] = [];
    for (let at = 0; at < patch.positions.length; at += 3) {
      const up = patch.positions[at + 1]! + height / 2;
      edges.push(up, (0.5 + (way * patch.positions[at + axis]!) / length) * height - up);
    }
    return { ...patch, edges };
  });
}

/** Painted stairs: one box a step, as many as R-01 climbs. */
function stepped(entity: Sloped, slope: Slope): FacePatch[] {
  const [axis, way] = climb(slope);
  const [height, length] = [entity.size[1], entity.size[axis]!];
  const steps = Math.min(48, stairSteps(height, entity.riser));
  return Array.from({ length: steps }, (_, step) => {
    const top = (step + 1) / steps * height;
    const under = entity.open ? Math.max(0, step / steps * height - OPEN_UNDERSIDE) : 0;
    const size: Vec3 = [...entity.size];
    size[1] = top - under;
    size[axis] = length / steps;
    const offset: Vec3 = [0, (top + under - height) / 2, 0];
    offset[axis] = way * ((step + 0.5) / steps - 0.5) * length;
    return boxPatches({ surface: entity.surface, size, position: entity.position.map((value, k) => value + offset[k]!) as Vec3 }, offset);
  }).flat();
}

/** The faces of one box (`entity`, world centre), positions relative to that centre plus `offset`; `bend` moves its corners. */
function boxPatches(entity: Pick<Entity, 'surface' | 'size' | 'position'>, offset: Vec3, bend?: (corner: Vec3) => void): FacePatch[] {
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
    if (bend) corners.forEach(bend);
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
