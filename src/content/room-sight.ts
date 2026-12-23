import type { Entity, FloorPlan, Room } from './room';

/*
 * Only the rooms in sight are drawn (docs/162, ADR 0234). A shut door hides all that is behind it:
 * from the room of the camera and the one of R-01, the sight goes on through every opening but the
 * doors drawn fully shut. Every answer leans to « drawn »: a face over several rooms is with any of
 * them, a duct with the rooms it crosses and those that look into it, what stands in none always is,
 * and a camera out of every room sees the whole level.
 */

/** Kit doors that fill their opening and let nothing through (the list of level-reach.ts). */
const OPAQUE_DOORS: ReadonlySet<string> = new Set(['blast-door', 'wooden-door', 'swing-door', 'fire-door', 'airlock-door', 'cold-room-door', 'elevator-doors', 'rollup-door', 'robot-flap']);
/** How far each side of an opening its rooms are looked for (m): past the thickest wall. */
const BESIDE = 0.25;
/** A face belongs to the room this far in front of it (m). */
const FRONT = 0.06;
/** What a still object may stick out of its room and still be drawn with it (m): less than half a wall. */
const SLACK = 0.03;
/** Around an object, what it may show in the next room (m): a leaf, its frame. */
const REACH = 0.15;
/** Around the lens, a wall may be looked through (m): the near plane, half a wall. */
const LENS = 0.14;
const POINT = [0, 0, 0];
/** Two legs of a duct shorter than this (m) can be looked through, round their corner. */
const SHORT_LEG = 1.5;
/** A duct's inside starts this far from its middle line at most (m). */
const IN_DUCT = 0.75;
/** How many corners or branches of a duct a look through one of its openings may pass. */
const DUCT_TURNS = 2;
/** In a zone made of several: drawn as well while the camera or R-01 is in a duct. */
const WITHIN = -2;
/** Zones of several rooms kept apart: each costs its draws, one for each of its materials. */
const JOINT_ZONES = 4;
/** Between two points of a face looked up on the ground (m): less than the narrowest room. */
const STRIDE = 0.25;

type Point = readonly [number, number];
type Zones = readonly number[];
interface Rect { readonly x: number; readonly z: number; readonly width: number; readonly depth: number }
interface Leg { readonly from: Point; readonly to: Point; readonly length: number; readonly next: Set<Leg>; readonly rooms: Set<number>; readonly low: number; readonly top: number }
interface Link { readonly a: number; readonly b: number; /** Its opaque leaves: shut, they hide the other side. */ readonly leaves?: readonly string[] | undefined }

const inside = (rect: Rect, x: number, z: number) => x >= rect.x && x <= rect.x + rect.width && z >= rect.z && z <= rect.z + rect.depth;
/** From a point to a segment, on the ground (m). */
function away([x, z]: Point, { from, to, length }: Pick<Leg, 'from' | 'to' | 'length'>) {
  const along = length ? Math.max(0, Math.min(1, ((x - from[0]) * (to[0] - from[0]) + (z - from[1]) * (to[1] - from[1])) / (length * length))) : 0;
  return Math.hypot(x - from[0] - along * (to[0] - from[0]), z - from[1] - along * (to[1] - from[1]));
}

export class RoomSight {
  /** Which rooms are in sight, by their place in the plan; last, the outside of the building. */
  readonly seen: boolean[];
  private readonly rects: readonly (readonly Rect[])[];
  private readonly links: Link[] = [];
  /** Rooms with an opening on the outside, and its opaque leaves. */
  private readonly outward: { readonly room: number; readonly leaves?: readonly string[] | undefined }[] = [];
  private readonly legs: Leg[] = [];

  /** Faces and ducts of several rooms: the zones after the outside, each drawn when one of its rooms is. */
  private readonly joint: (readonly number[])[] = [];
  private readonly jointOf = new Map<string, number>();
  /** The camera or R-01 is in a duct. */
  private within = true;
  private readonly top: number;

