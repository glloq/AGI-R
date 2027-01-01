import { collisionBodies, routeBodies, worldBox } from './collision-bodies';
import { dressedEntities, type Garnish } from './dressed-prefabs';
import { storeyElevation, stairsShape } from './floor-plan-storeys';
import { FURNISH_THEMES, type FurnishTheme, type FurnishUnit, type UnitPart } from './furnish-themes';
import { createPiece } from './pieces';
import { R01_BOX } from './robot-passage';
import { inRoom, roomCeilingY, roomFloorY, roomRects } from './room-rects';
import { rotateEntity, turnEntity } from './room-edit';
import { ROOM_LIMITS, type Entity, type FloorPlan, type Room } from './room';

/**
 * « Meubler » (docs/241): a room of the plan filled with the furniture of a theme, another way each
 * time. The Lab works it out and writes ordinary objects: the level keeps no trace of the theme, the
 * game loads nothing of this. Pure: the same level and the same `seed` give the same furniture.
 *
 * The rules the furniture follows: it stands against whole walls only (those round the room, and both
 * faces of the interior walls), leaves the front of every opening and of everything that works free,
 * and a passage of `passageOf` stays between all of these and the front of each piece of furniture.
 * What was joined by a narrower way only (a tight door) stays joined by it.
 */

type Vec3 = [number, number, number];
interface Box { readonly min: Vec3; readonly max: Vec3 }
interface Flat { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number }

/** The narrowest way left between the furniture (m): R-01 in all its shapes, and a character. */
export const PASSAGE = 0.8;
/** The same where R-01 is bigger (`robotScale`): its own width and as much air as at its normal size, up to 60 cm. */
export const passageOf = (scale = 1) => Math.max(PASSAGE, R01_BOX.width * scale + 0.2);
/** Depth kept free in front of an opening, and round what works (m). */
const DOORSTEP = 1.1;
const AROUND = 0.6;
/** From the wall to the back of the furniture (m): clear of the skirting boards. */
const OFF_WALL = 0.03;
/** Heights between which a wall must be whole for something to stand against it, over the floor (m). */
const WALL_FROM = 0.12;
const WALL_TO = 2;
const TRIES = 60;
const round = (value: number) => Math.round(value * 1000) / 1000 || 0;

/** Numbers from 0 to 1 drawn from a seed (mulberry32). */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stretch of whole wall: its face along `axis` at `at`, from `from` to `to`; `yaw`: the way furniture against it faces. */
interface Stretch { readonly axis: 0 | 2; readonly at: number; readonly from: number; readonly to: number; readonly yaw: number }

const boxOfBody = (body: Pick<Entity, 'position' | 'size' | 'angle'>): Box => {
  const { position, size } = worldBox(body);
  return { min: [0, 1, 2].map(k => position[k]! - size[k]! / 2) as Vec3, max: [0, 1, 2].map(k => position[k]! + size[k]! / 2) as Vec3 };
};
const meet = (a: Box, b: Box, gap = 0) => [0, 1, 2].every(k => a.min[k]! < b.max[k]! + gap - 1e-3 && a.max[k]! > b.min[k]! - gap + 1e-3);
/** A quarter turn takes the local front (+z) to +x, as `dressedEntities` and the view do. */
const turned = (x: number, z: number, yaw: number): [number, number] => ([[x, z], [z, -x], [-x, -z], [-z, x]] as [number, number][])[((yaw % 4) + 4) % 4]!;

