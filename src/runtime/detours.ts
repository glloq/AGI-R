import { mobileRobot, placedHeading, type MobileRobot } from '../content/mobile-robots';
import type { Entity } from '../content/room';
import { robotRests, routeClipId } from '../content/route-clips';
import type { AnimationEngine } from './animation/engine';
import type { MeshRegistry } from './mesh-registry';
import { SlimePaths } from './slime-paths';

type Vec3 = [number, number, number];

/** What the detours read of the world. */
export interface DetourHost {
  readonly layers: MeshRegistry;
  readonly holes: readonly Entity[];
  locate(entity: Entity): Vec3;
  /** R-01: x, y (its feet), z, radius, height; undefined while it rides this robot. */
  robot(entity: Entity): readonly [number, number, number, number, number] | undefined;
  /** This robot is asked to wait where it is: it does not go round. */
  stays(entity: string): boolean;
  /** How fast it goes in its mode, 1 as usual; 0: out of action. */
  pace(entity: Entity): number;
}

/** Seconds a robot stands before what bars its way, then between two looks for a way round. */
const PATIENCE = 0.6, AGAIN = 1;
/** How far apart the places where it may take its route again are looked at (s of its clip), and how many ways are tried at once. */
const LOOK = 0.1, TRIES = 3;
/** How near a found way must come to that place (m): a cell of the search. */
const NEAR = 0.15;

interface Actor {
  readonly entity: Entity;
  readonly clip: string;
  readonly robot: MobileRobot;
  readonly around: number;
  readonly speed: number;
  readonly rests: readonly (readonly [number, number])[];
  /** Seconds it has been stopped. */
  still: number;
  /** The way round left, as offsets x and z; undefined on its route, empty when it lost its way. */
  points: [number, number][] | undefined;
  /** Where its clip goes on once there, where its picture faces (degrees), whether it was backing up. */
  head: number;
  turn: number;
  back: boolean;
}
export type DetourSnapshot = Record<string, { still: number; points?: [number, number][] | undefined; head: number; turn: number; back: boolean }>;

const shortest = (angle: number) => ((angle % 360) + 540) % 360 - 180;

/**
 * Mobile robots that go round what bars their way (ROBOTS-2, docs/217, ADR 0289). A robot follows its
 * route as before. Stopped for `PATIENCE` seconds, it looks for a way (the slimes' own search) to the
 * first free place further on its route, never past a point where it stops; its clip waits meanwhile
 * and goes on from there. No way within its `around` metres: it waits, and looks again.
 */
export class Detours {
  private readonly actors: Actor[] = [];
  private readonly paths: SlimePaths;

  constructor(entities: readonly Entity[], private readonly engine: AnimationEngine, private readonly host: DetourHost) {
    this.paths = new SlimePaths(host.layers, host.holes, entity => host.locate(entity));
    for (const entity of entities) {
      const robot = mobileRobot(entity), route = entity.route;
      if (robot && route?.around) this.actors.push({ entity, clip: routeClipId(entity.id), robot, around: route.around, speed: route.speed, rests: robotRests(entity, entities), still: 0, points: undefined, head: 0, turn: 0, back: false });
    }
  }

  step(seconds: number) {
    for (const actor of this.actors) {
      const clip = this.engine.route(actor.clip);
      if (!clip?.playing || this.host.stays(actor.entity.id)) continue;
      const pace = this.host.pace(actor.entity);
      if (!pace) continue;
      const barred = !actor.points ? clip.blocked : !actor.points.length || actor.back !== clip.reverse || !this.go(actor, seconds * pace);
      if (!barred) { actor.still = 0; continue; }
      actor.still += seconds;
      if (actor.still < PATIENCE) continue;
      if (this.look(actor)) actor.still = 0; else actor.still = PATIENCE - AGAIN;
    }
  }

  /** This robot was given something else to do (docs/229): its way round is dropped. */
  forget(id: string) {
    for (const actor of this.actors) if (actor.entity.id === id) { actor.points = undefined; actor.still = 0; }
  }