  constructor({ floorPlan, entities }: { readonly floorPlan: Pick<FloorPlan, 'rooms' | 'doors' | 'ducts' | 'height'>; readonly entities: Room['entities'] }) {
    this.rects = floorPlan.rooms.map(room => [room, ...(room.parts ?? [])]);
    this.seen = [...this.rects.map(() => true), true];
    this.top = Math.max(floorPlan.height, ...floorPlan.rooms.map(room => room.height ?? 0));
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    for (const door of floorPlan.doors) {
      const rooms = this.beside(door.x, door.z);
      const leaves = [`plan-door-${door.id}`, `plan-leaf-${door.id}`].flatMap(id => byId.get(id) ?? []);
      const outer = [[-BESIDE, 0], [BESIDE, 0], [0, -BESIDE], [0, BESIDE]].filter(([dx, dz]) => this.roomAt(door.x + dx!, door.z + dz!) < 0).length;
      const opaque = leaves.length > 0 && leaves.every(leaf => leaf.solid && (!leaf.model || OPAQUE_DOORS.has(leaf.model)));
      for (const a of rooms) for (const b of rooms) if (a < b) this.links.push({ a, b, leaves: opaque ? leaves.map(leaf => leaf.id) : undefined });
      if (outer) for (const room of rooms) this.outward.push({ room, leaves: opaque ? leaves.map(leaf => leaf.id) : undefined });
    }
    this.ductLegs(floorPlan.ducts);
  }

  /** Rooms on the sides of an opening. */
  private beside(x: number, z: number) {
    return new Set([this.roomAt(x - BESIDE, z), this.roomAt(x + BESIDE, z), this.roomAt(x, z - BESIDE), this.roomAt(x, z + BESIDE)].filter(room => room >= 0));
  }

