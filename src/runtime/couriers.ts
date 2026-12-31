import { COURIER_GAP, type Courier, type CourierEvent, type CourierOrder } from '../content/couriers';
import { mobileRobot, placedHeading, type MobileRobot } from '../content/mobile-robots';
import { homeYaw } from '../content/riders';
import type { Entity } from '../content/room';
import { alongSlope, leanOn, slopeHeight, slopeLine, type SlopeLine } from '../content/slope-line';
import { routeClipId } from '../content/route-clips';
import type { AnimationEngine } from './animation/engine';
import { extentX, extentZ } from './boxes2d';
import { boxFree, floorUnder, landings, onDeck, OVERHANG, planRide, type CourierLifts, type Hop, type Rider } from './courier-lifts';
import type { MeshRegistry } from './mesh-registry';
import type { PushBlocks } from './push-blocks';
import { SlimePaths, type Walker, WIDE } from './slime-paths';

type Vec3 = [number, number, number];
type Point = [number, number];

/** What the couriers read of the world, and tell it. */
export interface CourierHost {
  /** Its speed in its mode, times that of its sheet. */
  pace(entity: Entity): number;
  readonly layers: MeshRegistry;
  readonly holes: readonly Entity[];
  readonly blocks: PushBlocks;
  readonly lifts: CourierLifts;
  /** R-01, live: its feet. */
  readonly player: readonly number[];
  readonly radius: number;
  height(): number;
  entity(id: string): Entity | undefined;
  locate(entity: Entity): Vec3;
  /** R-01 stands on this robot. */
  riding(entity: Entity): boolean;
  /** This robot is asked to wait where it is, or belongs to a production line. */
  stays(id: string): boolean;
  /** The floor under a point, from `below` down. */
  ground(x: number, z: number, below: number): number;
  /** R-01 has this block in its hands. */
  held(block: Entity): boolean;
  /** Whether R-01 leaves room for a block there. */
  clear(at: Vec3, size: Vec3, block?: Entity): boolean;
  /** It leaves its route: whatever else drove it off it is dropped. */
  leaves(id: string): void;
  event(entity: string, event: CourierEvent): void;
  /** A block was moved. */
  moved(): void;
}

/** Seconds between two looks for a way, then before it is said that there is none. */
const LOOK = 0.4, PATIENCE = 2;
/** Seconds before it looks again for a lift when none leads there; how long it waits for one before it says so. */
const SEEK = 1.2, QUEUE = 25;
/** Further than this (m) it looks over a wider ground; when that found nothing, seconds before it does so again. */
const SIGHT = 6.2, REST = 3;
/** Seconds something bars its way on a slope before it goes back where it came from. */
const BARRED = 2;
/** R-01's floor and its own this far apart (m) are two floors. */
const STOREY = 0.6;
/** How near a found way must come to an exact place (m): a cell of the search. */
const NEAR = 0.15;
/** R-01 this much further than its stop starts it again (m); this much further, it was left behind and « joins » again. */
const SLACK = 0.35, LEFT = 1.5;
/** R-01 this near makes it back off (m), by so much. */
const CROWD = 0.12, BACK = 1;
/** The way R-01 went, for when none is seen to it: a mark every so many metres, and how many are kept. */
const CRUMB = 0.5, CRUMBS = 64, SEEN = 5.5;
/** Room left between the robot and the crate it takes or puts down (m). */
const BESIDE = 0.15;
/** Seconds a crate takes to go up on it, or down. */
const LIFT = 1.2;
/** How high over its feet it puts a crate (m), and how high a flying one goes. */
const UP = 1, CRUISE = 1.2;
/** Seconds to its full speed. */
const RAMP = 0.5;
/** Askew by more than this (degrees), it turns on the spot before it goes on; by less, it goes where it faces, the slower the more askew. */
const SHARP = 25;
/** So near its place (m) it slips there as it is, rather than turn round for so little. */
const TOUCH = 0.03;
/** Where one that flies looks for an opening to another floor: every so many metres (m), so many times each way. */
const OPENING = 0.5, OPENINGS = 11;
/** The step down its wheels take (m): off a lift's platform. */
const DROP = 0.08;
/** Hair left under a carried crate (m). */
const HAIR = 1e-4;
const RADIANS = Math.PI / 180;

const shortest = (angle: number) => ((angle % 360) + 540) % 360 - 180;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The crate that goes up or down; `mark`: what it is put down at. */
interface Lift { block: string; mark?: string | undefined; from: Vec3; to: Vec3; yaw: Point; t: number; down: boolean }
export interface CourierState {
  /** What it does when it carries nothing anywhere. */
  base: 'route' | 'follow' | 'stay';
  /** Off its route: where its clip waits, where its picture faces (degrees from the way it was placed), its speed now. */
  off: boolean;
  head: number;
  turn: number;
  pace: number;
  /** Seconds before it looks for a way again; the way left, in the room; the exact place it goes to. */
  wait: number;
  points: Point[];
  goal?: Point | undefined;
  job?: { load: string; to?: string | undefined } | undefined;
  /** Asked to put down what it carries. */
  drop?: true | undefined;
  /** The crate on it, where it last put it, and its turn from the robot's (radians). */
  load?: string | undefined;
  seat?: Vec3 | undefined;
  yaw: number;
  lift?: Lift | undefined;
  /** It has come up to R-01; seconds without a way, -1 once said. */
  /** The lift it takes, and how far it is: 0 goes to it, 1 waits for it and gets on, 2 rides, 3 gets off. */
  ride?: (Hop & { stage: 0 | 1 | 2 | 3; wait: number; told?: 1 | 2; over?: true }) | undefined;
  /** Seconds before it looks far again. */
  rest?: number | undefined;
  /** The floor one that flies is over now, when it left its own. */
  level?: number | undefined;
  joined: boolean;
  lost: number;
  /** Where R-01 went: x, z, and its feet. */
  trail: number[][];
}
export type CourierSnapshot = Record<string, CourierState>;

interface Actor { readonly entity: Entity; readonly robot: MobileRobot; readonly config: Courier; readonly clip: string; readonly speed: number; state: CourierState; floor?: number }
/** The floors something is reached from, and its own. */
interface Reach { readonly from: (feet: number) => boolean; readonly level: number }
interface Path { readonly points: Point[]; readonly length: number; readonly full: boolean }

/**
 * Mobile robots that follow R-01 or carry a crate (ROBOTS-3, docs/229, ADR 0301). Off its route, a
 * robot is driven here along ways found by the slimes' own search; its clip waits and takes it back
 * when asked. A crate it carries stays a block of the room (`PushBlocks.seat`), so that plates, belts and
 * reactions know it as any other once put down.
 */
export class Couriers {
  private readonly actors: ReadonlyMap<string, Actor>;
  private readonly paths: SlimePaths;
  private broad: SlimePaths | undefined;
  /** The slopes that stay where they are. */
  private readonly slopes: readonly SlopeLine[];
  private readonly legs: readonly SlopeLine[];

