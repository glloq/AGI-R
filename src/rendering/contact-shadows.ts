import * as T from 'three';
import type { Entity } from '../content/room';
import { collisionBodies } from '../runtime/collision-bodies';

/** One soft shadow patch on a horizontal surface: centre, size and darkness (0..1). */
export interface ContactPatch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly opacity: number;
}

const LIFT = 0.004;
/** Larger slabs (floors, ceilings, platforms) never get a patch of their own. */
const MAX_AREA = 6;

/**
 * Contact shadows: a soft dark patch under each solid object, on the surface it rests on (floor,
 * table top, shelf). Taller objects darken more, a table darkens lightly under its top and more
 * under its legs, and the base of the walls gets a band of ambient occlusion. Objects that hang in
 * the air (wall decor) get nothing. Pure geometry from the room data: tested without WebGL.
 */
export function contactPatches(entities: readonly Entity[], include: (entity: Entity) => boolean = () => true): ContactPatch[] {
  const bodies = collisionBodies(entities.filter(entity => entity.solid && entity.mechanism?.type !== 'decal'));
  /** Top of the highest solid body under (x, z) at or below `y` (the surface something rests on). */
  const support = (x: number, z: number, y: number, ignore: string) => {
    let best = -Infinity;
    for (const body of bodies) {
      if (body.id === ignore) continue;
      const [bx, by, bz] = body.position;
      const [w, h, d] = body.size;
      if (Math.abs(x - bx) > w / 2 || Math.abs(z - bz) > d / 2) continue;
      const top = by + h / 2;
      if (top <= y + 0.01 && top > best) best = top;
    }
    return best;
  };
  const patches: ContactPatch[] = [];
  for (const entity of entities) {
    if (!entity.solid || entity.mechanism?.type === 'decal' || entity.shape === 'ramp' || entity.shape === 'stairs' || !include(entity)) continue;
    const [w, h, d] = entity.size;
    if (w * d > MAX_AREA || h < 0.03 || Math.min(w, d) < 0.02) continue;
    const [x, y, z] = entity.position;
    const bottom = y - h / 2;
    const under = support(x, z, bottom, entity.id);
    // Hanging or floating: no contact, no patch.
    if (!Number.isFinite(under) || bottom - under > 0.03) continue;
    const darkness = Math.min(0.55, 0.22 + 0.3 * Math.min(1, h / 1.2));
    // The penumbra spreads with the height of the object (ambient occlusion around its base).
    const margin = 0.06 + 0.16 * Math.min(1.2, h);
    if (entity.colliders) {
      // Furniture on legs: light shade under the top, darker spots under each leg.
      patches.push({ x, y: under + LIFT, z, width: w + 0.2, depth: d + 0.2, opacity: 0.2 });
      for (const body of collisionBodies([entity])) {
        if (body.position[1] - body.size[1] / 2 - bottom > 0.02) continue;
        patches.push({ x: body.position[0], y: under + LIFT, z: body.position[2], width: body.size[0] + 0.14, depth: body.size[2] + 0.14, opacity: 0.45 });
      }
      continue;
    }
    patches.push({ x, y: under + LIFT, z, width: w + 2 * margin, depth: d + 2 * margin, opacity: darkness });
  }
  return patches;
}

/** Moving solids whose soft shadow follows them: pushed blocks, lifts, doors and slides. */
const MOVERS = new Set(['push-block', 'elevator', 'door', 'slider']);

/** A moving object's patch at rest: footprint, darkness and the bottom it rests at. */
export interface ContactMover {
  readonly id: string;
  readonly width: number;
  readonly depth: number;
  readonly opacity: number;
  /** Bottom of the object at rest and the top of what it stands on. */
  readonly rest: number;
  readonly support: number;
  /** Always resting on something (a pushed block, even after a fall): the patch sits under it. */
  readonly rests: boolean;
}

/** Moving objects that stand on something (floating ones have no contact shadow). */
export function contactMovers(entities: readonly Entity[]): ContactMover[] {
  const patches = contactPatches(entities, entity => MOVERS.has(entity.mechanism?.type ?? ''));
  const movers = entities.filter(entity => entity.solid && MOVERS.has(entity.mechanism?.type ?? ''));
  return movers.flatMap(entity => {
    const patch = patches.find(item => Math.abs(item.x - entity.position[0]) < 1e-9 && Math.abs(item.z - entity.position[2]) < 1e-9);
    if (!patch) return [];
    return [{ id: entity.id, width: patch.width, depth: patch.depth, opacity: patch.opacity, rest: entity.position[1] - entity.size[1] / 2, support: patch.y - LIFT, rests: entity.mechanism?.type === 'push-block' }];
  });
}

/**
 * Darkness of a mover's patch when its bottom is `lift` metres above where it rests: a door that
 * rises or a lift that climbs leaves a fading shadow, gone 1.5 m up.
 */
export const moverOpacity = (opacity: number, lift: number) => opacity * Math.max(0, 1 - Math.max(0, lift) / 1.5);

/** Height of R-01 casting its soft shadow (head down, as a mean). */
const ROBOT_HEIGHT = 0.36;

/**
 * The robot's stretched shadow for a key light coming from `light` (unit vector towards the
 * light): horizontal offset of its centre, length along the ground and turn about Y. Undefined
 * when the light is overhead (the patch under the chassis is then enough).
 */
export function robotCastShadow(light: { x: number; y: number; z: number }) {
  const horizontal = Math.hypot(light.x, light.z);
  if (light.y <= 0.05 || horizontal < 0.05) return undefined;
  const reach = Math.min(1.2, ROBOT_HEIGHT * horizontal / light.y);
  const away = [-light.x / horizontal, -light.z / horizontal] as const;
  const length = 0.4 + reach;
  return { offset: [away[0] * reach / 2, away[1] * reach / 2] as [number, number], length, angle: Math.atan2(away[0], away[1]) };
}