/** The ground of the room in small squares: what is taken, what must stay free, and what is still joined. */
function groundOf(target: FloorPlan['rooms'][number], floor: number, bodies: readonly Entity[], widths: readonly number[]) {
  const rects = roomRects(target);
  const x0 = Math.min(...rects.map(rect => rect.x)), z0 = Math.min(...rects.map(rect => rect.z));
  const width = Math.max(...rects.map(rect => rect.x + rect.width)) - x0, depth = Math.max(...rects.map(rect => rect.z + rect.depth)) - z0;
  const step = Math.max(0.1, Math.sqrt(width * depth / 40000));
  const nx = Math.ceil(width / step), nz = Math.ceil(depth / step);
  const middle = (i: number, j: number): [number, number] => [x0 + (i + 0.5) * step, z0 + (j + 0.5) * step];
  const each = (flat: Flat, visit: (cell: number) => void) => {
    const [i0, i1] = [Math.max(0, Math.ceil((flat.x0 - x0) / step - 0.5)), Math.min(nx - 1, Math.floor((flat.x1 - x0) / step - 0.5))];
    const [j0, j1] = [Math.max(0, Math.ceil((flat.z0 - z0) / step - 0.5)), Math.min(nz - 1, Math.floor((flat.z1 - z0) / step - 0.5))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit(j * nx + i);
  };
  const flat = (box: Box, grow = 0): Flat => ({ x0: box.min[0] - grow, x1: box.max[0] + grow, z0: box.min[2] - grow, z1: box.max[2] + grow });
  // 1: a robot's middle cannot be there. Taken: something stands there. Kept: nothing may be put there.
  const barred = widths.map(() => new Uint8Array(nx * nz)), kept = new Uint8Array(nx * nz), holes = new Uint8Array(nx * nz).fill(1);
  const boxes = bodies.map(boxOfBody);
  // No floor under it (a hatch, a stairwell): nothing stands there, and its edge stays free.
  for (const box of boxes) if (Math.abs(box.max[1] - floor) < 0.04) each(flat(box, step / 2), cell => { holes[cell] = 0; });
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cell = j * nx + i, [x, z] = middle(i, j);
    if (!inRoom(target, x, z)) { for (const on of barred) on[cell] = 1; kept[cell] = 1; continue; }
    if (holes[cell]) {
      each({ x0: x - AROUND, x1: x + AROUND, z0: z - AROUND, z1: z + AROUND }, near => { kept[near] = 1; });
      for (const on of barred) on[cell] = 1;
    }
  }
  const bar = (box: Box, width: number, into: Uint8Array) => {
    if (box.max[1] > floor + 0.05 && box.min[1] < floor + 1.8) each(flat(box, width / 2 - step / 2), cell => { into[cell] = 1; });
  };
  for (const box of boxes) widths.forEach((width, k) => bar(box, width, barred[k]!));
  const keep = (area: Flat) => each(area, cell => { kept[cell] = 1; });
  /** The free square nearest a place, within reach of it; -1: none. */
  const freeNear = (at: readonly [number, number], on: Uint8Array, reach = 0.9) => {
    let best = -1, near = reach;
    each({ x0: at[0] - reach, x1: at[0] + reach, z0: at[1] - reach, z1: at[1] + reach }, cell => {
      if (on[cell]) return;
      const [x, z] = middle(cell % nx, Math.floor(cell / nx)), away = Math.hypot(x - at[0], z - at[1]);
      if (away < near) [best, near] = [cell, away];
    });
    return best;
  };
  /** Which squares a robot reaches from `start`. */
  const reached = (start: number, on: Uint8Array) => {
    const seen = new Uint8Array(nx * nz);
    if (start < 0 || on[start]) return seen;
    const queue = [start];
    seen[start] = 1;
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
      const i = at % nx;
      for (const next of [i ? at - 1 : -1, i < nx - 1 ? at + 1 : -1, at - nx, at + nx]) if (next >= 0 && next < seen.length && !seen[next] && !on[next]) { seen[next] = 1; queue.push(next); }
    }
    return seen;
  };
  /** Whether a box stands on kept ground. */
  const onKept = (box: Box) => { let found = false; each(flat(box, step / 2), cell => { found ||= kept[cell] === 1; }); return found; };
  return { rects, barred, bar, keep, freeNear, reached, onKept, boxes };
}

