import * as T from 'three';
import { type CollisionTier, collisionTiers, TIER_COLOURS } from '../content/collision-tiers';
import { turnedOf } from '../content/collision-bodies';
import { entityBoxes } from '../content/entity-boxes';
import type { Entity, Room } from '../content/room';
import { fillDirections } from './fill-light';
import { lightDirection } from '../runtime/lighting';
import { physicsLines, physicsText, probePhysics } from '../runtime/physics-probe';
import type { World } from '../runtime/world';

/** Debug layers of the Studio (SB-08): what the engine sees, drawn over the room. */
export interface DebugLayers {
  /** Collision boxes, moving ones included (doors, blocks, lifts), as used by the movement. */
  readonly colliders: boolean;
  /** Room lights: cone of each spot, reach of each point light. */
  readonly lights: boolean;
  /** Trigger zones (invisible in play). */
  readonly zones: boolean;
  /** Optics (lot O7): projections of the photo, element axes and foci, why each beam ended. */
  readonly optics?: boolean;
  /** Movement (ADR 0132): track contacts, support polygon, centre of gravity, speeds, blocks. */
  readonly physics?: boolean;
}

export const NO_DEBUG: DebugLayers = { colliders: false, lights: false, zones: false, optics: false, physics: false };


/** Why a beam ended, in words (Lab diagnostics, docs/27 § 15). */
export function opticReason(end: World['opticalResult']['ends'][number]['end'], label: (id: string) => string) {
  switch (end.reason) {
    case 'range': return 'portée atteinte sans rien toucher';
    case 'blocked': return `occulté par ${label(end.entity)}`;
    case 'absorbed': return `absorbé par le filtre ${label(end.entity)}`;
    case 'received': return `reçu par ${label(end.entity)}`;
    case 'wrong-colour': return `couleur incorrecte pour ${label(end.entity)}`;
    case 'too-weak': return `trop peu concentré pour ${label(end.entity)} (× ${end.concentration.toFixed(1)})`;
    case 'limit': return `trop de réflexions (dernier : ${label(end.entity)})`;
  }
}

/**
 * Lines of the optics layer: each projection's frustum (4 edges, 2 m), its outline at 1 m, and
 * each mirror, lens or prism's axis (normal, 30 cm) with its foci (crosses at ± focal).
 */
export function opticLines(world: World): number[] {
  const lines: number[] = [];
  for (const projection of world.projections) {
    const corners = ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).map(([u, v]) => {
      const ray = [0, 1, 2].map(k => projection.forward[k]! + projection.right[k]! * u / projection.throwRatio + projection.up[k]! * v / (projection.aspect * projection.throwRatio));
      return ray;
    });
    for (const ray of corners) lines.push(...projection.origin, ...projection.origin.map((value, k) => value + ray[k]! * 2));
    corners.forEach((ray, index) => {
      const next = corners[(index + 1) % 4]!;
      lines.push(...projection.origin.map((value, k) => value + ray[k]!), ...projection.origin.map((value, k) => value + next[k]!));
    });
  }
  const optics = world.photoScene.optics;
  for (const optic of optics) {
    const { normal } = optic.frame;
    lines.push(...optic.centre.map((value, k) => value - normal[k]! * 0.3), ...optic.centre.map((value, k) => value + normal[k]! * 0.3));
    const focal = optic.kind === 'lens' ? optic.focal.find(Number.isFinite) : optic.kind === 'mirror' && optic.curvature ? optic.curvature / 2 : undefined;
    if (focal === undefined) continue;
    for (const side of [-1, 1]) {
      const point = optic.centre.map((value, k) => value + normal[k]! * focal * side);
      lines.push(point[0]! - 0.04, point[1]!, point[2]!, point[0]! + 0.04, point[1]!, point[2]!, point[0]!, point[1]! - 0.04, point[2]!, point[0]!, point[1]! + 0.04, point[2]!);
    }
  }
  return lines;
}

type Vec3 = readonly [number, number, number];

