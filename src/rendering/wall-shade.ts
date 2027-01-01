import { Box3, type BufferAttribute, type BufferGeometry, type InterleavedBufferAttribute, type Material, type Mesh, type PerspectiveCamera, type Scene } from 'three';
import type { Entity } from '../content/room';
import { subtractAll, type Rect } from '../content/plan-rects';
import { INK_FAR, INK_FULL, inkWidth } from './ink-feet';

/*
 * What a full wall hides entirely is not drawn (docs/141 § 6). The wall already covered every pixel of it: the picture
 * is the same, without the draw calls. `RoomSight` leaves out whole rooms, on one storey and behind shut doors only;
 * here each object is held against each wall, so an open passage or a second storey changes nothing.
 *
 * Seen from one point, what lies behind a flat rectangle is a cone: a box inside its four sides and behind it is
 * hidden for sure. Every doubt leans to « drawn »: a wall between two openings, taken in its middle and a little smaller
 * than it is, never one that moves, turns or was given another shape. A shut door that lets nothing through closes its
 * opening: the wall goes on across it until it starts to open.
 */

/** Taken off each edge of a wall (m). */
const EDGE = 0.02;
/** From the lens to the face of a wall (m): nearer, the near plane may cut through it. */
const LENS = 0.2;
/** Around an object (m), besides its ink line. */
const AROUND = 0.01;

/** Pieces of one wall closer than this (m) are one: they touch. */
const JOINT = 0.011;
/** Kit doors whose shut leaf fills its whole opening, without a gap or a pane (tests/wall-shade.test.ts). */
export const FULL_LEAVES: ReadonlySet<string> = new Set(['blast-door', 'wooden-door', 'swing-door', 'fire-door', 'airlock-door', 'cold-room-door', 'elevator-doors']);

/** A wall seen as a rectangle: `axis` (0: x, 2: z) crosses it at `at`, `low` and `high` bound it on the other two. */
export interface Wall {
  readonly axis: 0 | 2; readonly at: number; readonly half: number; readonly low: number; readonly high: number; readonly bottom: number; readonly top: number;
  /** An opening, from its floor to the top of its wall: full only while all these leaves are shut. */
  readonly leaves?: readonly Entity[];
}

const plain = (entity: Entity) => entity.solid && !entity.shape && !entity.mesh && !entity.angle && !entity.tilt && !entity.colliders && !entity.backstage;

function rectangle({ position, size }: Entity): Wall {
  const axis = size[0] < size[2] ? 0 : 2, along = axis ? 0 : 2;
  return {
    axis, at: position[axis], half: size[axis] / 2, low: position[along] - size[along] / 2, high: position[along] + size[along] / 2,
    bottom: position[1] - size[1] / 2, top: position[1] + size[1] / 2,
  };
}

/** The walls of a plan that nothing can move or see through, and its openings that a leaf shuts under a lintel. */
export function fullWalls(still: readonly Entity[], entities: readonly Entity[] = still): Wall[] {
  const leaves = new Map<string, Entity[]>();
  for (const entity of entities) {
    const door = entity.structure === 'door' && /^plan-(?:door|leaf)-(.+)$/.exec(entity.id)?.[1];
    if (door) leaves.set(door, [...leaves.get(door) ?? [], entity]);
  }
  return still.flatMap((entity): Wall[] => {
    if (!plain(entity) || entity.mechanism || entity.model) return [];
    if (entity.structure === 'wall' && /^plan-wall-\d/.test(entity.id)) return [rectangle(entity)];
    const shut = entity.structure === 'lintel' && leaves.get(entity.id.replace('plan-lintel-', ''));
    if (!shut || !shut.every(leaf => plain(leaf) && (!leaf.model || FULL_LEAVES.has(leaf.model)))) return [];
    const over = rectangle(entity), under = shut.map(rectangle).sort((a, b) => a.low - b.low);
    // The leaves stand in the wall, side by side, up to the lintel.
    const fits = under.every((leaf, index) => leaf.axis === over.axis && Math.abs(leaf.at - over.at) < JOINT && Math.abs(leaf.top - over.bottom) < JOINT
      && Math.abs(leaf.low - (index ? under[index - 1]!.high : over.low)) < JOINT) && Math.abs(under.at(-1)!.high - over.high) < JOINT;
    return fits ? [{ ...over, bottom: Math.max(...under.map(leaf => leaf.bottom)), leaves: shut }] : [];
  });
}

