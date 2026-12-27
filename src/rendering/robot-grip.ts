/**
 * RIG-11 (greg 2026-12-21): R-01 takes and puts down what it carries with its arms. Pure helpers,
 * no Three.js scene: the arm's reach (a small search over its joints) and the gesture's timeline.
 * The model (robot-beta.ts) gives the hand's place for a pose; the view draws the object there.
 */
import type { HandGesture } from '../content/hand-traits';
import type { ArmJoint, ArmPose } from './robot-beta';

type Limits = Partial<Record<ArmJoint, readonly [number, number]>>;
type Point = readonly [number, number, number];

/** How long each step of the gesture lasts (s): reach, shut or open the hand, back. */
export const GRIP_SECONDS = { reach: 0.35, hand: 0.15, back: 0.35 } as const;
/**
 * The cost of a ram's travel against the hand's miss (m² per metre of ram): the arm stretches a
 * ram only when it brings the hand ~2 cm nearer, the shoulder's ram before the forearm's (greg:
 * the two rams by the distance).
 */
const RAM_COST = { reach: 0.002, ram: 0.004 } as const;
/** RIG-13: what a degree of the shoulder's hinge costs (m²): it opens only to aim ~1 cm better. */
const HINGE_COST = 2e-6;
/** The widest thing one hand takes with its fingers spread all the way (m). */
const HAND_SPAN = 0.08;

/**
 * The arm's pose that brings its hand nearest `target` (in the hull's frame), within `limits`:
 * a coarse grid over the plate, the elbow and the two rams, then halving steps around the best.
 * With a range for the shoulder (RIG-13), the hinge turns too, to aim at a thing beside the arm.
 * `tip` places the hand for a pose (the model's own joints). `fixed` keeps the other joints.
 * `start` (MAINS-6): a pose already near, refined without the grid.
 */
export function reachPose(tip: (pose: ArmPose) => Point, target: Point, limits: Limits, fixed: ArmPose, start?: ArmPose): { pose: ArmPose; miss: number } {
  const range = (joint: ArmJoint) => limits[joint] ?? [0, 0];
  const cost = (pose: ArmPose) => {
    const at = tip({ ...fixed, ...pose });
    const miss = Math.hypot(at[0] - target[0], at[1] - target[1], at[2] - target[2]);
    const opened = pose.shoulder === undefined ? 0 : Math.abs(pose.shoulder - (fixed.shoulder ?? 0));
    return { miss, cost: miss * miss + HINGE_COST * opened + RAM_COST.reach * (pose.reach ?? 0) + RAM_COST.ram * (pose.ram ?? 0) };
  };
  const steps = (joint: ArmJoint, count: number) => {
    const [lo, hi] = range(joint);
    return hi > lo ? Array.from({ length: count + 1 }, (_, i) => lo + ((hi - lo) * i) / count) : [lo];
  };
  let best: ArmPose = {};
  let bestCost = Infinity;
  if (start) {
    best = start;
    bestCost = cost(start).cost;
  }
  const plates = start ? [] : steps('plate', Math.max(1, Math.round((range('plate')[1] - range('plate')[0]) / 20)));
  const hinges: (number | undefined)[] = limits.shoulder ? steps('shoulder', 3) : [undefined];
  for (const shoulder of hinges) for (const plate of plates) for (const elbow of steps('elbow', 6)) for (const reach of steps('reach', 1)) for (const ram of steps('ram', 1)) {
    const pose: ArmPose = { plate, elbow, reach, ram, ...(shoulder === undefined ? {} : { shoulder }) };
    const value = cost(pose).cost;
    if (value < bestCost) { bestCost = value; best = pose; }
  }
  const step: Record<string, number> = { plate: 10, elbow: 8, reach: 0.015, ram: 0.015, shoulder: 12 };
  if (start) for (const joint in step) step[joint]! /= 2;
  const joints: ArmJoint[] = ['plate', 'elbow', 'reach', 'ram', ...(limits.shoulder ? ['shoulder' as const] : [])];
  for (let round = start ? 2 : 0; round < 7; round++) {
    for (const joint of joints) {
      const [lo, hi] = range(joint);
      for (const sign of [-1, 1]) {
        const value = Math.max(lo, Math.min(hi, best[joint]! + sign * step[joint]!));
        const pose = { ...best, [joint]: value };
        const next = cost(pose).cost;
        if (next < bestCost) { bestCost = next; best = pose; }
      }
      step[joint]! /= 2;
    }
  }
  return { pose: { ...fixed, ...best }, miss: cost(best).miss };
}

/** How far the hand opens for a thing that wide (m) held by one hand, or between two. */
export function handOpening(width: number, hands: number) {
  return hands === 2 ? 0.2 : Math.max(0.15, Math.min(1, width / HAND_SPAN));
}

