import { Matrix4, Vector3 } from 'three';
import type { Life } from '../../content/character-life';
import { COMPANION_GESTURES, type CompanionGesture } from '../../content/companion';
import { jointShare, jointTitle, jointValue, QUADRUPED_JOINTS, QUADRUPED_LEGS } from '../../content/kit-joints';
import type { PartKeys } from '../../content/animation/edit';
import { Mesher, type Vec3 } from './mesher';
import { alarm, black, darkSteel, shades, skin } from './parts';
import { cyan, place, REST, rubber, visor, type Model, type Motion } from './mobile-robot';
import { within } from './joint-drive';
import type { AskedGesture, KitRigSpec } from './rigs';

/*
 * The quadruped of the kit (lot 34, docs/133) and its joints (lot CHIEN-1, docs/201). Its feet stay
 * where they stand while its body moves; a leg an animation takes no longer looks for the ground.
 * Angles in degrees, as « Animer » shows them.
 */

const HIP: Vec3 = [0.115, 0.3, 0.15];
const THIGH = 0.165;
const SHIN = 0.165;
/** Middle of the trunk, what its body turns about; its neck; the foot of its aerial. */
const TRUNK = 0.335;
const NECK: Vec3 = [0, 0.385, 0.19];
const AERIAL: Vec3 = [0, 0.38, -0.2];
/** Height of a foot that stands: the middle of its pad. */
const SOLE = 0.011;
/** Length of a stride (m), half of it with the foot on the ground, and how high a foot lifts. */
const STRIDE = 0.3;
const LIFT = 0.05;
/** Its legs: side (−1: its own right) and end (1 front), in the order of `QUADRUPED_LEGS`. */
const LEGS = [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const;

const deg = 180 / Math.PI;
const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where the parts of its copy hang in Meshs (m, from the ground). */
export const QUADRUPED_AT = { trunk: TRUNK, neck: NECK, aerial: AERIAL, hips: LEGS.map(([side, end]): Vec3 => [side * HIP[0], HIP[1], end * HIP[2]]), thigh: THIGH } as const;

/** Its joints in the order of `QUADRUPED_JOINTS`: body, head, aerial, then thigh, knee and opening of each leg. */
const COUNT = QUADRUPED_JOINTS.length;
const HEAD = 5, ANTENNA = 8, LEG = 9, PER_LEG = 3;
const INDEX = new Map(QUADRUPED_JOINTS.map((joint, index) => [joint.id, index]));
/** In a mirror: the joint of its other side, and whether its angle is turned over. */
const MIRROR = QUADRUPED_JOINTS.map(({ id }) => INDEX.get(id.replace(/droite|gauche/, side => (side === 'droite' ? 'gauche' : 'droite')))!);
const TURNED = QUADRUPED_JOINTS.map(({ id, axis }) => axis !== 'x' && id !== 'corps-monte');

const trunk = new Matrix4(), turning = new Matrix4(), foot = new Vector3();
/** Where its trunk is: `out` = the frame of its body, whose own points are those of the still model. */
function bodyFrame(values: ArrayLike<number>, out: Matrix4) {
  out.makeTranslation(0, TRUNK + values[0]!, 0);
  out.multiply(turning.makeRotationY(values[3]! / deg)).multiply(turning.makeRotationX(-values[1]! / deg)).multiply(turning.makeRotationZ((values[2]! + values[4]!) / deg));
  return out.multiply(turning.makeTranslation(0, -TRUNK, 0));
}

/** The walk, its body where `out` already says: every leg reaches its foot. */
function stand({ forward, turned, going }: Motion, out: number[]) {
  const phase = (forward + 0.16 * turned) / STRIDE;
  bodyFrame(out, trunk).invert();
  LEGS.forEach(([side, end], leg) => {
    // Opposite corners step together (a trot): half a stride on the ground, half through the air.
    const own = ((phase + (side * end > 0 ? 0 : 0.5)) % 1 + 1) % 1;
    const ground = own < 0.5, swing = (own - 0.5) * 2;
    const dz = going * STRIDE / 4 * (ground ? 1 - 4 * own : -Math.cos(Math.PI * swing));
    const lift = ground ? 0 : going * LIFT * Math.sin(Math.PI * swing);
    foot.set(side * HIP[0], SOLE + lift, end * HIP[2] + dz).applyMatrix4(trunk);
    const x = foot.x - side * HIP[0], y = foot.y - HIP[1], z = foot.z - end * HIP[2];
    const down = Math.max(0.02, Math.hypot(x, y));
    const reach = Math.min(THIGH + SHIN - 1e-4, Math.hypot(down, z));
    const aim = Math.atan2(-z, down);
    // Both knees point back, as on a robot dog.
    const upper = aim + Math.acos((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach));
    const lower = aim - Math.acos((SHIN ** 2 + reach ** 2 - THIGH ** 2) / (2 * SHIN * reach));
    out[LEG + leg * PER_LEG] = upper * deg;
    out[LEG + leg * PER_LEG + 1] = (lower - upper) * deg;
    out[LEG + leg * PER_LEG + 2] = Math.atan2(x, -y) * deg;
  });
}
const walkBob = ({ forward, turned, going }: Motion) => going * 0.008 * Math.cos(4 * Math.PI * (forward + 0.16 * turned) / STRIDE);

/** The frames of its parts from its joints: body, thigh and shin of each leg, head, aerial. */
function placeParts(values: ArrayLike<number>, out: readonly Matrix4[]) {
  const body = bodyFrame(values, out[0]!);
  LEGS.forEach(([side, end], leg) => {
    const thigh = out[1 + leg * 2]!, shin = out[2 + leg * 2]!;
    thigh.makeTranslation(side * HIP[0], HIP[1], end * HIP[2]).premultiply(body);
    thigh.multiply(turning.makeRotationZ(values[LEG + leg * PER_LEG + 2]! / deg)).multiply(turning.makeRotationX(values[LEG + leg * PER_LEG]! / deg));
    place(shin, 0, -THIGH, 0, undefined, values[LEG + leg * PER_LEG + 1]! / deg).premultiply(thigh);
  });
  const head = out[9]!.makeTranslation(...NECK).premultiply(body);
  head.multiply(turning.makeRotationY(values[HEAD]! / deg)).multiply(turning.makeRotationX(-values[HEAD + 1]! / deg)).multiply(turning.makeRotationZ(values[HEAD + 2]! / deg));
  out[10]!.makeTranslation(...AERIAL).premultiply(body).multiply(turning.makeRotationZ(values[ANTENNA]! / deg));
}

export const quadruped: Model = {
  size: [0.56, 0.5, 0.56],
  build(color) {
    const c = shades(color);
    const body = new Mesher();
    // Eight-sided trunk along z, narrower at both ends.
    const ring = (z: number, hw: number, hh: number, y = TRUNK): Vec3[] => [[hw - 0.03, y + hh, z], [hw, y + hh - 0.03, z], [hw, y - hh + 0.03, z], [hw - 0.03, y - hh, z], [-hw + 0.03, y - hh, z], [-hw, y - hh + 0.03, z], [-hw, y + hh - 0.03, z], [-hw + 0.03, y + hh, z]];
    body.loft(ring(-0.19, 0.09, 0.062), ring(0.17, 0.09, 0.062), c.base);
    body.loft(ring(-0.225, 0.07, 0.048), ring(-0.19, 0.086, 0.058), darkSteel);
    body.loft(ring(0.17, 0.086, 0.058), ring(0.2, 0.06, 0.045), darkSteel);
    // Saddle with its line of light, neck.
    body.box([0, 0.401, -0.02], [0.1, 0.014, 0.26], darkSteel);
    body.face([0, 0.408 + skin, -0.02], [0.02, 0, 0.2], 1, 1, cyan);
    body.box([0, 0.36, 0.205], [0.05, 0.05, 0.04], black);
    const thigh = (side: number) => {
      const m = new Mesher();
      m.prism([0, 0, 0], 0, side * -0.022, side * 0.022, 0.036, 8, darkSteel);
      m.tube([side * 0.012, -0.01, 0], [side * 0.012, -THIGH, 0], 0.024, 6, c.base, 0.017);
      return m;
    };
    const shin = (side: number) => {
      const m = new Mesher();
      m.prism([side * 0.012, 0, 0], 0, side * -0.009, side * 0.033, 0.02, 6, black);
      m.tube([side * 0.012, -0.005, 0], [side * 0.012, -SHIN + 0.008, 0], 0.013, 5, darkSteel, 0.01);
      m.box([side * 0.012, -SHIN, 0], [0.03, 0.022, 0.034], rubber);
      return m;
    };
    // Its head and its two ears, about its neck; the aerial at the back, its tip red, about its foot.
    const head = new Mesher(), [, neck, front] = NECK;
    head.box([0, 0.395 - neck, 0.215 - front], [0.11, 0.09, 0.07], c.base);
    visor(head, 0.395 - neck, 0.24 - front, 0.268 - front, 0.1, 0.068, 0.028);
    for (const side of [-1, 1]) head.box([side * 0.042, 0.4525 - neck, 0.2 - front], [0.018, 0.025, 0.022], darkSteel);
    const aerial = new Mesher();
    aerial.tube([0, 0, 0], [0, 0.096, -0.05], 0.005, 5, black);
    aerial.box([0, 0.102, -0.052], [0.016, 0.016, 0.016], alarm);
    return [body, ...LEGS.flatMap(([side]) => [thigh(side), shin(side)]), head, aerial];
  },
  pose(motion, out) {
    const values = Array<number>(COUNT).fill(0);
    values[0] = walkBob(motion);
    stand(motion, values);
    placeParts(values, out);
  },
};

/* ---------- Its gestures ---------- */

/** Keys of one joint: time (s) and value; `undefined`: where the joint goes by itself (a foot on the ground). */
type Track = readonly (readonly [t: number, value: number | undefined])[];
interface Gesture { readonly tracks: Readonly<Record<string, Track>>; /** The instant it stays at when it is asked to last, or those it goes round between. */ readonly hold?: number | readonly [from: number, to: number] }
/** Goes to `value` in `rise`, stays until `fall`, and is back at `end`. */
const held = (value: number, rise: number, fall: number, end: number): Track => [[0, 0], [rise, value], [fall, value], [end, 0]];
/** From one value to the other at each `beat`, back to 0 at `end`. */
const swing = (values: readonly number[], beat: number, end: number): Track => [[0, 0], ...values.map((value, k) => [Math.round((k + 1) * beat * 100) / 100, value] as const), [end, 0]];
const SAT = { 'corps-monte': -0.075, 'corps-cabre': 32, 'tete-leve': -22 } as const;
const sat = (rise: number, fall: number, end: number) => Object.fromEntries(Object.entries(SAT).map(([id, value]) => [id, held(value, rise, fall, end)]));

const legsOf = (legs: readonly string[], thigh: Track, knee: Track) => Object.fromEntries(legs.flatMap(id => [[`cuisse-${id}`, thigh], [`patte-${id}`, knee]]));
/** On its side, its legs run in the air. */
const LAID: Readonly<Record<'thighs' | 'others' | 'knees' | 'open', Track>> = {
  thighs: [[0, undefined], [0.08, undefined], [0.24, 60], [0.46, 20], [0.9, 10], [1.2, 60], [1.5, 10], [1.9, 60], [2.15, undefined], [2.7, undefined]],
  others: [[0, undefined], [0.08, undefined], [0.24, 60], [0.46, 40], [0.9, 60], [1.2, 10], [1.5, 60], [1.9, 60], [2.15, undefined], [2.7, undefined]],
  knees: [[0, undefined], [0.08, undefined], [0.24, -110], [0.46, -60], [0.9, -50], [1.2, -75], [1.5, -50], [1.9, -110], [2.15, undefined], [2.7, undefined]],
  open: [[0, undefined], [0.08, undefined], [0.24, 0], [0.46, 12], [1.5, 12], [1.9, 0], [2.15, undefined], [2.7, undefined]],
};

const GESTURES: Readonly<Record<CompanionGesture, Gesture>> = {
  sit: { hold: 2, tracks: { ...sat(0.7, 3.3, 4), antenne: [[0, 0], [1, 0], [1.25, 25], [1.5, -25], [1.75, 25], [2, 0], [4, 0]] } },
  lie: { hold: 2.5, tracks: { 'corps-monte': held(-0.2, 1, 4, 5), 'tete-leve': held(8, 1, 4, 5), 'tete-tourne': [[0, 0], [1.2, 0], [1.8, 30], [2.5, 30], [3.3, -20], [4, 0], [5, 0]] } },
  sleep: { tracks: { 'corps-monte': [[0, -0.2], [3, -0.188], [6, -0.2]], 'tete-leve': [[0, -28], [3, -24], [6, -28]], 'tete-tourne': [[0, 28]], 'tete-penche': [[0, 12]], antenne: [[0, 30]] } },
  paw: { hold: 1.5, tracks: {
    ...sat(0.6, 2.4, 3), 'corps-penche': held(5, 0.7, 2.3, 3), 'tete-penche': held(14, 0.8, 2.2, 3),
    'cuisse-avant-droite': [[0, undefined], [0.6, undefined], [1, -78], [1.3, -62], [1.6, -78], [1.9, -62], [2.3, undefined], [3, undefined]],
    'patte-avant-droite': [[0, undefined], [0.6, undefined], [1, -30], [1.3, -52], [1.6, -30], [1.9, -52], [2.3, undefined], [3, undefined]],
  } },
  stretch: { hold: 1.5, tracks: { 'corps-monte': held(-0.085, 0.8, 2.2, 3), 'corps-cabre': held(-24, 0.8, 2.2, 3), 'tete-leve': held(34, 0.9, 2.2, 3), antenne: [[0, 0], [0.9, 0], [1.1, 30], [1.35, -30], [1.6, 30], [1.85, -30], [2.2, 0], [3, 0]] } },
  hop: { tracks: {
    'corps-monte': [[0, 0], [0.25, -0.09], [0.5, 0.17], [0.75, -0.08], [1, 0.2], [1.3, -0.07], [1.8, 0]],
    'corps-cabre': [[0, 0], [0.25, -4], [0.5, 12], [0.75, -4], [1, 14], [1.3, -4], [1.8, 0]],
    'tete-leve': [[0, 0], [0.5, 15], [1.3, 5], [1.8, 0]], antenne: swing([30, -30, 30, -30, 30], 0.28, 1.8),
  } },
  dance: { tracks: {
    'corps-monte': [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => [k * 0.4, k % 2 ? -0.07 : 0] as const),
    'corps-tourne': [[0, 0], [0.4, 18], [1.2, 18], [2, -18], [2.8, -18], [3.2, 0]], 'corps-penche': [[0, 0], [0.4, 10], [0.8, -10], [1.2, 10], [1.6, 0], [2, -10], [2.4, 10], [2.8, -10], [3.2, 0]],
    'tete-penche': [[0, 0], [0.4, -20], [0.8, 20], [1.2, -20], [1.6, 0], [2, 20], [2.4, -20], [2.8, 20], [3.2, 0]], antenne: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => [k * 0.4, k % 8 ? (k % 2 ? 35 : -35) : 0] as const),
  } },
  sniff: { hold: 1.5, tracks: { 'corps-monte': held(-0.06, 0.6, 2.4, 3), 'corps-cabre': held(-17, 0.6, 2.4, 3), 'tete-leve': [[0, 0], [0.6, -34], [0.9, -26], [1.2, -34], [1.5, -26], [1.8, -34], [2.4, -30], [3, 0]], 'tete-tourne': [[0, 0], [0.7, 0], [1.2, 28], [1.9, -28], [2.4, 0], [3, 0]] } },
  stagger: { tracks: {
    'corps-bascule': [[0, 0], [0.16, 19], [0.42, -13], [0.7, 8], [0.98, -4], [1.3, 0]], 'corps-monte': [[0, 0], [0.16, -0.03], [0.42, -0.05], [0.8, -0.03], [1.3, 0]], 'corps-tourne': [[0, 0], [0.2, -8], [0.5, 6], [1.3, 0]],
    'tete-penche': [[0, 0], [0.16, -24], [0.42, 20], [0.7, -12], [1.3, 0]], 'tete-leve': [[0, 0], [0.2, 16], [1.3, 0]], antenne: swing([-40, 38, -30, 22, -12], 0.2, 1.3),
    ...legsOf(['avant-gauche'], [[0, undefined], [0.06, undefined], [0.2, 62], [0.4, undefined], [1.3, undefined]], [[0, undefined], [0.06, undefined], [0.2, -95], [0.4, undefined], [1.3, undefined]]),
    'ecart-avant-gauche': [[0, undefined], [1.3, undefined]],
  } },
  fall: { hold: [0.9, 1.5], tracks: {
    'corps-bascule': [[0, 0], [0.16, 16], [0.46, 88], [0.58, 79], [0.7, 86], [1.5, 86], [1.95, 34], [2.2, -9], [2.42, 5], [2.7, 0]],
    'corps-monte': [[0, 0], [0.16, 0.01], [0.3, -0.06], [0.46, -0.18], [0.58, -0.17], [0.7, -0.18], [1.5, -0.18], [1.72, -0.07], [1.95, -0.03], [2.3, -0.03], [2.7, 0]],
    'tete-penche': [[0, 0], [0.2, -24], [0.5, 12], [0.9, 0], [1.5, 0], [2, -20], [2.7, 0]], 'tete-leve': [[0, 0], [0.2, 14], [0.9, 4], [1.2, 16], [1.5, 4], [2.7, 0]],
    antenne: [[0, 0], [0.2, -40], [0.46, 40], [0.7, -20], [0.9, 0], [1.05, 22], [1.35, -22], [1.5, 0], [2.7, 0]],
    ...legsOf(['avant-droite', 'arriere-gauche'], LAID.thighs, LAID.knees), ...legsOf(['avant-gauche', 'arriere-droite'], LAID.others, LAID.knees),
    ...Object.fromEntries(QUADRUPED_LEGS.map(([id]) => [`ecart-${id}`, LAID.open])),
  } },
  shake: { tracks: { 'corps-penche': swing([13, -13, 13, -13, 11, -11, 6], 0.18, 1.6), 'corps-tourne': swing([-6, 6, -6, 6, -5, 5, -3], 0.18, 1.6), 'tete-penche': swing([-26, 26, -26, 26, -22, 22, -10], 0.18, 1.6), antenne: swing([40, -40, 40, -40, 34, -34, 15], 0.18, 1.6) } },
  nod: { tracks: { 'tete-leve': [[0, 0], [0.25, -24], [0.5, 10], [0.8, -22], [1.4, 0]] } },
  refuse: { tracks: { 'tete-tourne': [[0, 0], [0.2, 32], [0.5, -32], [0.8, 28], [1.1, -16], [1.4, 0]] } },
  search: { tracks: { 'tete-tourne': [[0, 0], [0.6, 68], [1.3, 68], [2.1, -68], [2.9, -68], [3.6, 0]], 'tete-leve': [[0, 0], [0.6, 14], [1.3, -8], [2.1, 14], [2.9, -8], [3.6, 0]] } },
  wag: { tracks: { antenne: swing([40, -40, 40, -40, 40, -40], 0.2, 1.6), 'tete-penche': held(10, 0.3, 1.2, 1.6) } },
};