/** Pieces of the same wall that touch, as high as each other, become one; each a little smaller than it is. */
export function joinWalls(walls: readonly Wall[]): Wall[] {
  const joined: Wall[] = [];
  for (const wall of [...walls].sort((a, b) => a.low - b.low)) {
    const index = joined.findIndex(one => one.axis === wall.axis && Math.abs(one.at - wall.at) < 0.001 && Math.abs(one.high - wall.low) < JOINT
      && Math.abs(one.bottom - wall.bottom) < JOINT && Math.abs(one.top - wall.top) < JOINT);
    const one = joined[index];
    if (one) joined[index] = { ...one, high: wall.high, half: Math.max(one.half, wall.half), bottom: Math.max(one.bottom, wall.bottom), top: Math.min(one.top, wall.top) };
    else joined.push(wall);
  }
  return joined.filter(({ low, high, bottom, top }) => high - low > 0.4 && top - bottom > 0.4)
    .map(wall => ({ ...wall, low: wall.low + EDGE, high: wall.high - EDGE, bottom: wall.bottom + EDGE, top: wall.top - EDGE }));
}

/** The slabs of one height (floors, or ceilings): the ground they cover, and the holes left in it. */
export interface Slab { readonly bottom: number; readonly top: number; readonly bounds: Rect; readonly holes: readonly Rect[] }

/**
 * The floors and ceilings of a plan, height by height (ETAGE-VU-1): another storey is seen only through their
 * holes (a stairwell, a well, a hatch, its leaf shut or not), or past their edge.
 */
export function fullSlabs(still: readonly Entity[]): Slab[] {
  const levels = new Map<string, { bottom: number; top: number; rects: Rect[] }>();
  for (const entity of still) {
    const { id, structure, position: [x, y, z], size: [width, height, depth] } = entity;
    if (!plain(entity) || entity.mechanism || entity.model || (structure !== 'floor' && structure !== 'ceiling') || !/^plan-(?:floor|ceiling)-/.test(id)) continue;
    const bottom = y - height / 2, top = y + height / 2, key = `${bottom.toFixed(3)} ${top.toFixed(3)}`;
    const level = levels.get(key) ?? { bottom, top, rects: [] };
    level.rects.push({ x: x - width / 2, z: z - depth / 2, width, depth });
    levels.set(key, level);
  }
  return [...levels.values()].map(({ bottom, top, rects }) => {
    const x = Math.min(...rects.map(item => item.x)), z = Math.min(...rects.map(item => item.z));
    const bounds = { x, z, width: Math.max(...rects.map(item => item.x + item.width)) - x, depth: Math.max(...rects.map(item => item.z + item.depth)) - z };
    return { bottom, top, bounds, holes: subtractAll([bounds], rects) };
  });
}

/**
 * Whether a slab hides a whole box (`from`: from the eye to its middle) from an eye on its other side: the
 * sight lines to the box cross the near face of the slab within a rectangle, and no hole is in it.
 */
export function slabHides({ bottom, top, bounds, holes }: Slab, eye: readonly number[], from: readonly number[], half: readonly number[], around: number): boolean {
  const near = eye[1]! < bottom ? bottom : eye[1]! > top ? top : undefined;
  if (near === undefined) return false;
  const up = near - eye[1]!, side = Math.sign(up), tall = half[1]! + around;
  // All of the box past that face.
  if ((from[1]! - up) * side <= tall) return false;
  const shares = [up / (from[1]! - tall), up / (from[1]! + tall)];
  const span = (axis: 0 | 2) => {
    const low = from[axis]! - half[axis]! - around, high = from[axis]! + half[axis]! + around;
    return [eye[axis]! + Math.min(low * shares[0]!, low * shares[1]!) - EDGE, eye[axis]! + Math.max(high * shares[0]!, high * shares[1]!) + EDGE] as const;
  };
  const [x0, x1] = span(0), [z0, z1] = span(2);
  return x0 > bounds.x && x1 < bounds.x + bounds.width && z0 > bounds.z && z1 < bounds.z + bounds.depth
    && !holes.some(hole => x0 < hole.x + hole.width && x1 > hole.x && z0 < hole.z + hole.depth && z1 > hole.z);
}