/** One step of the gesture: the arm's pose and the hand (`open`, `close` as `hand()` takes them). */
export interface GripKey { at: number; arm: ArmPose; open: number; close: number }

/**
 * The gesture's keys. Taking: the open hand goes to the thing, shuts, brings it back to the carry
 * pose (the thing joins the hand when it is shut). Putting down: the hand brings it where it goes,
 * opens (the thing stays there), the arm folds back to `after`.
 */
export function gripKeys(kind: 'take' | 'put', from: ArmPose, reach: ArmPose, after: ArmPose, open: number): { keys: GripKey[]; handover: number } {
  const { reach: go, hand, back } = GRIP_SECONDS;
  if (kind === 'take') {
    return {
      keys: [
        { at: 0, arm: from, open: 0, close: 0 },
        { at: go, arm: reach, open, close: 0 },
        { at: go + hand, arm: reach, open, close: 1 },
        { at: go + hand + back, arm: after, open, close: 1 },
      ],
      handover: go + hand,
    };
  }
  return {
    keys: [
      { at: 0, arm: from, open, close: 1 },
      { at: go, arm: reach, open, close: 1 },
      { at: go + hand, arm: reach, open, close: 0 },
      { at: go + hand + back, arm: after, open: 0, close: 0 },
    ],
    handover: go + hand,
  };
}

/** The four times of a hand on a control (MAINS-6, s): it comes up, stretches to it, acts, goes back. The effect of the game is at the contact. */
export const USE_SECONDS = { approach: 0.35, contact: 0.5, act: 0.15, back: 0.35 } as const;

/**
 * The hand on a control: where it passes, from the control's face (m: `out` towards R-01, `up`,
 * `side`), its wrist (degrees) and its fingers, once it touches. Winding goes round.
 */
export interface UseStep { readonly at: number; readonly out: number; readonly up: number; readonly side: number; readonly wrist: number; readonly close: number }
/** `both`: the two hands on the same handle pull it all the way (MAINS-7). */
export function useSteps(gesture: HandGesture, both = false): UseStep[] {
  const { contact, act } = USE_SECONDS;
  const step = (at: number, more: Partial<UseStep> = {}): UseStep => ({ at, out: 0, up: 0, side: 0, wrist: 0, close: 1, ...more });
  switch (gesture) {
    case 'press': return [step(contact), step(contact + act, { out: -0.02 })];
    case 'flip': return both ? [step(contact, { up: 0.05 }), step(contact + 2 * act, { up: -0.06 })] : [step(contact, { up: 0.03 }), step(contact + act, { up: -0.03 })];
    case 'turn': return [step(contact), step(contact + act, { wrist: 60 })];
    case 'pull': return [step(contact), step(contact + act, { out: 0.05 })];
    case 'insert': return [step(contact, { out: 0.03 }), step(contact + act)];
    case 'take': return [step(contact, { close: 0 }), step(contact + act)];
    case 'wind': return [0, 1, 2, 3, 4].map(k => step(contact + k * act * 0.75, { side: 0.05 * Math.sin(k * Math.PI / 2), up: 0.05 * Math.cos(k * Math.PI / 2) }));
  }
}

/** A throw (MAINS-8, s): the arms draw back while G is held, swing once it is let go, come back to rest. */
export const THROW_SECONDS = { cock: 0.3, swing: 0.12, back: 0.4 } as const;
/** Where the hands go for it, in R-01's frame (m: up, ahead negative): the tank throws under-arm, the humanoid over the shoulder. */
export const THROW_AT = {
  tall: { back: [0.16, -0.24], out: [0.46, -0.4] },
  humanoid: { back: [0.95, -0.12], out: [0.78, -0.5] },
} as const;

const ease = (t: number) => t * t * (3 - 2 * t);

/** The gesture at `t` seconds: joints and hand eased between the keys. */
export function sampleGrip(keys: readonly GripKey[], t: number) {
  const last = keys[keys.length - 1]!;
  if (t >= last.at) return { arm: { ...last.arm }, open: last.open, close: last.close, done: true };
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1]!.at) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const k = ease(Math.max(0, Math.min(1, (t - a.at) / Math.max(1e-6, b.at - a.at))));
  const arm: ArmPose = {};
  for (const joint of new Set([...Object.keys(a.arm), ...Object.keys(b.arm)]) as Set<ArmJoint>) {
    const from = a.arm[joint] ?? b.arm[joint] ?? 0;
    const to = b.arm[joint] ?? from;
    arm[joint] = from + (to - from) * k;
  }
  return { arm, open: a.open + (b.open - a.open) * k, close: a.close + (b.close - a.close) * k, done: false };
}
