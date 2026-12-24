import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { PartShape } from '../../content/parts';
import { keptParticles } from '../../content/machine-particles';
import { beaconLamps, fittingsMesh } from './fittings';
import { Mesher, type RGB, type Vec3 } from './mesher';
import { black, darkSteel, hazard, shades, skin, type Builder } from './parts';
import { bake, PosedParts } from './posed';
import { hiddenTriangles } from './solids';
import type { KitRig, KitRigSpec, RigWork } from './rigs';

/*
 * What the machines of a production line share (lots 37 and 39 of the kit, docs/161, docs/172): how
 * one is described, the pieces of their shells, and what poses them in a level that runs.
 */

/** What a machine is drawn doing. */
export interface Pose {
  /** Share of the work on the piece it holds, −1 without one. */
  share: number;
  /** Seconds it has run: what turns, turns by this. */
  run: number;
  /** 0 stopped, 1 at work, in between while it starts or stops. */
  going: number;
  /** Metres gone and radians turned by a vehicle. */
  forward: number;
  turned: number;
  /** Heading, distance and height of the hand of an arm (its own frame, metres). */
  yaw: number;
  far: number;
  high: number;
  /** The number it shows. */
  value: number;
}
export const REST: Pose = { share: -1, run: 0, going: 0, forward: 0, turned: 0, yaw: 0, far: 0.7, high: 1.15, value: 0 };

export interface Model {
  readonly size: Vec3;
  /** Scaled whole (a robot), or stretched along each axis to its box (a machine). */
  readonly whole?: true;
  /** What moves it: the way it goes, the hand it brings to a piece, or its hatch alone; else its work. */
  readonly does?: 'travels' | 'reaches' | 'opens';
  /** Nothing of it is behind its points: they are on a small stand of their own. */
  readonly open?: true;
  /** The nearest its hand comes to its foot (m). */
  readonly nearest?: number;
  /** Its parts that fly out while it works: drops, steam, chips (content/machine-particles.ts). */
  readonly loose?: readonly number[];
  /** They fly out all around its middle: those added go between the others. */
  readonly around?: true;
  build(color: string, shape?: PartShape): Mesher[];
  pose(pose: Pose, out: readonly Matrix4[]): void;
}

export const X = new Vector3(1, 0, 0);
export const Y = new Vector3(0, 1, 0);
export const Z = new Vector3(0, 0, 1);
export const spot = new Vector3();
export const spin = new Quaternion();
export const grow = new Vector3();
/** `out` = a part whose joint is at (x, y, z), turned by `angle` about `axis`, `size` times as large. */
export const place = (out: Matrix4, x: number, y: number, z: number, axis = X, angle = 0, size = 1) => out.compose(spot.set(x, y, z), spin.setFromAxisAngle(axis, angle), grow.setScalar(size));
/** A part that is not seen: a dot. */
export const HIDDEN = 0.001;

/** A closed ring of a box with its four edges along x cut (`cut`). */
export function hood(m: Mesher, x0: number, x1: number, y0: number, y1: number, half: number, cut: number, color: RGB) {
  const ring = (x: number): Vec3[] => [[x, y0, half], [x, y1 - cut, half], [x, y1, half - cut], [x, y1, -half + cut], [x, y1 - cut, -half], [x, y0, -half]];
  m.loft(ring(x0), ring(x1), color);
}

/** Black and yellow blocks along x on the front and the back of a machine. */
export function warning(m: Mesher, x0: number, x1: number, y: number, height: number, half: number) {
  const count = Math.max(4, Math.round((x1 - x0) / 0.12));
  const wide = (x1 - x0) / count;
  for (const sign of [-1, 1] as const) for (let k = 0; k < count; k++) m.face([x0 + (k + 0.5) * wide, y, sign * (half + skin)], [wide, height, 0], 2, sign, k % 2 ? black : hazard);
}

/** The body all the tunnels share: two sides on the floor, a hood over the belt, dark mouths, a lamp column. */
export function tunnel(m: Mesher, [w, h, d]: Vec3, color: string) {
  const c = shades(color);
  const half = d / 2;
  const x = w / 2;
  for (const side of [-1, 1]) {
    m.box([0, 0.06, side * (half - 0.06)], [w, 0.12, 0.12], darkSteel);
    m.box([0, 0.5, side * (half - 0.05)], [w - 0.06, 0.76, 0.08], c.base);
  }
  hood(m, -x + 0.02, x - 0.02, 0.86, h - 0.08, half, 0.12, c.base);
  // The mouths: a proud frame, and a dark strip curtain that stops above the pieces.
  for (const side of [-1, 1] as const) {
    m.box([side * (x - 0.02), 0.89, 0], [0.04, 0.06, d - 0.06], darkSteel);
    for (let k = 0; k < 5; k++) m.box([side * (x - 0.05), 0.855, (k - 2) * 0.13], [0.012, 0.09, 0.11], black);
  }
  m.box([0, h - 0.06, 0], [w * 0.5, 0.06, d * 0.4], darkSteel);
  warning(m, -x + 0.05, x - 0.05, 0.16, 0.06, half - 0.01);
}

