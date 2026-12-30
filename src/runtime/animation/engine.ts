import type { ZPetGesture } from '../../content/z-pet';
import { ease } from '../../content/animation/easing';
import { properties, type AnimationValue } from '../../content/animation/properties';
import { flowing, placeView, sight, sighted } from '../../content/animation/camera-view';
import type { animationCues, animationMoods, Animations, CameraView, RobotAction } from '../../content/animation/schema';
import { Turning } from './turning';
import { turnedObstacles } from '../../content/animation/turning';
import type { Entity } from '../../content/room';
import { compileAnimations, foldTime, sampleChannel, sampleWriter, type CompiledAnimations, type CompiledClip, type Gate, type PropertyGroup } from './compile';

/**
 * The animation engine of a room: one player per clip, stepped by the simulation at its fixed
 * tick. It owns no clock and no timer. Functional effects (solids that move, lights switched,
 * signals) go through the host, which is the world: collisions, signal graph and save all stay
 * there. Visual properties are not evaluated here at all: the view asks for them when it draws.
 *
 * Order inside a tick (docs/39): controllers read the signals of the previous tick, players
 * advance (gates may hold them), solids move if nothing blocks them, events fire, then the
 * outputs (lights, controllers, reading blocks) are committed to the signal graph.
 */
type Signal = boolean | number;
type Vec3 = [number, number, number];
export type PlayerStatus = 'idle' | 'playing' | 'paused' | 'done';

/** How a solid stands turned (docs/224): degrees about each axis, and the point it turns about, from its middle. */
export interface SolidTurn { readonly angles: Vec3; readonly pivot: Vec3 }
/** A solid clips move, turn, or both: it goes as a whole, or stays. */
interface Mover { readonly target: string; offset?: PropertyGroup; turn?: PropertyGroup; readonly writers: PropertyGroup['writers'][number][] }

export interface AnimationHost {
  /** World time in seconds (ambient clips follow it). */
  readonly seconds: number;
  /** Value reaching an input port of an entity, undefined when nothing is linked to it. */
  input(entity: string, port: string): Signal | undefined;
  /** Current signal of an entity. */
  signal(entity: string): Signal | undefined;
  /** Output an entity owns in the signal graph. */
  output(entity: string): Signal | undefined;
  /** Commits outputs to the signal graph; false when the change was refused. */
  commit(updates: readonly (readonly [string, Signal])[]): boolean;
  /** Whether moving a solid to `offset` (from where the room puts it), turned as `turn` says, would hit the robot or a block. */
  blocked(entity: string, offset: Readonly<Vec3>, turn?: SolidTurn): boolean;
  /** Moves a solid to `offset`, turned as `turn` says, carrying the robot standing on it. */
  shift(entity: string, offset: Readonly<Vec3>, turn?: SolidTurn): void;
  /** Called once after solids moved in a tick (beams and projections follow). */
  moved(): void;
  /** One instantaneous robot action through its real capabilities; false when refused. */
  robot(action: RobotAction): boolean;
  /** Robot position (x, y, z) and heading (radians). */
  robotPose(): { readonly position: Readonly<Vec3>; readonly heading: number; readonly turning: number };
  /** Where an entity is now (camera follow). */
  locate(entity: string): Readonly<Vec3> | undefined;
}

/** What the session plays for the player: never part of the simulation state. */
export type AnimationCue = { readonly type: 'sound'; readonly cue: typeof animationCues[number]; readonly clip: string } | { readonly type: 'react'; readonly mood: typeof animationMoods[number]; readonly clip: string }
  | { readonly type: 'voice'; readonly says: ZPetGesture; readonly clip: string }
  | { readonly type: 'gesture'; readonly gesture: string; readonly clip: string };

/** Shortest turn from one heading to another (radians). */
const turnShare = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export interface CameraPose { position: Vec3; target: Vec3; fov: number; roll: number }

interface Player {
  readonly clip: CompiledClip;
  status: PlayerStatus;
  /** Play position in seconds, over all the plays of the clip. */
  head: number;
  /** Seconds left before a delayed start. */
  delay: number;
  /** Gate the clip is held at (-1: none) and the seconds spent there. */
  gate: number;
  wait: number;
  /** Play position up to which gates were handled (each is handled once). */
  mark: number;
  /** Start order: among equal priorities the last started wins. */
  order: number;
  queued: boolean;
  error: boolean;
  blocked: boolean;
  looped: boolean;
  /** Just started: the first advance includes the events of its starting time. */
  fresh: boolean;
  reverse: boolean;
  speed: number;
  /** Scrubbed by a controller's `progress` input: time does not run. */
  scrubbed: boolean;
  /** ROBOTS-2: off its route, going round something, its picture turned by so many degrees; its clip waits. */
  aside?: number | undefined;
  /** Driven by a controller in `follow` mode. */
  follow: boolean;
  previous: number;
  previousGate: number;
  previousWait: number;
}

interface Controller { readonly entity: string; readonly player: Player; readonly follow: boolean; edges: number }
interface Reading { readonly entity: string; readonly player: Player; readonly read: string; readonly channel: string | undefined }

export interface AnimationSnapshot {
  order: number;
  clips: Record<string, { s: PlayerStatus; h: number; d: number; g: number; w: number; m: number; o: number; f: number }>;
  controllers: Record<string, number>;
  /** Solids held away from where their clips put them (see `snapshot`). */
  held?: Record<string, [number, number, number]>;
  /** And how those are turned (docs/224). */
  turned?: Record<string, SolidTurn>;
}

export interface AnimationLogEntry { readonly time: number; readonly clip: string; readonly what: string }

interface EntityLike { readonly id: string; readonly solid: boolean; readonly mechanism?: { readonly type: string; readonly clip?: string; readonly read?: string; readonly channel?: string | undefined; readonly mode?: string; readonly on?: boolean } | undefined }

const ZERO: Readonly<Vec3> = [0, 0, 0];
const FLAG = { queued: 1, error: 2, reverse: 4, fresh: 8, scrubbed: 16 } as const;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const LOG_SIZE = 200;

export class AnimationEngine {
  /** The obstacles these clips turn (docs/224): the world takes their bodies before it makes the engine. */
  static turning(animations: Animations | undefined, entities: readonly Entity[]): Turning | undefined {
    const found = turnedObstacles(entities, animations?.clips ?? []);
    return found && new Turning(entities, found);
  }

