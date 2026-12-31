import { gesturePose } from './robot-gesture';
import type { MoodId, MoodPose } from './robot-mood';
import type { GestureKey } from '../content/animation/gesture';

/*
 * R-01 standing (docs/245): what its body, its arms, its knees and its feet do in each of its moods,
 * where the tank only had its hull and its tracks. Written like the gestures of an author (same
 * channels, same limits, docs/36 § 12), so « Personnages » opens them as steps to change. The head
 * keeps the mood's own turn (towards a noise, a screen); what a row says of it comes on top.
 * On demand (`rendering/visuals.ts`): a level where R-01 never stands does not load it.
 */
export interface StandingMood {
  /** The last one is held; its time is how long the mood lasts standing, when that differs from the tank's. */
  readonly keys: GestureKey[];
  /** Arms folded away come out for it. Without it, only arms already out play their part. */
  readonly brings?: true;
}
/** The arms: out, folded away (they may come out), or not free (carrying, straitjacket, no gripper). */
export type StandingArms = 'out' | 'in' | 'none';

type Pose = Omit<GestureKey, 't' | 'ease'>;
type Arm = 'Raise' | 'Open' | 'Elbow' | 'Reach' | 'Wrist' | 'Hand';
/** Both arms alike. */
const arms = (pose: Partial<Record<Arm, number>>) => Object.fromEntries(Object.entries(pose).flatMap(([joint, value]) => [[`left${joint}`, value], [`right${joint}`, value]])) as Pose;
const key = (t: number, ...poses: Pose[]): GestureKey => Object.assign({ t }, ...poses) as GestureKey;
const REST = key(0);

const DROWSY: Pose = { knees: 14, pitch: -3 };
const ASLEEP: Pose = { knees: 50, pitch: -8, ...arms({ Elbow: -25 }) };
const EDGE: Pose = { knees: 16, pitch: 4, ...arms({ Open: 30, Raise: 15 }) };
const OFF: Pose = { knees: 70, pitch: -8, ...arms({ Elbow: -30 }) };
const HIPS = arms({ Raise: -30, Open: 40, Elbow: 60 });
const HANGING = arms({ Raise: 10, Elbow: -30 });
const UP = arms({ Raise: 160, Open: 20, Hand: 100 });

