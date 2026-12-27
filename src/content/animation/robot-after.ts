import { itemAt } from './edit';
import type { AnimationTrack, Animations, RobotAction } from './schema';

type Gestures = Animations['gestures'];

/**
 * Where a new action of R-01 goes in its animation (docs/190): at the play head, or after the
 * actions already there. Two actions of one track never share a time: added at the same one, the
 * new action would replace the other without a word.
 */

/** Seconds the timeline leaves to an action before the next: « Aller à » and « Se tourner » wait by themselves for R-01. */
export function actionSeconds(action: RobotAction, gestures?: Gestures): number {
  if (action.do === 'carried') return action.seconds;
  if (action.do === 'gesture') return gestures?.find(gesture => gesture.id === action.gesture)?.keys.at(-1)?.t || 1;
  return action.do === 'jump' || action.do === 'react' ? 1 : 0.5;
}

/** The first time from `t` on that is free, each action met left the time it takes. */
export function timeAfter(track: Extract<AnimationTrack, { type: 'robot' }>, t: number, gestures?: Gestures): number {
  let at = t;
  for (let index = itemAt(track, at); index >= 0; index = itemAt(track, at)) at = Math.round((at + actionSeconds(track.actions[index]!, gestures)) * 100) / 100;
  return at;
}

/** The reaction a new animation of R-01 starts with (`usage.ts`), still alone and as made: the first action chosen takes its place. */
export function onlyStarter(track: Extract<AnimationTrack, { type: 'robot' }>): boolean {
  const [first] = track.actions;
  return track.actions.length === 1 && first!.t === 0 && first!.do === 'react' && first!.mood === 'yes';
}
