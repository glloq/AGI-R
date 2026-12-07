import type { AnimationTrack, RobotAction } from './schema';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;

/** Two actions of a track closer than this share a time (content/animation/edit.ts, `SAME_TIME`). */
const GAP = 0.002;

/**
 * « Approcher » (docs/39 § 10.5, remark `out-of-reach`): an « Aller à » onto the object of the
 * « Actionner » at `index`, placed halfway between the action before it (or the start) and it, so
 * that R-01 walks there first. The destination is the object's place to the centimetre: the robot
 * stops against a solid object, within reach. Refused (a reason) when the « Actionner » has no
 * room before it, or the track is full.
 */
export function approachBefore(track: RobotTrack, index: number, place: readonly number[], limit: number): RobotTrack | string {
  const action = track.actions[index];
  if (action?.do !== 'interact') return 'Cette action n’est pas « Actionner ».';
  if (track.actions.length >= limit) return `Une piste « Robot » a au plus ${limit} actions.`;
  const earlier = track.actions.filter(other => other.t < action.t - 1e-9).map(other => other.t);
  const before = earlier.length ? Math.max(...earlier) : 0;
  const t = Math.round((before + action.t) / 2 * 1000) / 1000;
  if (action.t - t < GAP || (earlier.length && t - before < GAP)) return '« Actionner » n’a pas de place avant lui : décalez-le d’abord un peu plus tard.';
  const goto: RobotAction = { t, do: 'goto', to: [Math.round(place[0]! * 100) / 100, Math.round(place[2]! * 100) / 100], timeout: 12, otherwise: 'continue' };
  const actions = [...track.actions, goto].sort((a, b) => a.t - b.t);
  return { ...track, actions };
}
