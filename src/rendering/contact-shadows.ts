import * as T from 'three';
import type { Entity } from '../content/room';
import { kitAssetFor } from '../content/asset-kit';
import { collisionBodies } from '../content/collision-bodies';
import { localSize, visualQuarterTurns } from '../content/room-edit';
import { unseenVolume } from '../content/unseen-volumes';
import { kitFootprint, type FootprintPart } from './kit/footprint';

/**
 * One contact shadow on a horizontal surface: the footprint of what stands there (centre, size,
 * corner radius, turn about the vertical), its darkness at the edge of the footprint (0..1) and
 * the width of the penumbra that fades around it.
 */
export interface ContactPatch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Footprint, penumbra not included (m). */
  readonly width: number;
  readonly depth: number;
  readonly opacity: number;
  /** Width of the penumbra around the footprint (m). */
  readonly margin: number;
  /** Corner radius of the footprint: half its smaller side for a round base (m). */
  readonly round: number;
  /** Turn about the vertical, radians (three.js convention, like Object3D.rotation.y). */
  readonly angle: number;
}

const LIFT = 0.004;
/** Larger slabs (floors, ceilings, platforms) never get a patch of their own. */
const MAX_AREA = 6;
/** Below this share of its box on the ground, a model stands on legs: its box shades lightly too. */
const LEGS_COVER = 0.6;
/** Never drawn where they stand in play, or drawn elsewhere (carried, printed, world-turned). */
const NO_PATCH = new Set(['decal', 'zone']);
/** Their visual turns freely in the world (aim): the box stands for the model. */
const AIMED = new Set(['projector', 'photo-projector']);

type Part = FootprintPart;

/** Parts of an entity that stand on the ground, from the centre of its box (before its free angle). */
function standingParts(entity: Entity, plain: boolean): { parts: readonly Part[]; cover: number } {
  const [w, h, d] = entity.size;
  const box = { parts: [{ x: 0, z: 0, width: w, depth: d, round: 0 }], cover: 1 };
  if (plain) return box;
  if (entity.colliders) {
    // Furniture R-01 drives under: the colliders that reach the ground are its legs.
    const parts = entity.colliders.filter(({ min }) => min[1] * h <= 0.02).map(({ min, max }) => ({
      x: ((min[0] + max[0]) / 2 - 0.5) * w, z: ((min[2] + max[2]) / 2 - 0.5) * d, width: (max[0] - min[0]) * w, depth: (max[2] - min[2]) * d, round: 0,
    }));
    return { parts, cover: parts.reduce((sum, part) => sum + part.width * part.depth, 0) / (w * d) };
  }
  const asset = kitAssetFor(entity);
  if (asset === 'block' || entity.surface || entity.importedModel || entity.tilt || AIMED.has(entity.mechanism?.type ?? '')) return box;
  const quarters = visualQuarterTurns(entity);
  const footprint = kitFootprint(asset, { size: quarters ? localSize(entity) : [w, h, d], color: entity.color, mechanism: entity.mechanism, slope: entity.slope });
  if (!footprint.parts.length) return box;
  if (!quarters) return footprint;
  // Same quarter turns as the visual (kit/scene.ts): +X goes towards −Z.
  return {
    cover: footprint.cover,
    parts: footprint.parts.map(part => {
      let { x, z, width, depth } = part;
      for (let q = 0; q < quarters; q++) [x, z, width, depth] = [z, -x, depth, width];
      return { x, z, width, depth, round: part.round };
    }),
  };
}

/**
 * Contact shadows: under each object, a shadow shaped like what it stands on (its base, each of
 * its legs, a round foot), dark at the edge of the footprint and fading over a few centimetres,
 * on the surface it rests on (floor, table top, shelf). Taller objects darken more and wider; a
 * model on legs also shades lightly under its box, and the base of the walls gets a band of
 * ambient occlusion. A prop turned by a free angle turns its shadow. Objects that hang in the air
 * (wall decor) get nothing. Pure geometry from the room data: tested without WebGL.
 */
export function contactPatches(entities: readonly Entity[], include: (entity: Entity) => boolean = () => true, towards?: TowardsLight): ContactPatch[] {
  return patchesOf(entities, include, false, towards).map(item => item.patch);
}

