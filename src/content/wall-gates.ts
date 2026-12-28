import { withoutEntities } from './entity-uses';
import type { Entity, Room, WallOpening } from './room';
import { holesOf, partLengths, type Ground } from './wall-openings';

/*
 * The gates of the openings of low walls and interior walls (question 3192, docs/206): objects of the
 * level, doors like any other to command and dress, that the Studio keeps in their opening whatever
 * moves the wall.
 */

const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** A wall that may be opened: where it stands, how tall, how thick. */
interface Opened { readonly points: readonly Ground[]; readonly base: readonly number[]; readonly height: number; readonly thickness: number; readonly openings: readonly WallOpening[] }

function openedWalls(room: Pick<Room, 'routes' | 'floorPlan' | 'entities'>): Opened[] {
  const low = (room.routes ?? []).flatMap((route): Opened[] => {
    const wall = route as typeof route & { kind?: string; openings?: WallOpening[]; height?: number; radius?: number };
    if (wall.kind !== 'low-wall' || !wall.openings?.some(opening => opening.gate)) return [];
    const points = wall.points as readonly (readonly [number, number, number])[];
    return [{ points: points.map(([x, , z]) => [x, z]), base: points.map(point => point[1]), height: wall.height ?? 1, thickness: 2 * (wall.radius ?? 0.05), openings: wall.openings }];
  });
  const inner = (room.floorPlan?.partitions ?? []).flatMap((wall): Opened[] => {
    if (!wall.openings?.some(opening => opening.gate)) return [];
    // Its height and its foot are those of the boxes the plan drew.
    const boxes = room.entities.filter(entity => entity.structure === 'wall' && entity.id.startsWith(`plan-partition-${wall.id}-`) && /^\d+$/.test(entity.id.slice(`plan-partition-${wall.id}-`.length)));
    if (!boxes.length) return [];
    const foot = Math.min(...boxes.map(item => item.position[1] - item.size[1] / 2)), top = Math.max(...boxes.map(item => item.position[1] + item.size[1] / 2));
    return [{ points: wall.points, base: wall.points.map(() => foot), height: top - foot, thickness: Math.min(...boxes.map(item => Math.min(item.size[0], item.size[2]))), openings: wall.openings }];
  });
  return [...low, ...inner];
}

/** Every gate an opening names. */
export const gatesOf = (room: Pick<Room, 'routes' | 'floorPlan'>): string[] =>
  [...(room.routes ?? []) as { openings?: WallOpening[] }[], ...room.floorPlan?.partitions ?? []].flatMap(wall => (wall.openings ?? []).flatMap(opening => (opening.gate ? [opening.gate] : [])));

/** Where the gate of an opening stands, its size, and how it opens: into the wall beside it, or down where the wall is too short. */
function gatePlace(wall: Opened, id: string) {
  const lengths = partLengths(wall.points), all = holesOf(lengths, wall.height, wall.openings);
  for (const [part, holes] of all.entries()) {
    const hole = holes.find(item => wall.openings[item.index]!.gate === id);
    if (!hole) continue;
    const [a, b] = [wall.points[part]!, wall.points[part + 1]!], length = lengths[part]!, along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length] as const;
    // Askew, an object of the level cannot follow the wall: the opening stays open.
    if (Math.min(Math.abs(along[0]), Math.abs(along[1])) > 1e-3) return undefined;
    const middle = (hole.s0 + hole.s1) / 2, wide = hole.s1 - hole.s0, tall = hole.y1 - hole.y0, deep = Math.max(0.03, Math.min(0.06, wall.thickness - 0.03));
    const others = holes.filter(item => item !== hole && item.y0 < hole.y1 && item.y1 > hole.y0);
    const before = hole.s0 - Math.max(0, ...others.filter(item => item.s1 <= hole.s0 + EPS).map(item => item.s1)), after = Math.min(length, ...others.filter(item => item.s0 >= hole.s1 - EPS).map(item => item.s0)) - hole.s1;
    // The part it slides into hides it whole; else it sinks.
    const slide = Math.max(before, after) >= wide - 0.02 ? (after >= before ? wide - 0.02 : 0.02 - wide) : undefined;
    const flat = Math.abs(along[0]) > 0.5, foot = wall.base[part]! + (wall.base[part + 1]! - wall.base[part]!) * middle / length;
    return {
      position: [round(a[0] + along[0] * middle), round(foot + hole.y0 + tall / 2), round(a[1] + along[1] * middle)] as [number, number, number],
      size: (flat ? [round(wide), round(tall - 0.01), deep] : [deep, round(tall - 0.01), round(wide)]) as [number, number, number],
      travel: (slide === undefined ? [0, -round(tall), 0] : [round(along[0] * slide), 0, round(along[1] * slide)]) as [number, number, number],
    };
  }
  return undefined;
}

/** The gate of a new opening: a plain metal leaf the author dresses and commands like any door. */
export const newGate = (id: string): Entity => ({
  id, label: 'Portillon', position: [0, 0, 0], size: [1, 1, 0.06], color: '#c9992e', solid: true, surface: { material: 'brushed-metal' },
  mechanism: { type: 'door', travel: [0, -1, 0], seconds: 0.5 },
} as unknown as Entity);

/**
 * The room with every gate in its opening, whatever moved the wall; a gate whose opening went since
 * `before` goes too. Called by the Studio at every change, like the boxes of a solid pipe. The same
 * room when nothing changes.
 */
export function withWallGates(whole: Room, before?: Pick<Room, 'routes' | 'floorPlan'>): Room {
  const named = new Set(gatesOf(whole)), gone = new Set((before ? gatesOf(before) : []).filter(id => !named.has(id) && whole.entities.some(entity => entity.id === id)));
  const room = gone.size ? withoutEntities(whole, gone) : whole;
  if (!named.size) return room;
  const places = new Map(openedWalls(room).flatMap(wall => wall.openings.flatMap(({ gate }) => {
    const place = gate === undefined ? undefined : gatePlace(wall, gate);
    return place ? [[gate!, place] as const] : [];
  })));
  let changed = false;
  const entities = room.entities.map(entity => {
    const place = places.get(entity.id);
    if (!place || entity.mechanism?.type !== 'door') return entity;
    if (JSON.stringify([entity.position, entity.size, entity.mechanism.travel]) === JSON.stringify([place.position, place.size, place.travel])) return entity;
    changed = true;
    return { ...entity, position: place.position, size: place.size, mechanism: { ...entity.mechanism, travel: place.travel } } as Entity;
  });
  return changed ? { ...room, entities } : room;
}
