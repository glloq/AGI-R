import type { SlimeEvent, SlimeOrder } from '../content/reactions';
import type { ModeTraits } from '../content/mode-traits';
import type { Entity } from '../content/room';
import { groundContact, rampTop, GRAVITY, STEP_HEIGHT, type GroundContact } from './terrain';
import type { MeshRegistry } from './mesh-registry';
import {
  createSlimeSteering, resetSlimeSteering, slimeDecisionDue, slimeForwardAllowed, slimeSeed, SLIME_FOLLOW_DEFAULTS, turnSlimeToward,
  updateSlimeSteering, type SlimeDecisionInput, type SlimeFollowConfig, type SlimeSteering,
} from './slime-steering';
import { runSlimeDecisionBudget } from './slime-scheduler';
import { SlimePaths } from './slime-paths';
import { laserDamage, TOUCH_DAMAGE } from '../content/laser-damage';
import { SLIME_JUMPS, type SlimeJumpKind } from '../content/slime-jump';

type Position = [number, number, number];

/**
 * The slimes of a room (docs/147): moves the steering's intents through the room's own
 * collision layers. The box of a slime never turns, like the other mobile robots'. Nothing here
 * knows the renderer; the world asks `place` for the position of a slime like for any moving body.
 */
export interface SlimeHost {
  /** What is its own in the mode it is in (docs/238 § 4). */
  traits(entity: Entity): ModeTraits | undefined;
  readonly layers: MeshRegistry;
  readonly player: Position;
  readonly playerRadius: number;
  playerHeight(): number;
  locate(entity: Entity): Position;
  /** Whether a clear sight line joins the two points (the slime itself left out). */
  clear(from: Position, to: Position, ignored: string): boolean;
  /** R-01 made a noise near enough for it. */
  hears(entity: Entity, at: readonly number[]): boolean;
  /** Places a slime never enters (holes of the level). */
  readonly holes: readonly Entity[];
  /** SLIME-4: a laser shot of a slime; whether it reached R-01. */
  shoot(shooter: string, from: Position, direction: Position): boolean;
  /** R-01 was hit: it loses `damage` percent of its battery, and, by a shot, its control for a moment, spinning to `side`. */
  struck(damage: number, side?: -1 | 1): void;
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
  stops: readonly (readonly [number, number])[];
  /** The round it makes: that of its sheet, or of its mode. */
  patrol: Round;
  /** The way round what bars it (SLIME-3), the target it was looked for, and the corner it goes to. */
  route: SlimeRoute | undefined;
  /** Ticks: no other search of a way, no other jump before. */
  retry: number;
  hopAt: number;
  /** Where R-01 was going when it went out of sight (rad). */
  lead: number;
  /** R-01 lost: the places it still goes and looks at, until that tick. */
  hunt: SlimeHunt | undefined;
  /** The jump under way. */
  hop: SlimeHop | undefined;
  /** Its cannons (SLIME-4); none without the option of its sheet. */
  gun: SlimeGun | undefined;
  walk: SlimeFollowConfig;
  config: SlimeFollowConfig;
  traits?: ModeTraits | undefined;
}

export interface SlimeRoute { points: [number, number][]; index: number; x: number; z: number; still: number }
export interface SlimeHunt { points: [number, number][]; until: number; ahead: boolean }
export interface SlimeGun {
  /** Ticks its sides have been opening: 0 shut, `GUN.open` out. */
  open: number;
  /** Ticks it has been aiming; 0: it is not. */
  charge: number;
  /** Ticks before it may aim again. */
  wait: number;
  /** Where the shot goes: R-01, then where R-01 was in the last moment. */
  aim: Position;
}
export interface SlimeHop {
  kind: SlimeJumpKind;
  /** Gathers itself, flies, then takes the landing. */
  phase: 'charge' | 'air' | 'land';
  /** Ticks since that phase began. */
  ticks: number;
  heading: number;
  /** On the spot (a reaction's order): it does not move forward. */
  still: boolean;
}

/**
 * SLIME-4, in ticks: its sides open in a third of a second; it aims for 1.2 s, the last 0.3 s at a
 * point it no longer changes (moving then is the way out), and rests 2.5 to 4 s between two shots.
 * Nearer than `near` (m) it does not fire: its touch is enough.
 */
export const GUN = { open: 10, charge: 36, fixed: 9, rest: 75, whim: 45, near: 0.7, side: 1.22, forward: 0.45 } as const;