let picture: T.Texture | undefined;
let users = 0;

/** Soft rounded square, opaque in the middle and fading to the edges (64², shared). */
function patchTexture() {
  if (picture) return picture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    const gradient = g.createRadialGradient(32, 32, 6, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.75)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
    // Square it a little: corners of a box shade too.
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.filter = 'blur(6px)';
    g.fillRect(14, 14, 36, 36);
  }
  picture = new T.CanvasTexture(canvas);
  return picture;
}

/**
 * All patches of a room in one mesh and one draw call, plus the robot's own patch that follows
 * it. Never casts or receives shadows, writes no depth, never hides a clue (it only darkens).
 */
export class ContactShadows {
  readonly group = new T.Group();
  private readonly material: T.MeshBasicMaterial;
  private statics: T.Mesh | undefined;
  private readonly robot: T.Mesh;
  /** Soft shadow cast by the robot away from the key light (no shadow map, follows every frame). */
  private readonly cast: T.Mesh;
  /** Patches of moving objects (blocks, lifts, doors), one small mesh each, moved every frame. */
  private movers: { mover: ContactMover; mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> }[] = [];

  constructor() {
    users++;
    this.material = new T.MeshBasicMaterial({
      map: patchTexture(), color: 0x000000, transparent: true, depthWrite: false, vertexColors: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.robot = new T.Mesh(new T.PlaneGeometry(0.64, 0.68).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
      map: patchTexture(), color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    this.robot.renderOrder = 1;
    this.cast = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
      map: patchTexture(), color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    this.cast.renderOrder = 1;
    this.cast.visible = false;
    this.group.add(this.robot, this.cast);
    this.group.name = 'contact-shadows';
  }

  /** Rebuilds the merged patches (room load, or an edit in the Studio). */
  setPatches(patches: readonly ContactPatch[]) {
    if (this.statics) {
      this.statics.geometry.dispose();
      this.statics.removeFromParent();
      this.statics = undefined;
    }
    if (!patches.length) return;
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    patches.forEach(({ x, y, z, width, depth, opacity }, index) => {
      const hw = width / 2;
      const hd = depth / 2;
      positions.push(x - hw, y, z - hd, x + hw, y, z - hd, x + hw, y, z + hd, x - hw, y, z + hd);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let k = 0; k < 4; k++) colors.push(1, 1, 1, opacity);
      const base = index * 4;
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    this.statics = new T.Mesh(geometry, this.material);
    this.statics.renderOrder = 1;
    this.statics.frustumCulled = false;
    this.group.add(this.statics);
  }

  /**
   * The robot's shadow: a patch under the chassis turned with it and, when a key light shines
   * (`light` points towards it), a softer patch stretched away from it, longer when the light
   * is low. Cheaper than refreshing a shadow map whenever the robot moves.
   */
  follow(position: readonly number[], heading: number, light?: { x: number; y: number; z: number }) {
    this.robot.position.set(position[0]!, position[1]! + LIFT, position[2]!);
    this.robot.rotation.y = heading;
    const shadow = light ? robotCastShadow(light) : undefined;
    this.cast.visible = shadow !== undefined;
    if (!shadow) return;
    this.cast.position.set(position[0]! + shadow.offset[0], position[1]! + LIFT * 1.5, position[2]! + shadow.offset[1]);
    this.cast.rotation.y = shadow.angle;
    this.cast.scale.set(0.42, 1, shadow.length);
  }

  /** Moving objects of the room (room load, or an edit in the Studio). */
  setMovers(movers: readonly ContactMover[]) {
    for (const { mesh } of this.movers) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
    this.movers = movers.map(mover => {
      const mesh = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
        map: patchTexture(), color: 0x000000, transparent: true, opacity: mover.opacity, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }));
      mesh.scale.set(mover.width, 1, mover.depth);
      mesh.renderOrder = 1;
      mesh.name = `contact:${mover.id}`;
      this.group.add(mesh);
      return { mover, mesh };
    });
  }

  /**
   * Places the moving patches under their objects (`bottom`: centre x, bottom y, centre z);
   * returns whether one changed.
   */
  moveMovers(bottom: (id: string) => readonly number[] | undefined) {
    let changed = false;
    for (const { mover, mesh } of this.movers) {
      const at = bottom(mover.id);
      if (!at) continue;
      const opacity = mover.rests ? mover.opacity : moverOpacity(mover.opacity, at[1]! - mover.rest);
      const y = (mover.rests ? at[1]! : mover.support) + LIFT;
      if (mesh.position.x !== at[0] || mesh.position.y !== y || mesh.position.z !== at[2] || mesh.material.opacity !== opacity) changed = true;
      mesh.position.set(at[0]!, y, at[2]!);
      mesh.material.opacity = opacity;
      mesh.visible = opacity > 0.01;
    }
    return changed;
  }

  get movingCount() {
    return this.movers.length;
  }

  get count() {
    return (this.statics?.geometry.index?.count ?? 0) / 6;
  }

  dispose() {
    this.setMovers([]);
    this.statics?.geometry.dispose();
    this.robot.geometry.dispose();
    (this.robot.material as T.Material).dispose();
    this.cast.geometry.dispose();
    (this.cast.material as T.Material).dispose();
    this.material.dispose();
    this.group.removeFromParent();
    if (--users === 0) {
      picture?.dispose();
      picture = undefined;
    }
  }
}