  readonly compiled: CompiledAnimations;
  private readonly players: Player[];
  private readonly stateful: Player[];
  private readonly controllers: Controller[] = [];
  private readonly readings: Reading[] = [];
  private readonly lightBase = new Map<string, boolean>();
  /** Offsets of the solids animations move, as applied (the world adds them to positions). */
  readonly offsets = new Map<string, Vec3>();
  /** Turns of the solids whose obstacle turns with them, as applied. */
  readonly turns = new Map<string, SolidTurn>();
  private readonly movers: readonly Mover[];
  /** Sounds and robot moods asked for during the last tick. */
  readonly cues: AnimationCue[] = [];
  /** Steady values instead of fast flashes (reduced animations): visual properties only. */
  calm = false;
  /** Bounded journal of transitions (start, end, wait, block), filled only while `tracing`. */
  tracing = false;
  readonly log: AnimationLogEntry[] = [];
  /** Counters of the last tick (diagnostics). */
  readonly stats = { ticks: 0, evaluated: 0, events: 0, idleTicks: 0 };
  /** Counts the status changes of the clips (start, pause, end…): a reader caches what it derives from `describe()` with it. */
  transitions = 0;
  private order = 0;
  private dirty = true;
  private change = 0;
  private readonly scratch: number[] = [];
  private readonly sum: number[] = [];
  private readonly result: number[] = [];
  /** Where a solid is about to go (the host reads it at once and keeps nothing). */
  private readonly next: Vec3 = [0, 0, 0];
  private readonly nextTurn: SolidTurn = { angles: [0, 0, 0], pivot: [0, 0, 0] };
  private readonly updates: (readonly [string, Signal])[] = [];

  /**
   * `preview` (Studio): no clip starts by itself and none follows world time; the editor plays,
   * pauses and scrubs each one. The game never sets it.
   */
  constructor(animations: Animations | undefined, entities: readonly EntityLike[], private readonly host: AnimationHost, preview = false) {
    this.compiled = compileAnimations(animations, entities, preview);
    this.players = this.compiled.clips.map(clip => this.fresh(clip));
    this.stateful = this.players.filter(player => player.clip.stateful);
    const byId = new Map(this.players.map(player => [player.clip.clip.id, player]));
    for (const entity of entities) {
      const mechanism = entity.mechanism;
      if (mechanism?.type === 'light') this.lightBase.set(entity.id, mechanism.on === true);
      const player = mechanism?.clip === undefined ? undefined : byId.get(mechanism.clip);
      if (!mechanism || !player) continue;
      if (mechanism.type === 'animation') {
        player.follow = mechanism.mode === 'follow';
        this.controllers.push({ entity: entity.id, player, follow: player.follow, edges: 0 });
      }
      else if (mechanism.type === 'animation-state' || mechanism.type === 'animation-value') this.readings.push({ entity: entity.id, player, read: mechanism.read ?? '', channel: mechanism.channel });
    }
    const movers = new Map<string, Mover>();
    for (const group of this.compiled.functional) {
      const turning = group.property === 'transform.rotation';
      if (!turning && group.property !== 'motion.offset') continue;
      let mover = movers.get(group.target);
      if (!mover) movers.set(group.target, mover = { target: group.target, writers: [] });
      mover.writers.push(...group.writers);
      if (turning) mover.turn = group; else mover.offset = group;
      this.offsets.set(group.target, [0, 0, 0]);
      if (turning) this.turns.set(group.target, { angles: [0, 0, 0], pivot: [0, 0, 0] });
    }
    this.movers = [...movers.values()];
    if (!preview) for (const player of this.stateful) if (player.clip.clip.autoplay) this.start(player);
  }

  private fresh(clip: CompiledClip): Player {
    return {
      clip, status: clip.stateful ? 'idle' : 'playing', head: 0, delay: 0, gate: -1, wait: 0, mark: -1, order: 0, queued: false, error: false, blocked: false,
      looped: false, fresh: false, reverse: false, speed: 1, scrubbed: false, follow: false, previous: 0, previousGate: -1, previousWait: 0,
    };
  }

  /** True when the room has nothing the simulation must step (no clip kept in the world state). */
  get idle() {
    return this.stateful.length === 0;
  }

  /** Increments whenever a player moved or changed state: the view redraws only then (and for ambient clips). */
  get revision() {
    return this.change;
  }

  /** Whether some clip animates the picture from world time alone (it changes every frame it is visible). */
  get ambient() {
    return this.players.length > this.stateful.length;
  }

  private note(player: Player, what: string) {
    this.change++;
    this.transitions++;
    if (!this.tracing) return;
    if (this.log.length >= LOG_SIZE) this.log.shift();
    this.log.push({ time: this.host.seconds, clip: player.clip.clip.id, what });
  }

  // ---- Commands -------------------------------------------------------------------------------

  private find(id: string) {
    const clip = this.compiled.byId.get(id);
    return clip?.stateful ? this.players[clip.index] : undefined;
  }

  /** Where a clip kept in the world state is (idle, playing, paused, done); undefined for an ambient one. */
  status(id: string): PlayerStatus | undefined {
    return this.find(id)?.status;
  }

  /** Starts a clip from its beginning (its end when reversed). False when refused or queued. */
  play(id: string): boolean {
    const player = this.find(id);
    return player !== undefined && this.start(player);
  }

  /** How many times faster than written a clip goes (the route of a character, by its mode: docs/238 § 4). */
  pace(id: string, factor: number) {
    const player = this.find(id);
    if (player && player.speed !== factor) { player.speed = factor; this.dirty = true; }
  }

  /**
   * Plays a clip towards its end while `forward`, back to its beginning otherwise, from where it
   * is (a controller in `follow` mode does the same; the world steers moving platforms with it).
   */
  follow(id: string, forward: boolean) {
    const player = this.find(id);
    if (!player) return;
    const whole = player.clip.whole;
    if (player.status === 'idle') {
      if (!forward) return;
      player.reverse = false;
      this.start(player);
    } else {
      if (player.reverse === forward) {
        player.reverse = !forward;
        player.mark = player.head;
        this.dirty = true;
      }
      // Held at an end, or placed by `seek` (a platform that appears, lot P-3b): it goes on.
      if ((player.status === 'done' || player.status === 'paused') && (forward ? player.head < whole : player.head > 0)) {
        player.status = 'playing';
        this.dirty = true;
      }
    }
  }

  stop(id: string) {
    const player = this.find(id);
    if (player) this.halt(player, 'arrêt');
  }

  pause(id: string, paused = true) {
    const player = this.find(id);
    if (!player) return;
    if (paused && player.status === 'playing') {
      player.status = 'paused';
      this.note(player, 'pause');
    } else if (!paused && player.status === 'paused') {
      player.status = 'playing';
      this.note(player, 'reprise');
    }
    this.dirty = true;
  }