/** A wall seen from one eye: how far (m), on which side, and the slope of each side of its cone with its length. */
interface Cone { readonly axis: 0 | 2; readonly along: 0 | 2; readonly side: 1 | -1; readonly far: number; readonly slopes: readonly [number, number, number, number]; readonly lengths: readonly [number, number, number, number] }

/** The cone behind a wall, cut above `cut`; none from an eye too close to it, whose near plane may go through it. */
function coneOf(wall: Wall, eye: readonly number[], cut: number): Cone | undefined {
  const { axis } = wall, along = axis ? 0 : 2;
  const away = wall.at - eye[axis]!, far = Math.abs(away);
  if (far < wall.half + LENS) return undefined;
  // Each side goes through the eye and an edge of the wall.
  const slopes = [(wall.low - eye[along]!) / far, (wall.high - eye[along]!) / far, (wall.bottom - eye[1]!) / far, (Math.min(wall.top, cut - EDGE) - eye[1]!) / far] as const;
  const length = (slope: number) => Math.sqrt(1 + slope * slope);
  return { axis, along, side: away > 0 ? 1 : -1, far, slopes, lengths: [length(slopes[0]), length(slopes[1]), length(slopes[2]), length(slopes[3])] };
}

/** Whether a whole box is in the cone: `from` goes from the eye to its middle, `half` its half sides, `around` a margin. */
function inCone({ axis, along, side, far, slopes, lengths }: Cone, from: readonly number[], half: readonly number[], around: number): boolean {
  const deep = side * from[axis]!, thick = half[axis]!;
  if (deep - far < thick + around) return false;
  const across = from[along]!, wide = half[along]!, up = from[1]!, tall = half[1]!;
  return across - slopes[0] * deep >= wide + Math.abs(slopes[0]) * thick + around * lengths[0]
    && slopes[1] * deep - across >= wide + Math.abs(slopes[1]) * thick + around * lengths[1]
    && up - slopes[2] * deep >= tall + Math.abs(slopes[2]) * thick + around * lengths[2]
    && slopes[3] * deep - up >= tall + Math.abs(slopes[3]) * thick + around * lengths[3];
}

/** Whether a wall hides a whole box (`half`: its half sides) from the eye, the walls being cut above `cut`. */
export function behind(wall: Wall, eye: readonly number[], centre: readonly number[], half: readonly number[], cut = Infinity): boolean {
  const cone = coneOf(wall, eye, cut);
  return cone !== undefined && inCone(cone, centre.map((value, k) => value - eye[k]!), half, 0);
}

interface Bounds { readonly position: BufferAttribute | InterleavedBufferAttribute; readonly version: number; readonly box: Box3 }

export class WallShade {
  /** Left out of the last picture (diagnostics). */
  hidden = 0;
  private readonly pieces: readonly Wall[];
  private readonly slabs: readonly Slab[];
  private walls: readonly Wall[] = [];
  private shut = 'none yet';
  private readonly bounds = new WeakMap<BufferGeometry, Bounds>();
  private readonly left: { readonly mesh: Mesh; readonly mask: number }[] = [];

  /** `still`: the merged decor, that nothing moves; `entities`: the whole level, for its doors. */
  constructor(still: readonly Entity[], entities: readonly Entity[]) {
    this.pieces = fullWalls(still, entities);
    this.slabs = fullSlabs(still);
  }

  /** Follows the doors: `closed` says whether a leaf is drawn fully shut. */
  follow(closed: (leaf: Entity) => boolean) {
    const full = this.pieces.filter(({ leaves }) => !leaves || leaves.every(closed));
    const shut = full.flatMap(({ leaves }) => leaves?.map(({ id }) => id) ?? []).join();
    if (shut === this.shut) return;
    this.shut = shut;
    this.walls = joinWalls(full);
  }