  constructor(entities: readonly Entity[], private readonly engine: AnimationEngine, private readonly host: CourierHost) {
    this.paths = new SlimePaths(host.layers, host.holes, entity => host.locate(entity));
    const still = host.layers.slopes.filter(slope => host.locate(slope).every((value, axis) => Math.abs(value - slope.position[axis]!) < 1e-6));
    this.slopes = still.flatMap(slope => slopeLine(slope) ?? []);
    this.legs = still.flatMap(slope => slopeLine(slope, true) ?? []);
    this.actors = new Map(entities.flatMap((entity): [string, Actor][] => {
      const robot = mobileRobot(entity), config = entity.courier;
      if (!robot || !config) return [];
      return [[entity.id, { entity, robot, config, clip: routeClipId(entity.id), speed: config.speed ?? entity.route?.speed ?? robot.speed, state: this.fresh(config) }]];
    }));
  }

  private fresh(config: Courier): CourierState {
    return { base: config.start === 'follow' ? 'follow' : 'route', off: false, head: 0, turn: 0, pace: 0, wait: 0, points: [], yaw: 0, joined: false, lost: 0, trail: [],
      ...(config.start === 'carry' && config.load ? { job: { load: config.load, to: config.to } } : {}) };
  }

  /** Whether it is off its route: nothing else drives it. */
  drives(id: string) { return this.actors.get(id)?.state.off === true; }

  /** Whether it carries this block. */
  bears(id: string, block: string) { return this.actors.get(id)?.state.load === block; }

  order(id: string, order: CourierOrder, load?: string, to?: string) {
    const actor = this.actors.get(id);
    if (!actor) return false;
    const { state, config } = actor;
    this.look(state);
    state.lost = 0;
    // Half on a lift, on it or on its way out, it obeys once off it.
    if (state.ride && state.ride.stage < 2 && !this.boarded(actor, state.ride)) delete state.ride;
    if (order === 'carry') {
      const crate = load ?? config.load;
      if (!crate) return false;
      // Another crate named without a place is kept; the one of its sheet goes where the sheet says.
      state.job = { load: crate, to: to ?? (load === undefined || load === config.load ? config.to : undefined) };
      delete state.drop;
      return true;
    }
    if (order === 'drop') {
      if (state.load || state.lift) state.drop = true;
      delete state.job;
      return true;
    }
    delete state.job;
    state.base = order === 'return' ? 'route' : order;
    state.joined = false;
    state.trail = [];
    return true;
  }

  step(seconds: number) {
    for (const actor of this.actors.values()) {
      if (this.host.stays(actor.entity.id)) { actor.state.pace = 0; this.seat(actor); continue; }
      this.act(actor, seconds);
      this.seat(actor);
    }
  }

  private act(actor: Actor, seconds: number) {
    const { state } = actor;
    if (state.rest !== undefined && (state.rest -= seconds) <= 0) delete state.rest;
    this.checkLoad(actor);
    if (state.off && !state.ride) this.offSlope(actor);
    if (state.lift) return this.lifting(actor, seconds);
    if (state.ride?.stage && !this.rejoined(actor, state.ride)) return this.riding(actor, state.ride, seconds);
    const { job } = state;
    if (state.load && (state.drop || (job && job.load !== state.load))) return this.put(actor, seconds);
    delete state.drop;
    if (job) {
      if (!state.load) return this.fetch(actor, job, seconds);
      if (job.to) return this.put(actor, seconds, job.to);
      delete state.job;
    }
    if (state.base === 'follow') return this.follow(actor, seconds);
    if (state.base === 'stay') { if (!state.off) this.leave(actor); return; }
    if (state.off) this.home(actor, seconds);
  }

  // ---- Where it is, and its way --------------------------------------------------------------------

  /** Its next tick looks for a way afresh. */
  private look(state: CourierState) { state.wait = 0; state.points = []; delete state.goal; }

  private leave({ entity, clip, state }: Actor) {
    if (state.off) return;
    this.host.leaves(entity.id);
    state.off = true;
    state.pace = 0;
    state.head = this.engine.route(clip)!.head;
    state.turn = this.engine.turn(entity.id) / RADIANS;
    this.engine.stray(clip, state.turn);
  }

  /** The height it goes at: its own on the ground; in the air, over the floor it left. */
  private cruise(actor: Actor, at: Vec3) {
    return actor.robot.flies ? this.floor(actor) + CRUISE + this.under(actor.state) + actor.entity.size[1] / 2 : at[1];
  }
  /** The floor under the place of one that flies. */
  private floor(actor: Actor) { return actor.state.level ?? this.own(actor); }
  private own(actor: Actor) {
    const [x, y, z] = actor.entity.position;
    return actor.floor ??= this.host.ground(x, z, y - actor.entity.size[1] / 2);
  }
  /** How far what it carries hangs under it. */
  private under(state: CourierState) { return state.load ? this.host.entity(state.load)!.size[1] : 0; }

  /** Moves it to `place`; false when something is in the way. */
  private to(actor: Actor, place: Vec3) {
    const { entity } = actor, home = entity.position;
    return this.engine.carry(entity.id, [place[0] - home[0], place[1] - home[1], place[2] - home[2]]);
  }

  /** Straight up or down to `y`; true once there. */
  private rise(actor: Actor, y: number, seconds: number) {
    const at = this.host.locate(actor.entity), by = y - at[1], most = actor.speed * seconds;
    if (Math.abs(by) < 1e-6) return true;
    return this.to(actor, [at[0], at[1] + Math.max(-most, Math.min(most, by)), at[2]]) && Math.abs(by) <= most;
  }

  /** Turns its picture to `turn`; true once it faces that way. */
  private face(actor: Actor, turn: number, seconds: number) {
    const { state, robot, clip } = actor, by = shortest(turn - state.turn), most = robot.turn * seconds;
    if (Math.abs(by) > 1e-6) {
      state.turn += Math.max(-most, Math.min(most, by));
      this.engine.stray(clip, state.turn);
    }
    return Math.abs(by) <= most;
  }
  private towards({ entity }: Actor, at: Vec3, x: number, z: number) { return Math.atan2(x - at[0], z - at[2]) / RADIANS - placedHeading(entity); }

