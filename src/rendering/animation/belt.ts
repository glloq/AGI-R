import * as T from 'three';
import type { Entity } from '../../content/room';
import type { BeltDesign } from '../../content/conveyor-look';
import { BELT_PERIOD, BELT_PIXELS, BELT_ROW, ROLLER_RADIUS, beltPixels } from './belt-patterns';
import { bankAt, type BeltCurve } from '../../content/belt-curve';
import { beltJoins, type BeltEntity, type BeltJoin } from './belt-joins';
import { CURVE_SEGMENTS, CONVEYOR_RAIL, conveyorBed, conveyorTrim } from '../../content/conveyor-frame';

/**
 * Moving surface of a functional conveyor: one small geometry on top of the bed whose picture
 * scrolls by the distance the simulation says the belt has run. No geometry moves, no shadow map
 * is drawn again; one draw call per belt. The design (lot TAPIS-2) is the author's: chevrons,
 * ribs, steel slats, plastic links, lit arrows, or rollers (half cylinders whose picture goes
 * round them: they turn). On a bed of the kit the belt goes round a drum at both ends.
 */
type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;

/** Pictures by design and colour, shared by the belts of the page (each scrolls its own clone). */
const pictures = new Map<string, T.DataTexture>();
function picture(design: BeltDesign, tint: string | undefined) {
  const key = `${design}|${tint ?? ''}`;
  let map = pictures.get(key);
  if (!map) {
    // Colours tried one after the other in the Lab do not pile up.
    if (pictures.size > 32) pictures.clear();
    map = new T.DataTexture(beltPixels(design, tint), BELT_PIXELS, BELT_PIXELS, T.RGBAFormat);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    // Seen at a low angle by R-01: without it the marks melt a metre away.
    map.anisotropy = 4;
    pictures.set(key, map);
  }
  return map;
}

/** Segments of the belt round an end drum, of the visible half of a roller, and rollers at most. */
const WRAP = 4;
const ARC = 4;
const ROLLERS = 48;
const ROLLER_PITCH = 0.1;

/** A belt no other goes on from. */
const ALONE: BeltJoin = { shift: 0, on: [false, false] };

