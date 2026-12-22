import type { Entity } from '../content/room';
import { groundContact, rampTop, GRAVITY, STEP_HEIGHT, type GroundContact } from './terrain';
import type { MeshRegistry } from './mesh-registry';
import {
  createSlimeSteering, slimeDecisionDue, slimeForwardAllowed, slimeSeed, SLIME_FOLLOW_DEFAULTS, turnSlimeToward,
  updateSlimeSteering, type SlimeDecisionInput, type SlimeFollowConfig, type SlimeSteering,
} from './slime-steering';
import { runSlimeDecisionBudget } from './slime-scheduler';

type Position = [number, number, number];

/**
 * The slimes of a room (essai, docs/147): moves the steering's intents through the room's own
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
  /** A slime saw R-01, lost it or touched it (reactions). */
  event(entity: string, event: 'sees' | 'loses' | 'touches'): void;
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
  readonly steering: SlimeSteering;
  readonly config: SlimeFollowConfig;
}

/** Highest drop a slime accepts on its own (m): a step down, not a ledge. */
const DROP = 0.15;
/** Steepest rise a probe accepts ahead (m per m): the ramps R-01 climbs. */
const SLOPE = 0.7;
/** Contact: entered at 2 cm between the boxes, left at 5 cm (no flicker). */
const TOUCH = 0.02;
const RELEASE = 0.05;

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
      return { entity, at: [...entity.position] as Position, yaw: ((entity.yaw ?? 0) * 90 + (entity.angle ?? 0)) * Math.PI / 180, travel: 0, fall: 0, contact: false, config, steering: createSlimeSteering(slimeSeed(entity.id), 0, config) };
    });
    for (const actor of this.actors) this.byId.set(actor.entity.id, actor);
    this.input = { tick: 0, x: 0, z: 0, yaw: 0, playerX: 0, playerZ: 0, enabled: true, sameArea: true };
  }

  place(id: string): Position | undefined {
    return this.byId.get(id)?.at;
  }

  private readonly due = (index: number) => slimeDecisionDue(this.actors[index]!.steering, this.tick);
  private readonly decide = (index: number) => {
    const actor = this.current = this.actors[index]!;
    const { player } = this.host;
    const input = this.input;
    input.tick = this.tick;
    input.x = actor.at[0]; input.z = actor.at[2]; input.yaw = actor.yaw;
    input.playerX = player[0]; input.playerZ = player[2];
    input.sameArea = Math.abs(player[1] - this.feet(actor)) < 1.5;
    this.cost.decisions++;
    const seen = actor.steering.mode !== 'sleep';
    updateSlimeSteering(actor.steering, input, this.probes, actor.config);
    const sees = actor.steering.mode !== 'sleep';
    if (sees !== seen) this.host.event(actor.entity.id, sees ? 'sees' : 'loses');
  };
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
    const half = entity.size[0] / 2;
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

  private readonly others = (body: Entity): Position => this.host.locate(body);
  private support(actor: SlimeActor, x: number, z: number) {
    // Its own box is never its ground: left out by reading it far below.
    const locate = (body: Entity): Position => body.id === actor.entity.id ? BELOW : this.others(body);
    return groundContact(this.host.layers.ground, locate, x, z, actor.entity.size[0] / 2, this.feet(actor), this.ground).height;
  }

  /** One tick: decisions within their budget, then each slime moves. Returns whether one moved. */
  step(seconds: number) {
    this.tick++;
    runSlimeDecisionBudget(this.queue, this.actors.length, this.due, this.decide);
    let moved = false;
    for (const actor of this.actors) moved = this.move(actor, seconds) || moved;
    return moved;
  }

  private move(actor: SlimeActor, seconds: number) {
    const { steering, at, config } = actor;
    let moved = false;
    if (steering.speed > 0) {
      this.cost.moves++;
      const yaw = turnSlimeToward(actor.yaw, steering.heading, config.turnRate * seconds);
      if (yaw !== actor.yaw) { actor.yaw = yaw; moved = true; }
      if (slimeForwardAllowed(yaw, steering.heading)) {
        const x0 = at[0], z0 = at[2];
        const x = x0 + Math.sin(yaw) * steering.speed * seconds, z = z0 + Math.cos(yaw) * steering.speed * seconds;
        if (this.free(actor, x, z0, true)) at[0] = x;
        if (this.free(actor, at[0], z, true)) at[2] = z;
        const way = (at[0] - x0) * Math.sin(yaw) + (at[2] - z0) * Math.cos(yaw);
        actor.travel += way;
        moved ||= way !== 0;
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
    const p = this.host.player, reach = actor.entity.size[0] / 2 + this.host.playerRadius;
    const gap = Math.max(Math.abs(at[0] - p[0]) - reach, Math.abs(at[2] - p[2]) - reach);
    const level = Math.abs(p[1] - this.feet(actor)) < actor.entity.size[1];
    const touching = level && gap <= (actor.contact ? RELEASE : TOUCH + actor.config.speed * seconds);
    if (touching && !actor.contact) this.host.event(actor.entity.id, 'touches');
    actor.contact = touching;
    return moved;
  }
}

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