  /** The box of a geometry, measured again when its points change. */
  private boxOf(geometry: BufferGeometry): Box3 | undefined {
    const position = geometry.attributes.position as Bounds['position'] | undefined;
    if (!position || geometry.morphAttributes.position) return undefined;
    const version = 'version' in position ? position.version : position.data.version;
    const known = this.bounds.get(geometry);
    if (known?.position === position && known.version === version) return known.box;
    const box = new Box3().setFromBufferAttribute(position as BufferAttribute);
    this.bounds.set(geometry, { position, version, box });
    return box;
  }

  /**
   * Leaves out of the next render what the walls hide, or the cut of the storey above (`cut`), its matrices being up
   * to date. `lines`: how many lines the picture has. `shadows`: the shadow maps are drawn again in that render, so
   * what casts one stays in it. Through the layers: the children of a mesh are held against the walls on their own.
   */
  hide(scene: Scene, camera: PerspectiveCamera, lines: number, shadows: boolean, cut: number) {
    const at = camera.matrixWorld.elements;
    const eye = [at[12]!, at[13]!, at[14]!];
    // A drawn pixel, one metre away (m).
    const pixel = 2 * Math.tan(camera.fov * Math.PI / 360) / camera.zoom / Math.max(1, lines);
    const cones = this.walls.flatMap(wall => coneOf(wall, eye, cut) ?? []);
    // A floor over the cut is not drawn: it hides nothing.
    const slabs = this.slabs.filter(slab => slab.top < cut);
    const from = [0, 0, 0], half = [0, 0, 0];
    scene.traverseVisible(object => {
      const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
      if (!mesh.isMesh || !mesh.frustumCulled || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.isBatchedMesh || (shadows && mesh.castShadow)) return;
      const material = mesh.material as Material;
      // Drawn over the walls (a mark, a ghost), brought nearer than it is (the shadow under an object may show over a wall seen
      // edge on), or with several materials: left alone.
      if (Array.isArray(material) || !material.depthTest || material.polygonOffset) return;
      const { boundingSphere } = mesh.geometry;
      const box = this.boxOf(mesh.geometry);
      if (!box || box.isEmpty()) return;
      const m = mesh.matrixWorld.elements, { min, max } = box;
      // A sphere set wider than the points: its shader moves them (water, a cloth).
      if (boundingSphere && boundingSphere.radius > min.distanceTo(max) / 2 + 0.001) return;
      const [x, y, z] = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
      const [a, b, c] = [(max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2];
      for (let k = 0; k < 3; k++) {
        from[k] = m[k]! * x + m[k + 4]! * y + m[k + 8]! * z + m[k + 12]! - eye[k]!;
        half[k] = Math.abs(m[k]!) * a + Math.abs(m[k + 4]!) * b + Math.abs(m[k + 8]!) * c;
      }
      const size = Math.sqrt(half[0]! ** 2 + half[1]! ** 2 + half[2]! ** 2);
      // Behind the camera (its axis −z): Three.js leaves it out already.
      if (from[0]! * at[8]! + from[1]! * at[9]! + from[2]! * at[10]! > size) return;
      const reach = Math.sqrt(from[0]! ** 2 + from[1]! ** 2 + from[2]! ** 2) + size;
      // The ink line of an object is pushed out on the screen (outline.ts): its width there, and a pixel more.
      const around = AROUND + pixel * reach * (1 + Math.max(1, inkWidth.value * Math.min(1, Math.max(INK_FAR, INK_FULL / reach))));
      // The cut leaves alone the shaders that do not read the clip planes.
      const gone = eye[1]! + from[1]! - half[1]! - around > cut && !(material as Material & { isShaderMaterial?: boolean }).isShaderMaterial;
      if (!gone && !cones.some(cone => inCone(cone, from, half, around)) && !slabs.some(slab => slabHides(slab, eye, from, half, around))) return;
      this.left.push({ mesh, mask: mesh.layers.mask });
      mesh.layers.mask = 0;
    });
    this.hidden = this.left.length;
  }

  /** After the render: everything back as it was. */
  restore() {
    for (const { mesh, mask } of this.left) mesh.layers.mask = mask;
    this.left.length = 0;
  }
}