  /** Back to its starting time, keeping its playing state. */
  reset(id: string) {
    const player = this.find(id);
    if (!player) return;
    this.rewind(player);
    if (player.status === 'done') player.status = 'idle';
    this.note(player, 'retour au début');
    this.dirty = true;
  }

  /**
   * Places a clip at `time` seconds of its play (Studio scrubbing, a controller's `progress`):
   * no event fires, no gate holds. The clip then shows that instant, paused.
   */
  seek(id: string, time: number) {
    const player = this.find(id);
    if (!player) return;
    const end = Number.isFinite(player.clip.whole) ? player.clip.whole : Infinity;
    player.head = Math.max(0, Math.min(end, time));
    // Placed at the very start: playing on from there is a play from the start, whose actions and
    // events at 0 s happen (the preview's « Début », then « Lire »). Anywhere else, what lies at the
    // place itself counts as done: playing on runs what comes after it.
    const start = player.head === 0;
    player.mark = start ? -1e-9 : player.head;
    player.delay = 0;
    player.gate = -1;
    player.fresh = start;
    if (player.status === 'idle' || player.status === 'done') player.status = 'paused';
    this.change++;
    this.dirty = true;
  }

  private rewind(player: Player) {
    const { clip, whole } = player.clip;
    const start = player.reverse && Number.isFinite(whole) ? whole : Math.min(clip.phase, whole);
    player.head = start;
    player.mark = player.reverse ? start : start - 1e-9;
    player.delay = clip.delay;
    player.gate = -1;
    player.wait = 0;
    player.fresh = true;
    player.error = false;
    player.blocked = false;
    player.scrubbed = false;
  }

  private start(player: Player): boolean {
    const exclusive = player.clip.clip.exclusive;
    if (exclusive) {
      const others = this.stateful.filter(other => other !== player && other.clip.clip.exclusive?.group === exclusive.group && (other.status === 'playing' || other.status === 'paused'));
      if (others.length) {
        if (exclusive.policy === 'refuse') {
          player.error = true;
          this.note(player, 'démarrage refusé (groupe occupé)');
          this.dirty = true;
          return false;
        }
        if (exclusive.policy === 'queue') {
          if (!player.queued) this.note(player, 'mise en file');
          player.queued = true;
          return false;
        }
        for (const other of others) this.halt(other, 'interrompue');
      }
    }
    player.queued = false;
    this.rewind(player);
    player.status = 'playing';
    player.order = ++this.order;
    this.note(player, 'départ');
    this.dirty = true;
    return true;
  }

  private halt(player: Player, why: string) {
    if (player.status === 'idle' && !player.queued) return;
    player.status = 'idle';
    player.queued = false;
    player.head = 0;
    player.gate = -1;
    player.delay = 0;
    player.blocked = false;
    this.note(player, why);
    this.dirty = true;
  }

  private finish(player: Player, atEnd: boolean) {
    player.gate = -1;
    // A clip that follows a signal always holds: it waits there for the signal to change.
    if (player.clip.clip.end === 'reset' && !player.follow) {
      player.status = 'idle';
      player.head = 0;
    } else player.status = 'done';
    this.note(player, atEnd ? 'fin' : 'retour au départ');
    this.dirty = true;
  }

  // ---- Tick -----------------------------------------------------------------------------------

  step(seconds: number) {
    this.cues.length = 0;
    if (!this.stateful.length) return;
    this.stats.ticks++;
    this.sampleControllers();
    let active = this.dirty;
    this.dirty = false;
    for (const player of this.stateful) {
      if (player.queued && this.start(player)) active = true;
      if (player.looped || player.blocked) {
        player.looped = false;
        player.blocked = false;
        active = true;
      }
      if (player.status !== 'playing' || player.aside !== undefined) continue;
      player.previous = player.head;
      player.previousGate = player.gate;
      player.previousWait = player.wait;
      this.advance(player, seconds);
      if (player.head !== player.previous || player.fresh || player.gate !== player.previousGate || player.status !== 'playing') active = true;
      // A held clip still asks for the robot to be driven (its pose changes without the clip moving).
      else if (player.gate >= 0) active = true;
    }
    if (!active) {
      this.stats.idleTicks++;
      this.stats.evaluated = 0;
      return;
    }
    this.stats.evaluated = 0;
    if (this.offsets.size) this.moveSolids();
    for (const player of this.stateful) {
      if (player.status !== 'playing') continue;
      if (player.head !== player.previous || player.fresh) this.cross(player);
    }
    this.writeOutputs();
    this.change++;
  }

  /** Controllers read their inputs as they were at the end of the previous tick (one-tick delay: no combinatorial loop). */
  private sampleControllers() {
    for (const controller of this.controllers) {
      const { entity, player } = controller;
      const read = (port: string) => this.host.input(entity, port) === true;
      const bits = (read('start') ? 1 : 0) | (read('stop') ? 2 : 0) | (read('reset') ? 4 : 0);
      const rising = bits & ~controller.edges;
      controller.edges = bits;
      const enable = this.host.input(entity, 'enable');
      if (enable === false) {
        if (player.status !== 'idle' || player.queued) this.halt(player, 'désactivée');
        continue;
      }
      const speed = this.host.input(entity, 'speed');
      const factor = typeof speed === 'number' ? Math.max(0, Math.min(8, speed)) : 1;
      if (factor !== player.speed) {
        player.speed = factor;
        this.dirty = true;
      }
      const progress = this.host.input(entity, 'progress');
      if (typeof progress === 'number') {
        // Placed by a signal: the clip shows that share of its play, events on the way fire.
        const length = Number.isFinite(player.clip.whole) ? player.clip.whole : player.clip.duration;
        const head = Math.max(0, Math.min(1, progress)) * length;
        if (!player.scrubbed || head !== player.head) {
          if (player.status === 'idle' || player.status === 'done') {
            player.order = ++this.order;
            player.head = 0;
            player.mark = 0;
          }
          player.status = 'playing';
          player.scrubbed = true;
          player.delay = 0;
          player.gate = -1;
          this.dirty = true;
        }
        continue;
      }
      if (controller.follow) {
        // Plays towards its end while `start` holds, back to its beginning otherwise (a door, a barrier).
        const forward = (bits & 1) !== 0;
        const whole = player.clip.whole;
        if (player.status === 'idle' && forward) {
          player.reverse = false;
          this.start(player);
        } else if (player.status !== 'idle' && player.reverse === forward) {
          player.reverse = !forward;
          player.mark = player.head;
          if (player.status === 'done' && (forward ? player.head < whole : player.head > 0)) player.status = 'playing';
          this.dirty = true;
        }
      } else {
        const reverse = read('reverse');
        if (reverse !== player.reverse) {
          player.reverse = reverse;
          player.mark = player.head;
          this.dirty = true;
        }
        if (rising & 2) this.halt(player, 'arrêt');
        if (rising & 4) {
          this.rewind(player);
          if (player.status === 'done') player.status = 'idle';
          this.note(player, 'retour au début');
          this.dirty = true;
        }
        if (rising & 1) {
          if (player.status === 'paused') player.status = 'playing';
          else this.start(player);
          this.dirty = true;
        }
      }
      const pause = read('pause');
      if (pause && player.status === 'playing') {
        player.status = 'paused';
        this.note(player, 'pause');
        this.dirty = true;
      } else if (!pause && player.status === 'paused' && this.host.input(entity, 'pause') !== undefined) {
        player.status = 'playing';
        this.note(player, 'reprise');
        this.dirty = true;
      }
    }
  }