/** The value of a track at `t`, softly from key to key; `own`: that of the joint left to itself. */
function valueAt(track: Track, t: number, own: number) {
  let k = 0;
  while (k < track.length - 1 && track[k + 1]![0] <= t) k++;
  const [start, from = own] = track[k]!, next = track[k + 1];
  if (!next || t <= start) return from;
  return mix(from, next[1] ?? own, smooth((t - start) / (next[0] - start)));
}

/** The instant of a gesture shown after `seconds`, when it is asked to last `lasts`. */
export function gestureTime(id: CompanionGesture, seconds: number, lasts: number) {
  const { seconds: once } = COMPANION_GESTURES[id], { hold } = GESTURES[id];
  if (hold === undefined || lasts <= once) return seconds % once;
  const more = lasts - once;
  if (typeof hold !== 'number') {
    // Goes round between its two instants, a whole number of times, then ends in time.
    const [from, to] = hold;
    if (seconds <= from) return seconds;
    if (seconds >= from + more) return seconds - more;
    return from + (seconds - from) / more * Math.max(1, Math.round(more / (to - from))) % 1 * (to - from);
  }
  // Stays in its pose, then gets up in time.
  return Math.min(seconds, Math.max(hold, seconds - more));
}

/** How long it takes from one pose to the next (s). */
const PASS = 0.4;
/** Where the eyes of R-01 are over its tracks (m). */
const EYES = 0.3;