/** The window in the front of a machine, its frame, and what is seen of the inside. */
export function pane(m: Mesher, x: number, y: number, width: number, height: number, half: number, inside: RGB) {
  for (const sign of [-1, 1] as const) {
    m.box([x, y, sign * (half + 0.006)], [width + 0.06, height + 0.06, 0.02], darkSteel);
    m.face([x, y, sign * (half + 0.017 + skin)], [width, height, 0], 2, sign, inside);
  }
}

/** A roller along z with ribs that show it turning. */
export function brush(length: number, radius: number, dark: RGB, light: RGB) {
  const m = new Mesher();
  m.prism([0, 0, 0], 2, -length / 2, length / 2, radius * 0.55, 6, darkSteel);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.orientedBox([c * radius * 0.72, s * radius * 0.72, 0], [[c, s, 0], [-s, c, 0], [0, 0, 1]], [radius * 0.28, radius * 0.26, length / 2], k % 2 ? dark : light);
  }
  return m;
}

/** A puff, a drop: a small faceted ball. */
export function puff(radius: number, color: RGB) {
  const m = new Mesher();
  m.sphere([0, 0, 0], radius, 5, 3, () => color);
  return m;
}
/** 0 → 1 → 0 over [from, to]. */
export const bump = (t: number, from: number, to: number) => t <= from || t >= to ? 0 : Math.sin(Math.PI * (t - from) / (to - from));
export const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** Into the box of the object, standing on its base (the box is centred). */
export function fitTo({ size: [w, h, d], whole }: Model, size: Vec3) {
  const each = [size[0] / w, size[1] / h, size[2] / d] as const;
  const least = Math.min(...each);
  const scale: Vec3 = whole ? [least, least, least] : [...each];
  return { scale, matrix: new Matrix4().makeScale(...scale).setPosition(0, -size[1] / 2, 0) };
}

export const still = (model: Model): Builder => ({ body }, { size, color }) => {
  const parts = model.build(color);
  const frames = parts.map(() => new Matrix4());
  model.pose(REST, frames);
  const { matrix } = fitTo(model, size);
  // Drops, steam and dust are not there at rest.
  parts.forEach((part, index) => { if (frames[index]!.determinant() > 1e-6) bake(body, part, frames[index]!.premultiply(matrix)); });
};

/** Further than this in one picture (m), it did not travel: a reload, an edit, a restart. */
const JUMP = 0.5;
export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The parts from `first` on. */
export const group = (first: number, count: number) => Array.from({ length: count }, (_, k) => first + k);
/** How long before the others the particles added over the model's own are, and by which share of the work: they fall between them. */
const LEAD = { run: 0.17, share: 0.045 };
const BETWEEN = new Matrix4().makeRotationY(Math.PI / 4);

export class Machine implements KitRig {
  readonly geometry;
  private readonly body: PosedParts;
  private readonly frames: Matrix4[];
  private readonly fit;
  private readonly state: Pose = { ...REST };
  private readonly last = { position: new Vector3(), heading: 0, seconds: 0, seen: false, share: -1 };
  private readonly lamps;
  /** The one of its lamps that shines: at work, waiting, stopped; none before it runs. */
  private lit = -1;
  private readonly front = new Vector3();
  private readonly hand = new Vector3();
  /** The particles drawn, how large, and those added over the model's own, posed apart. */
  private readonly grain: number;
  private readonly loose: readonly number[];
  private readonly more: { readonly parts: readonly number[]; readonly frames: Matrix4[] } | undefined;

  constructor(private readonly model: Model, spec: KitRigSpec) {
    const parts = model.build(spec.color, spec.shape);
    // Faces shut inside another volume of the same part are never seen.
    for (const part of parts) part.remove(hiddenTriangles([{ group: 0, part: 'body', positions: part.positions, colors: part.colors, prims: part.prims }]));
    this.frames = parts.map(() => new Matrix4());
    this.fit = fitTo(model, spec.size);
    const loose = model.loose ?? [], amount = spec.particles?.amount ?? 1;
    this.grain = spec.particles?.size ?? 1;
    this.loose = keptParticles(loose.length, Math.min(1, amount)).map(k => loose[k]!);
    if (amount > 1) this.more = { parts: keptParticles(loose.length, amount - 1).map(k => loose[k]!), frames: parts.map(() => new Matrix4()) };
    this.pose(REST);
    // A particle taken off is not in the mesh at all.
    const drawn = parts.flatMap((_, k) => (loose.includes(k) && !this.loose.includes(k) ? [] : [k]));
    const extra = this.more?.parts ?? [];
    // Its options are one more part, already in the box of the object, that never moves.
    const options = spec.fittings?.length ? fittingsMesh(spec.fittings, spec.size, model.does === 'reaches', model.open) : undefined;
    const added = options ? [options] : [];
    // The lamps of its column shine in turn: a part each.
    this.lamps = beaconLamps(spec.fittings, spec.size).map(({ mesh, at }) => ({ mesh, at, frame: place(new Matrix4(), ...at, X, 0, HIDDEN) }));
    this.body = new PosedParts([...drawn.map(k => parts[k]!), ...extra.map(k => parts[k]!), ...added, ...this.lamps.map(lamp => lamp.mesh)], [...drawn.map(k => this.frames[k]!), ...extra.map(k => this.more!.frames[k]!), ...added.map(() => new Matrix4()), ...this.lamps.map(lamp => lamp.frame)], spec.size[1]);
    this.geometry = this.body.geometry;
    // An arm reaches far out of its foot.
    if (model.does === 'reaches') this.geometry.boundingSphere!.radius = 2 * spec.size[1];
  }

