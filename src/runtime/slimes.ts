import type { SlimeEvent, SlimeOrder } from '../content/reactions';
import type { Entity } from '../content/room';
import { groundContact, rampTop, GRAVITY, STEP_HEIGHT, type GroundContact } from './terrain';
import type { MeshRegistry } from './mesh-registry';
import {
  createSlimeSteering, resetSlimeSteering, slimeDecisionDue, slimeForwardAllowed, slimeSeed, SLIME_FOLLOW_DEFAULTS, turnSlimeToward,
  updateSlimeSteering, type SlimeDecisionInput, type SlimeFollowConfig, type SlimeSteering,
} from './slime-steering';
import { runSlimeDecisionBudget } from './slime-scheduler';

type Position = [number, number, number];

/**
 * The slimes of a room (docs/147): moves the steering's intents through the room's own
 * collision layers. The box of a slime never turns, like the other mobile robots'. Nothing here
 * knows the renderer; the world asks `place` for the position of a slime like for any moving body.
 */
export interface SlimeHost {
  readonly layers: MeshRegistry;
  readonly player: Position;
  readonly playerRadius: number;
  playerHeight(): number;
  locate(entity: Entity): Position;
  /** Whether a clear sight line joins the two points (the slime itself left out). */
  clear(from: Position, to: Position, ignored: string): boolean;
  /** Places a slime never enters (holes of the level). */
  readonly holes: readonly Entity[];
  /** A slime saw R-01, lost it, touched it or is back at its place (reactions, sounds). */
  event(entity: string, event: SlimeEvent): void;
}

export interface SlimeActor {
  readonly entity: Entity;
  /** Centre of its box, as resolved at this tick. */
  readonly at: Position;
  yaw: number;
  /** Signed way covered along its heading since the view last read it (m). */
  travel: number;
  fall: number;
  contact: boolean;
  /** Ticks left of its recoil after a touch: it backs off, then waits. */
  recoil: number;
  steering: SlimeSteering;
  /** What a reaction asked: `free` goes after R-01, `asleep` waits, `home` goes back to its place. */
  order: 'free' | 'asleep' | 'home';
  /** The walk to the next point of its patrol, or to its place. */
  way: SlimeSteering;
  /** The point of the patrol it walks to (0: its place), and whether it comes back through them. */
  stop: number;
  back: boolean;
  /** Nearest it came to that point (m), and when (tick): stuck too long, it gives the point up. */
  near: number;
  stuck: number;
  readonly stops: readonly (readonly [number, number])[];
  readonly walk: SlimeFollowConfig;
  readonly config: SlimeFollowConfig;
}

/** Highest drop a slime accepts on its own (m): a step down, not a ledge. */
const DROP = 0.15;
/** Steepest rise a probe accepts ahead (m per m): the ramps R-01 climbs. */
const SLOPE = 0.7;
/** Contact: entered at 2 cm between the boxes, left at 5 cm (no flicker). */
const TOUCH = 0.02;
const RELEASE = 0.05;
/** After a touch: it backs off for a second, then leaves R-01 one more second to get away. */
const BACK = 30;
const PAUSE = 30;
/** A point is reached within 15 cm; without getting nearer for 5 s, it is given up. */
const ARRIVED = 0.15;
const STUCK = 150;
/** It strolls on patrol, at a share of its speed. */
const STROLL = 0.6;
/** Any point is in range of a walk, which ends on it. */
const WALK = { detectionRange: 1e6, loseRange: 1e6, stopDistance: 0.1, resumeDistance: 0.1 };

type Saved = Pick<SlimeActor, 'at' | 'yaw' | 'fall' | 'contact' | 'recoil' | 'steering'>;
/** Of a save; what SLIME-2 added is absent in an older one. */
type Later = Pick<SlimeActor, 'order' | 'way' | 'stop' | 'back' | 'near' | 'stuck'>;
interface SlimesState {
  readonly tick: number;
  readonly cursor: number;
  readonly actors: Readonly<Record<string, Saved & { readonly [K in keyof Later]?: Later[K] | undefined }>>;
}

export class Slimes {
  readonly actors: readonly SlimeActor[];
  private readonly byId = new Map<string, SlimeActor>();
  private readonly queue = { cursor: 0 };
  private readonly ground: GroundContact = { height: 0, entity: undefined };
  private readonly eye: Position = [0, 0, 0];
  private readonly aim: Position = [0, 0, 0];
  private readonly input: { -readonly [K in keyof SlimeDecisionInput]: SlimeDecisionInput[K] };
  private tick = 0;
  private current!: SlimeActor;
  /** Counters of the bench: decisions, sight lines, probes, body tests. */
  readonly cost = { decisions: 0, sights: 0, probes: 0, moves: 0 };