/** The whole stretches of wall round the room and inside it, and the openings between them (their middle, 50 cm inside). */
function wallsOf(plan: FloorPlan, target: FloorPlan['rooms'][number], floor: number, ceiling: number, bodies: readonly Entity[]) {
  const stretches: Stretch[] = [], openings: { readonly at: [number, number]; readonly flat: Flat }[] = [];
  const walls = bodies.filter(body => body.structure === 'wall').map(boxOfBody);
  const top = Math.min(floor + WALL_TO, ceiling - 0.1);
  const step = 0.05;
  interface Line { readonly axis: 0 | 2; readonly line: number; readonly inward: 1 | -1; readonly start: number; readonly length: number; readonly inside?: true }
  const lines: Line[] = roomRects(target).flatMap(({ x, z, width, depth }): Line[] => [
    { axis: 2, line: z, inward: 1, start: x, length: width }, { axis: 2, line: z + depth, inward: -1, start: x, length: width },
    { axis: 0, line: x, inward: 1, start: z, length: depth }, { axis: 0, line: x + width, inward: -1, start: z, length: depth },
  ]);
  // An interior wall has two faces, each with the room in front of it.
  for (const { storey, points } of plan.partitions) if ((storey ?? 0) === (target.storey ?? 0)) points.slice(1).forEach((to, k) => {
    const from = points[k]!, axis = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]) ? 2 : 0, u = axis === 2 ? 0 : 1;
    if (!inRoom(target, (from[0] + to[0]) / 2 + 0.01, (from[1] + to[1]) / 2 + 0.01)) return;
    for (const inward of [1, -1] as const) lines.push({ axis, line: from[1 - u]!, inward, start: Math.min(from[u]!, to[u]!), length: Math.abs(to[u]! - from[u]!), inside: true });
  });
  for (const { axis, line, inward, start, length, inside } of lines) {
    const along: 0 | 2 = axis === 0 ? 2 : 0;
    const place = (t: number, away: number): [number, number] => (axis === 0 ? [line + inward * away, t] : [t, line + inward * away]);
    const near = walls.filter(wall => wall.min[axis] < line + 0.3 && wall.max[axis] > line - 0.3 && wall.max[axis] - wall.min[axis] < 0.7);
    let run: { kind: 'wall' | 'open'; at: number; from: number; to: number } | undefined;
    const close = () => {
      if (run?.kind === 'wall' && run.to - run.from > 0.25) stretches.push({ axis, at: run.at, from: run.from, to: run.to, yaw: axis === 2 ? (inward < 0 ? 2 : 0) : inward < 0 ? 3 : 1 });
      if (run?.kind === 'open' && run.to - run.from > 0.15) {
        const [ax, az] = place(run.from - 0.1, -0.1), [bx, bz] = place(run.to + 0.1, DOORSTEP);
        openings.push({ at: place((run.from + run.to) / 2, 0.55), flat: { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) } });
      }
      run = undefined;
    };
    for (let t = start + step / 2; t < start + length; t += step) {
      // Where two parts of the room meet there is no wall, and nothing to keep free either.
      if (inside ? !inRoom(target, ...place(t, 0.2)) : inRoom(target, ...place(t, -0.1))) { close(); continue; }
      const here = near.filter(wall => wall.min[along] <= t && wall.max[along] >= t && wall.max[1] > floor + WALL_FROM && wall.min[1] < top);
      let covered = floor + WALL_FROM;
      for (const wall of [...here].sort((a, b) => a.min[1] - b.min[1])) if (wall.min[1] <= covered + 0.02) covered = Math.max(covered, wall.max[1]);
      const whole = covered >= top - 0.02;
      const face = whole ? (inward > 0 ? Math.max(...here.map(wall => wall.max[axis])) : Math.min(...here.map(wall => wall.min[axis]))) : 0;
      // Another wall meets this one here: the stretch ends at its face.
      const [fx, fz] = whole ? (axis === 0 ? [face + inward * 0.05, t] : [t, face + inward * 0.05]) : place(t, 0.2);
      if (walls.some(wall => wall.min[0] < fx && wall.max[0] > fx && wall.min[2] < fz && wall.max[2] > fz && wall.max[1] > floor + WALL_FROM && wall.min[1] < top)) { close(); continue; }
      const kind = whole ? 'wall' : 'open';
      if (run && (run.kind !== kind || Math.abs(run.at - face) > 0.01)) close();
      run = run ? { ...run, to: t + step / 2 } : { kind, at: face, from: t - step / 2, to: t + step / 2 };
    }
    close();
  }
  return { stretches, openings };
}