  /** The way to (x, z): to that very place, or near enough to see R-01 (`loose`). */
  private path(actor: Actor, x: number, z: number, loose = false, from?: Vec3, far = false): Path | undefined {
    const { entity } = actor, at = from ?? this.host.locate(entity), walker = this.walker(actor, at, from?.[1], loose);
    const wide = far || Math.max(Math.abs(x - at[0]), Math.abs(z - at[2])) > SIGHT;
    const points: Point[] = [];
    let full = true;
    if (Math.hypot(x - at[0], z - at[2]) > NEAR) {
      const found = (wide ? this.wide : this.paths).find(walker, x, z);
      const end = found?.points.at(-1);
      if (!found || !end) return undefined;
      const near = Math.hypot(end[0] - x, end[1] - z) <= NEAR;
      full = loose ? found.full : near;
      points.push(...found.points.slice(0, near ? -1 : undefined).map(([a, b]): Point => [a, b]));
      if (near) points.push([x, z]);
    } else points.push([x, z]);
    return { points, full, length: this.length(at, points) };
  }
  /** It as the searches see it: at `at`, its feet there or at `level`; `loose`: R-01 is where it goes, not in its way. */
  private walker(actor: Actor, at: Readonly<Vec3>, level: number | undefined, loose: boolean): Walker {
    const { entity, robot, state } = actor, { host } = this, h = entity.size[1], { half, tall } = this.body(actor);
    const feet = level ?? (robot.flies ? this.cruise(actor, at as Vec3) - h / 2 - this.under(state) : at[1] - h / 2);
    const [px, py, pz] = host.player as Vec3;
    const avoid = !loose && !host.riding(entity) && py < feet + tall && py + host.height() > feet ? [px, pz, host.radius, host.radius] as const : undefined;
    return { id: entity.id, x: at[0], z: at[2], feet, half, tall, drop: robot.flies ? Infinity : DROP, hold: OVERHANG, wheels: true, avoid };
  }
  private get wide() { return this.broad ??= new SlimePaths(this.host.layers, this.host.holes, entity => this.host.locate(entity), WIDE); }
  /** How wide and tall it is with what it carries. */
  private body({ entity, state }: Actor): Rider {
    const load = state.load ? this.host.entity(state.load)! : undefined, [w, h, d] = entity.size;
    return { ids: [entity.id, ...(load ? [load.id] : [])], half: Math.max(w, d, load?.size[0] ?? 0, load?.size[2] ?? 0) / 2, tall: h + (load?.size[1] ?? 0) };
  }
  private length(at: readonly number[], points: readonly Point[]) {
    let length = 0, x = at[0]!, z = at[2]!;
    for (const point of points) { length += Math.hypot(point[0] - x, point[1] - z); [x, z] = point; }
    return length;
  }

  /** One tick along its way; `stop`: metres left out at its end. True when there is nothing left to go. */
  private go(actor: Actor, seconds: number, stop = 0): boolean {
    const { state } = actor, speed = actor.speed * this.host.pace(actor.entity);
    this.leave(actor);
    const at = [...this.host.locate(actor.entity)] as Vec3;
    if (!this.rise(actor, this.cruise(actor, at), seconds)) return false;
    at[1] = this.host.locate(actor.entity)[1];
    const next = state.points[0], rest = this.length(at, state.points) - stop;
    if (!next || rest <= 1e-3) { state.points = []; state.pace = 0; return true; }
    const dx = next[0] - at[0], dz = next[1] - at[2], gap = Math.hypot(dx, dz);
    if (gap < 1e-3) { state.points.shift(); return false; }
    const touch = gap < TOUCH, wanted = touch ? state.turn : this.towards(actor, at, next[0], next[1]);
    const sharp = Math.abs(shortest(wanted - state.turn)) > SHARP, faces = this.face(actor, wanted, seconds);
    if (sharp) { state.pace = 0; return false; }
    const pull = speed / RAMP;
    state.pace = Math.min(speed, state.pace + pull * seconds, Math.sqrt(2 * pull * rest) + 0.02);
    // Never sideways: it comes round to its way along where it faces.
    const heading = (state.turn + placedHeading(actor.entity)) * RADIANS;
    const by = Math.min(gap, rest, state.pace * seconds) * (faces ? 1 : 1 - Math.abs(shortest(wanted - state.turn)) / SHARP);
    const place: Vec3 = faces ? [at[0] + dx / gap * by, at[1], at[2] + dz / gap * by] : [at[0] + Math.sin(heading) * by, at[1], at[2] + Math.cos(heading) * by];
    if (!actor.robot.flies) {
      // Over a threshold, onto a platform: its wheels keep to the floor.
      const climbs = state.ride?.slope && state.ride.stage === 3 ? this.line(actor, state.ride.lift) : undefined;
      const feet = at[1] - actor.entity.size[1] / 2, floor = climbs ? slopeHeight(climbs, place[0], place[2]) : floorUnder(this.host, this.body(actor).ids, place[0], place[2], feet);
      // Not over an edge while it comes round.
      if (floor === undefined && !faces) return false;
      if (floor !== undefined) place[1] += Math.max(-by, Math.min(by, floor - feet));
      this.keep(actor, place);
    }
    if (!this.loadClear(actor, place) || !this.to(actor, place)) {
      // Too near a wall to come round: it ends its turn on the spot.
      if (!faces) return false;
      // Something came in its way: it looks again soon.
      state.points = [];
      state.pace = 0;
      state.wait = Math.min(state.wait, LOOK / 2);
      return false;
    }
    if (gap <= by + 1e-9 && state.points.length > 1) state.points.shift();
    return false;
  }

  /** Goes to the first of `spots` it finds a way to; « none » while there is none. */
  private approach(actor: Actor, spots: readonly Point[], seconds: number, reach?: Reach, quiet = false): 'there' | 'going' | 'none' {
    const other = reach && this.elsewhere(actor, reach, spots, seconds);
    if (other === 'lost') this.miss(actor, 'stuck', SEEK);
    if (other && other !== 'here') return 'none';
    const { state } = actor, at = this.host.locate(actor.entity);
    const { goal } = state;
    const still = goal && spots.find(([x, z]) => Math.hypot(x - goal[0], z - goal[1]) < 0.02);
    if (still && Math.hypot(at[0] - still[0], at[2] - still[1]) < 5e-3) { state.points = []; state.pace = 0; state.lost = 0; return 'there'; }
    state.wait -= seconds;
    if (state.wait <= 0) {
      state.wait = LOOK;
      state.points = [];
      delete state.goal;
      const away = ([x, z]: Point) => (still && x === still[0] && z === still[1] ? -1 : Math.hypot(x - at[0], z - at[2]));
      for (const spot of [...spots].sort((a, b) => away(a) - away(b))) {
        const way = this.path(actor, spot[0], spot[1]);
        if (!way?.full) continue;
        state.goal = [spot[0], spot[1]];
        state.points = way.points;
        break;
      }
      if (state.goal) state.lost = 0;
      else if (reach && this.further(actor, spots, reach.from, false)) { state.lost = 0; if (state.ride) return 'going'; }
      else { this.keep(actor, at); if (!quiet) this.miss(actor, 'stuck'); }
    }
    if (!state.points.length) return 'none';
    this.go(actor, seconds);
    return 'going';
  }

  /** No way was found by this look: said once, after a while. */
  private miss({ entity, state }: Actor, event: CourierEvent, after = LOOK) {
    state.pace = 0;
    if (state.lost < 0) return;
    state.lost += after;
    if (state.lost < PATIENCE - 1e-9) return;
    state.lost = -1;
    this.host.event(entity.id, event);
  }

  // ---- To another floor (docs/232) -----------------------------------------------------------------