/** The joints of one quadruped: its walk, what it is asked, what an animation holds. */
export class QuadrupedBody {
  /** What is drawn. */
  private values = Array<number>(COUNT).fill(0);
  private next = Array<number>(COUNT).fill(0);
  private readonly driven = new Map<number, number>();
  private pass: { readonly from: number[]; at: number } | undefined;
  private doing = '';
  /** How much of its look is on R-01, and where it looks (°). */
  private watching = 0;
  private readonly look = [0, 0];
  /** How high its breath lifts it now (m). */
  private air = 0;

  /** `has`: the joints a copy made in Meshs still has; its feet stay on the ground without the others. */
  constructor(private readonly has?: ReadonlySet<string>, private readonly limits: () => KitRigSpec['limits'] = () => undefined) { this.solve(REST, undefined, 0, this.values); }

  /** An animation puts a joint at a share of its travel, or leaves it. */
  drive(id: string, share?: number) {
    const index = INDEX.get(id);
    if (index === undefined) return;
    if (share === undefined) this.driven.delete(index);
    else this.driven.set(index, jointValue(QUADRUPED_JOINTS[index]!, share));
  }
  /** Where a joint is drawn, in its own unit. */
  value(id: string) { return this.values[INDEX.get(id)!]!; }

  private solve(motion: Motion, gesture: CompanionGesture | undefined, t: number, out: number[], side: 1 | -1 = 1) {
    out.fill(0);
    out[0] = walkBob(motion) + this.air * (1 - motion.going);
    out[HEAD] = this.watching * this.look[0]!;
    out[HEAD + 1] = this.watching * this.look[1]!;
    const tracks = gesture ? Object.entries(GESTURES[gesture].tracks) : [];
    // Thrown to its other side, what an animation asks is turned over too: its author made one side.
    const driven = side < 0 ? new Map([...this.driven].map(([k, value]) => [MIRROR[k]!, TURNED[k] ? -value : value])) : this.driven;
    const lay = (legs: boolean) => {
      for (const [id, track] of tracks) {
        const known = INDEX.get(id)!, index = side < 0 ? MIRROR[known]! : known, sign = side < 0 && TURNED[known] ? -1 : 1;
        if (index >= LEG === legs) out[index] = sign * valueAt(track, t, sign * out[index]!);
      }
      for (const [index, value] of driven) if (index >= LEG === legs) {
        out[index] = value;
        // A leg an animation takes hangs straight from its hip, unless it opens it too.
        if (!legs) continue;
        const open = index - (index - LEG) % PER_LEG + 2;
        if (!driven.has(open)) out[open] = 0;
      }
    };
    lay(false);
    if (this.has) for (let k = 0; k < HEAD; k++) if (!this.has.has(QUADRUPED_JOINTS[k]!.id)) out[k] = 0;
    stand(motion, out);
    lay(true);
    // Whatever moves it, a joint stays within the travel its author gave it (docs/238).
    const limits = this.limits();
    for (const id in limits) { const k = INDEX.get(id); if (k !== undefined) out[k] = within(limits, id, out[k]!); }
  }