/** Unit vector from a point towards the closest lit lamp (undefined in the dark or under the sun's own shadows). */
export type TowardsLight = (position: readonly [number, number, number]) => { x: number; y: number; z: number } | undefined;

/** A piece of a duct's shell (floor-plan-ducts.ts), and what the ids of its duct begin with. */
const DUCT_SHELL = /^(plan-duct-.+-)(?:roof-)?\d+$/;

/** Below this height an object casts no stretched shadow: its patch under it is enough. */
const CAST_HEIGHT = 0.25;
/** A wall or a partition (thin, long and tall): its base band is enough, its cast would fall behind it. */
const wallLike = (w: number, h: number, d: number) => h >= 1.5 && Math.min(w, d) <= 0.3 && Math.max(w, d) >= 1.5;
/** Longest stretch of a cast shadow along the ground (m). */
const CAST_REACH = 0.9;

/**
 * Lot RENDU-2 (note 84 of greg): no extra shadow map; the contact shadow of a standing object also
 * stretches away from the closest lit lamp, like R-01's own, longer when the lamp is low. One more
 * quad in the same merged mesh: shaped by the footprint seen along the light (its width across,
 * its length along plus the reach), turned towards the light, lighter than the contact patch.
 */
export function castPatch(base: ContactPatch, height: number, light: { x: number; y: number; z: number }): ContactPatch | undefined {
  const horizontal = Math.hypot(light.x, light.z);
  if (height < CAST_HEIGHT || light.y <= 0.05 || horizontal < 0.08) return undefined;
  const reach = Math.min(CAST_REACH, height * horizontal / light.y);
  if (reach < 0.05) return undefined;
  const ux = -light.x / horizontal;
  const uz = -light.z / horizontal;
  // Half extents of the turned footprint along the cast (u) and across it (v = u turned a quarter).
  const cos = Math.cos(base.angle);
  const sin = Math.sin(base.angle);
  const hw = base.width / 2;
  const hd = base.depth / 2;
  // Footprint axes in the world: local +X = (cos, −sin), local +Z = (sin, cos) (three.js turn about Y).
  const along = Math.abs(ux * cos - uz * sin) * hw + Math.abs(ux * sin + uz * cos) * hd;
  const across = Math.abs(uz * cos + ux * sin) * hw + Math.abs(uz * sin - ux * cos) * hd;
  const length = along * 2 + reach;
  // The quad's local depth axis points along the cast: angle such that local +Z = (ux, uz).
  const angle = Math.atan2(ux, uz);
  const shift = reach / 2;
  return {
    x: base.x + ux * shift, y: base.y + LIFT / 2, z: base.z + uz * shift,
    width: across * 2 * 0.9, depth: length, opacity: base.opacity * 0.42,
    margin: Math.min(0.25, base.margin + reach * 0.25), round: Math.min(across, 0.12), angle,
  };
}

