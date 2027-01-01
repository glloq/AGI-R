import { Color } from 'three';
import type { Entity } from '../../content/room';
import type { Face } from '../../content/surface-materials';
import { OPEN_UNDERSIDE, stairSteps } from '../../runtime/terrain';
import { faceUv } from '../../content/uv';
import { faceSurface, layout, materialKey, parseMaterialKey, type FacePatch } from './geometry';

type Vec3 = [number, number, number];

/** The sheet of a ventilation duct (CONDUITS-29). */
const SHEET = 'duct-sheet';
/** Light an underside of it takes: some of the sky's, as off the floor below. Lit straight from below, it was a black band. */
const UNDERSIDE: Vec3 = [0.57, -0.6, 0.57];

/**
 * The six faces of a surfaced entity box, each with its own material. The box is the collision
 * box (world axes), so painting follows the collider exactly. Triangles are wound outward. With
 * colliders (a duct's shell, PL-18), each collision box is painted instead of the whole box; those
 * an author drew (docs/208) change what stops R-01, never the look.
 */
export function surfacePatches(entity: Pick<Entity, 'surface' | 'size' | 'position'> & { readonly colliders?: Entity['colliders']; readonly shear?: Entity['shear']; readonly mesh?: Entity['mesh']; readonly id?: string; readonly structure?: Entity['structure'] } & Pick<Entity, 'shape' | 'slope' | 'riser' | 'open'>): FacePatch[] {
  if (entity.shear) return sheared(entity, entity.shear);
  if (entity.slope && entity.shape === 'ramp') return ramped(entity, entity.slope);
  if (entity.slope && entity.shape === 'stairs') return stepped(entity, entity.slope);
  if (!entity.colliders || entity.mesh?.lod === 'drawn') return boxPatches(ductWall(entity) ? hung(entity) : entity, [0, 0, 0]);
  const boxes = entity.colliders;
  const shell = ductWall(entity);
  /** How far the run a piece belongs to goes along an axis: its longest neighbour between the same two sides. */
  const run = (piece: (typeof boxes)[number], axis: 0 | 2) => Math.max(...boxes
    .filter(other => Math.abs(other.min[2 - axis]! - piece.min[2 - axis]!) < 1e-4 && Math.abs(other.max[2 - axis]! - piece.max[2 - axis]!) < 1e-4)
    .map(other => (other.max[axis]! - other.min[axis]!) * entity.size[axis]!));
  return boxes.flatMap(({ min, max }) => {
    const offset = [0, 1, 2].map(axis => ((min[axis]! + max[axis]!) / 2 - 0.5) * entity.size[axis]!) as Vec3;
    const size = [0, 1, 2].map(axis => (max[axis]! - min[axis]!) * entity.size[axis]!) as Vec3;
    const box = { surface: entity.surface, size, position: entity.position.map((value, axis) => value + offset[axis]!) as Vec3 };
    const patches = boxPatches(shell ? hung(box) : box, offset, undefined, entity.surface?.material === SHEET && run({ min, max }, 2) > run({ min, max }, 0) ? 'z' : 'x');
    // A duct's shell gathers pieces laid at different heights: each has its foot line, unless it stands on another.
    const based = shell && min[1]! > 1e-6 && !boxes.some(other => Math.abs(other.max[1]! - min[1]!) < 1e-4 && [0, 2].every(axis => Math.min(other.max[axis]!, max[axis]!) - Math.max(other.min[axis]!, min[axis]!) > 1e-4));
    return based ? patches.map(patch => ({ ...patch, base: min[1]! * entity.size[1] })) : patches;
  });
}

/** A wall of a duct drawn by the plan, its roof and slab left out. */
const ductWall = (entity: { readonly id?: string; readonly structure?: Entity['structure'] }) => entity.structure === 'wall' && entity.id !== undefined && /^plan-duct-.+-\d+$/.test(entity.id) && !/-roof-\d+$/.test(entity.id);
/** Its pattern hangs from its top edge, not from the ground (CONDUITS-28): bricks run on from a flat side to a slope, whatever their heights. */
const hung = <T extends Pick<Entity, 'size' | 'position'>>(box: T): T => ({ ...box, position: [box.position[0], -box.size[1] / 2, box.position[2]] });