  private feet(actor: Actor) {
    const { entity, robot } = actor;
    return robot.flies ? this.floor(actor) : this.host.locate(entity)[1] - entity.size[1] / 2;
  }
  /** The lift R-01 stands on. */
  private ridden() {
    const [x, y, z] = this.host.player as Vec3;
    return this.host.lifts.all.find(lift => Math.abs(y - this.host.locate(lift)[1] - lift.size[1] / 2) < 0.05 && onDeck(this.host, lift, x, z, this.host.radius));
  }
  /** Going off or across a platform that waits, it keeps it there, its doors open. */
  private keep(actor: Actor, at: Readonly<Vec3>) {
    if (actor.robot.flies) return;
    const { lifts } = this.host, half = Math.max(actor.entity.size[0], actor.entity.size[2]) / 2, feet = at[1] - actor.entity.size[1] / 2;
    for (const lift of lifts.all) {
      if (Math.abs(this.host.locate(lift)[1] + lift.size[1] / 2 - feet) < 0.1 && lifts.idle(lift) && onDeck(this.host, lift, at[0], at[2], half)) lifts.call(lift, lifts.offset(lift));
    }
  }

  /** Where it goes is on another floor: it finds how, and goes; « lost » when this look found nothing. */
  private elsewhere(actor: Actor, reach: Reach, spots: readonly Point[], seconds: number, loose = false): 'here' | 'going' | 'lost' {
    const { state, robot } = actor, feet = this.feet(actor);
    if (reach.from(feet) && !state.ride?.over) { delete state.ride; return 'here'; }
    if (state.ride) { this.riding(actor, state.ride, seconds); return 'going'; }
    state.wait -= seconds;
    if (state.wait > 0) { if (state.points.length) this.go(actor, seconds); return 'going'; }
    this.look(state);
    state.wait = state.lost < 0 ? REST : SEEK;
    if (robot.flies) {
      if (!this.climb(actor, reach.level, spots, loose)) return 'lost';
      state.lost = 0;
      return 'going';
    }
    if (this.plan(actor, spots, reach.from, loose) === true) return 'going';
    this.keep(actor, this.host.locate(actor.entity));
    return 'lost';
  }
  /** Finds the first lift or slope of the way to one of `spots`, on a floor that is `wanted`, and takes it. */
  private plan(actor: Actor, spots: readonly Point[], wanted: (feet: number) => boolean, loose: boolean, over = false): boolean | 'here' {
    const { state } = actor, at = this.host.locate(actor.entity), { wide } = this;
    const ground = { from: (a: Point, floor: number) => wide.flood(this.walker(actor, [a[0], floor, a[1]], floor, loose)), reaches: (b: Point) => wide.reaches(b[0], b[1]) };
    const hop = planRide(this.host, this.body(actor), [at[0], this.feet(actor), at[2]], wanted, ground, () => spots.some(([x, z]) => wide.reaches(x, z, loose)), loose && !over, this.lines(actor));
    if (!hop || hop === 'here') return hop === 'here' ? hop : false;
    state.ride = { ...hop, stage: 0, wait: 0, ...(over ? { over: true } : {}) };
    state.wait = 0;
    state.lost = 0;
    return true;
  }
  /** Nothing leads there near it: it looks twice as far, then for slopes and lifts to go round by. True when it goes. */
  private further(actor: Actor, spots: readonly Point[], wanted: (feet: number) => boolean, loose: boolean): boolean {
    const { state, robot } = actor;
    if (state.rest !== undefined) return false;
    const found = robot.flies ? 'here' : this.plan(actor, spots, wanted, loose, true);
    if (found === true) return true;
    if (found) for (const [x, z] of spots) {
      const way = this.path(actor, x, z, loose, undefined, true);
      if (!way?.full) { if (robot.flies) break; continue; }
      state.points = way.points;
      state.goal = [x, z];
      // It keeps to a long way for longer: the search costs more.
      state.wait = SEEK;
      return true;
    }
    // Said already that there is none: it looks less often.
    state.rest = state.lost < 0 ? 2 * REST : REST;
    return false;
  }

  // ---- Ramps and stairs (docs/217) -----------------------------------------------------------------

  private lines({ robot }: Actor) { return robot.legs ? this.legs : this.slopes; }
  private line(actor: Actor, id: string) { return this.lines(actor).find(line => line.id === id); }
  /** The slope something stands on, away from its ends. */
  private on(lines: readonly SlopeLine[], x: number, z: number, feet: number) {
    return lines.find(line => {
      const part = alongSlope(line, x, z), height = slopeHeight(line, x, z);
      return part > 0 && part < 1 && Math.abs((line.axis ? x : z) - line.middle) < line.half && Math.abs(height - feet) < 0.12 && height - line.low > DROP && line.high - height > DROP;
    });
  }
  /** Sent elsewhere halfway up: it first goes to the nearest end. */
  private offSlope(actor: Actor) {
    if (actor.robot.flies) return;
    const [x, , z] = this.host.locate(actor.entity), feet = this.feet(actor), line = this.on(this.lines(actor), x, z, feet);
    if (!line) return;
    const { half } = this.body(actor), up = alongSlope(line, x, z) > 0.5;
    const end = (top: boolean): Point => { const far = line.start + line.rise * (top ? line.run + half + 0.1 : -half - 0.1); return line.axis ? [x, far] : [far, z]; };
    actor.state.ride = { lift: line.id, slope: true, from: up ? line.low : line.high, to: up ? line.high : line.low, spot: end(!up), out: end(up), stage: 3, wait: 0 };
    this.look(actor.state);
  }
  /** Straight up or down it; barred for a while, it goes back, so that R-01 is never shut in. */
  private slide(actor: Actor, ride: NonNullable<CourierState['ride']>, seconds: number) {
    const { state, entity } = actor, { host } = this;
    if (!state.points.length) state.points = [[...ride.out]];
    if (!this.go(actor, seconds)) {
      if (state.points.length) { if (state.pace > 0) ride.wait = 0; return; }
      ride.wait += seconds;
      if (ride.wait < BARRED) return;
      state.ride = { ...ride, from: ride.to, to: ride.from, spot: ride.out, out: ride.spot, wait: 0 };
      return;
    }
    delete state.ride;
    this.look(state);
    state.lost = 0;
    state.trail = state.trail.slice(Math.max(0, state.trail.findIndex(mark => this.near(mark, this.feet(actor)))));
    if (Math.abs(ride.to - ride.from) >= STOREY) host.event(entity.id, 'storey');
  }