  /** The straight legs of the ducts, what opens off each, and the rooms they let see each other. */
  private ductLegs(ducts: FloorPlan['ducts']) {
    const built = ducts.map(duct => {
      const legs = duct.points.slice(1).map((to, index): Leg => {
        const from = duct.points[index]!;
        const [a, b] = [duct.levels?.[index] ?? duct.elevation ?? 0, duct.levels?.[index + 1] ?? duct.elevation ?? 0];
        return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]), next: new Set(), rooms: new Set(), low: Math.min(a, b) - 0.02, top: Math.max(a, b) + 1.2 };
      });
      legs.forEach((leg, index) => { for (const other of [legs[index - 1], legs[index + 1]]) if (other) leg.next.add(other); });
      for (const { side, at } of duct.openings ?? []) {
        const leg = legs[side];
        if (!leg?.length) continue;
        const share = at / leg.length;
        for (const room of this.beside(leg.from[0] + share * (leg.to[0] - leg.from[0]), leg.from[1] + share * (leg.to[1] - leg.from[1]))) leg.rooms.add(room);
      }
      return { duct, legs };
    });
    for (const { duct, legs } of built) {
      for (const end of [0, 1] as const) {
        const leg = end ? legs.at(-1) : legs[0];
        const point = end ? duct.points.at(-1) : duct.points[0];
        if (!leg || !point) continue;
        // A branch opens into the leg of the other duct it stands on.
        const parents = built.flatMap(other => (other.legs === legs ? [] : other.legs.filter(item => away(point, item) < 0.01)));
        for (const parent of parents) { leg.next.add(parent); parent.next.add(leg); }
        if (!parents.length && !duct.capped?.[end]) for (const room of this.beside(point[0], point[1])) leg.rooms.add(room);
      }
      this.legs.push(...legs);
    }
    // Rooms that see each other through a duct: along one straight leg, or round a very short corner.
    for (const leg of this.legs) {
      const through = new Set(leg.rooms);
      if (leg.length < SHORT_LEG) for (const other of leg.next) if (other.length < SHORT_LEG) for (const room of other.rooms) through.add(room);
      for (const a of through) for (const b of through) if (a < b) this.links.push({ a, b });
    }
  }

  /** The room of a point of the ground, or −1. */
  roomAt(x: number, z: number) {
    return this.rects.findIndex(rects => rects.some(rect => inside(rect, x, z)));
  }

  /** The rooms a box stands in or touches; none: it is always drawn. */
  zonesOf(position: readonly number[], size: readonly number[], reach = REACH): Zones {
    const half = Math.max(size[0]!, size[2]!) / 2 + reach;
    const [x, z] = [position[0]!, position[2]!];
    return this.rects.flatMap((rects, index) => (rects.some(rect => x + half > rect.x && x - half < rect.x + rect.width && z + half > rect.z && z - half < rect.z + rect.depth) ? [index] : []));
  }

  /** The zone drawn when any of these rooms is; −1 for none, drawn with every room. */
  private together(rooms: Iterable<number>) {
    const list = [...new Set(rooms)].sort((a, b) => a - b);
    if (list.length < 2) return list[0] ?? -1;
    const key = list.join();
    let zone = this.jointOf.get(key);
    if (zone === undefined) {
      this.jointOf.set(key, zone = this.rects.length + 1 + this.joint.length);
      this.joint.push(list);
    }
    return zone;
  }

  /**
   * Brings the zones of several rooms down to a few, given the area each one draws: the two whose
   * union would draw the least more, seen from one room after the other, are joined first.
   */
  join(areas: ReadonlyMap<number, number>): (zone: number) => number {
    let groups = [...areas].filter(([zone]) => zone >= this.seen.length)
      .map(([zone, area]) => ({ zones: [zone], area, rooms: new Set(this.joint[zone - this.seen.length]) }));
    while (groups.length > JOINT_ZONES) {
      let best: { a: typeof groups[number]; b: typeof groups[number]; cost: number } | undefined;
      groups.forEach((a, index) => {
        for (const b of groups.slice(index + 1)) {
          const both = new Set([...a.rooms, ...b.rooms]).size;
          const cost = a.area * (both - a.rooms.size) + b.area * (both - b.rooms.size);
          if (!best || cost < best.cost) best = { a, b, cost };
        }
      });
      const { a, b } = best!;
      groups = groups.filter(group => group !== a && group !== b);
      groups.push({ zones: [...a.zones, ...b.zones], area: a.area + b.area, rooms: new Set([...a.rooms, ...b.rooms]) });
    }
    const joined = new Map(groups.flatMap(({ zones, rooms }) => {
      const zone = this.together(rooms);
      return zones.map(from => [from, zone] as const);
    }));
    return zone => joined.get(zone) ?? zone;
  }

  /** The rooms (the outside after them) the decor of a zone is drawn with. */
  roomsOf(zone: number): readonly number[] {
    return zone < this.seen.length ? [zone] : this.joint[zone - this.seen.length]!.filter(room => room !== WITHIN);
  }

  /** Whether the decor of a zone (`zoneOf`, `faceZone`) is drawn. */
  zoneShown(zone: number) {
    if (zone < this.seen.length) return this.seen[zone] ?? true;
    return this.joint[zone - this.seen.length]?.some(room => (room === WITHIN ? this.within : this.seen[room])) ?? true;
  }

  /** The rooms under a stretch of ground, the outside after them. */
  private under(minX: number, minZ: number, maxX: number, maxZ: number) {
    const found = new Set<number>();
    const steps = (from: number, to: number) => Math.max(1, Math.ceil((to - from) / STRIDE));
    const [nx, nz] = [steps(minX, maxX), steps(minZ, maxZ)];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const room = this.roomAt(minX + (maxX - minX) * i / nx, minZ + (maxZ - minZ) * j / nz);
      found.add(room < 0 ? this.rects.length : room);
    }
    return found;
  }

  /** The rooms a piece of a duct shows in: those it crosses, and those that look into it. */
  private ductZone(minX: number, minZ: number, maxX: number, maxZ: number) {
    const rooms = this.under(minX, minZ, maxX, maxZ);
    rooms.add(WITHIN);
    const near = (leg: Leg) => Math.min(leg.from[0], leg.to[0]) - IN_DUCT < maxX && Math.max(leg.from[0], leg.to[0]) + IN_DUCT > minX
      && Math.min(leg.from[1], leg.to[1]) - IN_DUCT < maxZ && Math.max(leg.from[1], leg.to[1]) + IN_DUCT > minZ;
    const legs = new Set(this.legs.filter(near));
    for (let turn = 0; turn < DUCT_TURNS; turn++) for (const leg of [...legs]) leg.next.forEach(next => legs.add(next));
    for (const leg of legs) leg.rooms.forEach(room => rooms.add(room));
    return this.together(rooms);
  }

  /** The one room a still object is drawn with, or −1: drawn with every room. */
  zoneOf(entity: Pick<Entity, 'id' | 'position' | 'size' | 'angle'>) {
    if (entity.id.startsWith('plan-duct-')) return -1;
    const [x, , z] = entity.position;
    const [w, d] = entity.angle ? [Math.hypot(entity.size[0], entity.size[2]), Math.hypot(entity.size[0], entity.size[2])] : [entity.size[0], entity.size[2]];
    const rooms = new Set([[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => this.roomAt(x + a! * (w / 2 - SLACK), z + b! * (d / 2 - SLACK))));
    const [room] = rooms;
    return rooms.size === 1 ? room! : -1;
  }

  /**
   * The room a face of the shell looks into (the wall between two rooms has a face in each). The
   * faces of the outside come after the rooms: drawn when the whole building is, or through an
   * opening that gives on it. Then the zones of several rooms (`together`): a face along several
   * of them, the top of a wall, a duct.
   */
  faceZone(entity: Pick<Entity, 'id' | 'position'>, { positions, normals }: { readonly positions: readonly number[]; readonly normals: readonly number[] }) {
    const corners = positions.length / 3;
    const duct = entity.id.startsWith('plan-duct-');
    let [cx, cz] = [0, 0];
    let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < corners; i++) { cx += positions[i * 3]! / corners; cz += positions[i * 3 + 2]! / corners; }
    for (let i = 0; i < corners; i++) {
      // A little inside the face, a little in front of it.
      const x = entity.position[0] + cx + (positions[i * 3]! - cx) * 0.9 + (duct ? 0 : normals[i * 3]! * FRONT);
      const z = entity.position[2] + cz + (positions[i * 3 + 2]! - cz) * 0.9 + (duct ? 0 : normals[i * 3 + 2]! * FRONT);
      [minX, minZ, maxX, maxZ] = [Math.min(minX, x), Math.min(minZ, z), Math.max(maxX, x), Math.max(maxZ, z)];
    }
    if (duct) return this.ductZone(minX, minZ, maxX, maxZ);
    const rooms = this.under(minX, minZ, maxX, maxZ);
    // The top of a wall lies on the line between two rooms: with both.
    if (Math.abs(normals[1]!) > 0.5) for (const [dx, dz] of [[-SLACK, 0], [SLACK, 0], [0, -SLACK], [0, SLACK]] as const) {
      this.under(minX + dx, minZ + dz, maxX + dx, maxZ + dz).forEach(room => rooms.add(room));
    }
    return this.together(rooms);
  }

  shown(zones: Zones) {
    return !zones.length || zones.some(zone => this.seen[zone]);
  }

  /**
   * Follows the camera, R-01 and the doors: `open` says how open a leaf is drawn (0: shut).
   * Returns whether the rooms in sight changed.
   */
  update(camera: readonly number[], robot: readonly number[], open: (leaf: string) => number) {
    const now = this.rects.map(() => false);
    const before = this.within;
    const from: number[] = [];
    const see = (room: number) => { from.push(room); };
    const eye = this.roomAt(camera[0]!, camera[2]!);
    this.within = eye < 0 || camera[1]! > this.top;
    if (this.within) now.fill(true);
    else {
      // Close to a wall, or in it, the lens may show its other side.
      for (const at of [camera, robot]) this.zonesOf(at, POINT, LENS).forEach(see);
      // In a duct: what opens off its leg and off the next ones, round one corner.
      for (const at of [camera, robot]) for (const leg of this.legs) {
        if (at[1]! < leg.low || at[1]! > leg.top || away([at[0]!, at[2]!], leg) > IN_DUCT) continue;
        this.within = true;
        for (const near of [leg, ...leg.next]) near.rooms.forEach(see);
      }
      for (const room of this.reach(from, open)) now[room] = true;
    }
    now.push(now.every(Boolean) || this.outward.some(({ room, leaves }) => now[room] && !(leaves && !leaves.some(leaf => open(leaf) > 0))));
    let changed = this.within !== before;
    now.forEach((value, index) => {
      if (this.seen[index] === value) return;
      this.seen[index] = value;
      changed = true;
    });
    return changed;
  }

  /** All the rooms seen from some, through every opening but the leaves shut. */
  private reach(from: readonly number[], open: (leaf: string) => number): Set<number> {
    const found = new Set(from);
    // A set goes on over what is added to it on the way.
    for (const room of found) for (const { a, b, leaves } of this.links) {
      if ((a === room || b === room) && (!leaves || leaves.some(leaf => open(leaf) > 0))) found.add(a === room ? b : a);
    }
    return found;
  }

  /**
   * What the resource monitor counts together around a room: the rooms next to it that an opening
   * always shows, and the one behind a door, a door opened at a time (R-01 stands in one doorway).
   */
  scenarios(room: number): number[][] {
    const next = (links: readonly Link[]) => links.map(({ a, b }) => (a === room ? b : a));
    const around = this.links.filter(({ a, b }) => a === room || b === room);
    const always = [...new Set([room, ...next(around.filter(({ leaves }) => !leaves))])];
    const behind = [...new Set(next(around.filter(({ leaves }) => leaves)))].filter(other => !always.includes(other));
    return behind.length ? behind.map(other => [...always, other]) : [always];
  }
}
