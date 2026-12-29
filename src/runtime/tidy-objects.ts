import { overlapping } from './placement';
import { descendants } from '../content/hierarchy';
import type { Entity, Room } from '../content/room';
import { boxOf, isWall, type Box } from '../content/stick-to-surface';

/**
 * Several objects set in a line in one click (docs/233): evenly spread between the two at the ends,
 * or side by side from the first. The line follows the way they already lie and lines them up
 * against the wall one of them touches, or on the middle one. Pure, tested in Node.
 */
export type TidyMode = 'spread' | 'pack';

/** What moves as one: an object and all that is attached to it, or a whole assembly. */
export interface TidyUnit {
  readonly ids: readonly string[];
  readonly lead: Entity;
  readonly box: Box;
}
export interface Tidied {
  /** New places, by id. What is attached to them follows on its own. */
  readonly places: ReadonlyMap<string, Entity['position']>;
  /** Where each unit goes, for the preview. */
  readonly boxes: readonly Box[];
  readonly reason?: string;
}

const round = (value: number) => Math.round(value * 1000) / 1000;
const TOUCH = 0.03;
/** The walls, floors and ceilings of a room, those of an old level (without `structure`) too. */
export const isShell = (entity: Entity) => Boolean(entity.structure)
  || (!entity.model && !entity.importedModel && !entity.form && !entity.mechanism && entity.size.filter(value => value >= 2).length >= 2);
/** A wall to stand against: not a tall piece of furniture. */
export const isRoomWall = (entity: Entity) => isShell(entity) && isWall(entity) && entity.solid !== false;

export function tidyUnits(room: Pick<Room, 'entities'>, ids: readonly string[]): TidyUnit[] {
  const chosen = new Set(ids);
  const carried = new Set(descendants(room.entities, ids));
  const heads = room.entities.filter(entity => chosen.has(entity.id) && !carried.has(entity.id) && !isShell(entity));
  const units = new Map<string, Entity[]>();
  for (const entity of heads) {
    const key = entity.assembly ? `assembly:${entity.assembly}` : entity.id;
    units.set(key, [...units.get(key) ?? [], entity]);
  }
  return [...units.values()].map(members => {
    const boxes = members.map(boxOf);
    return {
      ids: members.map(item => item.id),
      lead: members.reduce((a, b) => (b.size[0] * b.size[2] > a.size[0] * a.size[2] ? b : a)),
      box: { min: [0, 1, 2].map(k => Math.min(...boxes.map(box => box.min[k]!))) as Box['min'], max: [0, 1, 2].map(k => Math.max(...boxes.map(box => box.max[k]!))) as Box['max'] },
    };
  });
}

const middle = (box: Box, axis: 0 | 2) => (box.min[axis] + box.max[axis]) / 2;

/** The side (−1, 1) of a unit that touches a wall across the line; 0: none. */
function wallSide(room: Pick<Room, 'entities'>, box: Box, across: 0 | 2): -1 | 0 | 1 {
  const along = across === 0 ? 2 : 0;
  for (const wall of room.entities) {
    if (!isRoomWall(wall)) continue;
    const other = boxOf(wall);
    if (other.max[1] <= box.min[1] || other.min[1] >= box.max[1] || other.max[along] <= box.min[along] || other.min[along] >= box.max[along]) continue;
    if (Math.abs(other.max[across] - box.min[across]) < TOUCH) return -1;
    if (Math.abs(other.min[across] - box.max[across]) < TOUCH) return 1;
  }
  return 0;
}

export function tidy(room: Pick<Room, 'entities'>, ids: readonly string[], mode: TidyMode): Tidied {
  const none = (reason: string): Tidied => ({ places: new Map(), boxes: [], reason });
  const units = tidyUnits(room, ids);
  if (units.length < 2) return none('Choisissez au moins deux objets.');
  const span = (axis: 0 | 2) => Math.max(...units.map(unit => middle(unit.box, axis))) - Math.min(...units.map(unit => middle(unit.box, axis)));
  const along: 0 | 2 = span(0) >= span(2) ? 0 : 2;
  const across: 0 | 2 = along === 0 ? 2 : 0;
  const sorted = [...units].sort((a, b) => middle(a.box, along) - middle(b.box, along));
  const width = (unit: TidyUnit) => unit.box.max[along] - unit.box.min[along];
  // Across the line: flush with the wall one of them touches, else centred on the middle one.
  const against = sorted.map(unit => ({ unit, side: wallSide(room, unit.box, across) })).find(item => item.side);
  const centres = sorted.map(unit => middle(unit.box, across)).sort((a, b) => a - b);
  const line = centres[Math.floor(centres.length / 2)]!;
  const shiftAcross = (unit: TidyUnit) => (!against ? line - middle(unit.box, across)
    : against.side < 0 ? against.unit.box.min[across] - unit.box.min[across] : against.unit.box.max[across] - unit.box.max[across]);
  const total = sorted.reduce((sum, unit) => sum + width(unit), 0);
  const free = sorted.at(-1)!.box.max[along] - sorted[0]!.box.min[along] - total;
  if (mode === 'spread' && free < -1e-3) return none('Pas assez de place entre le premier et le dernier : écartez-les, ou choisissez « Côte à côte ».');
  const gap = mode === 'pack' ? 0 : free / (sorted.length - 1);
  const places = new Map<string, Entity['position']>();
  const boxes: Box[] = [];
  let at = sorted[0]!.box.min[along];
  for (const unit of sorted) {
    const move: [number, number, number] = [0, 0, 0];
    move[along] = at - unit.box.min[along];
    move[across] = shiftAcross(unit);
    at += width(unit) + gap;
    boxes.push({ min: unit.box.min.map((value, k) => value + move[k]!) as Box['min'], max: unit.box.max.map((value, k) => value + move[k]!) as Box['max'] });
    for (const id of unit.ids) {
      const from = room.entities.find(entity => entity.id === id)!.position;
      places.set(id, [round(from[0] + move[0]), from[1], round(from[2] + move[2])]);
    }
  }
  // Nothing may end inside something else that stays where it is.
  const carried = new Set([...ids, ...descendants(room.entities, ids)]);
  const still = { entities: room.entities.filter(entity => !carried.has(entity.id)) };
  for (const unit of units) {
    const before = overlapping(still, unit.lead);
    const blocker = overlapping(still, { ...unit.lead, position: places.get(unit.lead.id)! });
    if (blocker && blocker.id !== before?.id) return { places: new Map(), boxes, reason: `« ${unit.lead.label} » toucherait « ${blocker.label} ».` };
  }
  return { places, boxes };
}

/** The room with those places. */
export const withPlaces = <R extends Pick<Room, 'entities'>>(room: R, places: Tidied['places']): R => ({
  ...room, entities: room.entities.map(entity => (places.has(entity.id) ? { ...entity, position: places.get(entity.id)! } : entity)),
});
