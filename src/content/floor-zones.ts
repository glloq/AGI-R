import type { FloorPlan } from './room';
import { intersection, subtractAll, type Rect } from './plan-rects';

/**
 * Zones of a room's floor (question 3193, docs/206): a rug, a running track, a lawn, a yellow box. A
 * rectangle with its own material and colour, laid on the floor, with or without a border. Its place is
 * measured from the room's north-west corner, so that it follows the room. A later zone lies over the
 * earlier ones. Nothing bumps into it. Pure.
 */
type PlanRoom = FloorPlan['rooms'][number];
export type FloorZone = NonNullable<PlanRoom['floorZones']>[number];

/** Most zones a room, smallest side, what a border starts with, and how far zones stand off the floor (m). */
export const FLOOR_ZONE = { most: 16, least: 0.1, border: 0.08, borderColor: '#e2b13c', lift: 0.003, over: 0.002 } as const;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** A zone where it stands in the level. */
export const zoneRect = (room: Pick<PlanRoom, 'x' | 'z'>, zone: Pick<FloorZone, 'x' | 'z' | 'width' | 'depth'>): Rect => ({ x: round(room.x + zone.x), z: round(room.z + zone.z), width: zone.width, depth: zone.depth });
/** A new zone on the rectangle drawn in the level. */
export const newFloorZone = (room: Pick<PlanRoom, 'x' | 'z'>, rect: Rect): FloorZone => ({ x: round(rect.x - room.x), z: round(rect.z - room.z), width: round(rect.width), depth: round(rect.depth), finish: { material: 'carpet', tint: '#b5303a' } });
/** Without a drawing: the middle of the room's largest part, a third of it kept free all round. */
export function middleZone(room: Pick<PlanRoom, 'x' | 'z'>, parts: readonly Rect[]): FloorZone {
  const part = [...parts].sort((a, b) => b.width * b.depth - a.width * a.depth)[0]!;
  const [width, depth] = [Math.max(0.5, Math.round(part.width * 5) / 10), Math.max(0.5, Math.round(part.depth * 5) / 10)];
  return newFloorZone(room, { x: part.x + (part.width - width) / 2, z: part.z + (part.depth - depth) / 2, width, depth });
}

/** What a zone covers of the floor `parts` (the room's rectangles inside its walls): its middle and its border, in rectangles. */
export function zonePieces(room: Pick<PlanRoom, 'x' | 'z'>, zone: FloorZone, parts: readonly Rect[]): { readonly inner: Rect[]; readonly border: Rect[] } {
  const whole = zoneRect(room, zone), edge = zone.border ? Math.min(zone.border.width, whole.width / 2, whole.depth / 2) : 0;
  const cut = (rects: readonly Rect[]) => parts.flatMap(part => rects.flatMap(rect => { const met = intersection(part, rect); return met && met.width > 1e-3 && met.depth > 1e-3 ? [met] : []; }));
  if (!edge) return { inner: cut([whole]), border: [] };
  const middle = { x: whole.x + edge, z: whole.z + edge, width: whole.width - 2 * edge, depth: whole.depth - 2 * edge };
  const hollow = middle.width > 1e-3 && middle.depth > 1e-3;
  return { inner: hollow ? cut([middle]) : [], border: cut(hollow ? subtractAll([whole], [middle]) : [whole]) };
}

/** How many of the earlier zones lie under each one: it stands off the floor by as much. */
export function zoneLayers(zones: readonly FloorZone[]): number[] {
  const layers: number[] = [];
  zones.forEach((zone, index) => layers.push(Math.max(0, ...zones.slice(0, index).map((other, at) => (intersection(zone, other) ? layers[at]! + 1 : 0)))));
  return layers;
}
