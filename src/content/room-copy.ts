/**
 * « Dupliquer la pièce » (PIECES-28, docs/253): the room again beside itself, with its look, its
 * pillars, interior walls and lamps; on every storey for a pile. Its openings stay its own: the copy
 * comes with solid walls, glued to a side of the room that is free.
 */
import { partitionRoom, roomAt } from './floor-plan';
import { nextId } from './floor-plan-ops';
import { storeyPlan } from './floor-plan-storeys';
import { accepted } from './room-levels';
import { pileOf } from './room-pile';
import { roomRects } from './room-rects';
import { floorPlanSchema, type FloorPlan } from './room';

type PlanRoom = FloorPlan['rooms'][number];
const round = (value: number) => Math.round(value * 1000) / 1000;

/** « Bureau 2 » gives « Bureau 3 », or the next number free; « Hall » gives « Hall 2 ». */
export function nextLabel(label: string, used: readonly string[]): string {
  const [, base, end] = /^(.*?)(?: (\d+))?(?: \(étage \d+\))?$/.exec(label)!;
  const suffix = / \(étage \d+\)$/.exec(label)?.[0] ?? '';
  let n = Number(end ?? 1) + 1;
  while (used.includes(`${base} ${n}${suffix}`)) n++;
  const tail = ` ${n}${suffix}`;
  return `${base!.slice(0, 40 - tail.length)}${tail}`;
}

export function copyRoom(whole: FloorPlan, id: string, alone = false): { plan: FloorPlan; id: string } | { reason: string } {
  const source = whole.rooms.find(room => room.id === id);
  if (!source) return { reason: 'Cette pièce n’existe plus.' };
  if (source.core) return { reason: 'Une cage se pose avec « Escaliers et ascenseurs » : elle ne se duplique pas ici.' };
  const rects = roomRects(source);
  const [x0, x1] = [Math.min(...rects.map(item => item.x)), Math.max(...rects.map(item => item.x + item.width))];
  const [z0, z1] = [Math.min(...rects.map(item => item.z)), Math.max(...rects.map(item => item.z + item.depth))];
  const all = whole.rooms.flatMap(room => roomRects(room));
  const [far, low] = [Math.max(...all.map(item => item.x + item.width)), Math.max(...all.map(item => item.z + item.depth))];
  // East, west, south, north of it; else past the whole level.
  const ways = [[x1 - x0, 0], [x0 - x1, 0], [0, z1 - z0], [0, z0 - z1], [far - x0, 0], [0, low - z0]] as const;
  const members = alone ? [id] : pileOf(whole, id);
  let refused: string | undefined;
  for (const [dx, dz] of ways) {
    let plan = whole;
    let made = '';
    for (const member of members) {
      const room = whole.rooms.find(item => item.id === member)!;
      const own = storeyPlan(whole, room.storey ?? 0);
      const inside = own.rooms.find(item => item.id === member)!;
      const shift = <T extends { x: number; z: number }>(item: T): T => ({ ...item, x: round(item.x + dx), z: round(item.z + dz) });
      const copy: PlanRoom = { ...shift(room), id: nextId('piece', plan.rooms), label: nextLabel(room.label, plan.rooms.map(item => item.label)) };
      if (room.parts) copy.parts = room.parts.map(shift);
      if (room.ziaZones) copy.ziaZones = room.ziaZones.map(shift);
      if (member === id) made = copy.id;
      const storeyOf = (item: { storey?: number | undefined }) => (item.storey ?? 0) === (room.storey ?? 0);
      const taken = { pillars: [...plan.pillars], partitions: [...plan.partitions], lamps: [...plan.lamps] };
      for (const item of whole.pillars) if (storeyOf(item) && roomAt(own, item.x, item.z) === inside) taken.pillars.push({ ...shift(item), id: nextId('pilier', taken.pillars) });
      for (const item of whole.lamps) if (storeyOf(item) && roomAt(own, item.x, item.z) === inside) taken.lamps.push({ ...shift(item), id: nextId('lampe', taken.lamps) });
      for (const item of whole.partitions) if (storeyOf(item) && partitionRoom(own, item) === inside) {
        const { openings, ...wall } = item;
        // A gate is an object of the level, its own: the copy keeps the hole.
        taken.partitions.push({ ...wall, id: nextId('mur', taken.partitions), points: item.points.map(([x, z]) => [round(x + dx), round(z + dz)] as [number, number]),
          ...(openings ? { openings: openings.map(({ gate: _gate, ...hole }) => { void _gate; return hole; }) } : {}) });
      }
      plan = { ...plan, rooms: [...plan.rooms, copy], ...taken };
    }
    const result = accepted(whole, floorPlanSchema.parse(plan), { id: made });
    if ('plan' in result) return result;
    refused ??= result.reason;
  }
  return { reason: refused ?? 'Pas de place à côté de cette pièce.' };
}