  constructor(entities: readonly Entity[], private readonly host: SlimeHost) {
    this.actors = entities.filter(entity => entity.slime).map(entity => {
      const config = { ...SLIME_FOLLOW_DEFAULTS, ...slimeConfig(entity) };
      return { entity, at: [...entity.position] as Position, yaw: ((entity.yaw ?? 0) * 90 + (entity.angle ?? 0)) * Math.PI / 180, travel: 0, fall: 0, contact: false, recoil: 0, config, steering: createSlimeSteering(slimeSeed(entity.id), 0, config),
        order: entity.slime!.asleep ? 'asleep' : 'free', way: createSlimeSteering(slimeSeed(entity.id)), stop: 1, back: false, near: Infinity, stuck: 0,
        stops: [[0, 0], ...(entity.slime!.patrol?.points ?? [])].map(([x, z]) => [entity.position[0] + x!, entity.position[2] + z!] as const),
        walk: { ...config, ...WALK } };
    });
    for (const actor of this.actors) this.byId.set(actor.entity.id, actor);
    this.input = { tick: 0, x: 0, z: 0, yaw: 0, playerX: 0, playerZ: 0, enabled: true, sameArea: true };
  }

  place(id: string): Position | undefined {
    return this.byId.get(id)?.at;
  }

  actor(id: string): SlimeActor | undefined {
    return this.byId.get(id);
  }

  /** A reaction's order; returns whether it changed anything. */
  order(id: string, order: SlimeOrder) {
    const actor = this.byId.get(id);
    const next = order === 'sleep' ? 'asleep' : order === 'wake' ? 'free' : 'home';
    if (!actor || actor.order === next) return false;
    const seeing = actor.steering.mode !== 'sleep';
    actor.order = next;
    this.rest(actor.steering, actor);
    this.head(actor);
    if (seeing) this.host.event(id, 'loses');
    return true;
  }

  private rest(steering: SlimeSteering, actor: SlimeActor) {
    resetSlimeSteering(steering, this.tick, actor.yaw);
  }
  /** Sets off for its point again, from where it stands. */
  private head(actor: SlimeActor) {
    this.rest(actor.way, actor);
    actor.near = Infinity;
    actor.stuck = this.tick;
  }
  /** Whether it walks by itself: home, or on patrol while it does not see R-01. */
  private walks(actor: SlimeActor) {
    return actor.order === 'home' || (actor.order === 'free' && actor.stops.length > 1 && actor.steering.mode === 'sleep');
  }
  /** The next point of the patrol: round, or there and back. */
  private next(actor: SlimeActor) {
    const last = actor.stops.length - 1;
    if (actor.entity.slime!.patrol?.closed) actor.stop = (actor.stop + 1) % (last + 1);
    else {
      if (actor.stop >= last) actor.back = true;
      else if (actor.stop <= 0) actor.back = false;
      actor.stop += actor.back ? -1 : 1;
    }
    this.head(actor);
  }

  snapshot() {
    return {
      tick: this.tick, cursor: this.queue.cursor,
      actors: Object.fromEntries(this.actors.map(({ entity, at, yaw, fall, contact, recoil, steering, order, way, stop, back, near, stuck }) =>
        [entity.id, { at: [...at] as Position, yaw, fall, contact, recoil, steering: { ...steering }, order, way: { ...way }, stop, back, ...(near < Infinity ? { near } : {}), stuck }])),
    };
  }

  /** False (nothing changed) when it is not the state of these slimes. */
  restore(state: SlimesState) {
    const ids = Object.keys(state.actors);
    if (ids.length !== this.actors.length || !ids.every(id => this.byId.has(id))) return false;
    this.tick = state.tick;
    this.queue.cursor = state.cursor;
    for (const actor of this.actors) {
      const saved = state.actors[actor.entity.id]!;
      actor.at.splice(0, 3, ...saved.at);
      actor.yaw = saved.yaw;
      actor.fall = saved.fall;
      actor.contact = saved.contact;
      actor.recoil = saved.recoil;
      actor.steering = { ...saved.steering };
      actor.order = saved.order ?? (actor.entity.slime!.asleep ? 'asleep' : 'free');
      if (saved.way) actor.way = { ...saved.way };
      actor.stop = Math.min(saved.stop ?? 1, Math.max(1, actor.stops.length - 1));
      actor.back = saved.back ?? false;
      actor.near = saved.near ?? Infinity;
      actor.stuck = saved.stuck ?? 0;
      actor.travel = 0;
    }
    return true;
  }