export interface Furnished { readonly room: Room; /** The objects added. */ readonly added: readonly string[]; /** Pieces of furniture among them. */ readonly pieces: number }

export function furnishRoom(room: Room, planRoomId: string, theme: FurnishTheme, seed: number): Furnished | { readonly reason: string } {
  const plan = room.floorPlan, target = plan?.rooms.find(item => item.id === planRoomId);
  if (!plan || !target) return { reason: 'Choisissez d’abord une pièce.' };
  if (target.open) return { reason: 'Cette pièce est ouverte sur l’étage du dessous : elle n’a pas de sol à meubler.' };
  const base = storeyElevation(plan, target.storey ?? 0);
  const floor = base + roomFloorY(target), ceiling = base + roomCeilingY(plan, target);
  const random = seeded(seed);
  const between = (from: number, to: number) => from + (to - from) * random();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

  const bodies = [...collisionBodies(room.entities), ...routeBodies(room)].filter(body => body.solid);
  // The way left between the furniture, then the narrower ones some places are joined by only.
  const scale = room.robotScale ?? 1, wide = passageOf(scale), slim = R01_BOX.width * scale + 0.1;
  const widths = [wide, (wide + slim) / 2, slim];
  const ground = groundOf(target, floor, bodies, widths);
  const { stretches, openings } = wallsOf(plan, target, floor, ceiling, bodies);
  /** Places that must stay joined: openings, stairs, R-01's start, what works. */
  const places: { readonly at: readonly [number, number]; readonly reach: number }[] = [];
  const stop = (at: readonly [number, number], reach = 0.9) => { places.push({ at, reach }); };
  for (const opening of openings) { ground.keep(opening.flat); stop(opening.at); }
  /** The ground in front of an end (stairs, a duct) at `at`, left by going `way`. */
  const landing = ([x, z]: readonly [number, number], [wx, wz]: readonly [number, number], half: number) => {
    const ahead = [x + wx * 0.55, z + wz * 0.55] as const;
    if (!inRoom(target, ...ahead)) return;
    const [sideX, sideZ] = [Math.abs(wz) * half, Math.abs(wx) * half];
    ground.keep({ x0: Math.min(x, x + wx * DOORSTEP) - sideX, x1: Math.max(x, x + wx * DOORSTEP) + sideX, z0: Math.min(z, z + wz * DOORSTEP) - sideZ, z1: Math.max(z, z + wz * DOORSTEP) + sideZ });
    stop(ahead);
  };
  const storey = target.storey ?? 0;
  for (const stairs of plan.stairs) {
    const shape = stairsShape(plan, stairs), half = Math.max(0.5, stairs.width / 2);
    const up = shape.alongX ? [shape.sign, 0] as const : [0, shape.sign] as const;
    if (shape.storey === storey) landing([stairs.x, stairs.z], [-up[0], -up[1]], half);
    // A stairwell may be left either way: only the side in the room counts.
    if (shape.storey + 1 === storey) for (const way of shape.cage ? [[1, 0], [-1, 0], [0, 1], [0, -1]] as const : [up]) landing(shape.top, way, half);
  }
  for (const duct of plan.ducts) if ((duct.storey ?? 0) === storey) for (const [end, before] of [[duct.points[0]!, duct.points[1]!], [duct.points.at(-1)!, duct.points.at(-2)!]] as const) {
    const [dx, dz] = [end[0] - before[0], end[1] - before[1]], length = Math.hypot(dx, dz) || 1;
    landing([end[0], end[1]], [dx / length, dz / length], 0.5);
  }
  const near = (x: number, y: number, z: number) => inRoom(target, x, z) && y > floor - 0.5 && y < ceiling;
  const [sx, sy, sz] = room.spawn;
  if (near(sx, sy, sz)) { ground.keep({ x0: sx - 1, x1: sx + 1, z0: sz - 1, z1: sz + 1 }); stop([sx, sz]); }
  const decor: Box[] = [];
  for (const entity of room.entities) {
    const [x, y, z] = entity.position;
    if (entity.structure || !near(x, y, z)) continue;
    const box = boxOfBody(entity);
    const large = (box.max[0] - box.min[0]) * (box.max[2] - box.min[2]) > 2.5;
    // A zone over the whole room bars nothing; a rug is walked on.
    if (!(large && !entity.solid && entity.mechanism) && box.max[1] - box.min[1] > 0.05) decor.push(box);
    const works = entity.mechanism && !['light', 'lamp', 'decal', 'speaker'].includes(entity.mechanism.type);
    if (works && box.min[1] < floor + 2 && (!large || entity.solid || entity.mechanism!.type === 'exit')) {
      ground.keep({ x0: box.min[0] - AROUND, x1: box.max[0] + AROUND, z0: box.min[2] - AROUND, z1: box.max[2] + AROUND });
      stop([x, z]);
    }
    // The way of what moves (a platform, a mobile robot): its points count from its own place.
    let from = [x, z] as const;
    for (const point of entity.route?.points ?? []) {
      const to = [x + point[0], z + point[2]] as const;
      const [halfX, halfZ] = [entity.size[0] / 2 + 0.2, entity.size[2] / 2 + 0.2];
      const pieces = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.25));
      for (let k = 0; k <= pieces; k++) {
        const [px, pz] = [from[0] + (to[0] - from[0]) * k / pieces, from[1] + (to[1] - from[1]) * k / pieces];
        ground.keep({ x0: px - halfX, x1: px + halfX, z0: pz - halfZ, z1: pz + halfZ });
      }
      from = to;
    }
  }
  const taken = [...ground.boxes, ...decor];
  /** For each way, what it joins before any furniture: these squares stay joined. A narrower way counts for what it adds only. */
  const joined = widths.map((_, k): number[][] => {
    const cells = [...new Set(places.map(({ at, reach }) => ground.freeNear(at, ground.barred[k]!, reach)).filter(cell => cell >= 0))];
    const groups: number[][] = [];
    while (cells.length) {
      const seen = ground.reached(cells[0]!, ground.barred[k]!);
      groups.push(cells.filter(cell => seen[cell]));
      cells.splice(0, cells.length, ...cells.filter(cell => !seen[cell]));
    }
    return groups;
  });

  let all = [...room.entities];
  const ids = new Set(all.map(entity => entity.id));
  const assemblies = new Set(all.flatMap(entity => entity.assembly ?? []));
  const added: Entity[] = [];
  let pieces = 0;
  const budget = Math.min(ROOM_LIMITS.entities - all.length, theme.most);
  const palette = pick(theme.palettes);
  if (budget < 1) return { reason: `Ce niveau a déjà ses ${ROOM_LIMITS.entities} objets : retirez-en avant de meubler.` };

  /** The objects of a part standing at `x`, `z` (the middle of its foot), facing `yaw`. */
  function make(part: UnitPart, x: number, z: number, yaw: number, under?: Entity): Entity[] {
    const size = part.size;
    const color = part.color ?? (part.tint ? palette[part.tint] : undefined);
    if (part.garnish) {
      const key = `dressed-${part.model}`;
      let serial = 1;
      while (assemblies.has(`${key}-${serial}`) || ids.has(`${key}-${serial}-base`)) serial++;
      const prefix = `${key}-${serial}`;
      const world: Vec3 = yaw % 2 ? [size[2], size[1], size[0]] : [...size];
      const garnish: Garnish = pick(part.garnish);
      return dressedEntities(key, { prefix, position: [round(x), round(floor + size[1] / 2), round(z)], size: world.map(round) as Vec3, yaw, assembly: prefix, garnish, arrangement: part.arrangement ? pick(part.arrangement) : 0, ...(color ? { color } : {}) });
    }
    let piece = createPiece({ entities: [...ids].map(id => ({ id })) as Entity[] }, `kit:${part.model}`);
    piece = rotateEntity({ ...piece, size: [...size], ...(color ? { color } : {}) }, yaw);
    if (part.lean) piece = turnEntity(piece, Math.round(between(-part.lean, part.lean)));
    // What is set on another object is decor: it has no surface of its own to walk or push on.
    if (part.up !== undefined && under) return [{ ...piece, physics: undefined, solid: false, castShadow: true, parent: under.id, position: [round(x), round(floor + part.up + size[1] / 2), round(z)] }];
    const y = part.wall === undefined ? floor + size[1] / 2 : Math.min(floor + part.wall, ceiling - size[1] / 2 - 0.1);
    return [{ ...piece, position: [round(x), round(y), round(z)] }];
  }

  /** Sets a unit down there if every rule holds. */
  function settle(unit: FurnishUnit, parts: readonly UnitPart[], x: number, z: number, yaw: number): boolean {
    const made: Entity[] = [];
    const fresh: string[] = [];
    const undo = () => { for (const id of fresh) { ids.delete(id); assemblies.delete(id); } return false; };
    const boxes: Box[] = [];
    const uses: { readonly k: number; readonly cell: number; readonly group: number[] | undefined }[] = [];
    for (const part of parts) {
      const slack = part.slack ?? 0;
      const [dx, dz] = turned(part.at[0] + between(-slack, slack), part.at[1] + (slack ? between(0, slack) : 0), yaw);
      const objects = make(part, x + dx, z + dz, (yaw + (part.yaw ?? 0)) % 4, made[0]);
      for (const item of objects) for (const id of [item.id, item.assembly]) if (id && !ids.has(id)) { ids.add(id); fresh.push(id); if (id === item.assembly) assemblies.add(id); }
      made.push(...objects);
      for (const item of objects) if (item.solid) boxes.push(boxOfBody(item));
    }
    if (made.length + added.length > budget) return undo();
    const inside = (box: Box) => [[box.min[0], box.min[2]], [box.max[0], box.min[2]], [box.min[0], box.max[2]], [box.max[0], box.max[2]]].every(([px, pz]) => inRoom(target!, px!, pz!));
    for (const box of boxes) {
      if (!inside(box) || box.max[1] > ceiling - 0.02 || taken.some(other => meet(box, other)) || (box.min[1] < floor + 0.05 && ground.onKept(box))) return undo();
    }
    if (boxes.some((box, k) => boxes.some((other, n) => n > k && meet(box, other, -0.02)))) return undo();
    const next = ground.barred.map(on => on.slice());
    for (const box of boxes) widths.forEach((width, k) => ground.bar(box, width, next[k]!));
    if (joined.some((groups, k) => groups.some(cells => { const seen = ground.reached(cells[0]!, next[k]!); return cells.some(cell => !seen[cell]); }))) return undo();
    // The front of the furniture: by the widest way that gets there from one of these places.
    for (const [ux, uz] of unit.place === 'wall-mounted' ? [] : unit.front ?? []) {
      const [dx, dz] = turned(ux, uz, yaw);
      const found = widths.some((_, k) => {
        const cell = ground.freeNear([x + dx, z + dz], next[k]!, 0.6);
        if (cell < 0) return false;
        const seen = ground.reached(cell, next[k]!), group = joined[k]!.find(cells => seen[cells[0]!]);
        if (!group && joined.some(groups => groups.length)) return false;
        uses.push({ k, cell, group });
        return true;
      });
      if (!found) return undo();
    }
    for (const { k, cell, group } of uses) if (group) group.push(cell); else joined[k]!.push([cell]);
    ground.barred.forEach((on, k) => on.set(next[k]!));
    taken.push(...boxes);
    added.push(...made);
    all = [...all, ...made];
    pieces += boxes.length;
    return true;
  }

  /** Where the last furniture against a wall ended: the next one often stands beside it. */
  const ends: { readonly stretch: Stretch; readonly at: number; readonly way: 1 | -1 }[] = [];
  function placeUnit(unit: FurnishUnit): boolean {
    const drawn = unit.parts(random);
    const floorParts = drawn.filter(part => part.wall === undefined || unit.place === 'wall-mounted').map(part => ({ part, half: (part.yaw ?? 0) % 2 ? [part.size[2] / 2, part.size[0] / 2] : [part.size[0] / 2, part.size[2] / 2] }));
    const left = Math.min(...floorParts.map(({ part, half }) => part.at[0] - half[0]!)), right = Math.max(...floorParts.map(({ part, half }) => part.at[0] + half[0]!));
    const back = Math.min(...floorParts.map(({ part, half }) => part.at[1] - half[1]!));
    // What hangs over the furniture of a unit is fixed on the wall itself.
    const parts = unit.place === 'wall' ? drawn.map(part => (part.wall === undefined ? part : { ...part, at: [part.at[0], back - OFF_WALL + part.size[2] / 2 + 0.002] as const })) : drawn;
    for (let attempt = 0; attempt < TRIES; attempt++) {
      if (unit.place === 'middle') {
        const rect = pick(ground.rects), yaw = Math.floor(random() * 4);
        if (settle(unit, parts, round(between(rect.x + 0.6, rect.x + rect.width - 0.6)), round(between(rect.z + 0.6, rect.z + rect.depth - 0.6)), yaw)) return true;
        continue;
      }
      const beside = unit.place === 'wall' && ends.length && random() < 0.4 ? pick(ends) : undefined;
      const long = stretches.filter(item => item.to - item.from >= right - left);
      if (!long.length) return false;
      let stretch = beside?.stretch;
      if (!stretch) {
        let ticket = random() * long.reduce((sum, item) => sum + item.to - item.from, 0);
        stretch = long.find(item => (ticket -= item.to - item.from) <= 0) ?? long.at(-1)!;
      }
      // Along the wall, the unit's left and right as it stands there.
      const flip = stretch.yaw === 1 || stretch.yaw === 2 ? -1 : 1;
      const [low, high] = flip > 0 ? [left, right] : [-right, -left];
      const first = stretch.from - low + 0.02, last = stretch.to - high - 0.02;
      if (last < first) continue;
      const corner = unit.corner ?? 0.25;
      let along = random() < corner ? (random() < 0.5 ? first + between(0, 0.06) : last - between(0, 0.06)) : between(first, last);
      if (beside) along = beside.way > 0 ? beside.at - low + between(0.01, 0.08) : beside.at - high - between(0.01, 0.08);
      if (along < first || along > last) continue;
      const inward = stretch.yaw === 0 || stretch.yaw === 1 ? 1 : -1;
      const across = stretch.at + inward * ((unit.place === 'wall-mounted' ? 0.002 : OFF_WALL + (unit.off ? between(...unit.off) : 0)) - back);
      const [x, z] = stretch.axis === 0 ? [across, along] : [along, across];
      if (!settle(unit, parts, round(x), round(z), stretch.yaw)) continue;
      if (unit.place === 'wall') ends.push({ stretch, at: along + high, way: 1 }, { stretch, at: along + low, way: -1 });
      return true;
    }
    return false;
  }

  const area = ground.rects.reduce((sum, rect) => sum + rect.width * rect.depth, 0);
  const has = new Map<string, number>();
  for (const entity of room.entities) if (entity.model && near(...entity.position)) has.set(entity.model, (has.get(entity.model) ?? 0) + 1);
  for (const { units, backup, count, stands } of theme.program) {
    // What the author already set down counts: a second click does not stuff the room.
    const wanted = Math.round(count(area, random)) - stands.reduce((sum, model) => sum + (has.get(model) ?? 0), 0);
    // Every kind of the group once before one comes back; another one when the one drawn finds no place.
    let left: FurnishUnit[] = [];
    for (let k = 0; k < wanted; k++) {
      if (!left.length) left = [...units].map(unit => ({ unit, rank: random() })).sort((a, b) => a.rank - b.rank).map(item => item.unit);
      const next = left.find(unit => placeUnit(unit)) ?? units.find(unit => !left.includes(unit) && placeUnit(unit));
      if (!next && !k && backup) for (let again = 0; again < 4 && !placeUnit(backup); again++);
      if (!next) break;
      left = left.filter(unit => unit !== next);
    }
  }
  if (!added.length) return { reason: 'Plus de place libre dans cette pièce : les passages et les portes doivent rester dégagés.' };
  return { room: { ...room, entities: all }, added: added.map(entity => entity.id), pieces };
}