  /** Moves the play position of a playing clip by one tick, stopping at the first gate that holds. */
  private advance(player: Player, seconds: number) {
    const { clip, whole, duration, gates } = player.clip;
    if (player.scrubbed) {
      const controller = this.controllers.find(item => item.player === player);
      const progress = controller && this.host.input(controller.entity, 'progress');
      if (typeof progress !== 'number') {
        player.scrubbed = false;
        return;
      }
      player.head = Math.max(0, Math.min(1, progress)) * (Number.isFinite(whole) ? whole : duration);
      player.mark = player.head;
      return;
    }
    if (player.delay > 0) {
      player.delay = Math.max(0, player.delay - seconds);
      if (player.delay > 0) return;
    }
    if (player.gate >= 0) {
      const gate = gates[player.gate]!;
      if (!this.open(player, gate)) {
        player.wait += seconds;
        const limit = gate.kind === 'robot' ? ('timeout' in gate.action ? gate.action.timeout : 0) : gate.timeout;
        if (player.wait + 1e-9 < limit) return;
        const stop = gate.kind === 'robot' ? 'otherwise' in gate.action && gate.action.otherwise === 'stop' : gate.stop;
        player.error = true;
        this.note(player, stop ? 'attente dépassée : arrêt' : 'attente dépassée : suite');
        if (stop) {
          this.halt(player, 'arrêt');
          player.error = true;
          return;
        }
      }
      player.gate = -1;
      player.wait = 0;
      player.mark = player.head;
    }
    const rate = clip.speed * player.speed * (player.reverse ? -1 : 1);
    let target = player.head + seconds * rate;
    if (rate > 0) {
      // Gates between here and there, in play order; instantaneous ones are done on the way.
      for (let guard = 0; guard < 64 && gates.length; guard++) {
        const found = this.nextGate(player, target);
        if (found < 0) break;
        const gate = gates[found]!;
        const at = this.gateAt;
        if (gate.kind === 'robot' && gate.action.do !== 'goto' && gate.action.do !== 'turn') {
          // Done once, even if a blocked solid then keeps the clip from advancing this tick.
          player.mark = at;
          if (gate.action.do === 'react') this.cues.push({ type: 'react', mood: gate.action.mood, clip: clip.id });
          // A gesture of R-01 is presentation, like a reaction: the session plays it, nothing waits for it.
          else if (gate.action.do === 'gesture') this.cues.push({ type: 'gesture', gesture: gate.action.gesture, clip: clip.id });
          else if (!this.host.robot(gate.action)) {
            player.error = true;
            this.note(player, `action du robot refusée (${gate.action.do})`);
          }
          continue;
        }
        if (this.open(player, gate)) {
          player.mark = at;
          continue;
        }
        target = at;
        player.gate = found;
        player.wait = 0;
        this.note(player, gate.kind === 'robot' ? `robot : ${gate.action.do}` : 'attente');
        break;
      }
      if (target >= whole) target = whole;
    } else if (target <= 0) target = 0;
    if (duration > 0 && Math.floor(target / duration) !== Math.floor(player.head / duration) && target < whole && target > 0) player.looped = true;
    player.head = target;
  }

  private gateAt = 0;

  /** First gate whose play position lies in (mark, target], or -1; its position is left in `gateAt`. */
  private nextGate(player: Player, target: number): number {
    const { duration, gates, clip } = player.clip;
    const from = Math.max(player.mark, player.head - (player.fresh ? 1e-9 : 0));
    let best = -1;
    let bestAt = Infinity;
    const first = clip.loop === 'none' ? 0 : Math.max(0, Math.floor(from / duration));
    const last = clip.loop === 'none' ? 0 : Math.max(0, Math.floor(target / duration));
    for (let cycle = first; cycle <= last && cycle - first < 16; cycle++) {
      const back = clip.loop === 'ping-pong' && cycle % 2 === 1;
      if (cycle * duration >= player.clip.whole) break;
      for (let index = 0; index < gates.length; index++) {
        const at = cycle * duration + (back ? duration - gates[index]!.t : gates[index]!.t);
        if (at > from && at <= target && at < bestAt) {
          best = index;
          bestAt = at;
        }
      }
      if (best >= 0) break;
    }
    this.gateAt = bestAt;
    return best;
  }

  /** Whether a gate lets the clip through now. A robot move gate drives the robot (see `robotDrive`). */
  private open(player: Player, gate: Gate): boolean {
    switch (gate.kind) {
      case 'wait': return (this.host.signal(gate.signal) === true) === gate.value;
      case 'wait-clip': {
        const other = this.players[gate.clip];
        return !other || other.status === 'done' || other.status === 'idle';
      }
      case 'robot': return this.robotGoal(gate.action) === undefined;
    }
  }

  /** Throttle and steering that take the robot to the goal of a move action, undefined once there. */
  private robotGoal(action: RobotAction): { throttle: number; steering: number } | undefined {
    const { position, heading, turning } = this.host.robotPose();
    if (action.do === 'turn') {
      const error = wrap(action.heading * Math.PI / 180 - heading);
      if (Math.abs(error) < 0.03 && Math.abs(turning) < 0.2) return undefined;
      return { throttle: 0, steering: Math.max(-1, Math.min(1, -error * 3)) };
    }
    if (action.do !== 'goto') return undefined;
    const dx = action.to[0] - position[0];
    const dz = action.to[1] - position[2];
    const distance = Math.hypot(dx, dz);
    if (distance < 0.1) return undefined;
    const error = wrap(Math.atan2(-dx, -dz) - heading);
    // Slows down as it arrives, so it stops on its goal instead of coasting past it.
    return { throttle: Math.abs(error) < 0.4 ? Math.max(0.12, Math.min(1, distance * 1.6)) : 0, steering: Math.max(-1, Math.min(1, -error * 3)) };
  }