/**
 * A slanted box (lot CONDUITS-5, a sloping duct's walls and roof): along `axis`, its bottom rises
 * by `rise` from the near end to the far one, its top by `top` (the same when absent: an affine
 * shear). With a different `top` (CONDUITS-13, a wall whose floor is flat but whose roof climbs),
 * the side faces are trapezoids: every face stays flat, only the top and bottom normals tilt. The
 * shape fills the world box `size` exactly. With `bends` (CONDUITS-20), its bottom and its top are
 * broken lines: the faces along the axis are cut where they bend, each still one patch.
 */
function sheared(entity: Pick<Entity, 'surface' | 'size' | 'position'> & { readonly id?: string; readonly structure?: Entity['structure'] }, shear: NonNullable<Entity['shear']>): FacePatch[] {
  const axis = shear.axis === 'x' ? 0 : 2;
  const [length, half] = [entity.size[axis]!, entity.size[1] / 2];
  const [low, high] = [shear.rise, shear.top ?? shear.rise];
  const tall = Math.max(0.001, entity.size[1] - (Math.abs(low) + Math.abs(high)) / 2);
  const line = (start: number, rise: number, bends: readonly (readonly number[])[] = []) => {
    const knots = [[0, 0], ...bends, [1, 1]];
    return (at: number) => {
      const next = Math.max(1, knots.findIndex(knot => knot[0]! >= at));
      const [from, to] = [knots[next - 1]!, knots[next]!];
      return start + rise * (from[1]! + (to[1]! - from[1]!) * (at - from[0]!) / Math.max(1e-9, to[0]! - from[0]!));
    };
  };
  const bottom = line(Math.max(0, -low) - half, low, shear.bends?.bottom);
  const top = line(half - Math.max(0, high), high, shear.bends?.top);
  const hangs = ductWall(entity);
  // A wall on a flat foot under a slope (docs/255): its pattern at its true size from its foot, as on the walls beside it.
  const stands = !hangs && low === 0 && high !== 0 && !entity.id?.startsWith('plan-duct-');
  const centre: Vec3 = stands ? [entity.position[0], entity.position[1] - half + tall / 2, entity.position[2]] : [...entity.position];
  const box = { surface: entity.surface, size: [entity.size[0], tall, entity.size[2]] as Vec3, position: centre };
  return boxPatches(hangs ? hung(box) : box, [0, 0, 0]).map(patch => {
    const cap = patch.face === (axis ? 'north' : 'west') || patch.face === (axis ? 'south' : 'east');
    const flat = patch.face === 'top' || patch.face === 'bottom';
    const bends = cap ? [] : [...(patch.face === 'top' ? [] : shear.bends?.bottom ?? []), ...(patch.face === 'bottom' ? [] : shear.bends?.top ?? [])];
    const cuts = [...new Set([0, ...bends.map(bend => bend[0]!), 1])].sort((a, b) => a - b);
    const place = (vertex: number) => patch.positions[vertex * 3 + axis]! / length + 0.5;
    const count = patch.positions.length / 3;
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], edges: number[] = [];
    for (let cut = 1; cut < cuts.length; cut++) for (let vertex = 0; vertex < count; vertex++) {
      const at = place(vertex);
      const share = cuts[at < 0.5 ? cut - 1 : cut]!;
      // The texture runs on: between this corner and the one at the other end of the piece.
      const other = cap ? vertex : twin(patch.positions, vertex, axis);
      const mix = cap ? 0 : Math.abs(share - at);
      const point = patch.positions.slice(vertex * 3, vertex * 3 + 3);
      if (!cap) point[axis] = (share - 0.5) * length;
      const up = point[1]! / tall + 0.5;
      const along = cap ? at : share;
      const [under, over] = [bottom(along), top(along)];
      point[1] = under + (over - under) * up;
      positions.push(...point);
      // A duct's wall: its pattern at its true size under its top edge, as on the flat side it goes on from.
      const above = hangs && !flat && up < 0.5 ? twin(patch.positions, vertex, 1) : vertex;
      const drop = above === vertex ? 0 : 1 - (over - under) / tall;
      if (stands && !flat) {
        const end = twin(patch.positions, vertex, 1);
        const [foot, head] = up < 0.5 ? [vertex, end] : [end, vertex];
        for (const k of [0, 1]) uvs.push(patch.uvs[foot * 2 + k]! + (patch.uvs[head * 2 + k]! - patch.uvs[foot * 2 + k]!) * (point[1]! + half) / tall);
      } else for (const k of [0, 1]) uvs.push(patch.uvs[vertex * 2 + k]! + (patch.uvs[other * 2 + k]! - patch.uvs[vertex * 2 + k]!) * mix + (patch.uvs[above * 2 + k]! - patch.uvs[vertex * 2 + k]!) * drop);
      if (flat) {
        const run = (cuts[cut]! - cuts[cut - 1]!) * length;
        const heights = patch.face === 'top' ? top : bottom;
        const lean = (heights(cuts[cut]!) - heights(cuts[cut - 1]!)) / run;
        const way = (patch.face === 'top' ? 1 : -1) / Math.hypot(lean, 1);
        const normal = [0, way, 0];
        normal[axis] = -way * lean;
        normals.push(...(patch.face === 'bottom' && parseMaterialKey(patch.material).material === SHEET ? UNDERSIDE : normal));
      } else {
        normals.push(...patch.normals.slice(vertex * 3, vertex * 3 + 3));
        // Its edges are slanted: the foot and roof lines measure from them, not from a level.
        edges.push(up * (over - under), (1 - up) * (over - under));
      }
    }
    return { ...patch, positions, normals, uvs, ...(flat ? {} : { edges }) };
  });
}