  /** One that flies goes up or down where nothing is over or under it: here, or at the nearest opening on its way. */
  private climb(actor: Actor, level: number, spots: readonly Point[], loose: boolean) {
    const { state, entity } = actor, { host } = this, { half, tall, ids } = this.body(actor);
    const at = host.locate(entity), low = this.floor(actor), [tx, tz] = spots[0]!;
    const open = (x: number, z: number) => boxFree(host, [x, half], [z, half], Math.min(low, level) + CRUISE, Math.max(low, level) + CRUISE + tall, body => ids.includes(body.id));
    // Too far to see all the way: towards it will do, after R-01.
    const good = (way: Path | undefined, a: Point, b: Point) => way !== undefined && (way.full || (loose && Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > SEEN));
    const leads = (a: Point) => spots.some(spot => good(this.path(actor, spot[0], spot[1], loose, [a[0], level + CRUISE, a[1]]), a, spot));
    const here: Point = [at[0], at[2]];
    if (open(...here) && leads(here)) { state.level = level; host.event(entity.id, 'storey'); return true; }
    const around: (readonly [Point, number])[] = [];
    for (let x = -OPENINGS; x <= OPENINGS; x++) for (let z = -OPENINGS; z <= OPENINGS; z++) {
      const place: Point = [at[0] + x * OPENING, at[2] + z * OPENING];
      if ((x || z) && open(...place)) around.push([place, Math.hypot(x, z) * OPENING + Math.hypot(place[0] - tx, place[1] - tz)]);
    }
    for (const [place] of around.sort((a, b) => a[1] - b[1]).slice(0, 6)) {
      const way = this.path(actor, place[0], place[1]);
      if (!way?.full || !leads(place)) continue;
      state.points = way.points;
      return true;
    }
    return false;
  }

  /** Whether it is over the platform of the lift it takes, with a part of it at least. */
  private boarded(actor: Actor, ride: Hop) {
    if (ride.slope) return false;
    const [x, , z] = this.host.locate(actor.entity);
    return onDeck(this.host, this.host.entity(ride.lift)!, x, z, this.body(actor).half) !== undefined;
  }
  /** While it waited for a lift to follow R-01, R-01 came back, or down with that very lift: it follows it again. */
  private rejoined(actor: Actor, ride: NonNullable<CourierState['ride']>) {
    const { state } = actor, { host } = this;
    if (state.base !== 'follow' || state.job || ride.stage === 3 || Math.abs(host.player[1]! - this.feet(actor)) > 0.1) return false;
    if (this.ridden()?.id !== ride.lift && this.boarded(actor, ride)) return false;
    delete state.ride;
    this.look(state);
    return true;
  }

  /** To the lift, on it, up or down, and off. */
  private riding(actor: Actor, ride: NonNullable<CourierState['ride']>, seconds: number) {
    const { entity, state } = actor, { host } = this, { lifts } = host;
    if (ride.slope && ride.stage) return this.slide(actor, ride, seconds);
    if (ride.slope) {
      const found = this.approach(actor, [ride.spot], seconds);
      if (found === 'there') { ride.stage = 3; ride.wait = 0; this.look(state); }
      else if (state.lost < 0) delete state.ride;
      return;
    }
    const lift = host.entity(ride.lift)!, at = host.locate(entity), deck = host.locate(lift), { half } = this.body(actor);
    if (ride.stage === 0) {
      const found = this.approach(actor, [ride.spot], seconds);
      if (found === 'there') { ride.stage = 1; ride.wait = 0; this.look(state); }
      else if (state.lost < 0) delete state.ride;
      return;
    }
    const stop = ride.stage === 1 ? ride.from : ride.to, idle = lifts.idle(lift), on = onDeck(host, lift, at[0], at[2], half);
    // Half on it, it holds it there: it goes on in or out.
    const here = Math.abs(lifts.offset(lift) - stop) < 1e-6 && (idle || on === 'part');
    const aboard = this.ridden() === lift;
    if (idle) ride.wait += seconds;
    if (ride.wait > QUEUE && ride.told !== 2) { ride.told = 2; host.event(entity.id, state.base === 'follow' && !state.job ? 'loses' : 'stuck'); }
    if (!here) {
      state.points = [];
      state.pace = 0;
      // R-01 on it chooses first.
      const sent = idle && (!aboard || ride.wait > 3) && lifts.call(lift, stop);
      if (!ride.told && (ride.stage === 1 || (idle && !sent && !aboard))) { ride.told = 1; host.event(entity.id, 'waits'); }
      if (ride.stage === 2) this.face(actor, this.towards(actor, at, ride.out[0], ride.out[1]), seconds);
      return;
    }
    if (ride.stage === 2) { ride.stage = 3; ride.wait = 0; this.look(state); }
    if (!aboard && idle) lifts.call(lift, stop);
    const [x, z] = ride.stage === 3 ? ride.out : aboard ? this.room(actor, lift) ?? [NaN, NaN] : [deck[0], deck[2]];
    if (Number.isNaN(x)) { state.points = []; state.pace = 0; return; }
    if (Math.hypot(x - at[0], z - at[2]) < 5e-3 || (ride.stage === 1 && aboard && on === 'all')) {
      this.look(state);
      state.pace = 0;
      ride.wait = 0;
      if (ride.stage === 1) { ride.stage = 2; lifts.call(lift, ride.to); return; }
      delete state.ride;
      state.lost = 0;
      state.trail = state.trail.slice(Math.max(0, state.trail.findIndex(mark => this.near(mark, this.feet(actor)))));
      host.event(entity.id, 'storey');
      return;
    }
    state.wait -= seconds;
    if (state.wait <= 0) {
      state.wait = LOOK;
      const way = this.path(actor, x, z);
      state.points = way?.full ? way.points : [];
    }
    if (state.points.length) this.go(actor, seconds);
  }

  /** Room for it on a platform beside R-01. */
  private room(actor: Actor, lift: Entity): Point | undefined {
    const { host } = this, { half } = this.body(actor), [px, , pz] = host.player as Vec3, at = host.locate(lift);
    const cabin = host.lifts.cabin(lift).length ? 0.15 : 0, w = lift.size[0] / 2 - half - cabin, d = lift.size[2] / 2 - half - cabin, apart = half + host.radius + 0.04;
    if (w < 0 || d < 0) return undefined;
    const from = (x: number, z: number) => Math.max(Math.abs(x - px), Math.abs(z - pz));
    return [-1, 0, 1].flatMap(x => [-1, 0, 1].map((z): Point => [at[0] + x * w, at[2] + z * d])).filter(([x, z]) => from(x, z) > apart).sort((a, b) => from(b[0], b[1]) - from(a[0], a[1]))[0];
  }

  /** What a lift takes along: the robots that stand on it, and their crates; undefined while one is half on it. */
  cargo(lift: Entity): Entity[] | undefined {
    const { host } = this, deck = host.locate(lift)[1] + lift.size[1] / 2, all: Entity[] = [];
    for (const { entity, state, robot } of this.actors.values()) {
      if (!state.off || robot.flies) continue;
      const at = host.locate(entity), feet = at[1] - entity.size[1] / 2;
      const on = Math.abs(feet - deck) < 0.08 ? onDeck(host, lift, at[0], at[2], Math.max(entity.size[0], entity.size[2]) / 2) : undefined;
      if (on === 'part') return undefined;
      if (on) all.push(entity, ...(state.load ?? state.lift?.block ? [host.entity((state.load ?? state.lift?.block)!)!] : []));
    }
    return all;
  }
  /** The lift moved by so much, with them. */
  lifted(cargo: readonly Entity[], by: number) {
    for (const { id } of cargo) {
      const actor = this.actors.get(id);
      if (!actor) continue;
      const { state } = actor, [x, y, z] = this.host.locate(actor.entity);
      this.to(actor, [x, y + by, z]);
      if (state.lift) { state.lift.from[1] += by; state.lift.to[1] += by; } else this.seat(actor);
    }
  }

