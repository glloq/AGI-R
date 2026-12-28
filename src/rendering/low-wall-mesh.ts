import { Color, Float32BufferAttribute, BufferGeometry } from 'three';
import type { Barrier } from '../content/route-schema';
import { faceUv } from '../content/uv';
import { holesOf, panelsOf, type Panel } from '../content/wall-openings';
import { FOOT, FOOT_ITEMS, footOf } from './ink-feet';
import { defaultTile, materialKey } from './surfaces/geometry';
import { TUBE_HEX } from './tube-mesh';

type Flat = readonly [number, number];
export type FinishedWall = Barrier & { readonly finish: NonNullable<Barrier['finish']> };
type Point = readonly [x: number, y: number, z: number, up: number];

/** A corner sharper than this is cut short: its tip would run far past the wall. */
const MITER_LIMIT = 3;

export const isFinishedWall = (route: { readonly profile: string }): route is FinishedWall =>
  route.profile === 'barrier' && (route as Barrier).kind === 'low-wall' && (route as Barrier).finish !== undefined;

/** A plain low wall with openings is drawn here too, a finish of its colour: only this mesh knows openings. */
export const withDrawnFinish = <R extends { readonly profile: string }>(route: R): R =>
  (route.profile === 'barrier' && (route as unknown as Barrier).kind === 'low-wall' && (route as unknown as Barrier).openings && !(route as unknown as Barrier).finish
    ? { ...route, finish: { material: 'none', tint: TUBE_HEX.barrier[(route as unknown as Barrier).color] } } : route);

/**
 * Low walls with a wall's material (lot MURET-2), one geometry per material key: two sides, a top
 * and the free ends, no underside. Two parts meet in a miter: faces laid over one another in the
 * same plane would flicker once they carry a picture. The pattern is placed in metres of the level,
 * like that of the walls of a room (`uv.ts`): a straight low wall goes on with the bricks of its neighbour.
 */
export function finishedWalls(walls: readonly FinishedWall[]): { readonly key: string; readonly geometry: BufferGeometry; readonly triangles: number }[] {
  const byKey = new Map<string, FinishedWall[]>();
  for (const wall of walls) {
    const key = materialKey(wall.finish);
    byKey.set(key, [...byKey.get(key) ?? [], wall]);
  }
  return [...byKey].map(([key, group]) => {
    const positions: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], feet: number[] = [];
    for (const wall of group) addWall(wall, { positions, normals, colors, uvs, feet });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setAttribute(FOOT, new Float32BufferAttribute(feet, FOOT_ITEMS));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return { key, geometry, triangles: positions.length / 9 };
  });
}

interface Soup { readonly positions: number[]; readonly normals: number[]; readonly colors: number[]; readonly uvs: number[]; readonly feet: number[] }