/** The surface laid along local +x, its top at y = 0; `way`: the marks point to +x (1) or −x (−1). */
export function beltGeometry(design: BeltDesign, length: number, across: number, way: 1 | -1, drum: number, proud: number, trim: readonly [number, number] = [0, 0], { shift, on }: BeltJoin = ALONE) {
  const along = length - trim[0] - trim[1];
  const middle = (trim[0] - trim[1]) / 2;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const period = BELT_PERIOD[design];
  const rows = BELT_ROW[design] ? Math.max(1, Math.round(across / BELT_ROW[design])) : 1;
  /** A strip across the belt through points [x, y, normal x, normal y, metres along the picture]. */
  const strip = (points: readonly (readonly [number, number, number, number, number])[]) => {
    points.forEach(([x, y, nx, ny, run], i) => {
      const first = position.length / 3;
      for (const side of [-0.5, 0.5]) {
        position.push(x + middle, y, side * across);
        normal.push(nx, ny, 0);
        uv.push((way * (run + middle) + shift) / period, (side + 0.5) * rows);
      }
      if (i) index.push(first - 2, first - 1, first, first, first - 1, first + 1);
    });
  };
  if (design === 'rollers') {
    const count = Math.max(1, Math.min(ROLLERS, Math.floor(along / ROLLER_PITCH)));
    const r = ROLLER_RADIUS;
    // How far down its side a roller is seen: nearly half round in a frame, its back on a plain block.
    const open = Math.acos(Math.max(0, (r - proud) / r));
    for (let i = 0; i < count; i++) {
      const centre = ((i + 0.5) / count - 0.5) * along;
      strip(Array.from({ length: ARC + 1 }, (_, k) => {
        const angle = (k / ARC * 2 - 1) * open;
        const [s, c] = [Math.sin(angle), Math.cos(angle)];
        return [centre + r * s, r * (c - 1), s, c, r * angle + i * 0.083] as const;
      }));
    }
  } else {
    const r = Math.min(drum, along / 4);
    // Another belt goes on at this end: flat up to it, no drum.
    const flat = (end: 1 | -1) => along / 2 - (on[end > 0 ? 1 : 0] ? 0 : r);
    const round = (end: 1 | -1) => Array.from({ length: r > 0 && !on[end > 0 ? 1 : 0] ? WRAP : 0 }, (_, k) => {
      const angle = (k + 1) / WRAP * Math.PI;
      const [s, c] = [Math.sin(angle), Math.cos(angle)];
      return [end * (flat(end) + r * s), r * (c - 1), end * s, c, end * (flat(end) + r * angle)] as const;
    });
    strip([...round(-1).reverse(), [-flat(-1), 0, 0, 1, -flat(-1)], [flat(1), 0, 0, 1, flat(1)], ...round(1)]);
    // The bed stops short of its drums (kit `conveyor`): closed underneath where there is none.
    if (r > 0) for (const end of [-1, 1] as const) if (on[end > 0 ? 1 : 0]) {
      const [a, b] = [end * along / 2, end * (along / 2 - r)];
      strip([[Math.max(a, b), -2 * r, 0, -1, a], [Math.min(a, b), -2 * r, 0, -1, b]]);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The surface of a belt that turns (docs/223), round its box's middle, the top of its inner edge at
 * y = 0: the picture bends round the centre and runs at the pace of the middle line. `way`: the
 * marks point from x to z round the centre (1) or back (−1).
 */
export function curvedBeltGeometry(design: BeltDesign, size: readonly [number, number, number], curve: BeltCurve, way: 1 | -1, rail: number, segments: number, proud: number, shift = 0) {
  const outer = size[0];
  const { inner, bank = 0 } = curve;
  const [cx, cz] = curve.centre;
  const middle = (inner + outer) / 2;
  const [r0, r1] = [inner > rail ? inner + rail : inner, outer - rail];
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const period = BELT_PERIOD[design];
  const rows = BELT_ROW[design] ? Math.max(1, Math.round((r1 - r0) / BELT_ROW[design])) : 1;
  // The middle of the belt has its own line of points: the picture bends without a seam.
  const across = design === 'rollers' ? [0, 1] : [0, 0.5, 1];
  const line = (t: number, run: number, y: number, tilt: number) => {
    for (const share of across) {
      const r = r0 + (r1 - r0) * share;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      position.push(cx * (outer / 2 - r * c), y + bankAt(inner, outer, bank, r, t), cz * (outer / 2 - r * s));
      // Leaning inwards by the bank, along the run by the roundness of a roller.
      const lean = bank * Math.sin(2 * t) / (outer - inner);
      const [nu, nw] = [-lean * c - tilt * s, -lean * s + tilt * c];
      const length = Math.hypot(nu, 1 - Math.abs(tilt), nw) || 1;
      normal.push(-cx * nu / length, (1 - Math.abs(tilt)) / length, -cz * nw / length);
      uv.push((way * run + shift) / period, share * rows);
    }
  };
  const join = (first: number) => {
    const n = across.length;
    for (let k = 0; k + 1 < n; k++) {
      const [a, b, c, d] = [first + k, first + k + 1, first + n + k, first + n + k + 1];
      // Seen from above whichever corner it turns about.
      if (cx * cz > 0) index.push(a, c, d, a, d, b);
      else index.push(a, b, d, a, d, c);
    }
  };
  if (design === 'rollers') {
    const count = Math.max(1, Math.min(ROLLERS, Math.floor(middle * Math.PI / 2 / ROLLER_PITCH)));
    const open = Math.acos(Math.max(0, (ROLLER_RADIUS - proud) / ROLLER_RADIUS));
    for (let i = 0; i < count; i++) for (let k = 0; k <= ARC; k++) {
      const angle = (k / ARC * 2 - 1) * open;
      if (k) join(position.length / 3 - across.length);
      line((i + 0.5) / count * Math.PI / 2 + ROLLER_RADIUS * Math.sin(angle) / middle, ROLLER_RADIUS * angle + i * 0.083, ROLLER_RADIUS * (Math.cos(angle) - 1), Math.sin(angle));
    }
  } else for (let i = 0; i <= segments; i++) {
    if (i) join(position.length / 3 - across.length);
    line(i / segments * Math.PI / 2, i / segments * Math.PI / 2 * middle, 0, 0);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

export class BeltVisual {
  readonly mesh: T.Mesh;
  readonly map: T.Texture;
  readonly material: T.MeshStandardMaterial;
  readonly period: number;
  /** The marks point where the belt carries at the speed the author set. */
  readonly way: 1 | -1;
  /** Belts of the same picture share a {@link BeltLot}. */
  readonly key: string;
  private shown = Number.NaN;
  /** Its surface, laid beside the others: made again only when they change. */
  private readonly lay: (join: BeltJoin) => T.BufferGeometry;
  private laid = ALONE;

  /** Height of the surface over the middle of the entity: its top, or over the nosing line of a slope. */
  private readonly lift: number;

  /** A `slope` (a belt up a flight of stairs or a ramp, ES-5) is laid along its rise. */
  constructor({ mechanism, size, slope, model, shape }: Pick<Entity, 'size' | 'slope' | 'model' | 'shape'> & { readonly mechanism: Conveyor }) {
    const { axis, look, tint, speed } = mechanism;
    const design = look ?? 'chevron';
    this.way = speed < 0 ? -1 : 1;
    this.period = BELT_PERIOD[design];
    this.key = `${design}|${tint ?? ''}`;
    this.map = picture(design, tint).clone();
    this.map.needsUpdate = true;
    const run = axis === 'x' ? size[0] : size[2];
    const tilted = slope !== undefined && slope[1] === axis;
    const along = tilted ? Math.hypot(run, size[1]) : run;
    const across = axis === 'x' ? size[2] : size[0];
    const bed = model === 'conveyor' ? conveyorBed(size[1] - (mechanism.curve?.bank ?? 0), mechanism.legs, tilted) : undefined;
    const lit = design === 'arrows';
    this.material = new T.MeshStandardMaterial({
      map: this.map, metalness: 0, roughness: design === 'slats' || design === 'rollers' ? 0.45 : design === 'links' ? 0.6 : 0.92,
      ...(lit ? { emissive: 0xffffff, emissiveMap: this.map, emissiveIntensity: 0.8 } : {}),
    });
    const { curve } = mechanism;
    if (curve) {
      const wide = size[0] - curve.inner;
      const rail = model === 'conveyor' ? CONVEYOR_RAIL(wide) : 0;
      this.lay = ({ shift }) => curvedBeltGeometry(design, size, curve, this.way, rail, mechanism.sides ? CURVE_SEGMENTS.dressed : CURVE_SEGMENTS.bare, bed ? ROLLER_RADIUS * 0.95 : 0.012, shift);
      this.mesh = new T.Mesh(this.lay(ALONE), this.material);
      this.lift = size[1] / 2 - (curve.bank ?? 0) + 0.004;
      this.mesh.receiveShadow = true;
      this.mesh.name = 'belt';
      return;
    }
    const inner = across - 2 * (model === 'conveyor' ? CONVEYOR_RAIL(across) : Math.min(0.05, 0.1 * across));
    const [low, high] = conveyorTrim(mechanism.sidesOpen, across);
    const stretch = along / run;
    this.lay = join => beltGeometry(design, along, inner, this.way, bed ? bed / 2 : 0, bed ? ROLLER_RADIUS * 0.95 : 0.012, [low * stretch, high * stretch], join);
    this.mesh = new T.Mesh(this.lay(ALONE), this.material);
    // Local +x on world +z for a belt that runs along z.
    if (axis === 'z') this.mesh.rotation.y = -Math.PI / 2;
    // Raised towards the way it rises (turned about the belt's width before its own turn).
    if (tilted) this.mesh.rotation.z = Math.atan2(size[1], run) * (slope[0] === '+' ? 1 : -1);
    const proud = design === 'rollers' && !bed ? 0.012 : 0.004;
    // Over the steps of a flight it passes their nosing; on a ramp it lies on it, between the heights of a duct's flat belts at both its ends (16 to 30 mm).
    this.lift = tilted ? (shape === 'stairs' ? 0.035 : bed ? proud : 0.024) : size[1] / 2 + proud;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'belt';
  }

  /** Goes on from the belts beside it; returns true when its surface changed. */
  join(join: BeltJoin = ALONE) {
    if (Math.abs(join.shift - this.laid.shift) < 1e-6 && join.on.every((on, end) => on === this.laid.on[end])) return false;
    this.laid = join;
    this.mesh.geometry.dispose();
    this.mesh.geometry = this.lay(join);
    return true;
  }

  /** Follows its conveyor; returns true when the picture changed (the belt ran). */
  update(position: { readonly x: number; readonly y: number; readonly z: number }, travel: number, visible: boolean) {
    this.mesh.visible = visible;
    this.mesh.position.set(position.x, position.y + this.lift, position.z);
    if (travel === this.shown) return false;
    this.shown = travel;
    // The picture moves with the belt: a mark at texture u sits at x = way × (u − offset) × period.
    this.map.offset.x = -((this.way * travel / this.period) % 1);
    return true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.map.dispose();
    this.material.dispose();
  }
}

/** Joins the belts of a scene to one another (belt-joins.ts); returns true when a surface changed. */
export function joinBelts(items: readonly { readonly entity: Entity; readonly belt?: BeltVisual }[]) {
  const belts = items.filter((item): item is { readonly entity: Entity & BeltEntity; readonly belt: BeltVisual } => item.belt !== undefined && item.entity.mechanism?.type === 'conveyor');
  const joins = beltJoins(belts.map(item => item.entity));
  return belts.reduce((changed, { entity, belt }) => belt.join(joins.get(entity.id)) || changed, false);
}

/**
 * The belts of one picture that never move from their place (lot USINE-1, docs/161): one mesh, one
 * draw call, however many they are. Each still runs at its own speed: its marks scroll by their
 * texture coordinates instead of the picture's offset, a few dozen numbers a belt.
 */
export class BeltLot {
  readonly mesh: T.Mesh;
  private readonly rest: Float32Array;
  private readonly corners: Uint16Array | Uint32Array;
  private readonly items: { readonly entity: Entity; readonly belt: BeltVisual; readonly vertices: readonly [number, number]; readonly corners: readonly [number, number]; shown: number; visible: boolean }[] = [];

  constructor(belts: readonly { readonly entity: Entity; readonly belt: BeltVisual }[]) {
    const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
    for (const { entity, belt } of belts) {
      const [x, y, z] = entity.position;
      belt.update({ x, y, z }, 0, true);
      belt.mesh.updateMatrix();
      const geometry = belt.mesh.geometry.applyMatrix4(belt.mesh.matrix);
      const first = position.length / 3, corner = index.length;
      position.push(...geometry.getAttribute('position').array);
      normal.push(...geometry.getAttribute('normal').array);
      uv.push(...geometry.getAttribute('uv').array);
      for (const at of geometry.index!.array) index.push(at + first);
      this.items.push({ entity, belt, vertices: [first, position.length / 3], corners: [corner, index.length], shown: 0, visible: true });
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(index);
    this.rest = new Float32Array(uv);
    this.corners = geometry.index!.array.slice() as Uint16Array;
    this.mesh = new T.Mesh(geometry, belts[0]!.belt.material);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'belt';
  }

  /** Follows its conveyors; returns true when the picture changed. */
  update(travel: (id: string) => number, visible: (entity: Entity) => boolean) {
    let moved = false;
    const uv = this.mesh.geometry.getAttribute('uv') as T.BufferAttribute;
    const index = this.mesh.geometry.index!;
    for (const item of this.items) {
      const { entity, belt, vertices, corners } = item;
      const seen = visible(entity);
      if (seen !== item.visible) {
        item.visible = seen;
        for (let k = corners[0]; k < corners[1]; k++) index.array[k] = seen ? this.corners[k]! : corners[0];
        index.needsUpdate = moved = true;
      }
      const run = travel(entity.id);
      if (!seen || run === item.shown) continue;
      item.shown = run;
      const offset = -((belt.way * run / belt.period) % 1);
      for (let k = vertices[0]; k < vertices[1]; k++) uv.array[k * 2] = this.rest[k * 2]! + offset;
      uv.needsUpdate = moved = true;
    }
    return moved;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    for (const { belt } of this.items) belt.dispose();
  }
}