/** The corner of a face that differs from `vertex` along `axis` only; itself when none. */
function twin(positions: readonly number[], vertex: number, axis: number) {
  let found = vertex;
  for (let next = 0; next < positions.length / 3; next++) if ([0, 1, 2].every(k => (Math.abs(positions[next * 3 + k]! - positions[vertex * 3 + k]!) < 1e-6) !== (k === axis))) found = next;
  return found;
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

/** The faces of one box (`entity`, world centre), positions relative to that centre plus `offset`; `bend` moves its corners; `way`: where the flanges of a duct's sheet go across it. */
function boxPatches(entity: Pick<Entity, 'surface' | 'size' | 'position'>, offset: Vec3, bend?: (corner: Vec3) => void, way: 'x' | 'z' = entity.size[2] > entity.size[0] ? 'z' : 'x'): FacePatch[] {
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
    // The flanges of a duct go across it, over its roof and under it as on its sides.
    const turned = normal[1] !== 0 && surface.material === SHEET && way === 'z';
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const faceSize = [entity.size[u]!, entity.size[v]!] as const;
    for (const index of [0, 1, 2, 0, 2, 3]) {
      const point = corners[index]!;
      positions.push(point[0] + offset[0], point[1] + offset[1], point[2] + offset[2]);
      normals.push(...(surface.material === SHEET && face === 'bottom' ? UNDERSIDE : normal));
      // Same placement as the « Placement de la texture » preview (content/uv.ts).
      uvs.push(...faceUv(face, { local: [point[u]!, point[v]!], world: [point[u]! + entity.position[u]!, point[v]! + entity.position[v]!] },
        faceSize, surface.scale, surface.rotation + (turned ? 90 : 0), surface.uv));
    }
    patches.push({ face, material: materialKey(surface), tint: [tint.r, tint.g, tint.b], positions, normals, uvs });
  }
  return patches;
}