  /**
   * What drives the robot instead of the player while a clip moves it, undefined otherwise. A pure
   * function of the state: the world asks before each drive step, so a restored game goes on the same.
   */
  robotDrive(): { throttle: number; steering: number } | undefined {
    for (const player of this.stateful) {
      if (player.status !== 'playing' || player.gate < 0) continue;
      const gate = player.clip.gates[player.gate]!;
      if (gate.kind === 'robot') return this.robotGoal(gate.action) ?? { throttle: 0, steering: 0 };
    }
    return undefined;
  }

  /** Solids follow their clips unless something is in the way: a blocked clip stays where it was. */
  private moveSolids() {
    let moved = false;
    for (let pass = 0; pass < 2; pass++) {
      let refused = false;
      for (const mover of this.movers) {
        if (mover.writers.some(writer => this.players[writer.track.clip]!.aside !== undefined)) continue;
        if (!this.wanted(mover)) continue;
        const { next } = this;
        const turn = mover.turn && this.nextTurn;
        if (this.host.blocked(mover.target, next, turn)) {
          this.dirty = true;
          if (pass > 0) continue;
          for (const writer of mover.writers) {
            const player = this.players[writer.track.clip]!;
            if (player.status !== 'playing' || player.head === player.previous) continue;
            if (!player.blocked) this.note(player, 'bloquée par un obstacle');
            player.head = player.previous;
            player.gate = player.previousGate;
            player.wait = player.previousWait;
            player.blocked = true;
            player.looped = false;
            refused = true;
          }
          continue;
        }
        if (pass === 0 && refused) continue;
        this.host.shift(mover.target, next, turn);
        this.applied(mover.target, next, turn);
        moved = true;
      }
      if (!refused) break;
    }
    if (moved) this.host.moved();
  }

  /** Where the clips want a solid, left in `next` and `nextTurn`; false when it is there. */
  private wanted({ target, offset, turn }: Mover) {
    const { next, nextTurn: { angles, pivot } } = this;
    const same = (a: Readonly<Vec3>, b: Readonly<Vec3>) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(a[2] - b[2]) < 1e-9;
    const read = (group: PropertyGroup | undefined, out: Vec3) => {
      const value = group && this.evaluate(group, this.result) as readonly number[];
      for (let axis = 0; axis < 3; axis++) out[axis] = value?.[axis] ?? 0;
    };
    read(offset, next);
    const still = same(next, this.offsets.get(target)!);
    if (!turn) return !still;
    read(turn, angles);
    const now = this.turns.get(target)!;
    // Nothing turns it now: its pivot does not matter, the last one stays.
    const about = angles.some(value => value !== 0) ? turn.pivot ?? ZERO : now.pivot;
    for (let axis = 0; axis < 3; axis++) pivot[axis] = about[axis]!;
    return !still || !same(angles, now.angles) || !same(pivot, now.pivot);
  }

  private applied(target: string, offset: Readonly<Vec3>, turn: SolidTurn | undefined) {
    const current = this.offsets.get(target)!, now = this.turns.get(target);
    for (let axis = 0; axis < 3; axis++) {
      current[axis] = offset[axis]!;
      if (now && turn) { now.angles[axis] = turn.angles[axis]!; now.pivot[axis] = turn.pivot[axis]!; }
    }
  }

  /** Fires what lies between the previous play position and the new one, then ends the clip if it got there. */
  private cross(player: Player) {
    const { events, duration, whole, clip } = player.clip;
    const forward = player.head >= player.previous;
    const low = Math.min(player.previous, player.head);
    const high = Math.max(player.previous, player.head);
    if (events.length && (high > low || player.fresh)) {
      const first = clip.loop === 'none' ? 0 : Math.max(0, Math.floor(low / duration));
      const last = clip.loop === 'none' ? 0 : Math.max(0, Math.floor(high / duration));
      for (let step = 0; step <= last - first && step < 16; step++) {
        const cycle = forward ? first + step : last - step;
        const back = clip.loop === 'ping-pong' && cycle % 2 === 1;
        for (let index = 0; index < events.length; index++) {
          const item = events[forward !== back ? index : events.length - 1 - index]!;
          const at = cycle * duration + (back ? duration - item.t : item.t);
          // No play starts at the very end of the last one; a ping-pong turns round at one instant,
          // which belongs to the play that ends there.
          if (cycle * duration >= whole || (clip.loop === 'ping-pong' && cycle > 0 && at === cycle * duration)) continue;
          // Forward: (previous, head], and the starting instant of a fresh play. Backward: [head, previous).
          const inside = forward ? (at > low || (player.fresh && at >= low)) && at <= high : at >= low && at < high;
          if (inside) this.fire(player, item.event);
        }
      }
    }
    player.fresh = false;
    if (player.status !== 'playing' || player.scrubbed) return;
    if (!player.reverse && player.head >= whole && player.gate < 0) this.finish(player, true);
    else if (player.reverse && player.head <= 0) this.finish(player, false);
  }

  private fire(player: Player, event: CompiledClip['events'][number]['event']) {
    this.stats.events++;
    const clip = player.clip.clip.id;
    switch (event.do) {
      case 'sound': this.cues.push({ type: 'sound', cue: event.cue, clip }); break;
      case 'react': this.cues.push({ type: 'react', mood: event.mood, clip }); break;
      case 'voice': this.cues.push({ type: 'voice', says: event.says, clip }); break;
      case 'play': this.play(event.clip); break;
      case 'stop': this.stop(event.clip); break;
      case 'pause': this.pause(event.clip, true); break;
      case 'resume': this.pause(event.clip, false); break;
      case 'reset': this.reset(event.clip); break;
    }
    if (this.tracing) this.note(player, `événement : ${event.do}`);
  }

  private writeOutputs() {
    const updates = this.updates;
    updates.length = 0;
    const push = (entity: string, value: Signal) => {
      if (!Object.is(this.host.output(entity), value)) updates.push([entity, value]);
    };
    for (const group of this.compiled.functional) {
      if (group.property !== 'light.on') continue;
      const value = this.evaluate(group, this.result, this.lightBase.get(group.target) ?? false);
      push(group.target, value === true);
    }
    for (const controller of this.controllers) push(controller.entity, controller.player.status === 'playing');
    for (const reading of this.readings) push(reading.entity, this.read(reading));
    if (updates.length && !this.host.commit(updates)) this.dirty = true;
  }