/** The 12 edges of a box, as line segment pairs. `corners`: its own, for one that leans (docs/224). */
export function boxEdges([x, y, z]: Vec3, [w, h, d]: Vec3, yaw = 0, corners?: ArrayLike<number>): number[] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // Turned about the vertical like Three.js `rotation.y`: local x along (c, −s), local z along (s, c).
  const corner = (i: number) => {
    if (corners) return [corners[i * 3]!, corners[i * 3 + 1]!, corners[i * 3 + 2]!];
    const lx = (i & 1 ? w : -w) / 2, lz = (i & 4 ? d : -d) / 2;
    return [x + lx * c + lz * s, y + (i & 2 ? h : -h) / 2, z - lx * s + lz * c];
  };
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  return edges.flatMap(([a, b]) => [...corner(a!), ...corner(b!)]);
}

/** Opacity of the tinted faces per tier: light for one box, strong for the costly ones, none without collision
 * (nor for walls, floors and ceilings). */
const FILL_ALPHA: Record<CollisionTier, number> = { one: 0.3, few: 0.55, many: 0.6, heavy: 0.65, pass: 0.4, none: 0 };
/** The tinted faces stand 1 cm off their object's faces (no flicker where they meet). */
const FILL_MARGIN = 0.02;

/** Triangles of a box's six faces (12 triangles), turned about the vertical like `boxEdges`. */
export function boxFaces([x, y, z]: Vec3, [w, h, d]: Vec3, yaw = 0, corners?: ArrayLike<number>): number[] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const corner = (i: number) => {
    if (corners) return [corners[i * 3]!, corners[i * 3 + 1]!, corners[i * 3 + 2]!];
    const lx = (i & 1 ? w : -w) / 2, lz = (i & 4 ? d : -d) / 2;
    return [x + lx * c + lz * s, y + (i & 2 ? h : -h) / 2, z - lx * s + lz * c];
  };
  // Each face counter-clockwise seen from outside (front faces only are drawn).
  const quads = [[3, 7, 5, 1], [6, 2, 0, 4], [6, 7, 3, 2], [0, 1, 5, 4], [7, 6, 4, 5], [2, 3, 1, 0]];
  return quads.flatMap(([a, b, e, f]) => [a!, b!, e!, a!, e!, f!].flatMap(corner));
}

