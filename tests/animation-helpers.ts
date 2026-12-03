import { createClosedRoom } from '../src/content/room-builder';
import type { Entity, Room } from '../src/content/room';
import type { World } from '../src/runtime/world';

export const TICK = 1 / 30;
type Input<T> = T extends object ? { [K in keyof T]?: Input<T[K]> } : T;

/** A closed 8 × 8 m room with the given entities, links and animations (parsed by World or roomSchema). */
export function animatedRoom(extra: { entities?: unknown[]; links?: unknown[]; animations?: unknown }): Room {
  const room = createClosedRoom('anim-test', 'Animations', { width: 8, depth: 8, height: 3 });
  return { ...room, entities: [...room.entities, ...(extra.entities ?? []) as Entity[]], links: (extra.links ?? []) as Room['links'], animations: extra.animations as Room['animations'] };
}

export const prop = (id: string, position: [number, number, number], size: [number, number, number] = [0.4, 0.4, 0.4], solid = false, more: Input<Entity> = {}) =>
  ({ id, label: id, position, size, color: '#8899aa', solid, ...more });
export const light = (id: string, position: [number, number, number] = [0, 2.6, 0], on = false) =>
  ({ id, label: id, position, size: [0.3, 0.1, 0.3], color: '#ffffff', solid: false, mechanism: { type: 'light', kind: 'point', intensity: 2, range: 6, on } });
export const toggle = (id: string, position: [number, number, number] = [3, 0.5, 3], initial = false) =>
  ({ id, label: id, position, size: [0.2, 0.2, 0.2], color: '#ffcc00', solid: false, mechanism: { type: 'switch', initial } });
export const logic = (id: string, mechanism: Record<string, unknown>, position: [number, number, number] = [3.5, 0.1, -3.5]) =>
  ({ id, label: id, position, size: [0.15, 0.13, 0.15], color: '#445566', solid: false, mechanism });

export function ticks(world: World, count: number, throttle = 0, steering = 0) {
  for (let i = 0; i < count; i++) world.drive(throttle, steering, TICK);
}

export const clipState = (world: World, id: string) => world.animation!.describe().find(clip => clip.id === id)!;
export const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