/** What stands together: a piece of furniture and what is on it, by the id of the whole. */
const groupsOf = (entities: readonly Entity[]) => {
  const groups = new Map<string, Entity[]>();
  for (const entity of entities) { const key = entity.assembly ?? entity.parent ?? entity.id; groups.set(key, [...groups.get(key) ?? [], entity]); }
  return groups;
};

/** The same text whatever the order of the fields: a level reopened may write them in another one. */
const canonical = (value: unknown): string => (Array.isArray(value) ? `[${value.map(canonical).join()}]`
  : value && typeof value === 'object' ? `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, item]) => `${key}:${canonical(item)}`).join()}}`
    : JSON.stringify(value) ?? '');

/** A short mark of a piece of furniture with what is on it, exactly as it stands (53 bits, cyrb53). */
function markOf(group: readonly Entity[]): string {
  const text = canonical([...group].sort((a, b) => (a.id < b.id ? -1 : 1)));
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let k = 0; k < text.length; k++) {
    const code = text.charCodeAt(k);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** The marks of what a draw left, to know later what the author has not touched. */
export const drawnGroups = (room: Pick<Room, 'entities'>, added: readonly string[]): string[] => {
  const mine = new Set(added);
  return [...groupsOf(room.entities.filter(entity => mine.has(entity.id))).values()].map(markOf);
};

/** The objects of earlier draws still as they were drawn: another draw takes their place. The rest is the author's. */
export function untouched(room: Pick<Room, 'entities'>, drawn: ReadonlySet<string>, used: (ids: ReadonlySet<string>) => boolean = () => false): Set<string> {
  const ids = new Set<string>();
  if (!drawn.size) return ids;
  const carrying = new Map<string, string[]>();
  for (const entity of room.entities) if (entity.parent) carrying.set(entity.parent, [...carrying.get(entity.parent) ?? [], entity.id]);
  let groups = [...groupsOf(room.entities).values()].filter(group => drawn.has(markOf(group)) && !used(new Set(group.map(entity => entity.id))));
  for (const group of groups) for (const { id } of group) ids.add(id);
  // Something of the author's stands on it: it stays, and so does what carries it. What the draw itself put on it goes along.
  for (let found = true; found;) {
    found = false;
    groups = groups.filter(group => {
      if (!group.some(({ id }) => carrying.get(id)?.some(on => !ids.has(on)))) return true;
      for (const { id } of group) ids.delete(id);
      found = true;
      return false;
    });
  }
  return ids;
}

export { FURNISH_THEMES };
