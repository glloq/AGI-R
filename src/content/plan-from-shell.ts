import { rebuiltByPlan, singleRoomPlan } from './floor-plan';
import type { FloorPlan, Room } from './room';
import { roomShell } from './room-styles';

/**
 * A room without a floor plan (a model of « Nouvelle salle », an old room built of slabs) opened in
 * the plan 2D (lot BUGS-1, greg 2026-12-16): the plan starts from its own shell — one room where
 * its floor and walls stand — instead of a default room drawn inside it, and applying the plan
 * replaces that shell. Before, the default room of the plan was built inside the old walls: a
 * room in the room.
 */

const round = (value: number) => Math.round(value * 100) / 100;

/** The shell's slabs and walls (ids), or undefined when the room has a plan or no shell. */
function oldShell(room: Pick<Room, 'entities' | 'floorPlan'>) {
  if (room.floorPlan) return undefined;
  const shell = roomShell(room);
  const floor = shell.floor[0];
  if (!floor || shell.walls.length < 2) return undefined;
  return { ...shell, floor };
}

/** The plan of one room matching the shell of a room without plan (undefined: nothing to match). */
export function planFromShell(room: Pick<Room, 'entities' | 'floorPlan'>): FloorPlan | undefined {
  const shell = oldShell(room);
  if (!shell) return undefined;
  const wall = Math.min(0.4, Math.max(0.05, ...shell.walls.map(item => Math.min(item.size[0], item.size[2]))));
  const width = round(Math.max(2, shell.floor.size[0] - 2 * wall));
  const depth = round(Math.max(2, shell.floor.size[2] - 2 * wall));
  const height = round(Math.max(2, Math.min(4, ...shell.walls.map(item => item.size[1]))));
  const plan = singleRoomPlan(width, depth, height);
  const [x, , z] = shell.floor.position;
  return { ...plan, rooms: plan.rooms.map(item => ({ ...item, x: round(x - width / 2), z: round(z - depth / 2) })) };
}

/** The room without its old shell (floor, ceiling, walls), so that the plan's own takes its place. */
export function withoutOldShell<T extends Pick<Room, 'entities' | 'floorPlan'>>(room: T): T {
  const shell = oldShell(room);
  if (!shell) return room;
  const gone = new Set([...shell.floor ? [shell.floor] : [], ...shell.ceiling, ...shell.walls].map(item => item.id));
  // roomShell's floor list may hold several slabs: all of them go.
  for (const item of roomShell(room).floor) gone.add(item.id);
  return { ...room, entities: room.entities.filter(item => !gone.has(item.id)) };
}

/**
 * A level without floor plan (a model of « Une pièce toute faite », an old file) given one, so that the
 * tools of the 3D view shape its rooms: its own shell as a room, or a first room when it has none
 * (PIECES-24, greg 2026-12-28: no detour by the plan 2D). The room itself when it has a plan.
 */
export function withFloorPlan(room: Room): Room {
  return room.floorPlan ? room : rebuiltByPlan(withoutOldShell(room), planFromShell(room) ?? singleRoomPlan());
}
