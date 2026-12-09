import type { Entity } from './room';

/*
 * Frames of openings (lot GR-8, docs/61 § 7): the casing around a door, a passage or a low
 * passage, and the rim around a floor hatch. Each frame is sized in metres, never stretched with
 * its opening: its jambs keep their width on a wide door (the kit's `door-frame` model scales
 * them with its box).
 *
 * A door frame is one entity: painted faces on three boxes (two jambs, a head) given as its
 * colliders, so it is drawn by the painted surfaces, merged with the decor and outlined like an
 * object, at 36 triangles. A hatch rim is four thin boards that do not collide (R-01 rolls over).
 */

/** An opening in a wall: its wall runs along `axis`, its centre line at `line` across it. */
export interface FramedOpening {
  readonly id: string;
  readonly axis: 'x' | 'z';
  readonly line: number;
  /** Ends of the opening along the wall (m). */
  readonly from: number;
  readonly to: number;
  /** Floor of the opening and its clear height (m). */
  readonly base: number;
  readonly height: number;
  /** Thickness of the wall (m). */
  readonly wall: number;
  /** Highest point the head may reach (the ceiling): a frame never goes through it. */
  readonly ceiling?: number;
}

/** A hatch in the floor: its rectangle and the floor's height. */
export interface FramedHatch {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly floor: number;
}

/** Looks of a frame: a painted surface of the kit (the materials of the floor plan's finishes). */
export const FRAME_STYLES = {
  wood: { label: 'Bois', material: 'wood', tint: '#8a5d3b' },
  painted: { label: 'Peint clair', material: 'painted', tint: '#e8e4da' },
  dark: { label: 'Peint sombre', material: 'painted', tint: '#3d4449' },
  metal: { label: 'Métal', material: 'panels', tint: '#9aa3a8' },
} as const;
export type FrameStyle = keyof typeof FRAME_STYLES;

/**
 * Default sizes (m), by what the frame surrounds: `jamb` and `head` are the width of the casing
 * seen from the room, `proud` how far it stands out of each face of the wall, `lining` how far it
 * enters the opening (it covers the cut of the wall: no two faces in one place).
 */
export const FRAME_SIZES = {
  door: { jamb: 0.07, head: 0.07, proud: 0.015, lining: 0.012 },
  crawl: { jamb: 0.04, head: 0.04, proud: 0.01, lining: 0.008 },
  hatch: { jamb: 0.05, head: 0, proud: 0.006, lining: 0.008 },
} as const;

export interface FrameOptions {
  readonly style?: FrameStyle;
  /** `door` (default) or `crawl` (a low passage of the robot): the default sizes. */
  readonly size?: 'door' | 'crawl';
  /** Overrides of the default sizes (m). */
  readonly jamb?: number;
  readonly head?: number;
  readonly proud?: number;
}

const round = (value: number) => Math.round(value * 10000) / 10000;
const share = (value: number) => Math.min(1, Math.max(0, round(value)));

/** The frame of an opening in a wall: one entity, its jambs and head as its colliders. */
export function frameFor(opening: FramedOpening, options: FrameOptions = {}): Entity {
  const sizes = FRAME_SIZES[options.size ?? 'door'];
  const jamb = options.jamb ?? sizes.jamb;
  const proud = options.proud ?? sizes.proud;
  const { lining } = sizes;
  const top = opening.base + opening.height;
  // The head stops at the ceiling (none when the opening reaches it).
  const head = Math.max(0, Math.min(options.head ?? sizes.head, (opening.ceiling ?? Infinity) - top));
  const length = opening.to - opening.from + 2 * jamb;
  const height = opening.height + head;
  const depth = opening.wall + 2 * proud;
  const middle = (opening.from + opening.to) / 2;
  // Fractions of the box along the wall: each jamb, entering the opening by its lining.
  const side = share((jamb + lining) / length);
  const under = share((opening.height - lining) / height);
  const boxes: { min: [number, number, number]; max: [number, number, number] }[] = [
    { min: [0, 0, 0], max: [side, 1, 1] },
    { min: [1 - side, 0, 0], max: [1, 1, 1] },
  ];
  if (head > 0) boxes.push({ min: [side, under, 0], max: [1 - side, 1, 1] });
  // Collider boxes are in the entity's axes: along the wall is x for a wall along x, z otherwise.
  const turned = opening.axis === 'z';
  const colliders = turned
    ? boxes.map(({ min, max }) => ({ min: [min[2], min[1], min[0]] as [number, number, number], max: [max[2], max[1], max[0]] as [number, number, number] }))
    : boxes;
  const look = FRAME_STYLES[options.style ?? 'painted'];
  const y = round(opening.base + height / 2);
  return {
    id: `frame-${opening.id}`, label: 'Encadrement', solid: true,
    position: turned ? [round(opening.line), y, round(middle)] : [round(middle), y, round(opening.line)],
    size: turned ? [round(depth), round(height), round(length)] : [round(length), round(height), round(depth)],
    color: look.tint, surface: { material: look.material, tint: look.tint },
    colliders,
  } as unknown as Entity;
}

/** The rim of a floor hatch: four thin boards around it, that do not collide. */
export function hatchFrameFor(hatch: FramedHatch, options: Pick<FrameOptions, 'style' | 'jamb' | 'proud'> = {}): Entity[] {
  const sizes = FRAME_SIZES.hatch;
  const width = options.jamb ?? sizes.jamb;
  const rise = options.proud ?? sizes.proud;
  const { lining } = sizes;
  const look = FRAME_STYLES[options.style ?? 'dark'];
  const y = round(hatch.floor + rise / 2);
  // Each board: `width` wide, its inner `lining` over the hatch, the rest on the floor around.
  const outer = width - lining;
  const boards: [string, number, number, number, number][] = [
    // Along x, covering the corners; then along z, between them.
    ['north', hatch.x + hatch.width / 2, hatch.z - (outer - lining) / 2, hatch.width + 2 * outer, width],
    ['south', hatch.x + hatch.width / 2, hatch.z + hatch.depth + (outer - lining) / 2, hatch.width + 2 * outer, width],
    ['west', hatch.x - (outer - lining) / 2, hatch.z + hatch.depth / 2, width, hatch.depth - 2 * lining],
    ['east', hatch.x + hatch.width + (outer - lining) / 2, hatch.z + hatch.depth / 2, width, hatch.depth - 2 * lining],
  ];
  return boards.map(([side, x, z, sizeX, sizeZ]) => ({
    id: `frame-${hatch.id}-${side}`, label: 'Bord de trappe', solid: false,
    position: [round(x), y, round(z)], size: [round(sizeX), round(rise), round(sizeZ)],
    color: look.tint, surface: { material: look.material, tint: look.tint },
  }) as unknown as Entity);
}
