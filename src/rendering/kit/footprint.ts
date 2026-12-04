import type { KitAssetId } from '../../content/asset-kit';
import { buildKitAsset } from './build';
import type { KitSpec } from './parts';

/** One part of a model that stands on the ground: its rectangle (x, z), in metres from the centre of the model. */
export interface FootprintPart {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  /** Corner radius: half the smaller side for a round base (barrel, cone, post), 0 for a box. */
  readonly round: number;
}

/** Where a model touches the ground, and the share of its box these parts cover (1: a full base). */
export interface Footprint {
  readonly parts: readonly FootprintPart[];
  readonly cover: number;
}

/** A volume whose lowest point is this close to the bottom of the model stands on the ground (m). */
const GROUND = 0.02;
/** The shape of a base is read from the vertices this high above its lowest point, at most (m). */
const BAND = 0.06;
/** Parts closer than this are one part (m). */
const GAP = 0.02;
/** Beyond this many parts the model gets one patch for all of them. */
const MAX_PARTS = 8;

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number; round: boolean };

/** Area of the convex hull of points (x, z): tells a round base from a rectangular one. */
function hullArea(points: [number, number][]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const chain: [number, number][] = [];
    for (const point of list) {
      while (chain.length >= 2 && turn(chain[chain.length - 2]!, chain[chain.length - 1]!, point) <= 0) chain.pop();
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  const hull = [...half(sorted), ...half(sorted.reverse())];
  let area = 0;
  for (let i = 0; i < hull.length; i++) {
    const [ax, az] = hull[i]!;
    const [bx, bz] = hull[(i + 1) % hull.length]!;
    area += ax * bz - bx * az;
  }
  return Math.abs(area) / 2;
}

/**
 * The parts of a triangle soup that stand on the ground. `prims` are its convex volumes (triangle
 * ranges); `bottom` is the height of the ground in the soup's own coordinates.
 */
export function groundParts(positions: ArrayLike<number>, prims: readonly { start: number; end: number; solid: boolean }[], bottom: number, size: readonly [number, number, number]): Footprint {
  let rects: Rect[] = [];
  for (const prim of prims) {
    if (!prim.solid) continue;
    let low = Infinity;
    let high = -Infinity;
    for (let v = prim.start * 3; v < prim.end * 3; v++) {
      low = Math.min(low, positions[v * 3 + 1]!);
      high = Math.max(high, positions[v * 3 + 1]!);
    }
    if (low > bottom + GROUND) continue;
    const band = low + Math.min(BAND, Math.max(0.005, (high - low) / 4));
    const points: [number, number][] = [];
    for (let v = prim.start * 3; v < prim.end * 3; v++) {
      if (positions[v * 3 + 1]! <= band) points.push([positions[v * 3]!, positions[v * 3 + 2]!]);
    }
    const xs = points.map(point => point[0]);
    const zs = points.map(point => point[1]);
    const rect = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), round: false };
    const area = (rect.maxX - rect.minX) * (rect.maxZ - rect.minZ);
    if (area < 1e-8) continue;
    // A hexagon fills 75 % of its box, an octagon 83 %, a rectangle all of it.
    rect.round = hullArea(points) / area < 0.9;
    rects.push(rect);
  }
  // Parts that touch or overlap become one; a part inside another disappears.
  for (let merged = true; merged;) {
    merged = false;
    outer: for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]!;
        const b = rects[j]!;
        if (a.minX > b.maxX + GAP || b.minX > a.maxX + GAP || a.minZ > b.maxZ + GAP || b.minZ > a.maxZ + GAP) continue;
        const inside = (p: Rect, q: Rect) => p.minX >= q.minX - 1e-6 && p.maxX <= q.maxX + 1e-6 && p.minZ >= q.minZ - 1e-6 && p.maxZ <= q.maxZ + 1e-6;
        const union: Rect = inside(a, b) ? b : inside(b, a) ? a
          : { minX: Math.min(a.minX, b.minX), maxX: Math.max(a.maxX, b.maxX), minZ: Math.min(a.minZ, b.minZ), maxZ: Math.max(a.maxZ, b.maxZ), round: false };
        rects.splice(j, 1);
        rects[i] = union;
        merged = true;
        break outer;
      }
    }
  }
  if (rects.length > MAX_PARTS) {
    rects = [{
      minX: Math.min(...rects.map(rect => rect.minX)), maxX: Math.max(...rects.map(rect => rect.maxX)),
      minZ: Math.min(...rects.map(rect => rect.minZ)), maxZ: Math.max(...rects.map(rect => rect.maxZ)), round: false,
    }];
  }
  const parts = rects.map(rect => {
    const width = rect.maxX - rect.minX;
    const depth = rect.maxZ - rect.minZ;
    return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2, width, depth, round: rect.round ? Math.min(width, depth) / 2 : 0 };
  });
  const covered = parts.reduce((sum, part) => sum + part.width * part.depth * (part.round ? Math.PI / 4 : 1), 0);
  return { parts, cover: Math.min(1, covered / Math.max(1e-9, size[0] * size[2])) };
}

const cache = new Map<string, Footprint>();

/**
 * Where a kit model touches the ground (legs, wheels, a round base…), read from the volumes it is
 * built of. Pure geometry, kept per model and size: a room asks once for each distinct prop.
 */
export function kitFootprint(asset: KitAssetId, spec: KitSpec): Footprint {
  const key = `${asset}|${spec.size.join(',')}|${spec.slope ?? ''}|${spec.mechanism ? JSON.stringify(spec.mechanism) : ''}`;
  let footprint = cache.get(key);
  if (!footprint) {
    // Raw build: hidden faces do not change where the model stands.
    const { body, light } = buildKitAsset(asset, spec, true);
    const positions = [...body.positions, ...light.positions];
    const prims = [...body.prims, ...light.prims.map(prim => ({ ...prim, start: prim.start + body.triangles, end: prim.end + body.triangles }))];
    footprint = groundParts(positions, prims, -spec.size[1] / 2, spec.size);
    // A resize in the Studio asks for many sizes: the cache starts over instead of growing.
    if (cache.size >= 512) cache.clear();
    cache.set(key, footprint);
  }
  return footprint;
}