  private read({ player, read, channel }: Reading): Signal {
    const { whole, duration, clip, markers, channels } = player.clip;
    const local = foldTime(player.head, duration, clip.loop, whole);
    const writing = player.status !== 'idle' && player.delay <= 0;
    switch (read) {
      case 'running': return player.status === 'playing';
      case 'done': return player.status === 'done' && player.head >= whole;
      case 'paused': return player.status === 'paused';
      case 'waiting': return player.status === 'playing' && (player.gate >= 0 || player.delay > 0 || player.queued);
      case 'error': return player.error || player.blocked;
      case 'loop': return player.looped;
      case 'progress': return !writing ? 0 : Number.isFinite(whole) ? player.head / whole : local / duration;
      case 'time': return writing ? local : 0;
      case 'step': return writing ? markers.filter(marker => marker <= local + 1e-9).length : 0;
      case 'loops': return writing ? Math.min(Math.floor(player.head / duration), Number.isFinite(whole) ? Math.round(whole / duration) : Infinity) : 0;
      default: {
        const found = channels.find(item => item.name === channel);
        if (!found) return false;
        return writing ? sampleChannel(found, local, this.scratch) : found.kind === 'boolean' ? false : 0;
      }
    }
  }

  // ---- Evaluation (simulation and view) ------------------------------------------------------

  /** Play position of clip `index`, or undefined while it writes nothing (idle, delayed). */
  private position(player: Player): number | undefined {
    if (!player.clip.stateful) return this.host.seconds * player.clip.clip.speed + player.clip.clip.phase;
    return player.status === 'idle' || player.delay > 0 ? undefined : player.head;
  }

  /**
   * Current value of one property of one entity: the playing writer of highest priority (the
   * last started among equals), plus the additive ones. `base` when nothing writes it. Vectors
   * are returned in `out`.
   */
  evaluate(group: PropertyGroup, out: number[], base: AnimationValue = properties[group.property].neutral): AnimationValue {
    this.stats.evaluated++;
    const calm = this.calm && !group.functional;
    let best: AnimationValue | undefined;
    let bestPriority = -Infinity;
    let bestOrder = -1;
    let added = 0;
    const sum = this.sum;
    for (const writer of group.writers) {
      const player = this.players[writer.track.clip]!;
      const u = this.position(player);
      if (u === undefined) continue;
      const { duration, clip, whole } = player.clip;
      const value = player.aside !== undefined && group.property === 'transform.rotation' ? [0, player.aside, 0] : sampleWriter(writer, u, foldTime(u, duration, clip.loop, whole), this.scratch, calm);
      if (value === undefined) continue;
      if (writer.track.add) {
        if (typeof value === 'number') sum[0] = (added ? sum[0]! : 0) + value;
        else if (typeof value === 'object') for (let axis = 0; axis < value.length; axis++) sum[axis] = (added ? sum[axis]! : 0) + value[axis]!;
        added++;
        continue;
      }
      if (clip.priority < bestPriority || (clip.priority === bestPriority && player.order < bestOrder)) continue;
      bestPriority = clip.priority;
      bestOrder = player.order;
      group.pivot = writer.track.pivot;
      group.play = player.order;
      group.fade = clip.fade;
      if (typeof value === 'object') {
        out.length = value.length;
        for (let axis = 0; axis < value.length; axis++) out[axis] = value[axis]!;
        best = out;
      } else best = value;
    }
    if (best === undefined) {
      if (!added) return base;
      best = base;
      if (typeof base === 'object') {
        out.length = base.length;
        for (let axis = 0; axis < base.length; axis++) out[axis] = base[axis]!;
        best = out;
      }
    }
    if (added) {
      if (typeof best === 'number') return best + sum[0]!;
      if (typeof best === 'object') {
        for (let axis = 0; axis < out.length; axis++) out[axis] = out[axis]! + (sum[axis] ?? 0);
        return out;
      }
    }
    return best;
  }

  /** Whether anything writes this group now (the view leaves an untouched property alone). */
  written(group: PropertyGroup): boolean {
    for (const writer of group.writers) if (this.position(this.players[writer.track.clip]!) !== undefined) return true;
    return false;
  }

  // ---- Cinematics -----------------------------------------------------------------------------

  /** The cinematic that plays: the playing clip with a camera or a control lock, highest priority first. */
  get cinematic(): { readonly clip: string; readonly lock: 'none' | 'move' | 'all'; readonly skippable: boolean; readonly camera: boolean } | undefined {
    let found: Player | undefined;
    for (const player of this.stateful) {
      if (player.status !== 'playing' && player.status !== 'paused') continue;
      if (!player.clip.shots && !player.clip.clip.cinematic) continue;
      if (!found || player.clip.clip.priority > found.clip.clip.priority || (player.clip.clip.priority === found.clip.clip.priority && player.order > found.order)) found = player;
    }
    if (!found) return undefined;
    const settings = found.clip.clip.cinematic;
    return { clip: found.clip.clip.id, lock: settings?.lock ?? 'none', skippable: settings?.skippable === true, camera: found.clip.shots !== undefined };
  }

  /** Whether the player's driving and actions are locked by a cinematic. */
  get locked() {
    const cinematic = this.cinematic;
    return cinematic !== undefined && cinematic.lock !== 'none';
  }

  /**
   * Jumps a skippable cinematic to its end: the clip is stepped tick by tick, so every event
   * fires once and every functional state is the one the full play would have left. False when
   * nothing can be skipped (the validation refuses `skippable` on clips that wait or move the robot).
   */
  skip(seconds: number): boolean {
    const cinematic = this.cinematic;
    const player = cinematic?.skippable ? this.find(cinematic.clip) : undefined;
    if (!player || !Number.isFinite(player.clip.whole)) return false;
    if (player.status === 'paused') player.status = 'playing';
    // Only this clip runs ahead: the other clips and the rest of the world keep their time.
    const kept: AnimationCue[] = [];
    for (let guard = 0; guard < 40000 && player.status === 'playing'; guard++) {
      player.previous = player.head;
      player.previousGate = player.gate;
      player.previousWait = player.wait;
      this.advance(player, seconds);
      if (this.offsets.size) this.moveSolids();
      if (player.status === 'playing' && player.head === player.previous && !player.fresh && player.delay <= 0) break;
      if (player.status === 'playing') this.cross(player);
      kept.push(...this.cues.filter(cue => cue.type !== 'sound'));
      this.cues.length = 0;
    }
    this.writeOutputs();
    this.cues.push(...kept);
    this.note(player, 'cinématique passée');
    return player.status !== 'playing';
  }

  /** Pose of the cinematic camera now, written into `out`; false when no clip with a camera plays. */
  cameraPose(out: CameraPose): boolean {
    const cinematic = this.cinematic;
    if (!cinematic?.camera) return false;
    const player = this.find(cinematic.clip)!;
    const { shots, duration, clip, whole } = player.clip;
    const local = foldTime(player.head, duration, clip.loop, whole);
    return shots !== undefined && this.shotPose(shots, local, this.host.seconds, out);
  }