  /**
   * One instant; true when it has to be drawn again. `passed`: seconds since the last one (0 while a
   * clip is scrubbed: the pose follows at once); `robot`: where R-01 is when its head follows it.
   */
  update(motion: Motion, passed: number, robot: Vector3 | undefined, asked: AskedGesture | undefined, life?: Life) {
    const ease = passed > 0 ? 1 - Math.exp(-passed * 6 * (life?.turn ?? 1)) : 1, reach = life?.reach ?? 80;
    this.air = life?.breath ? Math.sin(motion.seconds * 2 * Math.PI / 3) * 0.006 * life.breath : 0;
    this.watching += ((robot ? 1 : 0) - this.watching) * ease;
    if (this.watching < 0.005) this.watching = 0;
    if (robot) {
      const away = Math.hypot(robot.x, robot.z - NECK[2]);
      const yaw = clamp(Math.atan2(robot.x, robot.z - NECK[2]) * deg, -reach, reach), pitch = clamp(Math.atan2(robot.y + EYES - NECK[1], Math.max(0.2, away)) * deg, -40, 40);
      this.look[0]! += (yaw - this.look[0]!) * ease;
      this.look[1]! += (pitch - this.look[1]!) * ease;
    }
    const doing = `${asked?.id ?? ''}/${[...this.driven.keys()].sort((a, b) => a - b).join()}`;
    if (doing !== this.doing) {
      this.pass = passed > 0 ? { from: this.values.slice(), at: 0 } : undefined;
      this.doing = doing;
    }
    this.solve(motion, asked?.id, asked ? gestureTime(asked.id, asked.seconds, asked.lasts) : 0, this.next, asked?.side);
    if (this.pass) {
      this.pass.at += passed;
      const share = passed > 0 ? this.pass.at / PASS : 1;
      if (share >= 1) this.pass = undefined;
      else for (let k = 0; k < this.next.length; k++) this.next[k] = mix(this.pass.from[k]!, this.next[k]!, smooth(share));
    }
    // A hundredth of a degree, a tenth of a millimetre.
    const changed = this.next.some((value, k) => Math.abs(value - this.values[k]!) > (k ? 0.01 : 1e-4));
    if (changed) [this.values, this.next] = [this.next, this.values];
    return changed;
  }

