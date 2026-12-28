import { lineOfPiece, lineSides, withConveyorLine } from './conveyor-line';
import type { Entity, Room } from './room';

/**
 * A belt made longer where it goes (lot USINE-3, docs/172), so that a machine laid after the last
 * one has its place. One laid by points keeps them: the last one moves. The way out at its end, and
 * its sensor, go with that end. Pure.
 */

/** How far from the end of a belt what stands there goes with it (m). */
const END = 0.6;
const tidy = (value: number) => Number(value.toFixed(3));

/** Where a belt ends, the way it goes: its axis, the sign of that way, and the edge along it. */
export function beltEnd(belt: Entity): { readonly axis: 0 | 2; readonly way: 1 | -1; readonly edge: number } | undefined {
  if (belt.mechanism?.type !== 'conveyor' || belt.shape === 'ramp' || belt.shape === 'curve') return undefined;
  const axis = belt.mechanism.axis === 'x' ? 0 : 2;
  const way = belt.mechanism.speed < 0 ? -1 : 1;
  return { axis, way, edge: belt.position[axis] + way * belt.size[axis] / 2 };
}

/** What moves with the end of a belt: the volumes that take the pieces away there. */
export function atEnd(room: Pick<Room, 'entities'>, belt: Entity): Entity[] {
  const end = beltEnd(belt);
  if (!end) return [];
  const { axis, way, edge } = end;
  const across = axis ? 0 : 2;
  return room.entities.filter(({ mechanism, position, size }) => mechanism?.type === 'part-exit' && (edge - position[axis]) * way < END && Math.abs(position[axis] - edge) < END + size[axis] / 2
    && Math.abs(position[across] - belt.position[across]) < (size[across] + belt.size[across]) / 2 && Math.abs(position[1] - belt.position[1]) < 1);
}

/** The room with the belt `id` longer by `by` metres where it goes; or why not. */
export function lengthened(room: Room, id: string, by: number): Room | string {
  const belt = room.entities.find(entity => entity.id === id);
  const end = belt && beltEnd(belt);
  if (!belt || !end) return 'Ce tapis ne s’allonge pas tout seul.';
  const { axis, way, edge } = end;
  const follow = new Set(atEnd(room, belt).map(entity => entity.id));
  const moved = (entity: Entity, step: number): Entity => ({ ...entity, position: entity.position.map((value, k) => (k === axis ? tidy(value + way * step) : value)) as Entity['position'] });
  let next: Room;
  const line = lineOfPiece(room, belt);
  if (line) {
    const sides = lineSides(line.points);
    // The end of the line it is: its last point, or its first when it runs the other way.
    const point = [0, line.points.length - 1].find(k => Math.abs(line.points[k]![axis] - edge) < 0.01 && sides[k ? sides.length - 1 : 0]?.axis === axis
      && Math.abs(line.points[k]![axis ? 0 : 2] - belt.position[axis ? 0 : 2]) < 0.01);
    if (point === undefined) return 'Ce tapis continue par un autre : allongez la ligne avec l’outil Convoyeurs.';
    const made = withConveyorLine(room, { ...line, points: line.points.map((at, k) => (k === point ? at.map((value, along) => (along === axis ? tidy(value + way * by) : value)) as unknown as typeof at : at)) });
    if ('reason' in made) return made.reason;
    next = made.room;
  } else {
    next = { ...room, entities: room.entities.map(entity => (entity.id === id ? { ...moved(entity, by / 2), size: entity.size.map((value, k) => (k === axis ? tidy(value + by) : value)) as Entity['size'] } : entity)) };
  }
  return { ...next, entities: next.entities.map(entity => (follow.has(entity.id) ? moved(entity, by) : entity)) };
}
