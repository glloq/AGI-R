import { gestureChannelIds, gestureDuration, type GestureChannelId, type GestureKey, type RobotGesture } from '../content/animation/gesture';
import { NEUTRAL_MOOD, type GestureSound, type MoodPose } from './robot-mood';

/**
 * The pose of an author's gesture of R-01 (docs/36 § 12) at `seconds` from its start: the keys
 * interpolated (smooth by default, `linear`, or `snap` — the key's pose reached at its instant),
 * held before the first key and after the last. Units of the document (centimetres, degrees)
 * become the robot's (metres, radians). Pure: a function of time only, so 20 and 30 Hz show the
 * same pose at the same instant.
 */
const RAD = Math.PI / 180;

function poseOf(key: GestureKey | undefined): MoodPose {
  if (!key) return NEUTRAL_MOOD;
  const cm = (value: number | undefined) => (value ?? 0) / 100;
  const deg = (value: number | undefined) => (value ?? 0) * RAD;
  return {
    lift: cm(key.lift), pitch: deg(key.pitch), roll: deg(key.roll), shift: cm(key.shift),
    tracks: [{ lift: cm(key.leftLift), pitch: deg(key.leftPitch) }, { lift: cm(key.rightLift), pitch: deg(key.rightPitch) }],
    neck: cm(key.neck), yaw: deg(key.yaw), headPitch: deg(key.headPitch), headRoll: deg(key.headRoll),
    eyes: (key.eyes ?? 0) / 100,
  };
}

function blend(a: MoodPose, b: MoodPose, k: number): MoodPose {
  const at = (x: number, y: number) => x + (y - x) * k;
  return {
    lift: at(a.lift, b.lift), pitch: at(a.pitch, b.pitch), roll: at(a.roll, b.roll), shift: at(a.shift, b.shift),
    tracks: [
      { lift: at(a.tracks[0].lift, b.tracks[0].lift), pitch: at(a.tracks[0].pitch, b.tracks[0].pitch) },
      { lift: at(a.tracks[1].lift, b.tracks[1].lift), pitch: at(a.tracks[1].pitch, b.tracks[1].pitch) },
    ],
    neck: at(a.neck, b.neck), yaw: at(a.yaw, b.yaw), headPitch: at(a.headPitch, b.headPitch), headRoll: at(a.headRoll, b.headRoll),
    eyes: at(a.eyes, b.eyes),
  };
}

export function gesturePose(gesture: Pick<RobotGesture, 'keys'>, seconds: number): MoodPose {
  const keys = gesture.keys;
  if (!keys.length) return NEUTRAL_MOOD;
  if (seconds <= keys[0]!.t) return poseOf(keys[0]);
  for (let k = 1; k < keys.length; k++) {
    const to = keys[k]!;
    if (seconds > to.t) continue;
    const from = keys[k - 1]!;
    const linear = (seconds - from.t) / (to.t - from.t);
    const share = to.ease === 'snap' ? (seconds >= to.t ? 1 : 0) : to.ease === 'linear' ? linear : linear * linear * (3 - 2 * linear);
    return blend(poseOf(from), poseOf(to), share);
  }
  return poseOf(keys[keys.length - 1]);
}

/**
 * The sounds of the keys a gesture passes from `from` (excluded) to `to` (included), seconds from
 * its start, in order (schema v45). A key at 0 s sounds as the gesture starts (`from` below 0). A
 * frame that skips several keys hears each of them; a gesture cut short hears no more. Each comes
 * with its loudness, 0 to 1 (the key's volume, v49; full when the key has none).
 */
export function gestureSounds(gesture: Pick<RobotGesture, 'keys'>, from: number, to: number): GestureSound[] {
  return gesture.keys.filter(key => key.sound !== undefined && key.t > from && key.t <= to).map(key => ({ cue: key.sound!, volume: (key.volume ?? 100) / 100 }));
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
