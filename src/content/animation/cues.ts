/**
 * Sound cues an animation, a reaction or a gesture of R-01 may play (names of audio/cues.ts).
 * Kept apart from the schema so that gestures (`gesture.ts`) and clips share one list.
 */
export const animationCues = ['click', 'door-open', 'door-close', 'unlock', 'success', 'error', 'thud', 'insert', 'lift', 'detect', 'shutter', 'lamp', 'hop'] as const;
export type AnimationCue = typeof animationCues[number];
