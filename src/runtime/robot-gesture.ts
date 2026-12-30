import { ARM_CHANNELS, LEG_CHANNELS, gestureChannelIds, gestureChannels, gestureDuration, type GestureChannelId, type GestureKey, type RobotGesture } from '../content/animation/gesture';
import { mix, NEUTRAL_MOOD, type GesturePlay, type GestureSound, type Limbs, type MoodPose } from './robot-mood';

/**
 * The pose of an author's gesture of R-01 (docs/36 § 12) at `seconds` from its start: the keys
 * interpolated (smooth by default, `linear`, or `snap` — the key's pose reached at its instant),
 * held before the first key and after the last. Units of the document (centimetres, degrees)
 * become the robot's (metres, radians). Pure: a function of time only, so 20 and 30 Hz show the
 * same pose at the same instant.
 */
const RAD = Math.PI / 180;

/** What a unit of the document is in the robot's. */
const UNIT = { cm: 0.01, '°': RAD, '%': 0.01 } as const;
const LIMB_UNIT = Object.fromEntries(gestureChannels.map(channel => [channel.id, UNIT[channel.unit]])) as Record<GestureChannelId, number>;
type Limb = typeof ARM_CHANNELS[number] | typeof LEG_CHANNELS[number];

/** The channels `ids` of a key in the robot's units. */
const limbsOf = <Channel extends Limb>(key: GestureKey, ids: readonly Channel[]) =>
  Object.fromEntries(ids.map(id => [id, (key[id] ?? 0) * LIMB_UNIT[id]])) as Limbs<Channel>;

/** `arms`, `legs`: the gesture moves them in one of its keys, so every key says where they are. */
function poseOf(key: GestureKey, arms: boolean, legs: boolean): MoodPose {
  const cm = (value: number | undefined) => (value ?? 0) / 100;
  const deg = (value: number | undefined) => (value ?? 0) * RAD;
  return {
    lift: cm(key.lift), pitch: deg(key.pitch), roll: deg(key.roll), shift: cm(key.shift),
    tracks: [{ lift: cm(key.leftLift), pitch: deg(key.leftPitch) }, { lift: cm(key.rightLift), pitch: deg(key.rightPitch) }],
    neck: cm(key.neck), yaw: deg(key.yaw), headPitch: deg(key.headPitch), headRoll: deg(key.headRoll),
    eyes: (key.eyes ?? 0) / 100, ...((key.pitch || key.roll) && { standing: { pitch: deg(key.pitch), roll: deg(key.roll) } }),
    ...(arms && { arms: limbsOf(key, ARM_CHANNELS) }), ...(legs && { legs: limbsOf(key, LEG_CHANNELS) }),
  };
}

export function gesturePose(gesture: Pick<RobotGesture, 'keys'>, seconds: number): MoodPose {
  const keys = gesture.keys;
  if (!keys.length) return NEUTRAL_MOOD;
  const uses = (ids: readonly Limb[]) => keys.some(key => ids.some(id => key[id]));
  const arms = uses(ARM_CHANNELS), legs = uses(LEG_CHANNELS);
  const at = (key: GestureKey) => poseOf(key, arms, legs);
  if (seconds <= keys[0]!.t) return at(keys[0]!);
  for (let k = 1; k < keys.length; k++) {
    const to = keys[k]!;
    if (seconds > to.t) continue;
    const from = keys[k - 1]!;
    const linear = (seconds - from.t) / (to.t - from.t);
    const share = to.ease === 'snap' ? (seconds >= to.t ? 1 : 0) : to.ease === 'linear' ? linear : linear * linear * (3 - 2 * linear);
    return mix(at(from), at(to), share);
  }
  return at(keys[keys.length - 1]!);
}

/**
 * The sounds of the keys a gesture passes from `from` (excluded) to `to` (included), seconds from
 * its start, in order (schema v49). A key at 0 s sounds as the gesture starts (`from` below 0). A
 * frame that skips several keys hears each of them; a gesture cut short hears no more. Each comes
 * with its loudness, 0 to 1 (the key's volume, v53; full when the key has none).
 */