  // ---- After R-01 ----------------------------------------------------------------------------------

  private follow(actor: Actor, seconds: number) {
    const { entity, state, config, robot } = actor, { host } = this;
    if (!state.off) this.leave(actor);
    const at = host.locate(entity), [px, py, pz] = host.player as Vec3;
    const half = Math.max(entity.size[0], entity.size[2]) / 2;
    const feet = robot.flies ? this.floor(actor) : at[1] - entity.size[1] / 2;
    // R-01 on another storey, or on this very robot: nothing to follow.
    const level = Math.abs(py - feet) < STOREY;
    if (host.riding(entity)) { state.points = []; state.pace = 0; return; }
    const climbing = !robot.flies && this.on(this.lines(actor), px, pz, py) !== undefined;
    const lift = this.ridden(), travels = lift && !host.lifts.idle(lift);
    if (lift && !robot.flies && !state.ride && Math.abs(feet - host.locate(lift)[1] - lift.size[1] / 2) < 0.1) {
      // R-01 on a lift: beside it for as long as it stays there, or out of its way before it leaves.
      const body = this.body(actor), offset = host.lifts.offset(lift);
      if (onDeck(host, lift, at[0], at[2], body.half) === 'all') { state.points = []; state.pace = 0; this.join(actor); return; }
      const room = this.room(actor, lift);
      if (host.lifts.points(lift).some(stop => Math.abs(stop - offset) < 1e-6)) {
        // Its doors stay open for it.
        if (room && !travels) host.lifts.call(lift, offset);
        this.approach(actor, room ? [room] : landings(host, body, lift, offset), seconds, undefined, true);
      } else { state.points = []; state.pace = 0; }
      return;
    }
    if (!travels) {
      const last = state.trail.at(-1);
      if (!last || Math.hypot(px - last[0]!, pz - last[1]!) >= CRUMB) { state.trail.push([px, pz, py]); if (state.trail.length > CRUMBS) state.trail.shift(); }
    }
    if (!level || state.ride) {
      // On a slope: nobody knows where to; it comes as far as its end.
      if (climbing && !state.ride) { state.joined = false; if ((state.wait -= seconds) <= 0) { this.look(state); state.wait = LOOK; this.track(actor, at); } if (state.points.length) this.go(actor, seconds); return; }
      if (state.ride?.over && !state.ride.stage && (state.ride.wait += seconds) >= LOOK) { state.ride.wait = 0; if (level && this.path(actor, px, pz, true)?.full) { delete state.ride; this.look(state); } }
      const other = this.elsewhere(actor, { from: floor => Math.abs(py - floor) < STOREY, level: py }, [[px, pz]], seconds, true);
      if (other !== 'here') {
        state.joined = false;
        // As far as R-01 went on this floor; while it goes up or down, nobody knows where to.
        if (other === 'lost' && !this.track(actor, at) && !travels) this.miss(actor, 'loses', SEEK);
        if (robot.flies && !state.points.length) this.rise(actor, this.cruise(actor, at), seconds);
        return;
      }
    }
    const away = Math.hypot(px - at[0], pz - at[2]), stop = half + host.radius + (config.gap ?? COURIER_GAP);
    state.wait -= seconds;
    if (state.wait <= 0) {
      state.wait = LOOK;
      const moving = state.points.length > 0;
      state.points = [];
      delete state.goal;
      if (level && !robot.flies && away < half + host.radius + CROWD) { this.back(actor, at, away); if (state.points.length) state.wait = 2 * LOOK; }
      else {
        const remote = Math.max(Math.abs(px - at[0]), Math.abs(pz - at[2])) > SIGHT;
        const way = level && !(remote && state.rest !== undefined) ? this.path(actor, px, pz, true) : undefined;
        if (way?.full ? way.length <= stop + (moving ? 0 : SLACK) : level && away < stop && !way) this.join(actor);
        else if (way?.full) {
          if (way.length > stop + LEFT) state.joined = false;
          state.lost = 0;
          state.points = way.points;
          state.goal = [px, pz];
          state.trail = [[px, pz, py]];
        } else if (level && !climbing && this.further(actor, [[px, pz]], floor => Math.abs(py - floor) < STOREY, true)) { state.joined = false; state.lost = 0; if (state.ride) return; }
        else if (this.keep(actor, at), !this.track(actor, at)) {
          // As near as it gets.
          if (way && way.length > NEAR && Math.hypot(way.points.at(-1)![0] - px, way.points.at(-1)![1] - pz) < away - 0.3) state.points = way.points;
          state.joined = false;
          if (!climbing) this.miss(actor, 'loses');
        } else { state.joined = false; state.lost = 0; }
      }
    }
    if (!state.points.length) { this.rise(actor, this.cruise(actor, at), seconds); return; }
    // The way leads to R-01 itself: it stops short of it. A mark of the trail, or a step back, is gone to.
    if (this.go(actor, seconds, state.goal ? stop : 0) && state.goal) this.join(actor);
  }

  private join({ entity, state }: Actor) {
    state.points = [];
    state.pace = 0;
    state.lost = 0;
    state.trail = [];
    if (state.joined) return;
    state.joined = true;
    this.host.event(entity.id, 'joins');
  }

  /** R-01 is out of sight: the way it went, as far along it as a way is found to. */
  private track(actor: Actor, at: Vec3) {
    const { state } = actor, { trail } = state;
    const feet = this.feet(actor);
    let passed = trail.length - 1;
    while (passed >= 0 && !(this.near(trail[passed]!, feet) && Math.hypot(trail[passed]![0]! - at[0], trail[passed]![1]! - at[2]) < 0.3)) passed--;
    if (passed >= 0) trail.splice(0, passed + 1);
    let last = trail.findIndex(mark => !this.near(mark, feet) || Math.max(Math.abs(mark[0]! - at[0]), Math.abs(mark[1]! - at[2])) > SEEN);
    last = (last < 0 ? trail.length : last) - 1;
    for (let tries = 0; last >= 0 && tries < 3; tries++, last = Math.floor(last / 2) - (last ? 0 : 1)) {
      const way = this.path(actor, trail[last]![0]!, trail[last]![1]!, true);
      if (way?.full && way.length > NEAR) { state.points = way.points; return true; }
    }
    return false;
  }

  /** Whether R-01 left this mark on the floor `feet`. */
  private near(mark: readonly number[], feet: number) { return Math.abs((mark[2] ?? feet) - feet) < STOREY; }

  /** R-01 comes onto it: it makes room, away from it, so that it never shuts R-01 in. */
  private back(actor: Actor, at: Vec3, away: number) {
    const { state } = actor, [px, , pz] = this.host.player as Vec3;
    const from = Math.atan2(at[0] - px, at[2] - pz);
    for (const by of [0, 45, -45, 90, -90]) {
      const x = at[0] + Math.sin(from + by * RADIANS) * BACK, z = at[2] + Math.cos(from + by * RADIANS) * BACK;
      if (Math.hypot(x - px, z - pz) <= away) continue;
      const way = this.path(actor, x, z);
      if (way?.full && way.length < 1.5 * BACK) { state.points = way.points; return; }
    }
  }