export const standingMoods: Partial<Record<MoodId, StandingMood>> = {
  // Success and failure.
  yes: { keys: [REST, key(0.2, { knees: 22, pitch: -3 }, arms({ Elbow: 20 })), key(0.5)] },
  answer: { brings: true, keys: [REST, key(0.3, { knees: 30, pitch: -3, rightRaise: 20, rightElbow: 60 }), key(0.55, { lift: 1.5, pitch: 4, rightRaise: 125, rightElbow: 50 }), key(0.8, { knees: 20, rightRaise: 70, rightElbow: 95 }), key(1.2)] },
  victory: { brings: true, keys: [REST, key(0.3, { knees: 45, pitch: -4 }, arms({ Raise: -20, Elbow: 30 })), key(0.65, { lift: 1.5, pitch: 5 }, UP),
    key(0.95, { roll: 6, leftFoot: 6 }, UP), key(1.25, { roll: -6, rightFoot: 6 }, UP), key(1.55, { roll: 6, leftFoot: 6 }, UP), key(1.85, { roll: -6, rightFoot: 6 }, UP), key(2.1, { knees: 25 }, arms({ Raise: 120, Open: 40, Hand: 100 })), key(2.6)] },
  no: { keys: [REST, key(0.15, { roll: 4, knees: 8 }, arms({ Open: 30, Raise: 20 })), key(0.3, { roll: -4, knees: 8 }, arms({ Open: 10, Raise: 25 })), key(0.45, { roll: 3 }, arms({ Open: 30, Raise: 20 })), key(0.7)] },
  wrong: { brings: true, keys: [REST, key(0.45, { knees: 32, pitch: -7 }, HANGING), key(1, { knees: 32, pitch: -7 }, HANGING), key(1.5)] },
  ghost: { brings: true, keys: [REST, key(0.45, { lift: 1.5, pitch: 3, roll: 3 }, arms({ Raise: 40, Open: 55, Elbow: 60, Hand: 100 })), key(1, { lift: 1.5, pitch: 3, roll: -3 }, arms({ Raise: 45, Open: 60, Elbow: 60, Hand: 100 })), key(1.6)] },
  discouraged: { brings: true, keys: [REST, key(0.7, { knees: 45, pitch: -8 }, HANGING), key(1.2, { knees: 48, pitch: -8, roll: 3 }, HANGING), key(1.6, { knees: 15, pitch: 2 }, arms({ Open: 30, Raise: 25, Elbow: 30 })), key(2.3)] },
  grabbed: { keys: [REST, key(0.2, { knees: 15, pitch: -4 }), key(0.55)] },
  reach: { keys: [REST, key(0.3, { knees: 12, pitch: -8, rightRaise: 85, rightElbow: -25, rightReach: 10, rightHand: 100 }), key(0.55, { knees: 12, pitch: -8, rightRaise: 85, rightElbow: -25, rightReach: 10, rightHand: 0 }), key(0.95)] },
  proud: { keys: [REST, key(0.35, { lift: 2, pitch: 5 }, HIPS), key(0.8, { lift: 2, pitch: 5 }, HIPS), key(1.2)] },
  // What happens to it.
  surprise: { keys: [REST, key(0.13, { lift: 1.5, pitch: 7 }, arms({ Raise: 55, Open: 45, Elbow: 40, Hand: 100 })), key(0.4, { knees: 18, pitch: 5 }, arms({ Raise: 45, Open: 35, Elbow: 45, Hand: 80 })), key(0.85)] },
  fear: { brings: true, keys: [REST, key(0.25, { knees: 42, pitch: 6 }, arms({ Raise: 75, Elbow: 80, Hand: 100 })), key(0.4, { knees: 44, pitch: 6, roll: 2.5 }, arms({ Raise: 78, Elbow: 80, Hand: 70 })), key(0.52, { knees: 42, pitch: 6, roll: -2.5 }, arms({ Raise: 72, Elbow: 80, Hand: 100 })),
    key(0.64, { knees: 44, pitch: 6, roll: 2.5 }, arms({ Raise: 78, Elbow: 80, Hand: 70 })), key(0.76, { knees: 42, pitch: 6, roll: -2 }, arms({ Raise: 72, Elbow: 80, Hand: 100 })), key(1.1, { knees: 25, pitch: 3 }, arms({ Raise: 45, Elbow: 50 })), key(1.6)] },
  bump: { keys: [REST, key(0.1, { knees: 22, pitch: 8 }, arms({ Raise: 50, Open: 45, Hand: 100 })), key(0.32, { knees: 14, pitch: -4 }, arms({ Raise: 25, Open: 30 })), key(0.7)] },
  curious: { keys: [REST, key(0.35, { knees: 18, pitch: -7, roll: 2, rightRaise: 75, rightElbow: 100 }), key(0.95, { knees: 18, pitch: -7, roll: 2, rightRaise: 75, rightElbow: 100 }), key(1.4)] },
  notice: { keys: [REST, key(0.35, { knees: 6, pitch: -4 }), key(0.85, { knees: 6, pitch: -4 }), key(1.2)] },
  dark: { brings: true, keys: [REST, key(0.45, { knees: 22, pitch: -3, leftRaise: 90, rightRaise: 65 }, arms({ Elbow: -10, Hand: 100, Open: 10 })), key(0.9, { knees: 26, pitch: -3, roll: 2, leftRaise: 65, rightRaise: 90 }, arms({ Elbow: -10, Hand: 100, Open: 25 })), key(1.35, { knees: 22, pitch: -3, roll: -2, leftRaise: 90, rightRaise: 65 }, arms({ Elbow: -10, Hand: 100, Open: 10 })), key(1.9)] },
  listen: { keys: [REST, key(0.4, { knees: 8, pitch: -4, roll: 2, rightRaise: 105, rightElbow: 105, rightHand: 60 })] },
  strain: { keys: [REST, key(0.3, { knees: 30, pitch: -8 }, arms({ Raise: 75, Elbow: 10, Hand: 100 }))] },
  // Ground, height, falls.
  vertigo: { keys: [REST, key(0.6, { knees: 18, pitch: -6 }), key(0.95, { knees: 28, pitch: 8, leftRaise: 110, rightRaise: 50 }, arms({ Open: 70, Hand: 100 })), key(1.2, { knees: 28, pitch: 3, roll: 4, leftRaise: 50, rightRaise: 110 }, arms({ Open: 70, Hand: 100 })), key(1.45, { knees: 26, pitch: 7, roll: -3, leftRaise: 95, rightRaise: 50 }, arms({ Open: 60, Hand: 100 })), key(2, EDGE)] },
  edge: { keys: [key(0, EDGE)] },
  relief: { keys: [REST, key(0.45, { knees: 28, pitch: -5 }, HANGING), key(0.8, { lift: 1, pitch: 2 }), key(1.2)] },
  perched: { keys: [REST, key(0.35, { knees: 25, pitch: -6, roll: 3 }, arms({ Open: 40, Raise: 15 })), key(1, { knees: 20, pitch: 2 }, arms({ Open: 30, Raise: 15 })), key(1.45, { knees: 25, pitch: -6, roll: -3 }, arms({ Open: 40, Raise: 15 })), key(2)] },
  fall: { keys: [key(0, { knees: 12, pitch: 5 }, arms({ Raise: 140, Open: 45, Hand: 100 }))] },
  dizzy: { keys: [REST, key(0.2, { knees: 28, roll: 6 }, arms({ Open: 55, Raise: 30 })), key(0.45, { knees: 20, pitch: 6, roll: 1 }, arms({ Open: 40, Raise: 45 })), key(0.7, { knees: 22, roll: -5 }, arms({ Open: 55, Raise: 30 })), key(0.95, { knees: 14, pitch: -5 }, arms({ Open: 30, Raise: 25 })), key(1.4)] },
  lift: { keys: [key(0, { knees: 14 }, arms({ Open: 15 }))] },
  // Waiting, sleep, energy.
  glance: { keys: [REST, key(0.45, { roll: 4, knees: 6, rightPitch: 5 }, arms({ Open: 12 })), key(1, { roll: 0, knees: 0 }), key(1.5, { roll: -4, knees: 6, leftPitch: 5 }, arms({ Open: 12 })), key(2)] },
  'look-player': { brings: true, keys: [REST, key(0.45, { roll: 3, knees: 8 }, HIPS), key(1.6, { roll: 3, knees: 8 }, HIPS), key(2.2)] },
  sigh: { keys: [REST, key(0.5, { lift: 1.5, pitch: 4 }, arms({ Open: 20 })), key(1.1, { knees: 28, pitch: -6 }, HANGING), key(1.8)] },
  tap: { keys: [REST, key(0.2, { rightPitch: 12, roll: -2 }, HIPS), key(0.4, { roll: -2 }, HIPS), key(0.6, { rightPitch: 12, roll: -2 }, HIPS), key(0.8, { roll: -2 }, HIPS), key(1, { rightPitch: 12, roll: -2 }, HIPS), key(1.2, { roll: -2 }, HIPS), key(1.6)] },
  stretch: { brings: true, keys: [REST, key(0.5, { knees: 22, pitch: -4, headPitch: -10 }, arms({ Raise: 30, Elbow: 40 })), key(1.3, { lift: 2.5, pitch: 7, headPitch: 20, eyes: 80 }, arms({ Raise: 170, Elbow: -30, Reach: 10, Hand: 100 })), key(2.1, { lift: 2.5, pitch: 7, roll: 4, headPitch: 20, eyes: 90 }, arms({ Raise: 170, Elbow: -30, Reach: 10, Hand: 100 })), key(2.6, arms({ Raise: 90, Open: 80, Elbow: -20, Hand: 60 })), key(3.2)] },
  hands: { brings: true, keys: [REST, key(0.6, { pitch: -3, headPitch: -20, yaw: 15 }, arms({ Raise: 60, Elbow: 60 })), key(1.1, { pitch: -3, headPitch: -22, yaw: 20, leftHand: 100, leftWrist: 90 }, arms({ Raise: 60, Elbow: 60 })), key(1.5, { pitch: -3, headPitch: -22, yaw: 20, leftWrist: -60 }, arms({ Raise: 60, Elbow: 60 })), key(1.9, { pitch: -3, headPitch: -22, yaw: -20, rightHand: 100, rightWrist: -90 }, arms({ Raise: 60, Elbow: 60 })), key(2.3, { pitch: -3, headPitch: -22, yaw: -20, rightWrist: 60 }, arms({ Raise: 60, Elbow: 60 })), key(3)] },
  scratch: { brings: true, keys: [REST, key(0.6, { roll: -2, headRoll: 10, rightRaise: 150, rightElbow: 90, rightHand: 40 }), ...[0.8, 1, 1.2, 1.4, 1.6].map((t, k) => key(t, { roll: -2, headRoll: 10, headPitch: 5, rightRaise: k % 2 ? 150 : 138, rightElbow: k % 2 ? 90 : 100, rightHand: k % 2 ? 40 : 0 })), key(2.3)] },
  squats: { keys: [REST, key(0.5, { knees: 85, headPitch: 5 }, arms({ Raise: 80 })), key(1, { lift: 1 }), key(1.5, { knees: 85, headPitch: 5 }, arms({ Raise: 80 })), key(2, { lift: 1 }), key(2.4)] },
  legs: { keys: [REST, key(0.35, { roll: -4, rightFoot: 6, rightStep: 6 }, arms({ Open: 25 })), key(0.6, { roll: -4, rightFoot: 6, rightStep: -4 }, arms({ Open: 25 })), key(0.85, { roll: -4, rightFoot: 6, rightStep: 6 }, arms({ Open: 25 })), key(1.2), key(1.55, { roll: 4, leftFoot: 6, leftStep: 6 }, arms({ Open: 25 })), key(1.8, { roll: 4, leftFoot: 6, leftStep: -4 }, arms({ Open: 25 })), key(2.05, { roll: 4, leftFoot: 6, leftStep: 6 }, arms({ Open: 25 })), key(2.5)] },
  doze: { keys: [REST, key(1.5, { knees: 30, pitch: -7 }), key(1.8, { pitch: 2 }), key(3.4, { knees: 34, pitch: -8 }), key(3.7, { knees: 4, pitch: 1 }), key(4, DROWSY)] },
  drowsy: { keys: [key(0, DROWSY)] },
  'fall-asleep': { keys: [key(0, DROWSY), key(1.5, ASLEEP)] },
  sleep: { keys: [key(0, ASLEEP)] },
  breathe: { keys: [key(0, ASLEEP), key(1.5, { ...ASLEEP, knees: 58 }), key(3, ASLEEP)] },
  wake: { keys: [REST, key(0.12, { lift: 2, pitch: 6 }, arms({ Raise: 40, Open: 40, Hand: 100 })), key(0.4, { knees: 16, pitch: -2 }), key(0.7)] },
  boot: { keys: [key(0, { knees: 70, pitch: -8 }), key(0.3, { knees: 45, pitch: -6 }), key(0.6, { knees: 20, pitch: -2 }), key(0.8, { lift: 1, pitch: 2 }, arms({ Open: 25 })), key(1, { roll: 4, leftFoot: 4 }, arms({ Elbow: 30 })), key(1.2, { roll: -4, rightFoot: 4 }, arms({ Elbow: 30 })), key(1.5)] },
  shutdown: { keys: [REST, key(0.35, { knees: 18, pitch: -2 }), key(0.75, { knees: 38, pitch: -4 }), key(1.15, { knees: 58, pitch: -6 }), key(1.5, OFF)] },
  off: { keys: [key(0, OFF)] },
};