  /** Pose of a camera track at clip time `local` (also used by the Studio to draw and preview paths). */
  shotPose(track: NonNullable<CompiledClip['shots']>, local: number, seconds: number, out: CameraPose): boolean {
    const { shots, path } = track;
    const view = (at: number) => shots[at]!.view ?? this.compiled.cameras.get(shots[at]!.camera);
    let index = 0;
    while (index + 1 < shots.length && shots[index + 1]!.t <= local) index++;
    const shot = shots[index]!;
    const next = shots[index + 1];
    const from = view(index);
    if (!from) return false;
    this.cameraAt(from, seconds, out);
    const to = next && view(index + 1);
    const kind = next?.ease ?? 'smoothstep';
    if (!next || !to || local <= shot.t || kind === 'step') return true;
    const [before, , end, after] = this.poses;
    this.cameraAt(to, seconds, end);
    const flow = path === 'flow';
    const progress = (local - shot.t) / Math.max(1e-6, next.t - shot.t);
    const share = flow ? progress : ease(kind, progress);
    // The keys around: a curve bends towards them, never across a cut.
    const last = shots[index + 2];
    const first = path !== 'linear' && index > 0 && !(flow && shot.ease === 'step') ? view(index - 1) : undefined;
    const final = path !== 'linear' && last && !(flow && last.ease === 'step') ? view(index + 2) : undefined;
    if (first) this.cameraAt(first, seconds, before);
    if (final) this.cameraAt(final, seconds, after);
    const times = [shots[index - 1]?.t ?? shot.t, shot.t, next.t, last?.t ?? next.t] as const;
    const mix = (a: number, b: number, c: number, d: number) => (flow ? flowing(first && a, b, c, final && d, times, share) : b + (c - b) * share);
    // Where each key looks, seen from its own place; the thing looked at in common stays in the centre.
    const aims = [first && before.target, out.target, end.target, final && after.target];
    const kept = [...out.target] as Vec3;
    const place = [...out.position] as Vec3;
    for (let axis = 0; axis < 3; axis++) {
      const [b, c] = [place[axis]!, end.position[axis]!];
      const [a, d] = [first ? before.position[axis]! : b, final ? after.position[axis]! : c];
      out.position[axis] = path === 'smooth'
        ? 0.5 * (2 * b + (c - a) * share + (2 * a - 5 * b + 4 * c - d) * share * share + (3 * b - a - 3 * c + d) * share * share * share)
        : mix(a, b, c, d);
    }
    // The camera turns at an even pace from one aim to the next, the shortest way: read from where
    // it is now, an aim both keys share is one direction, so it never leaves the centre.
    const [a, b, c, d] = aims.map(aim => aim && sight(out.position, aim === out.target ? kept : aim));
    const heading = (value: Vec3 | undefined, near: number) => (!value || Number.isNaN(value[0]) ? near : near + turnShare(near, value[0]));
    if (Number.isNaN(b![0])) b![0] = Number.isNaN(c![0]) ? 0 : c![0];
    c![0] = heading(c, b![0]);
    if (a) a[0] = heading(a, b![0]);
    if (d) d[0] = heading(d, c![0]);
    const aimed = [0, 1, 2].map(channel => mix(a?.[channel] ?? 0, b![channel]!, c![channel]!, d?.[channel] ?? 0));
    const target = sighted(out.position, aimed);
    for (let axis = 0; axis < 3; axis++) out.target[axis] = target[axis]!;
    out.fov = mix(before.fov, out.fov, end.fov, after.fov);
    out.roll = mix(before.roll, out.roll, end.roll, after.roll);
    return true;
  }

  /** Poses of the keys around the instant asked for (before, unused, next, after), reused at each image. */
  private readonly poses = Array.from({ length: 4 }, (): CameraPose => ({ position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 })) as [CameraPose, CameraPose, CameraPose, CameraPose];
  /** Where something is on screen now: the move a clip gives to a piece of scenery counts too (the world does not know it). */
  private readonly locate = (id: string): readonly number[] | undefined => {
    if (id === 'robot') return this.host.robotPose().position;
    const at = this.host.locate(id);
    const moved = at && this.compiled.visual.find(group => group.target === id && group.property === 'motion.offset');
    if (!at || !moved) return at;
    const offset = this.evaluate(moved, []) as readonly number[];
    return at.map((value, axis) => value + offset[axis]!);
  };

  /** Pose of a view (a virtual camera, or the moving camera at a key): where it is, what it looks at. */
  cameraAt(view: CameraView, seconds: number, out: CameraPose) {
    placeView(view, this.locate, out);
    if (view.orbit !== 0) {
      // Turns around what it looks at, keeping its height and distance.
      const angle = view.orbit * seconds * Math.PI / 180;
      const fixed = view.ride === undefined;
      const dx = fixed ? view.position[0] - view.target[0] : out.position[0] - out.target[0];
      const dz = fixed ? view.position[2] - view.target[2] : out.position[2] - out.target[2];
      out.position[0] = out.target[0] + dx * Math.cos(angle) + dz * Math.sin(angle);
      out.position[2] = out.target[2] - dx * Math.sin(angle) + dz * Math.cos(angle);
    }
    out.fov = view.fov;
    out.roll = view.roll;
  }

  // ---- Diagnostics and state -------------------------------------------------------------------

  /** State of every clip, for the Studio panels and tests (never read by the simulation). */
  describe() {
    return this.players.map(player => {
      const { clip, duration, whole, gates } = player.clip;
      const u = this.position(player);
      const gate = player.gate >= 0 ? gates[player.gate] : undefined;
      return {
        id: clip.id, status: player.clip.stateful ? player.status : 'playing' as PlayerStatus, ambient: !player.clip.stateful,
        head: u ?? 0, time: u === undefined ? 0 : foldTime(u, duration, clip.loop, whole),
        waiting: gate ? (gate.kind === 'wait' ? `signal ${gate.signal}` : gate.kind === 'wait-clip' ? 'fin d’une animation' : `robot : ${gate.action.do}`) : player.delay > 0 ? 'délai' : player.queued ? 'file' : undefined,
        // The same, by what is awaited rather than as a sentence: the Studio names the object or the animation.
        awaited: gate
          ? (gate.kind === 'wait' ? { kind: 'signal' as const, signal: gate.signal }
            : gate.kind === 'wait-clip' ? { kind: 'clip' as const, clip: this.players[gate.clip]?.clip.clip.id } : { kind: 'robot' as const, action: gate.action.do as string })
          : player.delay > 0 ? { kind: 'delay' as const } : player.queued ? { kind: 'queue' as const } : undefined,
        blocked: player.blocked, error: player.error, reverse: player.reverse, loops: u === undefined ? 0 : Math.floor(u / duration),
      };
    });
  }

