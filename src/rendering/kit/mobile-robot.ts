import { Matrix4, Quaternion, Vector3 } from 'three';
import { rgb, type Mesher, type RGB, type Vec3 } from './mesher';
import { black, skin } from './parts';

/* What the mobile robots of the kit share (lot 34, docs/133): their motion, their shell and their visor. */

export const cyan = rgb('#4fd1e0');
export const rubber = rgb('#23282c');

/** What a robot is doing, read from the way it moved since the last picture. */
export interface Motion {
  /** Metres gone forward (negative: backing up) and radians turned, since the start. */
  forward: number;
  turned: number;
  /** 0 at rest, 1 under way, in between while it starts or stops. */
  going: number;
  /** 0 on the ground with its propellers still, 1 flying. */
  air: number;
  /** Forward speed (m/s), smoothed. */
  speed: number;
  seconds: number;
}
export const REST: Motion = { forward: 0, turned: 0, going: 0, air: 0, speed: 0, seconds: 0 };

export interface Model {
  /** Size it is modelled at (m): width, height, depth. */
  readonly size: Vec3;
  /** Its parts, each in the frame of its own joint. */
  build(color: string): Mesher[];
  /** Places each part, metres at the modelled size, the base at y = 0. */
  pose(motion: Motion, out: readonly Matrix4[]): void;
}

export const X = new Vector3(1, 0, 0);
export const Y = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const spot = new Vector3();
const spin = new Quaternion();
/** `out` = a part whose joint is at (x, y, z), turned by `angle` about `axis`. */
export const place = (out: Matrix4, x: number, y: number, z: number, axis = X, angle = 0) => out.compose(spot.set(x, y, z), spin.setFromAxisAngle(axis, angle), ONE);

/** A box with its four upright edges cut: `hw` × `hd` half sizes, corners cut by `cut`, shrunk at the top by `inset`. */
export function shell(m: Mesher, y0: number, y1: number, hw: number, hd: number, cut: number, color: RGB, inset = 0) {
  const ring = (y: number, less: number): Vec3[] => {
    const a = hw - less, b = hd - less, c = cut;
    return [[a - c, y, b], [a, y, b - c], [a, y, -b + c], [a - c, y, -b], [-a + c, y, -b], [-a, y, -b + c], [-a, y, b - c], [-a + c, y, b]];
  };
  m.loft(ring(y0, 0), ring(y1, inset), color);
}

/** The visor: a dark block standing out of the front, two cyan eyes on it. */
export function visor(m: Mesher, y: number, z0: number, z1: number, width: number, height: number, eye: number) {
  m.box([0, y, (z0 + z1) / 2], [width, height, z1 - z0], black);
  for (const side of [-1, 1]) m.face([side * width * 0.24, y, z1 + skin], [eye, eye * 0.62, 0], 2, 1, cyan);
}