  private readonly due = (index: number) => {
    const actor = this.actors[index]!;
    return (actor.order === 'free' && slimeDecisionDue(actor.steering, this.tick)) || (this.walks(actor) && slimeDecisionDue(actor.way, this.tick));
  };
  private readonly decide = (index: number) => {
    const actor = this.current = this.actors[index]!;
    const { player } = this.host;
    const input = this.input;
    input.tick = this.tick;
    input.x = actor.at[0]; input.z = actor.at[2]; input.yaw = actor.yaw;
    input.playerX = player[0]; input.playerZ = player[2];
    input.sameArea = Math.abs(player[1] - this.feet(actor)) < 1.5;
    this.cost.decisions++;
    if (actor.order === 'free' && slimeDecisionDue(actor.steering, this.tick)) this.watch(actor);
    if (this.walks(actor) && slimeDecisionDue(actor.way, this.tick)) this.stroll(actor);
  };
  private watch(actor: SlimeActor) {
    const { input } = this;
    const seen = actor.steering.mode !== 'sleep';
    updateSlimeSteering(actor.steering, input, this.probes, actor.config);
    const sees = actor.steering.mode !== 'sleep';
    if (sees === seen) return;
    // R-01 lost: back on patrol from where it is.
    if (!sees) this.head(actor);
    this.host.event(actor.entity.id, sees ? 'sees' : 'loses');
  }
  /** One decision of a walk: the same steering as after R-01, towards a point of the floor. */
  private stroll(actor: SlimeActor) {
    const home = actor.order === 'home';
    const [x, z] = actor.stops[home ? 0 : actor.stop]!;
    const gap = Math.hypot(x - actor.at[0], z - actor.at[2]);
    if (gap < actor.near - 0.01) { actor.near = gap; actor.stuck = this.tick; }
    const lost = this.tick - actor.stuck > STUCK;
    if (gap < ARRIVED || lost) {
      if (!home) return this.next(actor);
      // Back at its place (or unable to get there), it watches for R-01 again.
      actor.order = 'free';
      actor.stop = 1;
      actor.back = false;
      this.head(actor);
      if (!lost) this.host.event(actor.entity.id, 'home');
      return;
    }
    const { input } = this;
    input.playerX = x; input.playerZ = z;
    input.sameArea = true;
    updateSlimeSteering(actor.way, input, this.floor, actor.walk);
  }
  private readonly floor = { seesPlayer: () => true, canAdvance: (heading: number, distance: number) => this.probes.canAdvance(heading, distance) };
  private readonly probes = {
    seesPlayer: () => {
      const { at, entity } = this.current;
      this.cost.sights++;
      this.eye[0] = at[0]; this.eye[1] = at[1]; this.eye[2] = at[2];
      this.aim[0] = this.host.player[0]; this.aim[1] = this.host.player[1] + this.host.playerHeight() / 2; this.aim[2] = this.host.player[2];
      return this.host.clear(this.eye, this.aim, entity.id);
    },
    canAdvance: (heading: number, distance: number) => {
      this.cost.probes++;
      const { at } = this.current;
      // Not through R-01's box: touching it is the aim, going round it is not.
      return this.free(this.current, at[0] + Math.sin(heading) * distance, at[2] + Math.cos(heading) * distance, false, distance);
    },
  };

  private feet(actor: SlimeActor) {
    return actor.at[1] - actor.entity.size[1] / 2;
  }

  /** Whether the slime may stand at (`x`, `z`): walls, slopes, ledges, holes, and R-01. */
  private free(actor: SlimeActor, x: number, z: number, player: boolean, ahead = 0) {
    const { entity } = actor;
    const feet = this.feet(actor);
    const half = halfWidth(entity);
    const head = feet + entity.size[1];
    const { layers, locate } = this.host;
    for (const body of layers.robot) {
      if (body.id === entity.id) continue;
      const size = body.size;
      const at = locate(body);
      if (Math.abs(x - at[0]) < half + size[0] / 2 - 1e-6 && Math.abs(z - at[2]) < half + size[2] / 2 - 1e-6 &&
        at[1] - size[1] / 2 < head && at[1] + size[1] / 2 > feet + STEP_HEIGHT + 1e-9) return false;
    }
    if (layers.slopes.length && rampTop(layers.slopes, locate, x, z, half, feet, head) > feet + STEP_HEIGHT + ahead * SLOPE + 1e-9) return false;
    for (const hole of this.host.holes) {
      if (Math.abs(x - hole.position[0]) < half + hole.size[0] / 2 && Math.abs(z - hole.position[2]) < half + hole.size[2] / 2 && Math.abs(hole.position[1] - feet) < 1) return false;
    }
    if (actor.fall === 0 && this.support(actor, x, z) < feet - DROP) return false;
    if (player) {
      const p = this.host.player, reach = half + this.host.playerRadius;
      if (Math.abs(x - p[0]) < reach && Math.abs(z - p[2]) < reach && p[1] < head && p[1] + this.host.playerHeight() > feet) return false;
    }
    return true;
  }