  /** One tick along the way round; false when something new is in it. */
  private go(actor: Actor, seconds: number): boolean {
    const { entity, clip, robot } = actor;
    const at = [...this.engine.offset(entity.id)] as Vec3;
    let left = actor.speed * seconds;
    const face = (wanted: number) => {
      const by = shortest(wanted - actor.turn), most = robot.turn * seconds;
      actor.turn += Math.max(-most, Math.min(most, by));
      this.engine.stray(clip, actor.turn);
      return Math.abs(by) <= most;
    };
    const points = actor.points!;
    for (let next = points[0]; next && left > 1e-6; next = points[0]) {
      const dx = next[0] - at[0], dz = next[1] - at[2], gap = Math.hypot(dx, dz);
      if (gap > 0.01 && !face(Math.atan2(dx, dz) * 180 / Math.PI - placedHeading(entity) + (actor.back ? 180 : 0))) return true;
      const part = gap > left ? left / gap : 1;
      const place: Vec3 = [at[0] + dx * part, at[1], at[2] + dz * part];
      if (!this.engine.carry(entity.id, place)) return false;
      at[0] = place[0]; at[2] = place[2];
      left -= gap * part;
      // The last point is kept until it faces its route again.
      if (part < 1 || points.length === 1) break;
      points.shift();
    }
    const last = points[0]!;
    if (points.length > 1 || Math.hypot(last[0] - at[0], last[1] - at[2]) > 1e-6 || !face(this.engine.routeAt(clip, entity.id, actor.head).turn)) return true;
    actor.points = undefined;
    this.engine.stray(clip, undefined, actor.head);
    return true;
  }

  /** Looks for a way back to the route, past what bars it; false when there is none. */
  private look(actor: Actor): boolean {
    const { engine, host } = this, { entity } = actor;
    const clip = engine.route(actor.clip)!;
    const way = clip.reverse ? -1 : 1;
    const loops = Number.isFinite(clip.whole) ? 0 : Math.floor(clip.head / clip.duration) * clip.duration;
    // The next point where it stops, in the way it goes: as far as it may take its route again.
    const local = clip.head - loops;
    const end = clip.reverse ? Math.max(0, ...actor.rests.map(([, leave]) => leave).filter(time => time < local - 1e-6))
      : Math.min(clip.duration, ...actor.rests.map(([arrive]) => arrive).filter(time => time > local + 1e-6));
    const at = engine.offset(entity.id);
    const place = host.locate(entity);
    const [w, h, d] = entity.size;
    const half = Math.max(w, d) / 2, feet = place[1] - h / 2;
    const person = host.robot(entity);
    const avoid = person && person[1] < feet + h && person[1] + person[4] > feet ? [person[0], person[2], person[3], person[3]] as const : undefined;
    const walker = { id: entity.id, x: place[0], z: place[2], feet, half, tall: h, drop: actor.robot.flies ? Infinity : 0.05, avoid };
    let tries = 0, last: Vec3 | undefined;
    for (let time = actor.points ? local : local + way * LOOK, done = false; !done && tries < TRIES; time += way * LOOK) {
      if ((end - time) * way <= 0) { time = end; done = true; }
      const { at: there } = engine.routeAt(actor.clip, entity.id, loops + time);
      if (Math.abs(there[1] - at[1]) > 0.02) break;
      if ((last && Math.hypot(there[0] - last[0], there[2] - last[2]) < 0.4 && !done) || !engine.free(entity.id, there)) continue;
      const x = place[0] + there[0] - at[0], z = place[2] + there[2] - at[2];
      last = there;
      tries++;
      const points: [number, number][] = [];
      if (Math.hypot(x - place[0], z - place[2]) > NEAR) {
        const found = this.paths.find(walker, x, z);
        const near = found?.points.at(-1);
        if (!found || !near || Math.hypot(near[0] - x, near[1] - z) > NEAR) continue;
        points.push(...found.points.slice(0, -1).map(([px, pz]): [number, number] => [px - place[0] + at[0], pz - place[2] + at[2]]));
      }
      points.push([there[0], there[2]]);
      let length = 0;
      points.forEach((point, index) => { const from = index ? points[index - 1]! : [at[0], at[2]] as const; length += Math.hypot(point[0] - from[0], point[1] - from[1]); });
      if (length > actor.around) continue;
      if (!actor.points) actor.turn = engine.routeAt(actor.clip, entity.id, clip.head).turn;
      actor.points = points;
      actor.head = loops + time;
      actor.back = clip.reverse;
      engine.stray(actor.clip, actor.turn);
      return true;
    }
    return false;
  }

  snapshot(): DetourSnapshot | undefined {
    const kept = this.actors.filter(actor => actor.points || actor.still !== 0);
    return kept.length ? Object.fromEntries(kept.map(({ entity, still, points, head, turn, back }) => [entity.id, { still, ...(points ? { points: points.map(([x, z]): [number, number] => [x, z]) } : {}), head, turn, back }])) : undefined;
  }
  restore(state: DetourSnapshot | undefined) {
    for (const actor of this.actors) {
      const saved = state?.[actor.entity.id];
      actor.still = saved?.still ?? 0;
      actor.points = saved?.points?.map(([x, z]): [number, number] => [x, z]);
      actor.head = saved?.head ?? 0;
      actor.turn = saved?.turn ?? 0;
      actor.back = saved?.back ?? false;
      this.engine.stray(actor.clip, actor.points ? actor.turn : undefined);
    }
  }
}
