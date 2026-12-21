/**
 * RIG-11 (greg 2026-12-21): R-01 takes and puts down what it carries with its arms. Pure helpers,
 * no Three.js scene: the arm's reach (a small search over its joints) and the gesture's timeline.
 * The model (robot-beta.ts) gives the hand's place for a pose; the view draws the object there.
 */
import type { ArmJoint, ArmPose } from './robot-beta';

type Limits = Partial<Record<ArmJoint, readonly [number, number]>>;
type Point = readonly [number, number, number];

/** How long each step of the gesture lasts (s): reach, shut or open the hand, back. */
export const GRIP_SECONDS = { reach: 0.35, hand: 0.15, back: 0.35, turn: 0.22 } as const;
/**
 * The cost of a ram's travel against the hand's miss (m² per metre of ram): the arm stretches a
 * ram only when it brings the hand ~2 cm nearer, the shoulder's ram before the forearm's (greg:
 * the two rams by the distance).
 */
const RAM_COST = { reach: 0.002, ram: 0.004 } as const;
/** A thing wider than this (m) is taken with both hands. */
export const BOTH_HANDS_WIDTH = 0.12;
/** The widest thing one hand takes with its fingers spread all the way (m). */
const HAND_SPAN = 0.08;

/**
 * The arm's pose that brings its hand nearest `target` (in the hull's frame), within `limits`:
 * a coarse grid over the plate, the elbow and the two rams, then halving steps around the best.
 * `tip` places the hand for a pose (the model's own joints). `fixed` keeps the other joints.
 */
export function reachPose(tip: (pose: ArmPose) => Point, target: Point, limits: Limits, fixed: ArmPose): { pose: ArmPose; miss: number } {
  const range = (joint: ArmJoint) => limits[joint] ?? [0, 0];
  const cost = (pose: ArmPose) => {
    const at = tip({ ...fixed, ...pose });
    const miss = Math.hypot(at[0] - target[0], at[1] - target[1], at[2] - target[2]);
    return { miss, cost: miss * miss + RAM_COST.reach * (pose.reach ?? 0) + RAM_COST.ram * (pose.ram ?? 0) };
  };
  const steps = (joint: ArmJoint, count: number) => {
    const [lo, hi] = range(joint);
    return hi > lo ? Array.from({ length: count + 1 }, (_, i) => lo + ((hi - lo) * i) / count) : [lo];
  };
  let best: ArmPose = {};
  let bestCost = Infinity;
  const plates = steps('plate', Math.max(1, Math.round((range('plate')[1] - range('plate')[0]) / 20)));
  for (const plate of plates) for (const elbow of steps('elbow', 6)) for (const reach of steps('reach', 1)) for (const ram of steps('ram', 1)) {
    const pose = { plate, elbow, reach, ram };
    const value = cost(pose).cost;
    if (value < bestCost) { bestCost = value; best = pose; }
  }
  const step: Record<string, number> = { plate: 10, elbow: 8, reach: 0.015, ram: 0.015 };
  for (let round = 0; round < 7; round++) {
    for (const joint of ['plate', 'elbow', 'reach', 'ram'] as const) {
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
export function gripKeys(kind: 'take' | 'put', from: ArmPose, reach: ArmPose, after: ArmPose, open: number, turn: readonly ArmPose[] = []): { keys: GripKey[]; handover: number } {
  const { reach: go, hand, back, turn: step } = GRIP_SECONDS;
  // Each step of the way keeps the joints it does not name from the step before.
  const along = (start: ArmPose) => { let arm = start; return turn.map(pose => (arm = { ...arm, ...pose })); };
  if (kind === 'take') {
    // `turn`: the arm's way out before it reaches (RIG-11b, the tall tank turns its arm over).
    const out = turn.length * step;
    return {
      keys: [
        { at: 0, arm: from, open: 0, close: 0 },
        ...along(from).map((arm, i) => ({ at: (i + 1) * step, arm, open: 0, close: 0 })),
        { at: out + go, arm: reach, open, close: 0 },
        { at: out + go + hand, arm: reach, open, close: 1 },
        { at: out + go + hand + back, arm: after, open, close: 1 },
      ],
      handover: out + go + hand,
    };
  }
  // Putting down, `turn` is the way back home after the hand let go.
  return {
    keys: [
      { at: 0, arm: from, open, close: 1 },
      { at: go, arm: reach, open, close: 1 },
      { at: go + hand, arm: reach, open, close: 0 },
      ...along(reach).map((arm, i) => ({ at: go + hand + (i + 1) * step, arm, open: 0, close: 0 })),
      { at: go + hand + turn.length * step + back, arm: after, open: 0, close: 0 },
    ],
    handover: go + hand,
  };
}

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
