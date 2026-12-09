import { faceIds, type FaceId } from './console-faces';

/**
 * Names of the gestures of the console face (lot TF-2, docs/69). Only the names live here, in
 * the game's first load (the room schema validates them); their steps (`face-gestures.ts`) load
 * with the animated face, on demand.
 */
export const gestureIds = [
  'gesture-approach',
  'gesture-success',
  'gesture-failure',
  'gesture-wait',
  'gesture-scan',
  'gesture-leave',
  'gesture-touch',
  'gesture-lookaround',
  'gesture-eyeroll',
  'gesture-laugh',
  'gesture-sneeze',
  'gesture-yawn',
  'gesture-suspicious',
  'gesture-panic',
  'gesture-grumpy',
  'gesture-flirt',
  'gesture-thinking',
  'gesture-glitch',
  'gesture-impatient',
  'gesture-shy',
  'gesture-disgust',
  'gesture-daydream',
  'gesture-exhausted',
  'gesture-smug',
  'gesture-doubleblink',
  'gesture-desync',
  'gesture-infinite',
  'gesture-freeze',
  'gesture-overheat',
  'gesture-memory',
  'gesture-signal',
  'gesture-corrupt',
  'gesture-crash',
  'gesture-lowpower',
  'gesture-ghost',
] as const;
export type GestureId = (typeof gestureIds)[number];
/** What an author may ask of the face: an expression, or a gesture that ends on one. */
export type ExpressionId = FaceId | GestureId;
export const expressionIds = [...faceIds, ...gestureIds] as [ExpressionId, ...ExpressionId[]];

const gestures: ReadonlySet<string> = new Set(gestureIds);
export const isGesture = (id: string | undefined): id is GestureId => id !== undefined && gestures.has(id);