  update(object: Object3D, seconds: number, work?: RigWork) {
    const { state, last } = this;
    const passed = last.seen ? Math.max(0, Math.min(0.2, seconds - last.seconds)) : 0;
    last.seconds = seconds;
    let moved = !last.seen;
    if (this.model.does === 'travels') moved = this.travel(object) || moved;
    last.seen = true;
    if (work) {
      const aim = work.on ? 1 : 0;
      if (state.going !== aim) {
        state.going += (aim - state.going) * (passed > 0 ? 1 - Math.exp(-passed * 10) : 1);
        if (Math.abs(state.going - aim) < 0.01) state.going = aim;
        moved = true;
      }
      // The chute only opens and closes; the other machines turn while they work.
      if (state.going > 0 && passed > 0 && this.model.does !== 'opens') { state.run += passed * state.going; moved = true; }
      state.share = work.share ?? -1;
      if (state.share !== last.share) moved = true;
      last.share = state.share;
      if (work.value !== undefined && work.value !== state.value) { state.value = work.value; moved = true; }
      if (this.lamps.length) {
        // A piece done that finds no room to leave: it waits too. An arrival works as long as it runs.
        const lit = !work.on ? 2 : this.model.does === 'opens' || work.share !== undefined && work.share < 1 ? 0 : 1;
        if (lit !== this.lit) {
          this.lit = lit;
          this.lamps.forEach(({ frame, at }, k) => place(frame, ...at, X, 0, k === lit ? 1 : HIDDEN));
          moved = true;
        }
      }
      if (work.hand && this.model.does === 'reaches') moved = this.reach(object, work.hand, passed) || moved;
    }
    if (!moved) return false;
    this.body.settle();
    this.pose(state);
    this.body.draw();
    return true;
  }

  /** Every part where the model puts it, in the box of the object; its particles at their size. */
  private pose(state: Pose) {
    const { model, frames, grain, more } = this;
    const put = (to: readonly Matrix4[], loose: readonly number[]) => {
      if (grain !== 1) for (const k of loose) to[k]!.scale(grow.setScalar(grain));
      for (const frame of to) frame.premultiply(this.fit.matrix);
    };
    model.pose(state, frames);
    put(frames, this.loose);
    if (!more) return;
    model.pose({ ...state, run: state.run + LEAD.run, share: state.share < 0 ? state.share : Math.max(0, state.share - LEAD.share) }, more.frames);
    if (model.around) for (const k of more.parts) more.frames[k]!.premultiply(BETWEEN);
    put(more.frames, more.parts);
  }

  private travel(object: Object3D) {
    const { state, last } = this;
    this.front.set(0, 0, 1).applyQuaternion(object.quaternion);
    const heading = Math.atan2(this.front.x, this.front.z);
    const ahead = (object.position.x - last.position.x) * this.front.x + (object.position.z - last.position.z) * this.front.z;
    const turned = turnBetween(last.heading, heading);
    const still = !last.seen || object.position.distanceTo(last.position) > JUMP;
    last.position.copy(object.position);
    last.heading = heading;
    if (still || (Math.abs(ahead) < 1e-5 && Math.abs(turned) < 1e-4)) return false;
    state.forward += ahead / this.fit.scale[0];
    state.turned += turned;
    return true;
  }

  /** The hand in the frame of the foot; it keeps its heading while it is over it. */
  private reach(object: Object3D, hand: Readonly<Vec3>, passed: number) {
    const { state } = this;
    const [sx, sy] = this.fit.scale;
    this.hand.set(...(hand as Vec3)).sub(object.position).applyQuaternion(spin.copy(object.quaternion).invert());
    const radius = Math.hypot(this.hand.x, this.hand.z) / sx;
    const far = Math.max(this.model.nearest ?? 0.5, radius);
    const before = [state.yaw, state.far, state.high];
    const high = this.hand.y / sy + this.model.size[1] / 2;
    if (radius > 0.12) {
      // It turns at the speed of a machine, not of the eye.
      const turn = turnBetween(state.yaw, Math.atan2(this.hand.x, this.hand.z));
      state.yaw += passed > 0 ? Math.sign(turn) * Math.min(Math.abs(turn), passed * 5) : turn;
    }
    state.far = far;
    state.high = high;
    return before[0] !== state.yaw || before[1] !== far || before[2] !== high;
  }

  dispose() {
    this.geometry.dispose();
  }
}

export const rigOf = (model: Model) => (spec: KitRigSpec): KitRig => new Machine(model, spec);