/** How long it aims before it fires: as made, or the warning of its sheet or of its mode. */
export const aimTicks = ({ entity, traits }: Pick<SlimeActor, 'entity' | 'traits'>) => { const seconds = traits?.aim ?? entity.slime!.aim; return seconds === undefined ? GUN.charge : Math.round(seconds * 30); };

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
/** Another way is looked for at most once a second, or twice when R-01 moved half a metre. */
const RETRY = 30;
const RETARGET = 0.5;
/** A corner of the way is passed within 10 cm; barred on its way for half a second, it drops it. */
const CORNER = 0.1;
const BARRED = 15;
/** On its way it turns almost on the spot: it must not cut the corner (rad). */
const ALIGNED = 0.3;
/** R-01 lost, it looks for it for ten seconds at most, two at each place it cannot reach. */
const HUNT = 300;
const HUNT_STUCK = 60;
/** How far round the last sight of R-01 it goes and looks (m). */
const AHEAD = 2.5;
const ASIDE = 2;
/** A jump may land this much lower (m), and must bring it this much nearer to its target. */
const DESCENT = 1;
const NEARER = 0.2;
/** Whims: a jump every 1.5 to 4.5 s of walk, and a breath after each one (ticks). */
const WHIM = 45;
const WHIMS = 90;
const BREATH = 15;
/** Its eyes, above its middle (share of its height): one as small as a ball sees over a step. */
const EYES = 0.35;
/** Off the back of R-01 it bounces (m/s). */
const BOUNCE = 2.2;
/** Any point is in range of a walk, which ends on it. */
const WALK = { detectionRange: 1e6, loseRange: 1e6, stopDistance: 0.1, resumeDistance: 0.1 };