/** Its fidgets when the player waits, those that need free arms apart. */
export const FIDGETS = { any: ['sigh', 'tap', 'squats', 'legs'], arms: ['stretch', 'hands', 'scratch'] } as const satisfies Record<string, readonly MoodId[]>;

/** How long the mood lasts standing (s); undefined: as in the tank, or held. */
export const standingSeconds = (id: MoodId) => { const at = standingMoods[id]?.keys.at(-1)!.t; return at || undefined; };

/** The same pose seen in a mirror. */
function mirrored(pose: MoodPose): MoodPose {
  const limbs = <T extends Readonly<Record<string, number>>>(of: T) => Object.fromEntries(Object.keys(of).map(id => [id, of[id.startsWith('left') ? id.replace('left', 'right') : id.replace('right', 'left')]! * (id.endsWith('Wrist') ? -1 : 1)])) as unknown as T;
  return {
    ...pose, roll: -pose.roll, yaw: -pose.yaw, headRoll: -pose.headRoll, shift: -pose.shift, tracks: [pose.tracks[1], pose.tracks[0]],
    ...(pose.standing && { standing: { pitch: pose.standing.pitch, roll: -pose.standing.roll } }),
    ...(pose.arms && { arms: limbs(pose.arms) }), ...(pose.legs && { legs: limbs(pose.legs) }),
  };
}

/** `mood` (the tank's) as R-01 does it standing, `seconds` from its start. `side`: which hand, which foot. */
export function standingPose(mood: MoodPose, id: MoodId, seconds: number, side: number, towards: number | undefined, free: StandingArms): MoodPose {
  const row = standingMoods[id];
  if (!row) return mood;
  const read = gesturePose(row, seconds), own = side < 0 ? mirrored(read) : read;
  // Knocked from behind, it goes forward (« bump » says which with `towards`).
  const back = id === 'bump' && towards === -1 ? -1 : 1;
  const { arms: _arms, ...body } = own;
  void _arms;
  return {
    ...body,
    neck: mood.neck, yaw: mood.yaw + own.yaw, headPitch: mood.headPitch + own.headPitch, headRoll: mood.headRoll + own.headRoll, eyes: Math.max(mood.eyes, own.eyes),
    // An effort trembles as long as it lasts.
    standing: { pitch: (own.standing?.pitch ?? 0) * back, roll: (own.standing?.roll ?? 0) + (id === 'strain' ? mood.roll : 0) },
    ...(own.arms && (free === 'out' || (free === 'in' && row.brings)) && { arms: own.arms }),
  };
}
