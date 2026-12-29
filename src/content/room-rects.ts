import type { Rect } from './plan-rects';
import type { FloorPlan } from './room';

/**
 * The rectangles of a room of the plan, apart from the tools that edit them (plan-rects.ts) and
 * from the themes (floor-plan-data.ts): the game reads them for its room grid and loads neither.
 */

/** The rectangles of a room: its main rectangle, then its parts. */
export function roomRects(room: Rect & { readonly parts?: readonly Rect[] }): Rect[] {
  return [{ x: room.x, z: room.z, width: room.width, depth: room.depth }, ...(room.parts ?? [])];
}

/** Height of a room's floor over the floor of its storey: where the room is set (PIECES-23), and its raised floor. */
export const roomFloorY = (room?: { readonly elevation?: number | undefined; readonly raise?: number | undefined }) => (room?.elevation ?? 0) + (room?.raise ?? 0);
/** Height of a room's ceiling over the floor of its storey. */
export const roomCeilingY = (plan: { readonly height: number }, room?: { readonly elevation?: number | undefined; readonly height?: number | undefined }) => (room?.elevation ?? 0) + (room?.height ?? plan.height);

/** Whether a point of the ground lies strictly inside a room. */
export function inRoom(room: Rect & { readonly parts?: readonly Rect[] }, x: number, z: number) {
  return roomRects(room).some(item => x > item.x && x < item.x + item.width && z > item.z && z < item.z + item.depth);
}

export type RoomLightMode = NonNullable<FloorPlan['rooms'][number]['light']>;

/**
 * The ambience inside a room in a light mode (EX-1, ADR 0145), times this colour: the fill suns
 * carry the ambience (ADR 0137), a lamp alone would not tint a room. Apart from the plan's data
 * (`ROOM_LIGHT_MODES` of floor-plan-data.ts), here with the rectangles: the game's renderer reads only these.
 */
export const ROOM_LIGHT_TINTS: Record<RoomLightMode, readonly [number, number, number]> = {
  cold: [0.82, 0.92, 1.12], warm: [1.08, 0.86, 0.62], emergency: [0.42, 0.07, 0.06], green: [0.3, 0.78, 0.38], dim: [0.4, 0.42, 0.48], dark: [0, 0, 0],
};

/** The ambience of a room whose whole ceiling glows rises a notch (MS-3, « plafond lumineux »). */
export const GLOW_LIFT = 1.25;

/**
 * The colour a room's ambience is multiplied by: its light mode's (EX-1), else `fallback` (a dark
 * room's), lifted a notch when its ceiling glows (MS-3) and scaled by its strength (`lightLevel`);
 * undefined when unchanged (white: the level's light as it is).
 */
/**
 * The plan's rooms as they are lit (lot ASC-3): the shaft of a lift with a cabin is lit by its
 * cabin's ceiling, in a warm light, even when it was cut from a dark room (its own light copied
 * from it): open on that dark room, its light spills out by the doorway (GR-5c), not the reverse.
 */
export function litShafts<P extends { readonly rooms: readonly { readonly core?: string | undefined; readonly light?: RoomLightMode | undefined }[]; readonly lifts?: readonly { readonly core?: string | undefined }[] | undefined }>(plan: P): P {
  const cabins = new Set((plan.lifts ?? []).flatMap(lift => (lift.core ? [lift.core] : [])));
  if (!cabins.size) return plan;
  const dim = new Set<string>(['emergency', 'dim', 'dark']);
  return { ...plan, rooms: plan.rooms.map(room => (room.core && cabins.has(room.core) && room.light && dim.has(room.light) ? { ...room, light: 'warm' } : room)) };
}

export function roomTint(room: { readonly light?: RoomLightMode; readonly fixtures?: { readonly kind: string }; readonly lightLevel?: number }, fallback?: readonly [number, number, number]): readonly [number, number, number] | undefined {
  const base = room.light ? ROOM_LIGHT_TINTS[room.light] : fallback;
  const lift = (room.fixtures?.kind === 'glow' && room.light !== 'dark' ? GLOW_LIFT : 1) * (room.lightLevel ?? 1);
  if (lift === 1) return base;
  const [r, g, b] = base ?? [1, 1, 1];
  return [r * lift, g * lift, b * lift];
}

/** Length before the low end of a duct's continuous slope that R-01 folded, end to end, still takes when its front already climbs (m). */
export const DUCT_SLOPE_LEAD = 0.4;
/** The furthest the roof of a duct bends from the bend of its floor (m): less than what is left flat round each of its points. */
const ROOF_BEND = 0.3;
/**
 * Where the roof of a duct bends over a bend of its floor (lot CONDUITS-20, greg 2026-12-29 « toujours
 * la même hauteur, peu importe leurs angles »), as a pipe cut and welded at an angle: the inside keeps
 * its height, measured square to the floor, on both sides. `before` and `after`: the slopes there
 * (rise over run, increasing axis); `run`: the shortest slope at that bend. `shift`: how far along the
 * axis the roof bends; `lift`: its height there over the floor's bend.
 */
export function ductBend(before: number, after: number, height: number, run = Infinity) {
  const most = Math.min(ROOF_BEND, run / 2);
  const shift = Math.min(most, Math.max(-most, -height * Math.tan((Math.atan(before) + Math.atan(after)) / 2)));
  return { shift, lift: after ? before * shift + height * Math.hypot(1, before) : height };
}