export function gestureSounds(gesture: Pick<RobotGesture, 'keys'>, from: number, to: number): GestureSound[] {
  return gesture.keys.filter(key => key.sound !== undefined && key.t > from && key.t <= to).map(key => ({ cue: key.sound!, volume: (key.volume ?? 100) / 100 }));
}

/** The gesture being heard: how far its sounds were. */
export interface HeardGesture { readonly play: GesturePlay; readonly start: number; readonly at: number }

/**
 * The key sounds due now. A gesture that ended between two images (the page froze while the level
 * started) still gives its last ones; cut short by another mood, it hears no more.
 */
export function gestureSoundsDue(heard: HeardGesture | undefined, playing: { play: GesturePlay; start: number } | undefined, now: number): { due: readonly GestureSound[]; heard: HeardGesture | undefined } {
  const due: GestureSound[] = [];
  const same = heard !== undefined && playing?.start === heard.start;
  if (heard && !same && now - heard.start >= heard.play.seconds) due.push(...heard.play.sounds?.(heard.at, heard.play.seconds) ?? []);
  if (!playing?.play.sounds) return { due, heard: undefined };
  const at = Math.min(now - playing.start, playing.play.seconds);
  due.push(...playing.play.sounds(same ? heard.at : -1, at));
  return { due, heard: { ...playing, at } };
}

/** A channel of a robot pose in the author's units (centimetres, degrees): the inverse of `poseOf`. */
export function poseChannel(pose: MoodPose, id: GestureChannelId): number {
  const value = (() => {
    switch (id) {
      case 'yaw': return pose.yaw / RAD;
      case 'headPitch': return pose.headPitch / RAD;
      case 'headRoll': return pose.headRoll / RAD;
      case 'neck': return pose.neck * 100;
      case 'eyes': return pose.eyes * 100;
      case 'lift': return pose.lift * 100;
      case 'pitch': return pose.pitch / RAD;
      case 'roll': return pose.roll / RAD;
      case 'shift': return pose.shift * 100;
      case 'leftLift': return pose.tracks[0].lift * 100;
      case 'leftPitch': return pose.tracks[0].pitch / RAD;
      case 'rightLift': return pose.tracks[1].lift * 100;
      case 'rightPitch': return pose.tracks[1].pitch / RAD;
      default: return ((pose.arms as Partial<Limbs<Limb>> | undefined)?.[id] ?? (pose.legs as Partial<Limbs<Limb>> | undefined)?.[id] ?? 0) / LIMB_UNIT[id];
    }
  })();
  // Back from radians and metres: no 29.999999999999996 for 30.
  return Math.round(value * 1e6) / 1e6 || 0;
}

/**
 * The curves of a gesture (docs/36 § 12.7): for each channel some key sets, its value (author's
 * units) from 0 to `span` seconds, read from `gesturePose` — the very pose the robot takes. Points
 * at `samples` regular instants, at each key, and just before a « sèche » key (the step is drawn
 * upright). Channels at rest in every key have no curve.
 */
export function gestureCurves(gesture: Pick<RobotGesture, 'keys'>, span: number, samples = 80): { id: GestureChannelId; points: [number, number][] }[] {
  const used = gestureChannelIds.filter(id => gesture.keys.some(key => (key[id] ?? 0) !== 0));
  if (!used.length || !(span > 0)) return [];
  const times = new Set<number>();
  for (let i = 0; i <= samples; i++) times.add(Math.round((span * i) / samples * 1e6) / 1e6);
  for (const key of gesture.keys) {
    if (key.t > span) continue;
    times.add(key.t);
    if (key.ease === 'snap' && key.t > 0) times.add(Math.round((key.t - 1e-4) * 1e6) / 1e6);
  }
  const instants = [...times].sort((a, b) => a - b);
  const poses = instants.map(t => gesturePose(gesture, t));
  return used.map(id => ({ id, points: instants.map((t, i) => [t, poseChannel(poses[i]!, id)] as [number, number]) }));
}

export { gestureDuration };
