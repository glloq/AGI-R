import type { Entity } from './room';

/** Each object behind the door of a cabinet, and that door: not drawn in play while it is shut. */
export function behindDoors(entities: readonly Entity[]): ReadonlyMap<string, string> {
  const behind = new Map<string, string>();
  for (const door of entities) {
    if (door.model !== 'cabinet-door' || !door.parent || door.mechanism?.type !== 'door') continue;
    const axis = door.size[0] < door.size[2] ? 0 : 2, across = 2 - axis;
    for (const { id, parent, position, size } of entities) {
      if (id === door.id || parent !== door.parent) continue;
      const within = (k: number) => Math.abs(position[k]! - door.position[k]!) + size[k]! / 2 <= door.size[k]! / 2 + 0.01;
      const deep = Math.abs(position[axis]! - door.position[axis]!);
      if (within(1) && within(across) && deep < 0.2) behind.set(id, door.id);
    }
  }
  return behind;
}
