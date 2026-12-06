import { gestureDuration, type GestureKey, type RobotGesture } from '../content/animation/gesture';
import { NEUTRAL_MOOD, type MoodPose } from './robot-mood';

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
 * frame that skips several keys hears each of them; a gesture cut short hears no more.
 */
export function gestureSounds(gesture: Pick<RobotGesture, 'keys'>, from: number, to: number) {
  return gesture.keys.filter(key => key.sound !== undefined && key.t > from && key.t <= to).map(key => key.sound!);
}

export { gestureDuration };
