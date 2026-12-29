// docs/230: rooms in a row, one every 4 m, closed by doors that do not open by themselves.
import { demoRoom } from '../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../src/content/floor-plan-data';
import { roomSchema } from '../../src/content/room-migrations';
import type { Room } from '../../src/content/room';

type Extra = Record<string, unknown>;
const { floor, ceiling, walls } = ROOM_THEMES.office;
export const thing = (id: string, x: number, mechanism?: Extra, more: Extra = {}) =>
  ({ id, label: id, position: [x, 0.5, 1], size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false, ...(mechanism ? { mechanism } : {}), ...more });
export const lever = (id: string, x: number) => thing(id, x, { type: 'switch', initial: false });
export const goal = (x: number, locked = false) => thing('fin', x, { type: 'exit', locked }, { label: 'Fin du niveau' });
/** The door between two neighbours: `door('b')` leads to « b » from the room on its left. */
export const door = (id: string) => `plan-door-vers-${id}`;

/** `row(['a', 'b', 'c'])`: R-01 starts in « a »; « a » spans x 0 to 4, « b » x 4 to 8, and so on. */
export function row(names: readonly string[], { entities = [], links = [], doors = {}, plan = {}, ...rest }: { entities?: Extra[]; links?: Extra[]; doors?: Record<string, Extra>; plan?: Extra } & Extra = {}): Room {
  const base = demoRoom({
    version: 1, height: 2.8, wall: 0.15,
    rooms: names.map((id, index) => ({ id, label: `Pièce ${id.toUpperCase()}`, x: index * 4, z: 0, width: 4, depth: 4, floor, ceiling, walls })),
    doors: names.slice(1).map((id, index) => ({ id: `vers-${id}`, x: (index + 1) * 4, z: 2, kind: 'door', auto: false, ...doors[id] })), ...plan,
  } as never, 'parcours', 'Parcours', { spawn: [2, 0, 2], entities: () => [] } as never);
  return roomSchema.parse({ ...base, ...rest, entities: [...base.entities, ...entities], links: [...base.links, ...links] });
}