  private standing!: SlimeActor;
  private readonly groundOf = (body: Entity): Position => body.id === this.standing.entity.id ? BELOW : this.host.locate(body);
  private support(actor: SlimeActor, x: number, z: number) {
    // Its own box is never its ground: left out by reading it far below.
    this.standing = actor;
    return groundContact(this.host.layers.ground, this.groundOf, x, z, halfWidth(actor.entity), this.feet(actor), this.ground).height;
  }

  /** One tick: decisions within their budget, then each slime moves. Returns whether one moved. */
  step(seconds: number) {
    this.tick++;
    runSlimeDecisionBudget(this.queue, this.actors.length, this.due, this.decide);
    let moved = false;
    for (const actor of this.actors) moved = this.move(actor, seconds) || moved;
    return moved;
  }

  /** Along its heading by `way` metres (negative: backwards), axis by axis, as far as it is free. */
  private advance(actor: SlimeActor, way: number) {
    const { at, yaw } = actor;
    const x0 = at[0], z0 = at[2];
    const x = x0 + Math.sin(yaw) * way, z = z0 + Math.cos(yaw) * way;
    if (this.free(actor, x, z0, true)) at[0] = x;
    if (this.free(actor, at[0], z, true)) at[2] = z;
    const covered = (at[0] - x0) * Math.sin(yaw) + (at[2] - z0) * Math.cos(yaw);
    actor.travel += covered;
    return at[0] !== x0 || at[2] !== z0;
  }

  private move(actor: SlimeActor, seconds: number) {
    const { at, config } = actor;
    const walking = this.walks(actor);
    const steering = walking ? actor.way : actor.steering;
    const pace = walking && actor.order === 'free' ? STROLL : 1;
    let moved = false;
    if (actor.recoil > 0) {
      actor.recoil--;
      // Backwards, still facing R-01, along what is free.
      if (actor.recoil >= PAUSE) moved = this.advance(actor, -config.speed * seconds);
    } else if (steering.speed > 0) {
      this.cost.moves++;
      const yaw = turnSlimeToward(actor.yaw, steering.heading, config.turnRate * seconds);
      if (yaw !== actor.yaw) { actor.yaw = yaw; moved = true; }
      if (slimeForwardAllowed(yaw, steering.heading)) {
        moved = this.advance(actor, steering.speed * pace * seconds) || moved;
      }
    }
    if (moved || actor.fall !== 0) {
      const height = this.support(actor, at[0], at[2]), feet = this.feet(actor);
      let next = height;
      if (height < feet - STEP_HEIGHT) { actor.fall -= GRAVITY * seconds; next = Math.max(height, feet + actor.fall * seconds); }
      if (next === height) actor.fall = 0;
      moved ||= next !== feet;
      at[1] += next - feet;
    }
    const p = this.host.player, reach = halfWidth(actor.entity) + this.host.playerRadius;
    const gap = Math.max(Math.abs(at[0] - p[0]) - reach, Math.abs(at[2] - p[2]) - reach);
    const level = Math.abs(p[1] - this.feet(actor)) < actor.entity.size[1];
    const touching = level && gap <= (actor.contact ? RELEASE : TOUCH + actor.config.speed * seconds);
    // Asleep or on its way home, it is harmless.
    if (touching && !actor.contact && actor.order === 'free') {
      this.host.event(actor.entity.id, 'touches');
      actor.recoil = BACK + PAUSE;
    }
    actor.contact = touching;
    return moved;
  }
}

/** Its box never turns: as wide as its widest side. */
const halfWidth = (entity: Entity) => Math.max(entity.size[0], entity.size[2]) / 2;
const BELOW: Position = [0, -1e6, 0];

/** The steering numbers of the slime an author placed: only what its sheet changes. */
export function slimeConfig(entity: Entity): Partial<SlimeFollowConfig> {
  const slime = entity.slime!;
  const sight = slime.sight ?? SLIME_FOLLOW_DEFAULTS.detectionRange;
  return {
    detectionRange: sight, loseRange: sight + 2, speed: slime.speed ?? SLIME_FOLLOW_DEFAULTS.speed,
    // A hunter goes up to R-01 (the boxes stop it); a curious one stops to watch.
    ...(slime.temper === 'hunter' ? { stopDistance: 0.3, resumeDistance: 0.35 } : {}),
  };
}