  /** State to save: only the clips kept in the world state, undefined when the room has none. */
  snapshot(): AnimationSnapshot | undefined {
    if (!this.stateful.length) return undefined;
    const clips: AnimationSnapshot['clips'] = {};
    for (const player of this.stateful) {
      const flags = (player.queued ? FLAG.queued : 0) | (player.error ? FLAG.error : 0) | (player.reverse ? FLAG.reverse : 0) | (player.fresh ? FLAG.fresh : 0) | (player.scrubbed ? FLAG.scrubbed : 0);
      clips[player.clip.clip.id] = { s: player.status, h: player.head, d: player.delay, g: player.gate, w: player.wait, m: player.mark, o: player.order, f: flags };
    }
    // A solid is normally where its clips put it, and its place derives from the play positions.
    // An obstacle can hold it elsewhere when no playing clip can be held back instead (a stop, a
    // seek, an interruption moved its clip away): that place is saved, or a reload would put the
    // solid in the obstacle (the robot) and refuse the save.
    let held: Record<string, [number, number, number]> | undefined;
    let turned: Record<string, SolidTurn> | undefined;
    for (const mover of this.movers) {
      if (!this.wanted(mover)) continue;
      (held ??= {})[mover.target] = [...this.offsets.get(mover.target)!];
      const now = this.turns.get(mover.target);
      if (now) (turned ??= {})[mover.target] = { angles: [...now.angles], pivot: [...now.pivot] };
    }
    return { order: this.order, clips, controllers: Object.fromEntries(this.controllers.map(controller => [controller.entity, controller.edges])), ...(held ? { held } : {}), ...(turned ? { turned } : {}) };
  }

  /**
   * Takes a saved state. A clip the save does not know (added to the room since) keeps its
   * starting state; false when the save names a clip or a controller this room does not have.
   */
  restore(state: AnimationSnapshot | undefined): boolean {
    if (!state) return true;
    const stateful = new Map(this.stateful.map(player => [player.clip.clip.id, player]));
    const controllers = new Map(this.controllers.map(controller => [controller.entity, controller]));
    if (!Object.keys(state.clips).every(id => stateful.has(id)) || !Object.keys(state.controllers).every(id => controllers.has(id))) return false;
    if (state.held && !Object.keys(state.held).every(id => this.offsets.has(id))) return false;
    if (state.turned && !Object.keys(state.turned).every(id => this.turns.has(id))) return false;
    for (const [id, saved] of Object.entries(state.clips)) {
      const player = stateful.get(id)!;
      if (saved.g >= player.clip.gates.length) return false;
      player.status = saved.s;
      player.head = saved.h;
      player.delay = saved.d;
      player.gate = saved.g;
      player.wait = saved.w;
      player.mark = saved.m;
      player.order = saved.o;
      player.queued = (saved.f & FLAG.queued) !== 0;
      player.error = (saved.f & FLAG.error) !== 0;
      player.reverse = (saved.f & FLAG.reverse) !== 0;
      player.fresh = (saved.f & FLAG.fresh) !== 0;
      player.scrubbed = (saved.f & FLAG.scrubbed) !== 0;
      player.blocked = false;
      player.looped = false;
    }
    for (const [id, edges] of Object.entries(state.controllers)) controllers.get(id)!.edges = edges;
    this.order = state.order;
    // Solids are where their clips put them (positions derive from play positions), except those
    // the save shows held elsewhere by an obstacle.
    for (const mover of this.movers) {
      this.wanted(mover);
      this.applied(mover.target, state.held?.[mover.target] ?? this.next, state.turned?.[mover.target] ?? this.nextTurn);
    }
    this.dirty = true;
    this.change++;
    return true;
  }

  // ---- Off the route (ROBOTS-2, docs/217): `Detours` drives, these are its hands -------------------

  /** Where the clip of a route is, and whether something stopped its solid this tick. */
  route(clip: string): { readonly head: number; readonly playing: boolean; readonly blocked: boolean; readonly reverse: boolean; readonly duration: number; readonly whole: number } | undefined {
    const player = this.find(clip);
    return player && { head: player.head, playing: player.status === 'playing', blocked: player.blocked, reverse: player.reverse, duration: player.clip.duration, whole: player.clip.whole };
  }
  /** Where the clip would put `entity` at `head`: its offset, and the turn of its picture (degrees). */
  routeAt(clip: string, entity: string, head: number): { readonly at: Vec3; readonly turn: number } {
    const player = this.find(clip)!;
    const { head: now, aside } = player;
    player.head = head;
    player.aside = undefined;
    const read = (property: string) => { const group = this.compiled.groups.find(item => item.target === entity && item.property === property && !item.part); return group ? [...this.evaluate(group, this.result) as readonly number[]] : [0, 0, 0]; };
    const at = read('motion.offset') as Vec3, turn = read('transform.rotation')[1]!;
    player.head = now;
    player.aside = aside;
    return { at, turn };
  }
  /** Takes the solid off its clip (`turn`: where its picture faces), or gives it back at `head`. */
  stray(clip: string, turn: number | undefined, head?: number) {
    const player = this.find(clip)!;
    if (player.aside === turn && head === undefined) return;
    // A commanded route that never left has no picture to turn yet.
    if (turn !== undefined && player.status === 'idle') this.start(player);
    player.aside = turn;
    if (head !== undefined) { player.head = head; player.mark = head; player.blocked = false; }
    this.dirty = true;
    this.change++;
  }
  /** Whether the solid may be at `offset`. */
  free(entity: string, offset: Readonly<Vec3>) { return !this.host.blocked(entity, offset); }
  /** Moves a solid off its clip; false when something is in the way. */
  carry(entity: string, offset: Readonly<Vec3>): boolean {
    if (!this.free(entity, offset)) return false;
    this.host.shift(entity, offset);
    const current = this.offsets.get(entity)!;
    current[0] = offset[0]; current[1] = offset[1]; current[2] = offset[2];
    this.host.moved();
    this.change++;
    return true;
  }

  /** Turn about the vertical (radians) that the clips give an object, 0 when none does. */
  turn(entity: string): number {
    const group = this.compiled.groups.find(item => item.target === entity && item.property === 'transform.rotation' && !item.part);
    return group ? (this.evaluate(group, this.result) as readonly number[])[1]! * Math.PI / 180 : 0;
  }

  /** Offset of an animated solid (zero for anything else). */
  offset(entity: string): Readonly<Vec3> {
    return this.offsets.get(entity) ?? ZERO;
  }
}