  private home(actor: Actor, seconds: number) {
    const { entity, state, clip } = actor;
    const [x, y, z] = entity.position, whole = this.engine.route(clip)!.whole;
    let { at: offset, turn } = this.engine.routeAt(clip, entity.id, state.head);
    // Called off halfway up a ramp, it takes its route up again past it: none leads to the middle of one.
    const beside = Math.max(entity.size[0], entity.size[2]) / 2 + 0.05;
    for (let turns = 0; turns < 300 && !actor.robot.flies && leanOn(this.lines(actor), x + offset[0], z + offset[2], y + offset[1] - entity.size[1] / 2, beside); turns++) {
      state.head = (state.head + 0.1) % whole;
      ({ at: offset, turn } = this.engine.routeAt(clip, entity.id, state.head));
    }
    const level = actor.robot.flies ? this.own(actor) : y + offset[1] - entity.size[1] / 2;
    if (this.approach(actor, [[x + offset[0], z + offset[2]]], seconds, { level, from: feet => Math.abs(feet - level) < 0.2 }) !== 'there') return;
    delete state.level;
    // What hangs under a flying one would go into the ground there, or lower on its route: it waits over it.
    if (actor.robot.flies && state.load) {
      const least = this.floor(actor) + this.under(state) + entity.size[1] / 2 + HAIR;
      const lowest = y + Math.min(0, ...(entity.route?.points ?? []).map(point => point[1]));
      if (lowest < least) { this.rise(actor, Math.max(y + offset[1], least), seconds); return; }
    }
    if (!this.rise(actor, y + offset[1], seconds) || !this.face(actor, turn, seconds)) return;
    this.look(state);
    state.off = false;
    this.engine.stray(clip, undefined, state.head);
    this.host.event(entity.id, 'home');
  }

  // ---- With a crate --------------------------------------------------------------------------------

  /** The places beside a crate standing at `at`, turned by `yaw`; right over it for one that flies. */
  private beside({ entity, robot }: Actor, block: Entity, at: Vec3, yaw: number): Point[] {
    if (robot.flies) return [[at[0], at[2]]];
    const half = Math.max(entity.size[0], entity.size[2]) / 2 + BESIDE;
    const x = extentX(block.size[0] / 2, block.size[2] / 2, yaw) + half, z = extentZ(block.size[0] / 2, block.size[2] / 2, yaw) + half;
    return [[at[0] - x, at[2]], [at[0] + x, at[2]], [at[0], at[2] - z], [at[0], at[2] + z]];
  }

  private lean(actor: Actor) {
    const { entity, robot } = actor, [x, , z] = this.host.locate(entity);
    return robot.flies ? undefined : leanOn(this.lines(actor), x, z, this.feet(actor), Math.max(entity.size[0], entity.size[2]) * 0.4);
  }
  /** How the crate `block` leans with the robot that has it. */
  leans(block: string) {
    if (!this.host.blocks.seated.has(block)) return undefined;
    for (const actor of this.actors.values()) if (actor.state.load === block) return this.lean(actor);
    return undefined;
  }
  /** Where the crate `block` rests on it now, and turned how. */
  private deck(actor: Actor, block: Entity): { at: Vec3; turn: number } {
    const { entity, robot, state } = actor;
    const [x, y, z] = this.host.locate(entity), h = entity.size[1], d = entity.size[(entity.yaw ?? 0) % 2 ? 0 : 2]!;
    const turn = (state.off ? state.turn : this.engine.turn(entity.id) / RADIANS) + placedHeading(entity);
    const back = robot.deck ? -robot.deck.back * d : 0;
    const high = robot.flies ? -h / 2 - block.size[1] / 2 - HAIR : h * (robot.deck ? robot.deck.height - 0.5 : 0.5) + block.size[1] / 2 + HAIR;
    const [gx, gz] = this.lean(actor) ?? [0, 0], over = (high + h / 2) / Math.hypot(gx, 1, gz);
    return { at: [x + Math.sin(turn * RADIANS) * back - gx * over, y + high, z + Math.cos(turn * RADIANS) * back - gz * over], turn: turn * RADIANS };
  }

  /** What it carries follows it. */
  private seat(actor: Actor) {
    const { state } = actor;
    if (!state.load || state.lift) return;
    const block = this.host.entity(state.load)!;
    const { at, turn } = this.deck(actor, block), yaw = turn + state.yaw, seat = state.seat!;
    if (at.every((value, axis) => Math.abs(value - seat[axis]!) < 1e-9) && Math.abs(Math.sin((yaw - this.host.blocks.angle(block)) / 2)) < 1e-6) return;
    this.host.blocks.seat(block, at, yaw);
    state.seat = at;
    this.host.moved();
  }

  /** A reaction may have put its crate elsewhere: it no longer has it. */
  private checkLoad({ state }: Actor) {
    const id = state.lift?.block ?? state.load;
    if (!id || this.host.blocks.seated.has(id)) return;
    delete state.load; delete state.lift; delete state.seat; delete state.drop;
    this.look(state);
  }

  /** Whether R-01 leaves room for what it carries, once it is at `place`. */
  private loadClear(actor: Actor, place: Vec3) {
    const { state, entity } = actor;
    if (!state.load) return true;
    const block = this.host.entity(state.load)!, now = this.host.locate(entity), { at } = this.deck(actor, block);
    const free = (dx: number, dz: number) => this.host.clear([at[0] + dx, at[1], at[2] + dz], this.host.blocks.box(block), block);
    // Already against it, it may still go away.
    return free(place[0] - now[0], place[2] - now[2]) || !free(0, 0);
  }

  /** Where the crate goes: on what is there, or on the floor under it; back to its own place when it is its own mark. */
  private mark(block: Entity, to: string): Vec3 {
    if (to === block.id) return [...block.position] as Vec3;
    const mark = this.host.entity(to)!, [x, y, z] = this.host.locate(mark), half = mark.size[1] / 2;
    const top = mark.solid || mark.mechanism?.type === 'weight-plate' ? y + half : this.host.ground(x, z, y - half + 0.1);
    return [x, top + block.size[1] / 2, z];
  }

  /** The floors a crate standing at `at` is within reach from. */
  private reach(at: Vec3, block: Entity): Reach {
    const low = at[1] - block.size[1] / 2;
    return { from: feet => low - feet >= -0.3 && low - feet <= UP, level: this.host.ground(at[0], at[2], low + 0.05) };
  }