type Saved = Pick<SlimeActor, 'at' | 'yaw' | 'fall' | 'contact' | 'recoil' | 'steering'>;
/** Of a save; what SLIME-2 and SLIME-3 added is absent in an older one. */
type Later = Pick<SlimeActor, 'order' | 'way' | 'stop' | 'back' | 'near' | 'stuck' | 'route' | 'retry' | 'hopAt' | 'lead' | 'hunt' | 'hop' | 'gun'>;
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
  private readonly paths: SlimePaths;
  /** Tick of the last search of a way: one per tick for all of them. */
  private searched = -1;
  private current!: SlimeActor;
  /** Counters of the bench: decisions, sight lines, probes, body tests. */
  readonly cost = { decisions: 0, sights: 0, probes: 0, moves: 0, paths: 0 };

  constructor(entities: readonly Entity[], private readonly host: SlimeHost) {
    this.paths = new SlimePaths(host.layers, host.holes, entity => host.locate(entity));
    this.actors = entities.filter(entity => entity.slime).map(entity => {
      const config = { ...SLIME_FOLLOW_DEFAULTS, ...slimeConfig(entity) };
      return { entity, at: [...entity.position] as Position, yaw: ((entity.yaw ?? 0) * 90 + (entity.angle ?? 0)) * Math.PI / 180, travel: 0, fall: 0, contact: false, recoil: 0, config, steering: createSlimeSteering(slimeSeed(entity.id), 0, config),
        order: entity.slime!.asleep ? 'asleep' : 'free', way: createSlimeSteering(slimeSeed(entity.id)), stop: 1, back: false, near: Infinity, stuck: 0,
        patrol: entity.slime!.patrol, stops: stopsOf(entity, entity.slime!.patrol),
        route: undefined, retry: 0, hopAt: this.whim(slimeSeed(entity.id), 0), lead: 0, hunt: undefined, hop: undefined, gun: entity.slime!.laser ? freshGun() : undefined,
        walk: { ...config, ...WALK } };
    });
    for (const actor of this.actors) this.byId.set(actor.entity.id, actor);
    this.input = { tick: 0, x: 0, z: 0, yaw: 0, playerX: 0, playerZ: 0, enabled: true, sameArea: true };
  }

  /** Whether one of them has cannons. */
  get armed() {
    return this.actors.some(actor => actor.gun);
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
    if (actor?.traits?.out && order !== 'sleep') return false;
    if (order === 'hop' || order === 'leap') {
      // Whatever it does, even asleep: on the spot when it was not walking.
      if (!actor || actor.hop || actor.fall !== 0) return false;
      this.jump(actor, order === 'hop' ? 'small' : 'big', actor.yaw, true);
      return true;
    }
    const next = order === 'sleep' ? 'asleep' : order === 'wake' ? 'free' : 'home';
    if (!actor || actor.order === next) return false;
    const seeing = actor.steering.mode !== 'sleep';
    actor.order = next;
    this.rest(actor.steering, actor);
    actor.hunt = undefined;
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
    actor.route = undefined;
    actor.retry = this.tick;
  }
  /** Whether it walks by itself: home, or looking for R-01 or on patrol while it does not see it. */
  private walks(actor: SlimeActor) {
    return actor.order === 'home' || (actor.order === 'free' && (actor.hunt !== undefined || actor.stops.length > 1) && actor.steering.mode === 'sleep');
  }
  /** The next point of the patrol: round, or there and back. */
  private next(actor: SlimeActor) {
    const last = actor.stops.length - 1;
    if (actor.patrol?.closed) actor.stop = (actor.stop + 1) % (last + 1);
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
      actors: Object.fromEntries(this.actors.map(({ entity, at, yaw, fall, contact, recoil, steering, order, way, stop, back, near, stuck, route, retry, hopAt, lead, hunt, hop, gun }) =>
        [entity.id, { at: [...at] as Position, yaw, fall, contact, recoil, steering: { ...steering }, order, way: { ...way }, stop, back, ...(near < Infinity ? { near } : {}), stuck, retry, hopAt, lead,
          ...(route ? { route: copyRoute(route) } : {}), ...(hunt ? { hunt: copyHunt(hunt) } : {}), ...(hop ? { hop: { ...hop } } : {}), ...(gun ? { gun: { ...gun, aim: [...gun.aim] as Position } } : {}) }])),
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
      actor.retry = saved.retry ?? 0;
      actor.hopAt = saved.hopAt ?? this.tick + WHIM;
      actor.lead = saved.lead ?? 0;
      actor.route = saved.route && copyRoute(saved.route);
      actor.hunt = saved.hunt && copyHunt(saved.hunt);
      actor.hop = saved.hop && { ...saved.hop };
      if (actor.gun) actor.gun = saved.gun ? { ...saved.gun, aim: [...saved.gun.aim] } : freshGun();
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
    const { steering } = actor;
    const seen = steering.mode !== 'sleep', had = steering.detected;
    if (!updateSlimeSteering(steering, input, this.probes, actor.config)) return;
    const sees = steering.mode !== 'sleep';
    // Out of its sight just now: it noticed which way R-01 went (never across a teleport).
    if (had && !steering.detected && steering.lastSeenTick >= 0) {
      const dx = input.playerX - steering.targetX, dz = input.playerZ - steering.targetZ, gone = Math.hypot(dx, dz);
      if (gone < 1) {
        actor.lead = gone > 0.02 ? Math.atan2(dx, dz) : actor.yaw;
        steering.targetX = input.playerX;
        steering.targetZ = input.playerZ;
      }
    }
    if (sees) {
      if (!seen) { actor.hunt = undefined; this.head(actor); }
      if (steering.mode === 'observe') actor.route = undefined;
      else this.plan(actor, steering);
    }
    if (sees === seen) return;
    if (!sees) {
      // R-01 lost: it goes where it saw it last, then looks around; then back on patrol.
      const { targetX: x, targetZ: z } = steering;
      actor.hunt = input.sameArea ? { points: [[x, z]], until: this.tick + HUNT, ahead: false } : undefined;
      this.head(actor);
    }
    this.host.event(actor.entity.id, sees ? 'sees' : 'loses');
  }
  /** The next place where it looks for R-01; none left: it gives up. */
  private look(actor: SlimeActor) {
    const hunt = actor.hunt!;
    const [x, z] = hunt.points.shift()!;
    if (!hunt.ahead) {
      hunt.ahead = true;
      const quarter = Math.PI / 2 * actor.way.side;
      for (const [turn, far] of [[0, AHEAD], [quarter, ASIDE], [-quarter, ASIDE]] as const) hunt.points.push([x + Math.sin(actor.lead + turn) * far, z + Math.cos(actor.lead + turn) * far]);
    }
    // Not behind a wall: only where it can see from here.
    this.eye[0] = actor.at[0]; this.eye[1] = this.aim[1] = actor.at[1]; this.eye[2] = actor.at[2];
    while (hunt.points.length) {
      this.aim[0] = hunt.points[0]![0]; this.aim[2] = hunt.points[0]![1];
      if (this.host.clear(this.eye, this.aim, actor.entity.id)) break;
      hunt.points.shift();
    }
    if (!hunt.points.length || this.tick >= hunt.until) actor.hunt = undefined;
    this.head(actor);
  }
  /** One decision of a walk: the same steering as after R-01, towards a point of the floor. */
  private stroll(actor: SlimeActor) {
    const home = actor.order === 'home';
    const [x, z] = home ? actor.stops[0]! : actor.hunt ? actor.hunt.points[0]! : actor.stops[actor.stop]!;
    const gap = Math.hypot(x - actor.at[0], z - actor.at[2]);
    if (gap < actor.near - 0.01) { actor.near = gap; actor.stuck = this.tick; }
    const lost = this.tick - actor.stuck > (actor.hunt && !home ? HUNT_STUCK : STUCK);
    if (gap < ARRIVED || lost) {
      if (!home) return actor.hunt ? this.look(actor) : this.next(actor);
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
    if (updateSlimeSteering(actor.way, input, this.floor, actor.walk)) this.plan(actor, actor.way);
  }

  /**
   * Its straight way is barred (SLIME-3): over it with a jump that lands nearer, else round it.
   * A way found is kept to its end, whatever the straight line says meanwhile.
   */
  private plan(actor: SlimeActor, steering: SlimeSteering) {
    const { at } = actor;
    const x = steering.targetX, z = steering.targetZ;
    const wanted = Math.atan2(x - at[0], z - at[2]);
    const moved = actor.route !== undefined && Math.hypot(x - actor.route.x, z - actor.route.z) > RETARGET;
    if (actor.hop || actor.recoil > 0 || actor.gun?.charge || (actor.route && !moved)) return;
    const barred = steering.blocked || Math.cos(steering.heading - wanted) < 0.999;
    if (!barred && !actor.route) return;
    if (barred && !actor.route && this.tick >= actor.hopAt - WHIMS && Math.abs(turnSlimeToward(0, wanted - actor.yaw, 9)) < 0.6) {
      for (const kind of this.kinds(actor)) {
        const land = this.leap(actor, kind, wanted);
        if (land && Math.hypot(x - land[0], z - land[2]) < Math.hypot(x - at[0], z - at[2]) - NEARER) return this.jump(actor, kind, wanted, false);
      }
    }
    if (this.tick < actor.retry || this.searched === this.tick) return;
    this.searched = this.tick;
    this.cost.paths++;
    actor.retry = this.tick + (moved ? RETRY / 2 : RETRY);
    const { entity } = actor;
    const found = this.paths.find({ id: entity.id, x: at[0], z: at[2], feet: this.feet(actor), half: halfWidth(entity), tall: entity.size[1], drop: DROP }, x, z);
    // Nearer without reaching it is only better than standing still.
    actor.route = found && (found.full || (steering.blocked && found.gain > 0.3)) && (found.points.length > 1 || !found.full || steering.blocked)
      ? { points: found.points.map(([px, pz]) => [px, pz]), index: 0, x, z, still: 0 } : undefined;
  }

  /** The jumps its author gave it. */
  private kinds(actor: SlimeActor): readonly SlimeJumpKind[] {
    const { jump } = actor.entity.slime!;
    return jump === 'random' ? BOTH : jump === 'low' ? LOW : jump === 'high' ? HIGH : NONE;
  }
  /** Tick of its next whim: the same for the same slime at the same moment (a save replays it). */
  private whim(seed: number, tick: number) {
    return tick + WHIM + Math.floor(chance(seed, tick) * WHIMS);
  }
  private jump(actor: SlimeActor, kind: SlimeJumpKind, heading: number, still: boolean) {
    actor.hop = { kind, phase: 'charge', ticks: 0, heading, still };
    if (!still) actor.route = undefined;
  }
  /** Where a jump would land, flown ahead with the very steps of `fly`; undefined: it would hit its head or fall. */
  private leap(actor: SlimeActor, kind: SlimeJumpKind, heading: number): Position | undefined {
    const start = this.feet(actor), way = actor.config.speed / 30;
    let x = actor.at[0], z = actor.at[2], feet = start, fall = takeOff(kind, 1 / 30);
    for (let i = 0; i < 90; i++) {
      // Against a crate it goes up first, and over as soon as it is high enough.
      const ahead = x + Math.sin(heading) * way, aside = z + Math.cos(heading) * way;
      if (this.open(actor, ahead, z, feet, 0)) x = ahead;
      if (this.open(actor, x, aside, feet, 0)) z = aside;
      fall -= GRAVITY / 30;
      const next = feet + fall / 30;
      if (fall > 0) {
        if (!this.open(actor, x, z, next, 0)) return undefined;
      } else {
        const ground = this.support(actor, x, z, feet);
        if (ground >= next) return ground >= start - DESCENT && !this.holed(actor, x, z, ground) && this.open(actor, x, z, ground, 0) ? [x, ground, z] : undefined;
      }
      feet = next;
    }
    return undefined;
  }
  private readonly floor = { seesPlayer: () => true, canAdvance: (heading: number, distance: number) => this.probes.canAdvance(heading, distance) };
  private readonly probes = {
    seesPlayer: () => {
      const { at, entity } = this.current;
      this.cost.sights++;
      this.eye[0] = at[0]; this.eye[1] = at[1] + entity.size[1] * EYES; this.eye[2] = at[2];
      this.aim[0] = this.host.player[0]; this.aim[1] = this.host.player[1] + this.host.playerHeight() / 2; this.aim[2] = this.host.player[2];
      return this.host.clear(this.eye, this.aim, entity.id);
    },
    hearsPlayer: () => this.host.hears(this.current.entity, this.current.at),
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

  /** Whether no wall and no slope keeps its body out of (`x`, `z`), its feet at `feet`. */
  private open(actor: SlimeActor, x: number, z: number, feet: number, ahead: number) {
    const { entity } = actor;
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
    return !(layers.slopes.length && rampTop(layers.slopes, locate, x, z, half, feet, head) > feet + STEP_HEIGHT + ahead * SLOPE + 1e-9);
  }
  /** Whether a hole of the level is under it there. */
  private holed(actor: SlimeActor, x: number, z: number, feet: number) {
    const half = halfWidth(actor.entity);
    for (const hole of this.host.holes) {
      if (Math.abs(x - hole.position[0]) < half + hole.size[0] / 2 && Math.abs(z - hole.position[2]) < half + hole.size[2] / 2 && Math.abs(hole.position[1] - feet) < 1) return true;
    }
    return false;
  }
  /** Whether R-01's box is where its own would be. */
  private onPlayer(actor: SlimeActor, x: number, z: number, feet: number) {
    const p = this.host.player, reach = halfWidth(actor.entity) + this.host.playerRadius;
    return Math.abs(x - p[0]) < reach && Math.abs(z - p[2]) < reach && p[1] < feet + actor.entity.size[1] && p[1] + this.host.playerHeight() > feet;
  }

  /** Whether the slime may stand at (`x`, `z`): walls, slopes, ledges, holes, and R-01. */
  private free(actor: SlimeActor, x: number, z: number, player: boolean, ahead = 0) {
    const feet = this.feet(actor);
    if (!this.open(actor, x, z, feet, ahead)) return false;
    // In the air it passes over holes; one it was knocked into does not hold it.
    if (actor.hop?.phase !== 'air') {
      if (this.holed(actor, x, z, feet) && !this.holed(actor, actor.at[0], actor.at[2], feet)) return false;
      if (actor.fall === 0 && this.support(actor, x, z, feet) < feet - DROP) return false;
    }
    return !(player && this.onPlayer(actor, x, z, feet));
  }

  private standing!: SlimeActor;
  private readonly groundOf = (body: Entity): Position => body.id === this.standing.entity.id ? BELOW : this.host.locate(body);
  private support(actor: SlimeActor, x: number, z: number, feet: number) {
    // Its own box is never its ground: left out by reading it far below.
    this.standing = actor;
    return groundContact(this.host.layers.ground, this.groundOf, x, z, halfWidth(actor.entity), feet, this.ground).height;
  }

  /** One tick: decisions within their budget, then each slime moves. Returns whether one moved. */
  step(seconds: number) {
    this.tick++;
    for (const actor of this.actors) {
      const traits = this.host.traits(actor.entity);
      if (traits !== actor.traits) {
        // Another mode (docs/238 § 4): it goes on from what it was doing.
        const out = traits?.out !== undefined, was = actor.traits?.out !== undefined;
        actor.traits = traits;
        // Out of action it is asleep; back in action it is awake.
        if (out !== was) this.order(actor.entity.id, out ? 'sleep' : 'wake');
        actor.config = { ...SLIME_FOLLOW_DEFAULTS, ...slimeConfig(actor.entity, traits) };
        actor.walk = { ...actor.config, ...WALK };
        // Another round: from its first point, wherever it stands.
        const way = traits?.way?.points.length ? traits.way : actor.entity.slime!.patrol;
        if (way !== actor.patrol) {
          actor.patrol = way;
          actor.stops = stopsOf(actor.entity, way);
          actor.stop = 1;
          actor.back = false;
          this.head(actor);
        }
      }
    }
    runSlimeDecisionBudget(this.queue, this.actors.length, this.due, this.decide);
    let moved = false;
    for (const actor of this.actors) moved = this.move(actor, seconds) || moved;
    return moved;
  }

  /** Along its heading by `way` metres (negative: backwards), axis by axis, as far as it is free. */
  private advance(actor: SlimeActor, way: number, yaw = actor.yaw) {
    const { at } = actor;
    const x0 = at[0], z0 = at[2];
    const x = x0 + Math.sin(yaw) * way, z = z0 + Math.cos(yaw) * way;
    if (this.free(actor, x, z0, true)) at[0] = x;
    if (this.free(actor, at[0], z, true)) at[2] = z;
    const covered = (at[0] - x0) * Math.sin(yaw) + (at[2] - z0) * Math.cos(yaw);
    actor.travel += covered;
    return at[0] !== x0 || at[2] !== z0;
  }

  /** One tick of a jump: it gathers itself, flies through the room's own boxes, takes the landing. */
  private fly(actor: SlimeActor, hop: SlimeHop, seconds: number) {
    const { at, config } = actor;
    const profile = SLIME_JUMPS[hop.kind];
    hop.ticks++;
    if (hop.phase === 'charge') {
      if (!hop.still) actor.yaw = turnSlimeToward(actor.yaw, hop.heading, config.turnRate * 2 * seconds);
      if (hop.ticks < Math.round(profile.charge * 30)) return true;
      hop.phase = 'air';
      hop.ticks = 0;
      actor.fall = takeOff(hop.kind, seconds);
      this.host.event(actor.entity.id, 'jumps');
      return true;
    }
    if (hop.phase === 'land') {
      if (hop.ticks >= Math.round(profile.land * 30)) {
        actor.hop = undefined;
        actor.hopAt = Math.max(actor.hopAt, this.tick + BREATH);
      }
      return true;
    }
    if (actor.recoil >= PAUSE) this.advance(actor, -config.speed * seconds, hop.heading);
    else if (!hop.still && actor.recoil === 0) this.advance(actor, config.speed * seconds, hop.heading);
    const feet = this.feet(actor);
    actor.fall -= GRAVITY * seconds;
    let next = feet + actor.fall * seconds;
    if (actor.fall > 0) {
      // A ceiling stops it there.
      if (!this.open(actor, at[0], at[2], next, 0)) { actor.fall = 0; next = feet; }
    } else if (this.onPlayer(actor, at[0], at[2], next) && !this.onPlayer(actor, at[0], at[2], feet)) {
      // On R-01's back: it bounces off, backwards.
      actor.fall = BOUNCE;
      next = feet;
      this.touch(actor);
    } else {
      const ground = this.support(actor, at[0], at[2], feet);
      if (ground >= next) {
        next = ground;
        actor.fall = 0;
        hop.phase = 'land';
        hop.ticks = 0;
      }
    }
    at[1] += next - feet;
    return true;
  }
  private touch(actor: SlimeActor) {
    if (actor.order !== 'free' || actor.recoil > 0) return;
    this.host.event(actor.entity.id, 'touches');
    const { temper, grab } = actor.entity.slime!;
    if ((actor.traits?.temper ?? temper) === 'hunter') this.host.struck(grab ?? TOUCH_DAMAGE);
    actor.recoil = BACK + PAUSE;
    actor.route = undefined;
  }

  /** Along the way found (SLIME-3), corner by corner. */
  private follow(actor: SlimeActor, route: SlimeRoute, way: number, turn: number) {
    const { at } = actor;
    const [x, z] = route.points[route.index]!;
    if (Math.hypot(x - at[0], z - at[2]) < CORNER) {
      route.index++;
      // Each corner is progress towards a point of its patrol, even away from it.
      actor.stuck = this.tick;
      if (route.index >= route.points.length) actor.route = undefined;
      return false;
    }
    const heading = Math.atan2(x - at[0], z - at[2]);
    const yaw = turnSlimeToward(actor.yaw, heading, turn);
    const turned = yaw !== actor.yaw;
    actor.yaw = yaw;
    if (Math.abs(turnSlimeToward(0, heading - yaw, 9)) > ALIGNED) return turned;
    const moved = this.advance(actor, way);
    route.still = moved ? 0 : route.still + 1;
    if (route.still > BARRED) actor.route = undefined;
    return turned || moved;
  }

  /** A jump on a whim, only where it lands at the height it left, short of where it goes. */
  private whims(actor: SlimeActor, steering: SlimeSteering) {
    if (this.tick < actor.hopAt) return;
    const seed = slimeSeed(actor.entity.id);
    actor.hopAt = this.whim(seed, this.tick);
    const kinds = this.kinds(actor);
    if (!kinds.length) return;
    // Two low ones for a high one.
    const kind = kinds[kinds.length > 1 && chance(seed, this.tick + 1) > 0.67 ? 1 : 0]!;
    const land = this.leap(actor, kind, actor.yaw);
    const { at, route } = actor;
    if (!land || Math.abs(land[1] - this.feet(actor)) > STEP_HEIGHT || Math.hypot(land[0] - at[0], land[2] - at[2]) < NEARER) return;
    const [x, z] = route ? route.points[route.index]! : [steering.targetX, steering.targetZ];
    const spare = Math.hypot(x - at[0], z - at[2]) - Math.hypot(land[0] - at[0], land[2] - at[2]);
    const hunts = !route && steering === actor.steering && actor.entity.slime!.temper === 'hunter';
    if (!hunts && spare < (route || steering === actor.way ? CORNER : actor.config.stopDistance)) return;
    const kept = route;
    this.jump(actor, kind, actor.yaw, false);
    actor.route = kept;
  }

  /** One tick of its cannons; true while it stands still to aim. */
  private arm(actor: SlimeActor, gun: SlimeGun, seconds: number) {
    const { at, entity } = actor;
    const sees = actor.order === 'free' && actor.steering.detected && actor.traits?.laser !== false;
    if (gun.wait > 0) gun.wait--;
    // The warning its author gave it (docs/238 § 7).
    const charge = aimTicks(actor);
    const fixed = gun.charge >= charge - GUN.fixed;
    // Out of sight before the last moment, asleep or in the air: it gives the shot up.
    if (gun.charge && ((!sees && !fixed) || actor.order !== 'free' || actor.recoil > 0 || actor.hop)) gun.charge = 0;
    gun.open = Math.max(0, Math.min(GUN.open, gun.open + (sees || gun.charge ? 1 : -1)));
    const p = this.host.player;
    const gap = Math.hypot(p[0] - at[0], p[2] - at[2]);
    if (!gun.charge) {
      if (!sees || gun.open < GUN.open || gun.wait || actor.hop || actor.recoil || actor.fall !== 0 || gap < GUN.near) return false;
      this.host.event(entity.id, 'aims');
    }
    if (!fixed) gun.aim = [p[0], p[1] + this.host.playerHeight() / 2, p[2]];
    const heading = Math.atan2(gun.aim[0] - at[0], gun.aim[2] - at[2]);
    actor.yaw = turnSlimeToward(actor.yaw, heading, actor.config.turnRate * seconds);
    // It settles its aim only once it faces it.
    if (fixed || gun.charge + 1 < charge - GUN.fixed || Math.abs(turnSlimeToward(0, heading - actor.yaw, 9)) < 0.05) gun.charge++;
    if (gun.charge >= charge) {
      gun.charge = 0;
      const { rest } = entity.slime!;
      gun.wait = rest === undefined ? GUN.rest + Math.floor(chance(slimeSeed(entity.id), this.tick) * GUN.whim) : Math.round(rest * 30);
      this.shoot(actor, gun.aim);
    }
    return true;
  }
  /** Both cannons at once, from its sides to the same point. */
  private shoot(actor: SlimeActor, aim: Position) {
    const { at, yaw, entity } = actor;
    const radius = halfWidth(entity);
    this.host.event(entity.id, 'fires');
    let hit = false;
    for (const side of [-1, 1] as const) {
      const from: Position = [at[0] + (Math.cos(yaw) * side * GUN.side + Math.sin(yaw) * GUN.forward) * radius, at[1], at[2] + (-Math.sin(yaw) * side * GUN.side + Math.cos(yaw) * GUN.forward) * radius];
      // A side against a wall fires from its middle.
      if (!this.host.clear(at, from, entity.id)) from.splice(0, 3, ...at);
      hit = this.host.shoot(entity.id, from, [aim[0] - from[0], aim[1] - from[1], aim[2] - from[2]]) || hit;
    }
    if (!hit) return;
    this.host.event(entity.id, 'hits');
    this.host.struck(laserDamage(entity.slime!), slimeSeed(entity.id) + this.tick & 1 ? 1 : -1);
  }

  private move(actor: SlimeActor, seconds: number) {
    const { at, config } = actor;
    const walking = this.walks(actor);
    const steering = walking ? actor.way : actor.steering;
    const pace = walking && actor.order === 'free' && !actor.hunt ? STROLL : 1;
    let moved = false;
    if (actor.recoil > 0) actor.recoil--;
    const opened = actor.gun?.open;
    const aims = actor.gun !== undefined && this.arm(actor, actor.gun, seconds);
    if (opened !== actor.gun?.open) moved = true;
    if (aims) {
      moved = true;
    } else if (actor.hop) {
      moved = this.fly(actor, actor.hop, seconds) || moved;
    } else if (actor.recoil > 0) {
      // Backwards, still facing R-01, along what is free.
      if (actor.recoil >= PAUSE) moved = this.advance(actor, -config.speed * seconds) || moved;
    } else if (actor.route && (walking || (steering.mode !== 'sleep' && steering.mode !== 'observe'))) {
      this.cost.moves++;
      moved = this.follow(actor, actor.route, config.speed * pace * seconds, config.turnRate * seconds) || moved;
      this.whims(actor, steering);
    } else if (steering.speed > 0) {
      this.cost.moves++;
      const yaw = turnSlimeToward(actor.yaw, steering.heading, config.turnRate * seconds);
      if (yaw !== actor.yaw) { actor.yaw = yaw; moved = true; }
      if (slimeForwardAllowed(yaw, steering.heading)) {
        moved = this.advance(actor, steering.speed * pace * seconds) || moved;
        this.whims(actor, steering);
      }
    }
    if (!actor.hop && (moved || actor.fall !== 0)) {
      const feet = this.feet(actor), height = this.support(actor, at[0], at[2], feet);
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
    if (touching && !actor.contact) this.touch(actor);
    // R-01 pushes on against it: it gives way again, without a second touch.
    else if (touching && actor.recoil === 0 && !actor.hop && actor.order === 'free' && steering.mode !== 'sleep') actor.recoil = BACK + PAUSE;
    actor.contact = touching;
    return moved;
  }
}

/** Its box never turns: as wide as its widest side. */
const halfWidth = (entity: Entity) => Math.max(entity.size[0], entity.size[2]) / 2;
const BELOW: Position = [0, -1e6, 0];
const NONE: readonly SlimeJumpKind[] = [], LOW: readonly SlimeJumpKind[] = ['small'], HIGH: readonly SlimeJumpKind[] = ['big'], BOTH: readonly SlimeJumpKind[] = ['small', 'big'];
/** Take-off speed (m/s) that reaches the height of the jump, whatever the length of a tick. */
const takeOff = (kind: SlimeJumpKind, seconds: number) => Math.sqrt(2 * GRAVITY * SLIME_JUMPS[kind].height) + GRAVITY * seconds / 2;
/** A number between 0 and 1 drawn from two others, always the same. */
const chance = (seed: number, tick: number) => {
  let hash = Math.imul(seed ^ Math.imul(tick + 1, 0x9e3779b1), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
};
const freshGun = (): SlimeGun => ({ open: 0, charge: 0, wait: 0, aim: [0, 0, 0] });
const copyRoute = (route: SlimeRoute): SlimeRoute => ({ ...route, points: route.points.map(([x, z]) => [x, z]) });
const copyHunt = (hunt: SlimeHunt): SlimeHunt => ({ ...hunt, points: hunt.points.map(([x, z]) => [x, z]) });

type Round = { readonly points: readonly (readonly number[])[]; readonly closed?: true | undefined } | undefined;
/** The places of a round, its own first: the points of its sheet are [x, z], those of a mode [x, height, z]. */
const stopsOf = ({ position }: Entity, round: Round): SlimeActor['stops'] => [[0, 0], ...(round?.points ?? [])].map(point => [position[0] + point[0]!, position[2] + point.at(-1)!] as const);

/** The steering numbers of the slime an author placed: only what its sheet changes. */
export function slimeConfig(entity: Entity, { speed = 1, temper }: ModeTraits = {}): Partial<SlimeFollowConfig> {
  const slime = entity.slime!;
  const sight = slime.sight ?? SLIME_FOLLOW_DEFAULTS.detectionRange;
  return {
    detectionRange: sight, loseRange: sight + 2, speed: (slime.speed ?? SLIME_FOLLOW_DEFAULTS.speed) * speed,
    // A hunter goes up to R-01 (the boxes stop it); a curious one stops to watch.
    ...((temper ?? slime.temper) === 'hunter' ? { stopDistance: 0.3, resumeDistance: 0.35 } : {}),
  };
}
