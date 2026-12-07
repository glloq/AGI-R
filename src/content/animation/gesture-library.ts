import * as z from 'zod/mini';
import { GESTURE_LIMITS, gestureSchema, type RobotGesture } from './gesture';
import { gestureIdOf } from './gesture-edit';

type Gestures = readonly RobotGesture[] | undefined;

/**
 * « Mes gestes » (docs/36 § 12.10): gestures of R-01 kept in the browser, outside any room, to be
 * put in another room without a file. Pure: the records as stored, read again and validated; a
 * damaged one is set aside, never half-read. The store itself is `loading/gesture-store.ts`.
 */
export const GESTURE_LIBRARY_LIMIT = 64;
export const GESTURE_RECORD_VERSION = 1;

/** One stored gesture (version 1): the gesture as a room holds it, and when it was kept. */
export const gestureRecordSchema = z.strictObject({
  version: z.literal(GESTURE_RECORD_VERSION),
  gesture: gestureSchema,
  savedAt: z.string().check(z.maxLength(40)),
});
export type GestureRecord = z.infer<typeof gestureRecordSchema>;

/** The records read back: valid ones, newest first, and how many were set aside. */
export function readGestureRecords(values: readonly unknown[]): { records: GestureRecord[]; broken: number } {
  const records: GestureRecord[] = [];
  let broken = 0;
  for (const value of values) {
    const parsed = gestureRecordSchema.safeParse(value);
    if (parsed.success) records.push(parsed.data);
    else broken++;
  }
  records.sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.gesture.id.localeCompare(b.gesture.id));
  return { records, broken };
}

/**
 * « Garder dans Mes gestes »: the record to store for a room's gesture. Kept under its id: a
 * gesture kept again replaces its earlier version (`replaced`). Refused when the library is full.
 */
export function keepGesture(records: readonly GestureRecord[], gesture: RobotGesture, savedAt: string): { record: GestureRecord; replaced: boolean } | string {
  const parsed = gestureSchema.safeParse(gesture);
  if (!parsed.success) return 'Ce geste n’est pas valide : corrigez-le avant de le garder.';
  const replaced = records.some(record => record.gesture.id === gesture.id);
  if (!replaced && records.length >= GESTURE_LIBRARY_LIMIT) return `« Mes gestes » en garde ${GESTURE_LIBRARY_LIMIT} au plus : retirez-en un d’abord.`;
  return { record: { version: GESTURE_RECORD_VERSION, gesture: structuredClone(parsed.data), savedAt }, replaced };
}

/**
 * « Mettre dans la salle »: a kept gesture added to the room's gestures, under a new id when its
 * own is taken (the label says « (2) »); its keys copied. Refused when the room has 16 gestures.
 */
export function gestureFromLibrary(gestures: Gestures, kept: RobotGesture): { gestures: RobotGesture[]; id: string } | string {
  const list = gestures ?? [];
  if (list.length >= GESTURE_LIMITS.gestures) return `Une salle a au plus ${GESTURE_LIMITS.gestures} gestes.`;
  const taken = new Set(list.map(gesture => gesture.id));
  const id = taken.has(kept.id) ? gestureIdOf(kept.id, taken) : kept.id;
  const label = id === kept.id ? kept.label : `${kept.label.slice(0, 36)} (${id.match(/-(\d+)$/)?.[1] ?? '2'})`;
  return { gestures: [...list, { id, label, keys: kept.keys.map(key => ({ ...key })) }], id };
}
