import type { Rect } from './plan-rects';

/**
 * The rectangles of a room of the plan, apart from the tools that edit them (plan-rects.ts) and
 * from the themes (floor-plan-data.ts): the game reads them for its room grid and loads neither.
 */

/** The rectangles of a room: its main rectangle, then its parts. */
export function roomRects(room: Rect & { readonly parts?: readonly Rect[] }): Rect[] {
  return [{ x: room.x, z: room.z, width: room.width, depth: room.depth }, ...(room.parts ?? [])];
}

/** Whether a point of the ground lies strictly inside a room. */
export function inRoom(room: Rect & { readonly parts?: readonly Rect[] }, x: number, z: number) {
  return roomRects(room).some(item => x > item.x && x < item.x + item.width && z > item.z && z < item.z + item.depth);
}