/** Lines of a light: a spot's cone (apex, 8 generatrices, base circle), a point light's reach (3 circles). */
export function lightLines(entity: Entity): number[] {
  const mechanism = entity.mechanism;
  if (mechanism?.type !== 'light') return [];
  const [x, y, z] = entity.position;
  const lines: number[] = [];
  const circle = (centre: Vec3, u: Vec3, v: Vec3, radius: number) => {
    for (let i = 0; i < 24; i++) {
      for (const k of [i, i + 1]) {
        const a = k / 24 * Math.PI * 2;
        lines.push(centre[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * radius,
          centre[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * radius,
          centre[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * radius);
      }
    }
  };
  if (mechanism.kind === 'point') {
    const r = mechanism.range;
    circle([x, y, z], [1, 0, 0], [0, 0, 1], r);
    circle([x, y, z], [1, 0, 0], [0, 1, 0], r);
    circle([x, y, z], [0, 0, 1], [0, 1, 0], r);
    return lines;
  }
  // Spot: the same beam direction as the game logic.
  const direction = lightDirection(mechanism) as Vec3;
  const length = mechanism.range;
  const radius = Math.tan(mechanism.angle) * length;
  const base: Vec3 = [x + direction[0] * length, y + direction[1] * length, z + direction[2] * length];
  const helper: Vec3 = Math.abs(direction[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: Vec3): Vec3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const u = norm(cross(direction, helper));
  const v = norm(cross(direction, u));
  circle(base, u, v, radius);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    lines.push(x, y, z, base[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * radius,
      base[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * radius, base[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * radius);
  }
  return lines;
}

/**
 * The room's suns as rays falling on the middle of the room, from where their light comes: the
 * shadow sun (one long ray) and the three fill suns (shorter rays).
 */
export function sunLines(room: Room): number[] {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { position, size } of room.entities) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis]!, position[axis]! - size[axis]! / 2);
      max[axis] = Math.max(max[axis]!, position[axis]! + size[axis]! / 2);
    }
  }
  if (!Number.isFinite(min[0]!)) return [];
  const centre = [(min[0]! + max[0]!) / 2, min[1]! + 0.05, (min[2]! + max[2]!) / 2] as const;
  const ray = (direction: { x: number; y: number; z: number }, from: number, to: number) => [
    centre[0] + direction.x * from, centre[1] + direction.y * from, centre[2] + direction.z * from,
    centre[0] + direction.x * to, centre[1] + direction.y * to, centre[2] + direction.z * to,
  ];
  const light = room.lighting;
  const out: number[] = [];
  if (light.sun) {
    const [direction] = fillDirections({ azimuth: light?.key?.azimuth ?? -38.7, elevation: light?.key?.elevation ?? 51.3 });
    out.push(...ray(direction!, 0.2, 2.2));
  }
  if (light?.fill) for (const direction of fillDirections(light.fill)) out.push(...ray(direction, 0.6, 1.4));
  return out;
}

const LAYERS = ['colliders', 'lights', 'zones', 'optics', 'physics'] as const;

/**
 * Line overlays of the debug layers, one draw call per layer. Collision boxes are rebuilt when
 * something moves (doors, blocks, lifts); lights and zones once per room.
 */
export class DebugOverlay {
  readonly group = new T.Group();
  private readonly layers = new Map<keyof DebugLayers, T.LineSegments>();
  /**
   * Tinted faces of the collision boxes (greg, 2026-12-11: lines alone did not change the view
   * enough). One draw call, editor only: each box a little larger than its object, coloured by its
   * tier, more opaque for the costly ones; objects without collision keep their grey lines only.
   */
  private readonly fill = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  private signature = '';
  private room: World['room'] | undefined;
  private tiersOf: readonly Entity[] | undefined;
  private tiers: ReturnType<typeof collisionTiers>['tiers'] = new Map();
  counts: Record<keyof DebugLayers, number> = { colliders: 0, lights: 0, zones: 0, optics: 0, physics: 0 };
  private opticSignature = '';
  /** World revision the physics layer was drawn for, and its read-out (Lab). */
  private physicsRevision = -1;
  private physicsWheel = 0;
  physicsReading = '';
  /** Boxes drawn tinted by the collision view (read by the tests through the canvas). */
  filled = 0;

  constructor() {
    this.group.name = 'debug-layers';
    // Colliders are coloured by the cost of their collision (content/collision-tiers.ts): green one
    // box, yellow, orange then red for more boxes, cyan when the robot passes, grey without any;
    // trigger volumes violet.
    const colours: Record<keyof DebugLayers, number> = { colliders: 0xffffff, lights: 0xff9a3c, zones: 0xb07cff, optics: 0xff5cf0, physics: 0xffffff };
    for (const name of LAYERS) {
      const lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: colours[name], transparent: true, opacity: 0.9, vertexColors: name === 'colliders' || name === 'physics', depthTest: name !== 'physics' }));
      lines.name = `debug:${name}`;
      lines.visible = false;
      lines.frustumCulled = false;
      lines.renderOrder = 3;
      this.layers.set(name, lines);
      this.group.add(lines);
    }
    this.fill.name = 'debug:colliders-fill';
    this.fill.visible = false;
    this.fill.frustumCulled = false;
    this.fill.renderOrder = 2;
    this.group.add(this.fill);
  }

  private set(name: keyof DebugLayers, positions: number[], colors?: number[]) {
    const lines = this.layers.get(name)!;
    lines.geometry.dispose();
    lines.geometry = new T.BufferGeometry();
    lines.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (colors) lines.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  }

  /** Shows the asked layers; returns whether the overlay changed (a new frame is needed). */
  update(world: World, layers: DebugLayers) {
    let changed = false;
    for (const name of LAYERS) {
      const lines = this.layers.get(name)!;
      const visible = layers[name] === true;
      if (lines.visible !== visible) changed = true;
      lines.visible = visible;
    }
    this.fill.visible = layers.colliders;
    if (layers.optics) {
      const positions = opticLines(world);
      const signature = positions.map(value => value.toFixed(3)).join(',');
      if (signature !== this.opticSignature) {
        this.opticSignature = signature;
        this.set('optics', positions);
        this.counts = { ...this.counts, optics: positions.length / 6 };
        changed = true;
      }
    }
    // Movement: read again only when the world changed (a robot at rest costs nothing).
    if (layers.physics && (this.physicsRevision !== world.revision || this.physicsWheel !== world.motion.wheel || this.room !== world.room)) {
      this.physicsRevision = world.revision;
      this.physicsWheel = world.motion.wheel;
      const probe = probePhysics(world);
      const { positions, colors } = physicsLines(probe);
      this.set('physics', positions, colors);
      this.physicsReading = physicsText(probe, entity => entity.label ?? entity.id);
      this.counts = { ...this.counts, physics: positions.length / 6 };
      changed = true;
    }
    if (this.room !== world.room) {
      this.room = world.room;
      const lights = world.room.entities.filter(entity => entity.mechanism?.type === 'light');
      this.set('lights', [...lights.flatMap(lightLines), ...sunLines(world.room)]);
      const zones = world.room.entities.filter(entity => entity.mechanism?.type === 'zone');
      this.set('zones', zones.flatMap(entityBoxes).flatMap(box => boxEdges(box.position, box.size)));
      this.counts = { ...this.counts, lights: lights.length, zones: zones.length };
      this.signature = '';
      changed = true;
    }
    if (layers.colliders) {
      // A solid that an animation turns is drawn once, as its box stands (docs/224), not by its cells.
      const one = (entity: Entity) => { const turned = turnedOf(entity); return !turned || turned.cells[0] === entity; };
      const solids = world.bodies.filter(entity => entity.solid && one(entity));
      // Tiers change with the room only (a new room object): read once for it.
      if (this.tiersOf !== world.bodies) {
        this.tiersOf = world.bodies;
        this.tiers = collisionTiers(world.bodies.filter(one), world.room.entities).tiers;
      }
      const tiers = this.tiers;
      const colour = (entity: Entity) => TIER_COLOURS[tiers.get(entity.id) ?? 'one'];
      // Objects without collision are drawn too (grey), where the room puts them.
      const loose = world.room.entities.filter(entity => tiers.get(entity.id) === 'none');
      // A pushed block that pivoted is drawn turned, as the engine tests it (ADR 0151).
      // Walls, floors and ceilings keep their lines only: tinted, they would veil the rooms.
      const structural = new Set(world.room.entities.filter(entity => entity.structure).map(entity => entity.id));
      const boxes = [...solids, ...loose].map(entity => ({ at: world.position(entity) as Vec3, size: entity.size as Vec3, yaw: world.blockAngle(entity), corners: turnedOf(entity)?.corners, colour: colour(entity), alpha: entity.structure || structural.has(entity.id) ? 0 : FILL_ALPHA[tiers.get(entity.id) ?? 'one'] }));
      const signature = boxes.map(({ at, yaw, corners }) => corners ? Array.from(corners, value => value.toFixed(3)).join(',') : `${at.map(value => value.toFixed(3)).join(',')},${yaw.toFixed(3)}`).join('|');
      if (signature !== this.signature) {
        this.signature = signature;
        const positions: number[] = [];
        const colors: number[] = [];
        for (const { at, size, yaw, corners, colour } of boxes) {
          const edges = boxEdges(at, size, yaw, corners);
          positions.push(...edges);
          for (let vertex = 0; vertex < edges.length / 3; vertex++) colors.push(...colour);
        }
        this.set('colliders', positions, colors);
        const faces: number[] = [];
        const tints: number[] = [];
        for (const { at, size, yaw, corners, colour, alpha } of boxes) {
          if (!alpha) continue;
          const triangles = boxFaces(at, [size[0] + FILL_MARGIN, size[1] + FILL_MARGIN, size[2] + FILL_MARGIN], yaw, corners);
          faces.push(...triangles);
          for (let vertex = 0; vertex < triangles.length / 3; vertex++) tints.push(...colour, alpha);
        }
        this.fill.geometry.dispose();
        this.fill.geometry = new T.BufferGeometry();
        this.fill.geometry.setAttribute('position', new T.Float32BufferAttribute(faces, 3));
        this.fill.geometry.setAttribute('color', new T.Float32BufferAttribute(tints, 4));
        this.filled = tints.length / 4 / 36;
        this.counts = { ...this.counts, colliders: solids.length };
        changed = true;
      }
    }
    return changed;
  }

  dispose() {
    for (const lines of this.layers.values()) {
      lines.geometry.dispose();
      (lines.material as T.Material).dispose();
    }
    this.fill.geometry.dispose();
    (this.fill.material as T.Material).dispose();
    this.group.removeFromParent();
  }
}