function addWall(wall: FinishedWall, soup: Soup) {
  const { finish, height, radius } = wall;
  // Two points one above the other have no direction on the ground: the first stands for both.
  const points = wall.points.filter((point, index, all) => index === 0 || Math.hypot(point[0] - all[index - 1]![0], point[2] - all[index - 1]![2]) > 1e-3);
  if (points.length < 2) return;
  const first = points[0]!, last = points.at(-1)!;
  const closed = points.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]) < 1e-3;
  const parts = points.length - 1;
  const ways = points.slice(1).map((point, index): Flat => {
    const [dx, dz] = [point[0] - points[index]![0], point[2] - points[index]![2]];
    const length = Math.hypot(dx, dz);
    return [dx / length, dz / length];
  });
  // From each point to the corner of the wall on its left (−z of a part along +x); the right one is opposite.
  const corners = points.map((_, index): Flat => {
    const before = ways[index - 1] ?? (closed ? ways[parts - 1]! : ways[0]!);
    const after = ways[index] ?? (closed ? ways[0]! : ways[parts - 1]!);
    const sum: Flat = [before[1] + after[1], -before[0] - after[0]];
    const size = Math.hypot(...sum);
    if (size < 1e-6) return [after[1] * radius, -after[0] * radius];
    // `size / 2` is the cosine of half the turn: the miter's length is the inverse.
    const reach = radius * Math.min(MITER_LIMIT, 2 / size);
    return [sum[0] / size * reach, sum[1] / size * reach];
  });
  const tint = new Color(finish.tint ?? '#ffffff');
  const tile = finish.scale ?? defaultTile(finish.material);
  /** A quad, its corners counter-clockwise from outside; `along`: the direction the pattern runs in. */
  const quad = (face: readonly (readonly [number, number, number, number])[], normal: readonly [number, number, number], along: Flat) => {
    // The same way on both sides and from one wall to the next: along +x, or +z.
    const sign = Math.abs(along[0]) > 1e-6 ? Math.sign(along[0]) : Math.sign(along[1]);
    const [ax, az] = [along[0] * sign, along[1] * sign];
    const flat = normal[1] > 0.5;
    for (const index of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, up] = face[index]!;
      soup.positions.push(x, y, z);
      soup.normals.push(...normal);
      soup.colors.push(tint.r, tint.g, tint.b);
      const at = [x * ax + z * az, flat ? z * ax - x * az : y] as const;
      soup.uvs.push(...faceUv('south', { local: at, world: at }, [1, 1], tile, finish.rotation ?? 0));
      soup.feet.push(footOf(up - height / 2, normal[1], height), 0, 0, 0);
    }
  };
  /** The corner of the wall at a point, on its left (1) or right (−1), at the foot or the top. */
  const at = (index: number, side: 1 | -1, up: 0 | 1) => {
    const [x, y, z] = points[index]!;
    return [x + corners[index]![0] * side, y + up * height, z + corners[index]![1] * side, up * height] as const;
  };
  const lengths = ways.map((_, index) => Math.hypot(points[index + 1]![0] - points[index]![0], points[index + 1]![2] - points[index]![2]));
  const opened = holesOf(lengths, height, wall.openings);
  for (let index = 0; index < parts; index++) {
    const way = ways[index]!, next = index + 1, length = lengths[index]!, holes = opened[index]!;
    /** A point of the side `side`, `s` along the part and `up` its height; at its ends, the miter's. */
    const on = (s: number, side: 1 | -1, up: number): Point => {
      if (s <= 1e-6 || s >= length - 1e-6) {
        const [x, y, z] = at(s <= 1e-6 ? index : next, side, 0);
        return [x, y + up, z, up];
      }
      const [a, b] = [points[index]!, points[next]!], t = s / length;
      return [a[0] + (b[0] - a[0]) * t + way[1] * radius * side, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t - way[0] * radius * side, up];
    };
    const top = (s0: number, s1: number, up: number) => quad([on(s0, -1, up), on(s1, -1, up), on(s1, 1, up), on(s0, 1, up)], [0, 1, 0], way);
    const panels: readonly Panel[] = holes.length ? panelsOf(length, height, holes) : [{ s0: 0, s1: length, y0: 0, y1: height }];
    for (const { s0, s1, y0, y1 } of panels) {
      quad([on(s1, 1, y0), on(s0, 1, y0), on(s0, 1, y1), on(s1, 1, y1)], [way[1], 0, -way[0]], way);
      quad([on(s0, -1, y0), on(s1, -1, y0), on(s1, -1, y1), on(s0, -1, y1)], [-way[1], 0, way[0]], way);
      if (y1 > height - 1e-6) top(s0, s1, y1);
    }
    // The thickness of the wall seen in each opening: its two jambs, its sill, its lintel.
    for (const { s0, s1, y0, y1 } of holes) {
      quad([on(s0, -1, y0), on(s0, 1, y0), on(s0, 1, y1), on(s0, -1, y1)], [way[0], 0, way[1]], [way[1], -way[0]]);
      quad([on(s1, 1, y0), on(s1, -1, y0), on(s1, -1, y1), on(s1, 1, y1)], [-way[0], 0, -way[1]], [way[1], -way[0]]);
      if (y0 > 1e-6) top(s0, s1, y0);
      if (y1 < height - 1e-6) quad([on(s0, 1, y1), on(s1, 1, y1), on(s1, -1, y1), on(s0, -1, y1)], [0, -1, 0], way);
    }
  }
  if (closed) return;
  const [start, end] = [ways[0]!, ways[parts - 1]!];
  quad([at(0, 1, 0), at(0, -1, 0), at(0, -1, 1), at(0, 1, 1)], [-start[0], 0, -start[1]], [start[1], -start[0]]);
  quad([at(parts, -1, 0), at(parts, 1, 0), at(parts, 1, 1), at(parts, -1, 1)], [end[0], 0, end[1]], [end[1], -end[0]]);
}