  private fetch(actor: Actor, job: { load: string; to?: string | undefined }, seconds: number) {
    const { entity, state, robot } = actor, { host } = this;
    const block = host.entity(job.load)!, at = host.locate(block), yaw = host.blocks.angle(block);
    if (job.to) {
      const there = this.mark(block, job.to);
      if (Math.hypot(at[0] - there[0], at[2] - there[2]) < NEAR && Math.abs(at[1] - there[1]) < 0.05) { delete state.job; this.look(state); host.event(entity.id, 'delivers'); return; }
    }
    const here = host.locate(entity);
    // In R-01's hands, on another robot, under something, or out of its reach: it waits.
    if (host.held(block) || host.blocks.seated.has(block.id) || host.blocks.cargo(block, item => host.locate(item)).length) {
      state.wait -= seconds;
      state.pace = 0;
      if (state.wait <= 0) { this.look(state); state.wait = LOOK; this.miss(actor, 'stuck'); }
      return;
    }
    if (this.approach(actor, this.beside(actor, block, at, yaw), seconds, this.reach(at, block)) !== 'there') return;
    if (robot.flies ? !this.rise(actor, at[1] + block.size[1] / 2 + entity.size[1] / 2 + HAIR, seconds) : !this.face(actor, this.towards(actor, here, at[0], at[2]), seconds)) return;
    const deck = this.deck(actor, block);
    // Square on the robot, by the least turn.
    state.yaw = Math.round((yaw - deck.turn) / (Math.PI / 2)) * (Math.PI / 2);
    host.blocks.seat(block, [...at] as Vec3, yaw);
    state.lift = { block: block.id, from: [...at] as Vec3, to: deck.at, yaw: [yaw, deck.turn + state.yaw], t: robot.flies ? 1 : 0, down: false };
  }

  /** Puts its crate at `to`, or beside itself. */
  private put(actor: Actor, seconds: number, to?: string) {
    const { entity, state, robot } = actor, { host } = this;
    const block = host.entity(state.load!)!, here = host.locate(entity), now = host.blocks.angle(block), own = homeYaw(block);
    const yaw = own + Math.round((now - own) / (Math.PI / 2)) * (Math.PI / 2);
    const locate = (item: Entity) => host.locate(item);
    const fits = (at: Vec3) => host.blocks.fits(block, at, yaw, locate, (place, size) => host.clear(place, size, block), entity);
    const feet = here[1] - entity.size[1] / 2;
    let at: Vec3 | undefined;
    if (to) at = this.mark(block, to);
    else {
      // In front of it first, then beside and behind.
      const facing = (state.off ? state.turn : this.engine.turn(entity.id) / RADIANS) + placedHeading(entity);
      const square = Math.round(facing / 90) * 90;
      const out = Math.max(entity.size[0], entity.size[2]) / 2 + BESIDE;
      const places = robot.flies ? [[here[0], here[2]] as Point] : [0, 90, -90, 180].map((by): Point => {
        const x = Math.round(Math.sin((square + by) * RADIANS)), z = Math.round(Math.cos((square + by) * RADIANS));
        return [here[0] + x * (out + extentX(block.size[0] / 2, block.size[2] / 2, yaw)), here[2] + z * (out + extentZ(block.size[0] / 2, block.size[2] / 2, yaw))];
      });
      for (const [x, z] of places) {
        const place: Vec3 = [x, host.ground(x, z, robot.flies ? feet - block.size[1] : feet) + block.size[1] / 2, z];
        if ((robot.flies || Math.abs(place[1] - block.size[1] / 2 - feet) < 0.3) && fits(place)) { at = place; break; }
      }
      this.leave(actor);
    }
    if (!at || (to && !fits(at) && Math.hypot(here[0] - at[0], here[2] - at[2]) < 2)) {
      state.wait -= seconds;
      state.pace = 0;
      if (state.wait <= 0) { this.look(state); state.wait = LOOK; this.miss(actor, 'stuck'); }
      return;
    }
    if (to && this.approach(actor, this.beside(actor, block, at, yaw), seconds, this.reach(at, block)) !== 'there') return;
    if (robot.flies ? !this.rise(actor, at[1] + block.size[1] / 2 + entity.size[1] / 2 + HAIR, seconds) : !this.face(actor, this.towards(actor, here, at[0], at[2]), seconds)) return;
    const from = this.deck(actor, block);
    state.lift = { block: block.id, ...(to ? { mark: to } : {}), from: from.at, to: at, yaw: [from.turn + state.yaw, from.turn + state.yaw + Math.atan2(Math.sin(yaw - from.turn - state.yaw), Math.cos(yaw - from.turn - state.yaw))], t: robot.flies ? 1 : 0, down: true };
  }

  /** A crate goes up on it, or down: over the edge first, then across. */
  private lifting(actor: Actor, seconds: number) {
    const { entity, state } = actor, { host } = this, lift = state.lift!;
    const block = host.entity(lift.block)!;
    const t = Math.min(1, lift.t + seconds / LIFT);
    const high = Math.max(lift.from[1], lift.to[1]);
    const upright = smooth(Math.min(1, 2 * t)), across = smooth(Math.max(0, 2 * t - 1));
    // Going down it is the same way, played back.
    const [side, rise] = lift.down ? [smooth(Math.min(1, 2 * t)), smooth(Math.max(0, 2 * t - 1))] : [across, upright];
    const y = lift.down ? high + (lift.to[1] - high) * rise : lift.from[1] + (high - lift.from[1]) * rise;
    const at: Vec3 = t === 1 ? [...lift.to] as Vec3 : [lift.from[0] + (lift.to[0] - lift.from[0]) * side, y, lift.from[2] + (lift.to[2] - lift.from[2]) * side];
    const yaw = lift.yaw[0] + (lift.yaw[1] - lift.yaw[0]) * (t === 1 ? 1 : side);
    // R-01 in the way: it waits.
    if (!host.clear(at, host.blocks.box(block), block) && host.clear(host.locate(block), host.blocks.box(block), block)) return;
    lift.t = t;
    host.blocks.seat(block, at, yaw);
    if (t === 1) {
      delete state.lift;
      this.look(state);
      if (lift.down) {
        host.blocks.unseat(block);
        delete state.load; delete state.seat; delete state.drop;
        if (state.job?.load === block.id && state.job.to === lift.mark) delete state.job;
        host.event(entity.id, 'delivers');
      } else {
        state.load = block.id;
        state.seat = at;
        host.event(entity.id, 'takes');
      }
    }
    host.moved();
  }

  // ---- Save ----------------------------------------------------------------------------------------

  snapshot(): CourierSnapshot {
    return Object.fromEntries([...this.actors].map(([id, { state }]) => [id, structuredClone(state)]));
  }
  /** Absent in a save made before: they start afresh. False when it names what this room does not have. */
  restore(saved: CourierSnapshot = {}) {
    if (!Object.keys(saved).every(id => this.actors.has(id))) return false;
    const { blocks } = this.host;
    blocks.seated.clear();
    for (const [id, actor] of this.actors) {
      const state = actor.state = saved[id] ? structuredClone(saved[id]) : this.fresh(actor.config);
      const crates = [state.load, state.job?.load, state.lift?.block].filter(item => item !== undefined);
      if (!crates.every(item => this.host.entity(item)?.mechanism?.type === 'push-block') || (state.job?.to && !this.host.entity(state.job.to))) return false;
      this.engine.stray(actor.clip, state.off ? state.turn : undefined);
      const on = state.lift?.block ?? state.load;
      if (on) blocks.seated.add(on);
    }
    return true;
  }
}