  place(out: readonly Matrix4[]) { placeParts(this.values, out); }

  /** Its joints at an instant of a gesture, standing still. */
  at(gesture: CompanionGesture, t: number) {
    this.solve(REST, gesture, t, this.next);
    return this.next.slice();
  }
  /** Its joints `share` of the way through a stride. */
  stride(share: number) {
    this.solve({ ...REST, forward: share * STRIDE, going: 1 }, undefined, 0, this.next);
    return this.next.slice();
  }
}

/** The time between two looks at a leg (s), and how far a key of it may be left out (°). */
const SAMPLE = 0.05, LOOSE = 2;
/**
 * A gesture as keys of its joints: what « Animer » lays on the timeline for the author to change.
 * A leg that leaves the ground is followed closely until it does. `whole`: every joint has its keys,
 * its feet on the ground too, and its walk is a gesture like another (Meshs, where nothing else moves it).
 */
export function quadrupedGestureKeys(gesture: CompanionGesture | 'walk', whole = false): PartKeys[] {
  const walk = gesture === 'walk', seconds = walk ? 0.5 : COMPANION_GESTURES[gesture].seconds, body = new QuadrupedBody();
  const tracks: Gesture['tracks'] = walk ? {} : GESTURES[gesture].tracks;
  const count = Math.round(seconds / (walk ? SAMPLE / 2 : SAMPLE)), poses: number[][] = [];
  const pose = (k: number) => poses[k] ??= walk ? body.stride(k / count) : body.at(gesture, Math.min(seconds - 1e-4, k * seconds / count));
  return (whole ? QUADRUPED_JOINTS.map(({ id }) => id) : Object.keys(tracks)).map((part): PartKeys => {
    const track = tracks[part], index = INDEX.get(part)!, joint = QUADRUPED_JOINTS[index]!, title = jointTitle(joint);
    const share = (value: number) => Math.round(jointShare(joint, value) * 1000) / 1000;
    if (!whole && track!.every(([, value]) => value !== undefined)) return { part, title, ease: 'smoothstep', keys: track!.map(([t, value]) => [t, share(value!)] as const) };
    const values = Array.from({ length: count + 1 }, (_, k) => pose(k)[index]!), loose = joint.unit === 'm' ? 0.002 : LOOSE;
    const kept = new Set([0, count]);
    const cut = (a: number, b: number) => {
      let worst = loose, at = 0;
      for (let k = a + 1; k < b; k++) {
        const off = Math.abs(values[k]! - mix(values[a]!, values[b]!, (k - a) / (b - a)));
        if (off > worst) { worst = off; at = k; }
      }
      if (at) { kept.add(at); cut(a, at); cut(at, b); }
    };
    cut(0, count);
    return { part, title, keys: [...kept].sort((a, b) => a - b).map(k => [Math.round(k * seconds / count * 1000) / 1000, share(values[k]!)] as const) };
  });
}
