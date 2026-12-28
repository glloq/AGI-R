import { entityBoxes, standsAt } from './entity-boxes';
import { roomAtPoint } from './floor-plan';
import { storeyElevation } from './floor-plan-storeys';
import { createPiece } from './pieces';
import type { Rect } from './plan-rects';
import { inRoom, roomFloorY, roomRects } from './room-rects';
import type { Entity, Room } from './room';

/** A robot in a doorway is not in the room yet: the zone stops this far from the walls (m). */
const FROM_WALLS = 0.3;
/** The boxes a zone may have (`colliders` of the schema): the largest are kept. */
const MOST_BOXES = 12;
const round = (value: number) => Math.round(value * 1000) / 1000;
const fraction = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1e6) / 1e6));
const area = (rect: Rect) => rect.width * rect.depth;

/**
 * The ground of a room of several rectangles, `FROM_WALLS` inside its walls, cut into rectangles that
 * touch, the largest first. No gap where two parts of the room meet: there is no wall there, and
 * going from one to the other is neither leaving nor entering.
 */
function insideWalls(rects: readonly Rect[]): Rect[] {
  const lines = (ends: number[]) => [...new Set(ends.flatMap(end => [end - FROM_WALLS, end, end + FROM_WALLS]).map(round))].sort((a, b) => a - b);
  const xs = lines(rects.flatMap(rect => [rect.x, rect.x + rect.width])), zs = lines(rects.flatMap(rect => [rect.z, rect.z + rect.depth]));
  const middles = (ends: readonly number[], from: number, to: number) => {
    const cuts = [from, ...ends.filter(end => end > from && end < to), to];
    return cuts.slice(1).map((end, k) => (end + cuts[k]!) / 2);
  };
  // A cell is kept when everything within `FROM_WALLS` of its middle is in the room.
  const free = xs.slice(1).map((right, i) => zs.slice(1).map((far, j) => {
    const x = (xs[i]! + right) / 2, z = (zs[j]! + far) / 2;
    return middles(xs, x - FROM_WALLS, x + FROM_WALLS).every(px => middles(zs, z - FROM_WALLS, z + FROM_WALLS)
      .every(pz => rects.some(rect => px > rect.x && px < rect.x + rect.width && pz > rect.z && pz < rect.z + rect.depth)));
  }));
  const found: Rect[] = [];
  while (found.length < MOST_BOXES) {
    let best: { rect: Rect; cells: readonly [number, number, number, number] } | undefined;
    for (let i = 0; i < free.length; i++) for (let j = 0; j < free[i]!.length; j++) {
      let end = free[i]!.length;
      for (let right = i; right < free.length && free[right]![j]; right++) {
        for (let k = j; k < end; k++) if (!free[right]![k]) end = k;
        const rect = { x: xs[i]!, z: zs[j]!, width: xs[right + 1]! - xs[i]!, depth: zs[end]! - zs[j]! };
        if (!best || area(rect) > area(best.rect) + 1e-9) best = { rect, cells: [i, right, j, end] };
      }
    }
    if (!best) break;
    found.push(best.rect);
    const [left, right, near, end] = best.cells;
    for (let i = left; i <= right; i++) free[i]!.fill(false, near, end);
  }
  return found;
}

/**
 * The zone stretched over the room of the plan it stands in (docs/200): most zones of a level watch
 * a whole room. A room of several rectangles takes a zone of several boxes. Undefined outside the rooms.
 */
export function zoneOverRoom(room: Pick<Room, 'floorPlan'>, zone: Entity): { readonly zone: Entity; readonly label: string } | undefined {
  const plan = room.floorPlan;
  const [x, y, z] = standsAt(zone);
  const found = plan && roomAtPoint(plan, x, y, z);
  if (!plan || !found || !inRoom(found, x, z)) return undefined;
  const base = storeyElevation(plan, found.storey ?? 0) + roomFloorY(found);
  const rects = roomRects(found);
  const boxes = rects.length > 1 ? insideWalls(rects) : [];
  const plain = { ...zone };
  delete plain.colliders;
  const over = (x: number, z: number, width: number, depth: number): Entity => ({ ...plain,
    position: [round(x + width / 2), round(base + zone.size[1] / 2), round(z + depth / 2)], size: [round(width), zone.size[1], round(depth)] });
  if (boxes.length < 2) {
    // One rectangle, or parts that make one together; a narrow one is still watched along its middle.
    const { x: left, z: near, width, depth } = boxes[0] ?? [...rects].sort((a, b) => area(b) - area(a))[0]!;
    const inset = boxes.length ? 0 : FROM_WALLS;
    const [w, d] = [Math.max(0.5, width - 2 * inset), Math.max(0.5, depth - 2 * inset)];
    return { label: found.label, zone: over(left + (width - w) / 2, near + (depth - d) / 2, w, d) };
  }
  const left = Math.min(...boxes.map(box => box.x)), near = Math.min(...boxes.map(box => box.z));
  const width = Math.max(...boxes.map(box => box.x + box.width)) - left, depth = Math.max(...boxes.map(box => box.z + box.depth)) - near;
  return { label: found.label, zone: { ...over(left, near, width, depth), colliders: boxes.map(box => ({
    min: [fraction((box.x - left) / width), 0, fraction((box.z - near) / depth)],
    max: [fraction((box.x + box.width - left) / width), 1, fraction((box.z + box.depth - near) / depth)],
  })) } };
}

/** Whether two zones hold the same ground, to within 5 cm. */
export function sameGround(a: Entity, b: Entity) {
  const [these, those] = [entityBoxes(a), entityBoxes(b)];
  return these.length === those.length && these.every((box, index) => ([0, 2] as const).every(k =>
    Math.abs(box.position[k] - those[index]!.position[k]) < 0.05 && Math.abs(box.size[k] - those[index]!.size[k]) < 0.05));
}

/**
 * docs/219: « R-01 entre dans “Hall” » needs a zone over that room. The one already laid there, else a
 * new one, over every rectangle of the room. Undefined for an unknown room.
 */
export function zoneWatching(room: Pick<Room, 'entities' | 'floorPlan' | 'robotScale'>, roomId: string): { readonly zone: Entity; readonly made: boolean } | undefined {
  const plan = room.floorPlan;
  const found = plan?.rooms.find(item => item.id === roomId);
  if (!plan || !found) return undefined;
  const rect = [...roomRects(found)].sort((a, b) => area(b) - area(a))[0]!;
  const fresh = createPiece(room, 'zone', rect.x + rect.width / 2, rect.z + rect.depth / 2);
  const y = storeyElevation(plan, found.storey ?? 0) + roomFloorY(found) + fresh.size[1] / 2;
  const over = zoneOverRoom(room, { ...fresh, position: [fresh.position[0], y, fresh.position[2]] });
  if (!over) return undefined;
  const same = room.entities.find(item => item.mechanism?.type === 'zone' && !item.mechanism.pit && !item.mechanism.checkpoint && !item.structure
    && Math.abs(item.position[1] - y) < 1 && sameGround(item, over.zone));
  return same ? { zone: same, made: false } : { zone: { ...over.zone, label: `Pièce · ${found.label}`.slice(0, 80) }, made: true };
}