/** `plain`: every object counts as its whole box, unturned (what moves keeps one simple patch). */
function patchesOf(entities: readonly Entity[], include: (entity: Entity) => boolean, plain: boolean, towards?: TowardsLight): { id: string; patch: ContactPatch }[] {
  // Sorted into one-metre strips along X: a large level asks for what is under hundreds of parts.
  const strips = new Map<number, ReturnType<typeof collisionBodies>[number][]>();
  for (const body of collisionBodies(entities.filter(entity => entity.solid && entity.mechanism?.type !== 'decal'))) {
    const last = Math.floor(body.position[0] + body.size[0] / 2);
    for (let strip = Math.floor(body.position[0] - body.size[0] / 2); strip <= last; strip++) {
      const known = strips.get(strip);
      if (known) known.push(body);
      else strips.set(strip, [body]);
    }
  }
  /** Top of the highest solid body under (x, z) at or below `y` (the surface something rests on). */
  const support = (x: number, z: number, y: number, ignore: string) => {
    let best = -Infinity;
    // A duct does not stand on itself: its walls over its own raised floor darkened that whole floor,
    // and not the slope after it (greg 2026-12-28, « afficher un conduit simple »).
    const duct = DUCT_SHELL.exec(ignore)?.[1];
    for (const body of strips.get(Math.floor(x)) ?? []) {
      if (body.id === ignore || (duct && body.id.startsWith(duct))) continue;
      const [bx, by, bz] = body.position;
      const [w, h, d] = body.size;
      if (Math.abs(x - bx) > w / 2 || Math.abs(z - bz) > d / 2) continue;
      const top = by + h / 2;
      if (top <= y + 0.01 && top > best) best = top;
    }
    return best;
  };
  const patches: { id: string; patch: ContactPatch }[] = [];
  for (const entity of entities) {
    // A lintel spans its doorway between the walls: no shadow on the door under it (greg, RENDU-1b).
    if (NO_PATCH.has(entity.mechanism?.type ?? '') || unseenVolume(entity) || entity.structure === 'lintel' || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve' || !include(entity)) continue;
    const [w, h, d] = entity.size;
    if (w * d > MAX_AREA || h < 0.03 || Math.min(w, d) < 0.02) continue;
    const [x, y, z] = entity.position;
    const bottom = y - h / 2;
    // Hanging or floating: no contact, no patch (checked first: most wall decor stops here).
    const under = support(x, z, bottom, entity.id);
    const rests = Number.isFinite(under) && bottom - under <= 0.03;
    const { parts, cover } = standingParts(entity, plain);
    const angle = plain ? 0 : (entity.angle ?? 0) * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Taller objects hide more of the sky from the ground around them: darker, and further out.
    const darkness = Math.min(0.62, 0.3 + 0.32 * Math.min(1, h / 1.2));
    const margin = 0.04 + 0.16 * Math.min(1.2, h);
    const legs = cover < LEGS_COVER;
    // Light shade under the box of a model on legs (table top, tank on its feet).
    if (legs && rests) patches.push({ id: entity.id, patch: { x, y: under + LIFT, z, width: w, depth: d, opacity: 0.2, margin: Math.min(0.12, margin), round: 0, angle } });
    for (const part of parts) {
      const px = x + part.x * cos + part.z * sin;
      const pz = z - part.x * sin + part.z * cos;
      const below = parts.length === 1 && !part.x && !part.z ? under : support(px, pz, bottom, entity.id);
      if (!Number.isFinite(below) || bottom - below > 0.03) continue;
      // A thin leg keeps a narrow penumbra: a wide halo would read as a stain.
      const spread = legs ? Math.min(margin, 0.03 + 0.6 * Math.min(part.width, part.depth)) : margin;
      patches.push({ id: entity.id, patch: { x: px, y: below + LIFT, z: pz, width: part.width, depth: part.depth, opacity: legs ? Math.max(darkness, 0.5) : darkness, margin: spread, round: part.round, angle } });
    }
    // Stretched away from the closest lit lamp: the whole box of a solid block (legs: what is above them).
    const light = towards && rests && !legs && !entity.structure && !wallLike(w, h, d) ? towards([x, bottom + h / 2, z]) : undefined;
    const cast = light && castPatch({ x, y: under + LIFT, z, width: w, depth: d, opacity: darkness, margin, round: 0, angle }, h, light);
    if (cast) patches.push({ id: entity.id, patch: cast });
  }
  return patches;
}

/**
 * Objects that are not solid yet stand on something (a cone, a terminal, a button on its base):
 * they cast a real shadow like the solids around them (casts-shadow.ts, `markStanding`). Lamps are
 * left out (a housing would shadow its own bulb), and so is what hangs on a wall or a ceiling.
 */
export function standingDecor(entities: readonly Entity[]): Entity[] {
  const candidates = new Map(entities.filter(entity => !entity.solid && entity.mechanism?.type !== 'light').map(entity => [entity.id, entity]));
  const ids = new Set(patchesOf(entities, entity => candidates.get(entity.id) === entity, true).map(item => item.id));
  return [...candidates.values()].filter(entity => ids.has(entity.id));
}

/** Moving solids whose soft shadow follows them: pushed blocks, lifts, doors and slides. */
const MOVERS = new Set(['push-block', 'elevator', 'door', 'slider']);
/** Carried, printed or articulated: where they are is not where the room data puts them. */
const DISPLACED = new Set([...MOVERS, 'item', 'photo-clue', 'articulated']);

/**
 * True for an object that stays where the room puts it for the whole game: its contact shadow can
 * join the merged patches. Props, and the mechanisms that never leave their place (terminal,
 * switch, socket, floor lamp…); not what R-01 carries or pushes, nor what an animation moves.
 */
export function staysPut(entity: Entity) {
  return !entity.grippable && !entity.backstage && !entity.jacks && !DISPLACED.has(entity.mechanism?.type ?? '');
}

/** A moving object's patch at rest: footprint, darkness and the bottom it rests at. */
export interface ContactMover {
  readonly id: string;
  /** Footprint and penumbra, as in a ContactPatch. */
  readonly width: number;
  readonly depth: number;
  readonly margin: number;
  readonly opacity: number;
  /** Bottom of the object at rest and the top of what it stands on. */
  readonly rest: number;
  readonly support: number;
  /** Always resting on something (a pushed block, even after a fall): the patch sits under it. */
  readonly rests: boolean;
}

/** Moving objects that stand on something (floating ones have no contact shadow). */
export function contactMovers(entities: readonly Entity[]): ContactMover[] {
  const movers = new Map(entities.filter(entity => entity.solid && MOVERS.has(entity.mechanism?.type ?? '')).map(entity => [entity.id, entity]));
  // The whole box follows the object: a moving leaf or platform is a plain volume.
  return patchesOf(entities, entity => movers.get(entity.id) === entity, true).map(({ id, patch }) => {
    const entity = movers.get(id)!;
    return { id, width: patch.width, depth: patch.depth, margin: patch.margin, opacity: patch.opacity, rest: entity.position[1] - entity.size[1] / 2, support: patch.y - LIFT, rests: entity.mechanism?.type === 'push-block' };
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
export function robotCastShadow(light: { x: number; y: number; z: number }, scale = 1) {
  const horizontal = Math.hypot(light.x, light.z);
  if (light.y <= 0.05 || horizontal < 0.05) return undefined;
  const reach = Math.min(1.2, ROBOT_HEIGHT * scale * horizontal / light.y);
  const away = [-light.x / horizontal, -light.z / horizontal] as const;
  const length = 0.4 * scale + reach;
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
 * Darkness of a contact shadow, computed per pixel from the footprint it belongs to: full at the
 * edge of the footprint (a rounded rectangle), fading with the square of the distance over the
 * penumbra. A length and two clamps per pixel, no texture: the shadow keeps the same width all
 * around an object, however long or turned it is.
 */
const VERTEX = `
attribute vec2 local;
attribute vec4 shape;
attribute float shade;
varying vec2 vLocal;
varying vec4 vShape;
varying float vShade;
void main() {
  vLocal = local;
  vShape = shape;
  vShade = shade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
const FRAGMENT = `
uniform float opacity;
varying vec2 vLocal;
varying vec4 vShape;
varying float vShade;
void main() {
  // Signed distance to the footprint: half sizes (xy), corner radius (z), penumbra (w).
  vec2 q = abs( vLocal ) - ( vShape.xy - vShape.z );
  float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - vShape.z;
  float t = clamp( 1.0 - d / vShape.w, 0.0, 1.0 );
  gl_FragColor = vec4( 0.0, 0.0, 0.0, opacity * vShade * t * t );
}`;

function patchMaterial() {
  return new T.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { opacity: { value: 1 } },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/** One quad per patch (footprint and penumbra), turned like its object; `origin` is subtracted. */
export function patchGeometry(patches: readonly ContactPatch[], origin: readonly [number, number, number] = [0, 0, 0]) {
  const positions: number[] = [];
  const locals: number[] = [];
  const shapes: number[] = [];
  const shades: number[] = [];
  const indices: number[] = [];
  patches.forEach(({ x, y, z, width, depth, opacity, margin, round, angle }, index) => {
    const hw = width / 2;
    const hd = depth / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const lx = sx * (hw + margin);
      const lz = sz * (hd + margin);
      positions.push(x - origin[0] + lx * cos + lz * sin, y - origin[1], z - origin[2] - lx * sin + lz * cos);
      locals.push(lx, lz);
      shapes.push(hw, hd, Math.min(round, hw, hd), Math.max(1e-4, margin));
      shades.push(opacity);
    }
    const base = index * 4;
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('local', new T.Float32BufferAttribute(locals, 2));
  geometry.setAttribute('shape', new T.Float32BufferAttribute(shapes, 4));
  geometry.setAttribute('shade', new T.Float32BufferAttribute(shades, 1));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * All patches of a room in one mesh and one draw call, plus the robot's own patch that follows
 * it. Never casts or receives shadows, writes no depth, never hides a clue (it only darkens).
 */
export class ContactShadows {
  readonly group = new T.Group();
  private readonly material = patchMaterial();
  private statics: T.Mesh | undefined;
  private readonly robot: T.Mesh;
  /** Soft shadow cast by the robot away from the key light (no shadow map, follows every frame). */
  private readonly cast: T.Mesh;
  /** Patches of moving objects (blocks, lifts, doors), one small mesh each, moved every frame. */
  private movers: { mover: ContactMover; mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial> }[] = [];

  constructor() {
    users++;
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
    this.statics = new T.Mesh(patchGeometry(patches), this.material);
    this.statics.renderOrder = 1;
    this.statics.frustumCulled = false;
    this.group.add(this.statics);
  }

  /**
   * The robot's shadow: a patch under the chassis turned with it and, when a key light shines
   * (`light` points towards it), a softer patch stretched away from it, longer when the light
   * is low. Cheaper than refreshing a shadow map whenever the robot moves.
   * `scale`: R-01's size in the level. `lean`: on a leaning deck (docs/195), the shadow lies along it.
   */
  follow(position: readonly number[], heading: number, light?: { x: number; y: number; z: number }, scale = 1, lean?: T.Quaternion) {
    this.robot.scale.set(scale, 1, scale);
    this.robot.position.set(position[0]!, position[1]! + LIFT, position[2]!);
    this.robot.rotation.set(0, heading, 0);
    if (lean) this.robot.quaternion.multiply(lean);
    const shadow = light && !lean ? robotCastShadow(light, scale) : undefined;
    this.cast.visible = shadow !== undefined;
    if (!shadow) return;
    this.cast.position.set(position[0]! + shadow.offset[0], position[1]! + LIFT * 1.5, position[2]! + shadow.offset[1]);
    this.cast.rotation.y = shadow.angle;
    this.cast.scale.set(0.42 * scale, 1, shadow.length);
  }

  /** Moving objects of the room (room load, or an edit in the Studio). */
  setMovers(movers: readonly ContactMover[]) {
    for (const { mesh } of this.movers) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
    this.movers = movers.map(mover => {
      // Same program as the merged patches; its own darkness (it fades as the object rises).
      const mesh = new T.Mesh(patchGeometry([{ x: 0, y: 0, z: 0, width: mover.width, depth: mover.depth, opacity: 1, margin: mover.margin, round: 0, angle: 0 }]), patchMaterial());
      mesh.material.uniforms.opacity!.value = mover.opacity;
      mesh.renderOrder = 1;
      mesh.name = `contact:${mover.id}`;
      this.group.add(mesh);
      return { mover, mesh };
    });
  }

  /**
   * Places the moving patches under their objects (`bottom`: centre x, bottom y, centre z, and the
   * turn about the vertical of a pushed block that pivoted, ADR 0151); returns whether one changed.
   */
  moveMovers(bottom: (id: string) => readonly number[] | undefined) {
    let changed = false;
    for (const { mover, mesh } of this.movers) {
      const at = bottom(mover.id);
      if (!at) continue;
      const opacity = mover.rests ? mover.opacity : moverOpacity(mover.opacity, at[1]! - mover.rest);
      const y = (mover.rests ? at[1]! : mover.support) + LIFT;
      const yaw = at[3] ?? 0;
      if (mesh.position.x !== at[0] || mesh.position.y !== y || mesh.position.z !== at[2] || mesh.rotation.y !== yaw || mesh.material.uniforms.opacity!.value !== opacity) changed = true;
      mesh.position.set(at[0]!, y, at[2]!);
      mesh.rotation.y = yaw;
      mesh.material.uniforms.opacity!.value = opacity;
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
