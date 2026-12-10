import { facePoses } from '../content/face-poses';
import { gestureLength, gestureStep, restingFace, type GestureId } from '../content/face-gestures';
import type { ScreenView } from './console-screen';
import type { FaceMotion } from './face-motion';

/** Seconds of rest after the program last asked for a face before a spontaneous gesture. */
export const SPONTANEOUS_REST = 3;

/** A 32-bit integer hash (deterministic chance: the same slot always draws the same gesture). */
function hash(value: number) {
  let h = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The spontaneous gesture playing at `seconds`, if any (lot TF-2): time is cut in slots of
 * `every` seconds; each slot draws one gesture of the author's list and a moment to play it,
 * from its number alone. Never in the first slot, never right after the program asked a face.
 */
export function spontaneousAt(spontaneous: NonNullable<ScreenView['spontaneous']>, seconds: number): { id: GestureId; at: number } | undefined {
  const { gestures, every, after } = spontaneous;
  if (!gestures.length || every <= 0) return undefined;
  const slot = Math.floor(seconds / every);
  if (slot < 1) return undefined;
  const draw = hash(slot + gestures.length * 7919);
  const id = gestures[draw % gestures.length]!;
  const length = gestureLength(id);
  const at = slot * every + ((draw >>> 10) % 1000) / 1000 * Math.max(0, every - length);
  if (at < after + SPONTANEOUS_REST || seconds < at || seconds >= at + length) return undefined;
  return { id, at };
}

/**
 * Feeds the face motion with what a screen view shows at `seconds`: its face, or the step of the
 * gesture it plays (the program's, else a spontaneous one), from the moment that step began.
 */
export function track(motion: FaceMotion, view: ScreenView, seconds: number) {
  const face = view.mode === 'face' || view.mode === 'disk' ? view.face : undefined;
  const gesture = view.gesture ?? (view.spontaneous && face !== undefined ? spontaneousAt(view.spontaneous, seconds) : undefined);
  if (gesture && face !== undefined) {
    const elapsed = seconds - gesture.at;
    if (elapsed < gestureLength(gesture.id)) {
      const { step, start } = gestureStep(gesture.id, elapsed);
      return motion.show(step[0], gesture.at + start, { slide: step[1], gaze: step[3] });
    }
    // Over: the last expression stays, under the speaking mouths if any.
    if (view.gesture) return motion.show(face && facePoses[face].mouthOnly ? face : restingFace(gesture.id), seconds);
  }
  return motion.show(face, seconds, view.gaze ? { gaze: view.gaze } : undefined);
}

