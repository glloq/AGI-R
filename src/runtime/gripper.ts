import { turnedOf, wholeOf } from '../content/collision-bodies';
import { flatTop } from '../content/hand-traits';
import type { Entity } from '../content/room';
import { BOTH_HANDS_WIDTH, LIFT, liftOf, type RobotModeId } from '../content/robot-modes';
import { boxesMeet } from './boxes2d';
import { fly, OVERHEAD, throwReach, throwVelocity, type Air, type Flight } from './flight';
import { PUSH_SPEED } from './push-limits';
import type { PushBlocks } from './push-blocks';
import { bulky, gripHeight, gripReach, HAND_TOP, handSide, holdAhead, holdHeight, robotDimensions, type HeldBy } from './robot';

type Position = Entity['position'];
const turnStep = Math.PI / 12;

/** One hold in a snapshot. */
interface HoldState { held: string; pickupHeading: number; by: HeldBy }

/**
 * What a snapshot keeps of the hands (`world-snapshot.ts`): the last thing taken; `by` only while
 * one is held. `first`: the thing taken before it, in the other hand (MAINS-2).
 */
export interface GripperState {
  held: string | null;
  pickupHeading: number;
  placements: Record<string, Position>;
  angles: Record<string, number>;
  by?: HeldBy | undefined;
  first?: HoldState | undefined;
  /** The block dragged along (MAINS-5): where it is held is worked out from where it stands. */
  drag?: { held: string; by: HeldBy } | undefined;
  /** The things thrown, still in the air (MAINS-8), the first thrown first. */
  flights?: { held: string; at: Position; velocity: Position; bounced: boolean; ticks: number }[] | undefined;
}
/** One a hand. */
const MAX_FLIGHTS = 2;

/**
 * A block R-01 drags (MAINS-5), rigid with it: where its centre is from R-01's, in R-01's own frame
 * (to the right, ahead, up), and its turn from the heading.
 */
export interface Haul { readonly entity: Entity; readonly by: HeldBy; readonly side: number; readonly ahead: number; readonly up: number; readonly yaw: number }
/** A block up to this mass (kg) is dragged with one hand. */
const DRAG_ONE = 10;
/** How far from the palm the side of a block is held (m). */
const DRAG_REACH = 0.05;

/** A thing in hand: with which hand, and where R-01 was heading when it took it. */
interface Hold { readonly entity: Entity; readonly by: HeldBy; readonly heading: number }

/** How far from the palm a thing is taken (m), and how far under the feet it is put down. */
const TAKE_REACH = 0.23;
const DROP_BELOW = 0.5;
/** A heavy thing is held this far off the floor, and goes on nothing higher than this (m, MAINS-4). */
const HEAVY_LIFT = 0.04;
const HEAVY_TOP = 0.12;

/** How far off its edge a pile still catches what is put down (m, MAINS-9): it goes on, brought back to the middle. */
const PILE_CATCH = 0.05;
/** Gap under which a thing rests on another (m). */
const REST = 0.02;

/** Where a thing goes on a pile: the top one, and the place on it. */
export interface Perch { readonly on: Entity; readonly top: number; readonly x: number; readonly z: number }
/** Something light standing on what moves: where that was at the last look. */
interface Rest { readonly on: Entity; at: Position; yaw: number }

/** A block R-01 lifts (MAINS-9): a solid on the floor, that the blocks of the room keep (push-blocks.ts). */
const isBlock = (entity: Entity) => entity.mechanism?.type === 'push-block';

/**
 * The hand a thing is taken with (MAINS-1): both for a wide one (or as its author says), else the hand of its side.
 * `lateral`: how far to the right of the robot's axis the thing lies (m, negative to the left);
 * straight ahead, within a millimetre, goes to the right hand.
 */
export function handsFor(entity: Pick<Entity, 'size' | 'hold' | 'physics'>, lateral: number, mode: RobotModeId = 'tall'): HeldBy {
  const both = liftOf(entity, mode) !== 'one' || (entity.hold?.how ? entity.hold.how === 'both' : Math.max(entity.size[0], entity.size[2]) > BOTH_HANDS_WIDTH);
  return both ? 'both' : lateral < -0.001 ? 'L' : 'R';
}

/**
 * R-01's hands (lots MAINS-1 and 2): what they hold (a small thing each, or a wide one between
 * them), where the things put down are, how the optical parts are turned. A family loaded on
 * demand (`families.ts`, docs/153): a room with nothing to take runs without this code.
 */
export class Gripper {
  /** What is held, the last taken at the end: two at most. */
  private holds: readonly Hold[] = [];
  /** The things of `holds`, the same array as long as they do not change. */
  things: readonly Entity[] = [];
  /** The mode R-01 is in: what it lifts and how high it reaches. Given by the world. */
  mode: () => RobotModeId = () => 'tall';
  /** The block held on the floor (MAINS-5): not one of `things`, it stays a solid of the room. */
  drag: Haul | undefined;
  /** The things in the air (MAINS-8). */
  flights: readonly Flight[] = [];
  /** The light things that stand on something R-01 moves (MAINS-9): worked out from where they are, never saved. */
  private readonly rests = new Map<Entity, Rest>();
  /** R-01's size in the level (robot.ts). */
  scale = 1;
  private pickupHeading = 0;
  private readonly placements = new Map<string, Position>();
  private readonly angles = new Map<string, number>();

  private keep(holds: readonly Hold[]) {
    this.holds = holds;
    this.things = holds.map(hold => hold.entity);
  }

  /** The last thing taken: the one G puts down. */
  get held(): Entity | undefined {
    return this.things[this.things.length - 1];
  }

  /** The hand, or hands, that hold `entity` (the last thing taken by default): decided when it is taken, shown by the arms. */
  by(entity = this.held): HeldBy | undefined {
    return this.holds.find(hold => hold.entity === entity)?.by;
  }

  get state(): GripperState {
    const [last, first] = [...this.holds].reverse();
    return {
      held: last?.entity.id ?? null,
      pickupHeading: last?.heading ?? this.pickupHeading,
      placements: Object.fromEntries(this.placements),
      angles: Object.fromEntries(this.angles),
      ...(last ? { by: last.by } : {}),
      ...(this.drag ? { drag: { held: this.drag.entity.id, by: this.drag.by } } : {}),
      ...(this.flights.length ? { flights: this.flights.map(({ entity, at, velocity, bounced, ticks }) => ({ held: entity.id, at: [...at] as Position, velocity: [...velocity] as Position, bounced, ticks })) } : {}),
      ...(first ? { first: { held: first.entity.id, pickupHeading: first.heading, by: first.by } } : {}),
    };
  }

  /** Restores a snapshot; `find` resolves grippable entities of the same room. */
  restore(state: GripperState, find: (id: string) => Entity | undefined) {
    const held = state.held === null ? undefined : find(state.held);
    if (state.held !== null && !held) return false;
    // A hand that holds nothing is not a state of the game.
    if ((state.by !== undefined || state.first) && !held) return false;
    if (![...Object.keys(state.placements), ...Object.keys(state.angles)].every(id => find(id))) return false;
    // A save from before MAINS-1 does not say which hand: the one a thing straight ahead goes to.
    const holds: Hold[] = held ? [{ entity: held, by: state.by ?? handsFor(held, 0, this.mode()), heading: state.pickupHeading }] : [];
    if (state.first) {
      const first = find(state.first.held);
      // One thing a hand, never the same one twice.
      if (!first || first === held || state.first.by === 'both' || holds[0]!.by === 'both' || state.first.by === holds[0]!.by) return false;
      holds.unshift({ entity: first, by: state.first.by, heading: state.first.pickupHeading });
    }
    const flights = (state.flights ?? []).map(({ held: id, ...rest }) => ({ entity: find(id), ...rest }));
    if (!flights.every((flight): flight is Flight => flight.entity !== undefined && !holds.some(hold => hold.entity === flight.entity))) return false;
    this.keep(holds);
    this.flights = flights;
    this.drag = undefined;
    this.pickupHeading = state.pickupHeading;
    this.placements.clear();
    for (const [id, position] of Object.entries(state.placements)) this.placements.set(id, [...position]);
    this.angles.clear();
    for (const [id, angle] of Object.entries(state.angles)) this.angles.set(id, angle);
    return true;
  }

  /** The point R-01 holds a thing at, `side` metres to its right (`entity`: a bulky one is held farther). */
  front(player: Position, heading: number, height: number, side = 0, entity?: Entity): Position {
    const sin = Math.sin(heading), cos = Math.cos(heading), ahead = (entity ? holdAhead(entity.size) : gripReach) * this.scale;
    return [player[0] - ahead * sin + side * cos, player[1] + height, player[2] - ahead * cos - side * sin];
  }

  /** How far to the right of the axis `entity` is held (m): straight ahead alone, each on its hand's side when there are two. */
  private side(by: HeldBy | undefined) {
    return by === 'both' ? 0 : (by === 'L' ? -handSide : handSide) * this.scale;
  }

  position(entity: Entity, player: Position, heading: number) {
    if (!this.things.includes(entity)) return this.flights.find(flight => flight.entity === entity)?.at ?? (isBlock(entity) ? undefined : this.placements.get(entity.id));
    return this.front(player, heading, this.height(entity) * this.scale, this.things.length > 1 ? this.side(this.by(entity)) : 0, entity);
  }

  /** How high its middle is held (m): a heavy one drags its foot. */
  private height(entity: Entity) {
    return this.heavy === entity ? entity.size[1] / 2 + HEAVY_LIFT : holdHeight(entity.size);
  }

  /** The thing held that is heavy for R-01 as it stands (MAINS-4): slow, no jump, close to the floor. */
  get heavy(): Entity | undefined {
    const { load } = this;
    return load && liftOf(load, this.mode()) === 'heavy' ? load : undefined;
  }

  /** What the thing in both hands leaves of the top speed: all of it up to what they lift, then less with its mass. */
  get pace() {
    const thing = this.heavy;
    if (!thing) return 1;
    const { both, heavy, pace } = LIFT[this.mode()];
    const mass = thing.physics?.mass ?? heavy;
    return 1 - (1 - pace) * Math.max(0, Math.min(1, (mass - both) / (heavy - both)));
  }

  /** What holding costs the battery, against a light thing: more once past what the tall tank lifts with both hands. */
  get cost() {
    return Math.max(1, this.things.reduce((sum, thing) => sum + (thing.physics?.mass ?? 0), 0) / LIFT.tall.both);
  }

  /** Whether `mode` can hold what is held, in the hands that hold it. */
  holdable(mode: RobotModeId) {
    return !(this.drag && mode === 'compact') && this.holds.every(({ entity, by }) => { const lift = liftOf(entity, mode); return lift && (by === 'both' || lift === 'one'); });
  }

  /**
   * How far from the palm a thing at `at` is when the hands reach it in the mode R-01 is in, else nothing. Lower
   * than the palm: as near as before. Higher (a table, a shelf; MAINS-3): as near seen from above,
   * up to the height the arms of the mode reach. A bulky thing is met at its side, not its middle.
   */
  reaches(entity: Entity, at: Position, player: Position, heading: number): number | undefined {
    const palm = this.front(player, heading, gripHeight * this.scale);
    const flat = Math.hypot(at[0] - palm[0], at[2] - palm[2]);
    const distance = Math.hypot(flat, at[1] - palm[1]);
    const reach = TAKE_REACH * this.scale + (bulky(entity.size) ? Math.max(entity.size[0], entity.size[2]) / 2 - BOTH_HANDS_WIDTH / 2 : 0);
    const high = at[1] > palm[1] && at[1] - player[1] <= HAND_TOP[this.mode()] * this.scale;
    if (distance > reach && !(high && flat <= reach)) return undefined;
    return (at[0] - player[0]) * (palm[0] - player[0]) + (at[2] - player[2]) * (palm[2] - player[2]) > 0 ? distance : undefined;
  }

  /** The highest support `entity` is put down on, above the feet (m): its middle within the hands' reach. */
  highest(entity: Entity) {
    return this.heavy === entity ? HEAVY_TOP * this.scale : HAND_TOP[this.mode()] * this.scale - entity.size[1] / 2;
  }

  /** Whether a support at `ground` is within reach of the hands that put a thing down from `feet`. */
  lands(ground: number, feet: number) {
    return feet - ground <= DROP_BELOW * this.scale;
  }

  /** What is held with both hands stands ahead of R-01 (MAINS-3): it does not go through walls. */
  get load(): Entity | undefined {
    return this.holds[0]?.by === 'both' ? this.holds[0].entity : undefined;
  }

  /**
   * Whether the load would be inside one of `walls` with R-01 at `x`, `z`, `heading`. The
   * arms lift it over what they could put it on; only what stands higher stops it.
   */
  loadMeets(walls: readonly Entity[], where: (entity: Entity) => Position, turn: (entity: Entity) => number, x: number, z: number, feet: number, heading: number) {
    const load = this.load;
    if (!load) return false;
    const [cx, , cz] = this.front([x, 0, z], heading, 0, 0, load);
    const over = feet + Math.max(this.highest(load), robotDimensions.height * this.scale / 2);
    const yaw = this.angle(load.id, heading);
    for (const wall of walls) {
      if (!wall.solid) continue;
      const at = where(wall);
      if (at[1] + wall.size[1] / 2 <= over || at[1] - wall.size[1] / 2 >= over + load.size[1]) continue;
      if (boxesMeet(cx, cz, load.size[0] / 2, load.size[2] / 2, yaw, at[0], at[2], wall.size[0] / 2, wall.size[2] / 2, turn(wall)) &&
        (turnedOf(wall)?.meets(cx, over + load.size[1] / 2, cz, load.size[0] / 2, load.size[1] / 2, load.size[2] / 2, yaw) ?? true)) return true;
    }
    return false;
  }

  /** Where to put `entity` down, in the order to try them (metres to the right of the axis): where it is held, then beside. */
  sides(entity: Entity): readonly number[] {
    const by = this.by(entity);
    return by === 'both' ? [0] : this.things.length > 1 ? [this.side(by), 0] : [0, this.side(by)];
  }

  /** The hand that would take `entity`, `lateral` metres to the right of the axis (see `handsFor`); nothing: none is free for it. */
  free(entity: Entity, lateral = 0): HeldBy | undefined {
    return this.spare(handsFor(entity, lateral, this.mode()));
  }

  /** The hands that take something wanting `by`: those, or the one left; nothing when they are busy. */
  private spare(by: HeldBy): HeldBy | undefined {
    const busy = [...this.holds.map(hold => hold.by), ...(this.drag ? [this.drag.by] : [])];
    if (!busy.length) return by;
    if (by === 'both' || busy.length > 1 || busy[0] === 'both') return undefined;
    return busy[0] === 'L' ? 'R' : 'L';
  }

  /** How far the palm is from a block at `at` turned by `yaw` that a hand could drag from here (MAINS-5), else nothing. */
  grabs(entity: Entity, at: Position, yaw: number, player: Position, heading: number): number | undefined {
    if (this.mode() === 'compact' || !this.spare(this.dragHands(entity, 0))) return undefined;
    const palm = this.front(player, heading, gripHeight * this.scale);
    if (at[1] - entity.size[1] / 2 > palm[1] || at[1] + entity.size[1] / 2 < player[1] + 0.05) return undefined;
    const dx = palm[0] - at[0], dz = palm[2] - at[2], c = Math.cos(yaw), s = Math.sin(yaw);
    const out = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - entity.size[0] / 2), Math.max(0, Math.abs(dx * s + dz * c) - entity.size[2] / 2));
    return out <= DRAG_REACH * this.scale ? out : undefined;
  }

  private dragHands(entity: Entity, lateral: number): HeldBy {
    return (entity.physics?.mass ?? Infinity) > DRAG_ONE ? 'both' : lateral < -0.001 ? 'L' : 'R';
  }

  /** Holds a block where it stands; `by`: those hands (a save). */
  grab(entity: Entity, at: Position, yaw: number, player: Position, heading: number, by?: HeldBy) {
    const dx = at[0] - player[0], dz = at[2] - player[2], sin = Math.sin(heading), cos = Math.cos(heading);
    const side = dx * cos - dz * sin;
    const hands = this.spare(by ?? this.dragHands(entity, side));
    if (!hands) return false;
    this.drag = { entity, by: hands, side, ahead: -dx * sin - dz * cos, up: at[1] - player[1], yaw: yaw - heading };
    return true;
  }

  /** Where the dragged block stands with R-01 at `player`, `heading`. */
  private hauled({ side, ahead }: Haul, player: Position, heading: number): readonly [number, number] {
    const sin = Math.sin(heading), cos = Math.cos(heading);
    return [player[0] + side * cos - ahead * sin, player[2] - side * sin - ahead * cos];
  }

  /**
   * Whether the block still stands where R-01 holds it. A block that falls off a ledge, that a belt,
   * a lift or a teleport parts from R-01, is let go by this alone.
   */
  follows(at: Position, yaw: number, player: Position, heading: number) {
    const haul = this.drag;
    if (!haul) return true;
    const [x, z] = this.hauled(haul, player, heading);
    const twist = yaw - heading - haul.yaw;
    return Math.hypot(at[0] - x, at[2] - z) < 0.04 && Math.abs(at[1] - player[1] - haul.up) < 0.08 && Math.abs(Math.atan2(Math.sin(twist), Math.cos(twist))) < 0.05;
  }

  /** The most R-01 turns in a tick while it drags a block that goes at `share` of the push speed (radians). */
  haulTurn(share: number, seconds: number) {
    const haul = this.drag!;
    return PUSH_SPEED * share * seconds / Math.max(0.1, Math.hypot(haul.side, haul.ahead));
  }

  /** Swings the dragged block round R-01 from its heading to `to`; false, nothing moved: something is in the way. */
  swing(blocks: PushBlocks, locate: (entity: Entity) => Position, player: Position, from: number, to: number) {
    const haul = this.drag!;
    const at = locate(haul.entity);
    const [x, z] = this.hauled(haul, player, to);
    const moves = [x - at[0], z - at[2]] as const;
    blocks.begin();
    const done = ([0, 2] as const).every((axis, i) => Math.abs(moves[i]!) < 1e-6 || Math.abs(blocks.slide(haul.entity, axis, moves[i]!, locate) - moves[i]!) < 1e-9) &&
      blocks.turn(haul.entity, Math.atan2(Math.sin(to - from), Math.cos(to - from)), locate);
    blocks.end();
    if (!done) blocks.revert();
    return done;
  }

  /** Moves the block and R-01 by (dx, dz) together, axis by axis, as far as both go (`stand`: R-01 fits there). Returns how far. */
  haul(blocks: PushBlocks, locate: (entity: Entity) => Position, player: Position, dx: number, dz: number, stand: (x: number, z: number) => boolean): readonly [number, number] {
    const { entity } = this.drag!;
    blocks.begin();
    const mx = dx && stand(player[0] + dx, player[2]) ? blocks.slide(entity, 0, dx, locate, true) : 0;
    const mz = dz && stand(player[0] + mx, player[2] + dz) ? blocks.slide(entity, 2, dz, locate, true) : 0;
    blocks.end();
    return [mx, mz];
  }

  /** Takes `entity`, lying `lateral` metres to the right of the robot's axis, with a hand that is free. */
  take(entity: Entity, heading: number, lateral = 0) {
    const by = this.free(entity, lateral);
    if (!by || this.things.includes(entity)) return false;
    this.rests.delete(entity);
    this.keep([...this.holds, { entity, by, heading }]);
    return true;
  }

  /** Takes a block standing at `at`, turned by `yaw` (MAINS-9): kept until it is put down, for a throw that loses it. */
  lift(entity: Entity, at: Position, yaw: number, heading: number, lateral: number) {
    if (!this.take(entity, heading, lateral)) return false;
    this.placements.set(entity.id, [...at]);
    this.angles.set(entity.id, yaw);
    return true;
  }

  /** The block is back among those of the room: where it was put, and its turn. */
  settle(entity: Entity): { readonly at: Position; readonly yaw: number } {
    const at = this.placements.get(entity.id) ?? entity.position, yaw = this.angles.get(entity.id) ?? 0;
    this.placements.delete(entity.id);
    this.angles.delete(entity.id);
    return { at, yaw };
  }

  /** Whether a block is off the floor, in the hands or in the air: the solids of the room are without it. */
  out(entity: Entity) {
    const whole = wholeOf(entity);
    return this.things.includes(whole) || this.flying(whole);
  }

  /**
   * The top of the pile `held` would go on at a point (MAINS-9): the highest flat top of `candidates` there, wide
   * enough, from `low` to `high`. `caught`: it need not be right above; the place found is well on it.
   * A block goes on solids only: the light things do not stop it.
   */
  perch(candidates: readonly Entity[], where: (entity: Entity) => Position, turn: (entity: Entity) => number, held: Entity, x: number, z: number, low: number, high: number, caught = false): Perch | undefined {
    let found: Perch | undefined;
    const margin = caught ? PILE_CATCH * this.scale : 0;
    for (const on of candidates) {
      if (on === held || (wholeOf(on) === on && !flatTop(on)) || this.out(on) || (isBlock(held) && !on.solid)) continue;
      if (Math.min(on.size[0], on.size[2]) < Math.min(held.size[0], held.size[2]) / 2) continue;
      const at = where(on), top = at[1] + on.size[1] / 2;
      if (top < low || top > high || (found && top <= found.top)) continue;
      const yaw = turn(on), c = Math.cos(yaw), s = Math.sin(yaw), dx = x - at[0], dz = z - at[2];
      let across = dx * c - dz * s, along = dx * s + dz * c;
      if (Math.abs(across) > on.size[0] / 2 + margin || Math.abs(along) > on.size[2] / 2 + margin) continue;
      if (caught) {
        across = Math.max(-on.size[0] / 4, Math.min(on.size[0] / 4, across));
        along = Math.max(-on.size[2] / 4, Math.min(on.size[2] / 4, along));
      }
      found = { on, top, x: at[0] + across * c + along * s, z: at[2] - across * s + along * c };
    }
    return found;
  }

  /** The top thing of the pile that starts with `entity`, among `candidates`. */
  topmost(entity: Entity, candidates: readonly Entity[], where: (entity: Entity) => Position, turn: (entity: Entity) => number): Entity {
    let top = entity;
    for (let steps = candidates.length; steps > 0; steps--) {
      const at = where(top), yaw = turn(top);
      const above = candidates.find(item => {
        if (item === top || this.out(item)) return false;
        const on = where(item);
        return Math.abs(on[1] - item.size[1] / 2 - at[1] - top.size[1] / 2) <= REST &&
          boxesMeet(on[0], on[2], item.size[0] / 2, item.size[2] / 2, turn(item), at[0], at[2], top.size[0] / 2, top.size[2] / 2, yaw);
      });
      if (!above) break;
      top = above;
    }
    return top;
  }

  /** Finds what each light thing of `items` stands on, among the `candidates` R-01 moves. */
  restAll(items: readonly Entity[], candidates: readonly Entity[], where: (entity: Entity) => Position, turn: (entity: Entity) => number) {
    this.rests.clear();
    for (const item of items) this.restOn(item, candidates, where, turn);
  }

  restOn(item: Entity, candidates: readonly Entity[], where: (entity: Entity) => Position, turn: (entity: Entity) => number) {
    this.rests.delete(item);
    if (isBlock(item) || this.out(item)) return;
    const at = where(item), foot = at[1] - item.size[1] / 2;
    const found = this.perch(candidates, where, turn, item, at[0], at[2], foot - REST, foot + REST);
    if (found) this.rests.set(item, { on: found.on, at: [...where(found.on)], yaw: turn(found.on) });
  }

  /** What stands on a thing goes with it, and falls when it is taken away. Returns whether something moved. */
  follow(where: (entity: Entity) => Position, turn: (entity: Entity) => number) {
    let moved = false;
    for (const [item, rest] of this.rests) {
      if (this.out(rest.on)) {
        this.rests.delete(item);
        this.flights = [...this.flights, { entity: item, at: [...where(item)], velocity: [0, 0, 0], bounced: true, ticks: 0 }];
        moved = true;
        continue;
      }
      const to = where(rest.on), yaw = turn(rest.on);
      if (yaw === rest.yaw && to[0] === rest.at[0] && to[1] === rest.at[1] && to[2] === rest.at[2]) continue;
      const at = where(item), twist = yaw - rest.yaw, c = Math.cos(twist), s = Math.sin(twist), dx = at[0] - rest.at[0], dz = at[2] - rest.at[2];
      this.placements.set(item.id, [to[0] + dx * c + dz * s, at[1] + to[1] - rest.at[1], to[2] - dx * s + dz * c]);
      if (twist) this.angles.set(item.id, (this.angles.get(item.id) ?? 0) + twist);
      rest.at = [...to];
      rest.yaw = yaw;
      moved = true;
    }
    return moved;
  }

  /** Whether some light thing stands on what R-01 moves. */
  get piled() {
    return this.rests.size > 0;
  }

  /** Whether `entity` is in the air. */
  flying(entity: Entity) {
    return this.flights.some(flight => flight.entity === entity);
  }

  /** Where `entity` leaves the hand when it is thrown; nothing: not in this form, not so heavy, or two are in the air already. */
  throwFrom(entity: Entity, player: Position, heading: number): Position | undefined {
    const mode = this.mode(), by = this.by(entity);
    if (!by || mode === 'compact' || this.flights.length >= MAX_FLIGHTS || liftOf(entity, mode) === 'heavy') return undefined;
    const from = this.position(entity, player, heading)!;
    return mode === 'humanoid' ? [from[0], Math.max(from[1], player[1] + OVERHEAD * this.scale), from[2]] : from;
  }

  /** A thing held as it leaves the hand from `from`, thrown where the head looks (`yaw`, `pitch`). */
  private launch(entity: Entity, from: Position, player: Position, heading: number, yaw: number, pitch: number, power: number): Flight {
    const mode = this.mode(), both = this.by(entity) === 'both', lift = LIFT[mode];
    const reach = throwReach(mode, both, power, (entity.physics?.mass ?? 0) / (both ? lift.both : lift.one)) * this.scale;
    return { entity, at: from, velocity: throwVelocity(reach, from[1] - entity.size[1] / 2 - player[1], heading, yaw, pitch), bounced: false, ticks: 0 };
  }

  /** The way a throw would go (the aid to aim), tick by tick up to the first thing it touches; `end`: it comes down there. */
  foresee(entity: Entity, from: Position, player: Position, heading: number, yaw: number, pitch: number, power: number, seconds: number, air: Air): { readonly points: readonly Position[]; readonly down: boolean } {
    const points: Position[] = [from];
    let flight = this.launch(entity, from, player, heading, yaw, pitch, power);
    for (;;) {
      const next = fly(flight, seconds, air);
      flight = next.flight;
      points.push(flight.at);
      if (!next.end && !flight.bounced) continue;
      // On the ground, or against a wall.
      const [x, y, z] = flight.at, foot = y - entity.size[1] / 2;
      return { points, down: foot - air.under(x, z, foot + 1e-6, entity).height < 0.01 };
    }
  }

  /** Throws a thing held from `from`, where the head looks (`yaw`, `pitch`); returns what takes it back. */
  toss(entity: Entity, from: Position, player: Position, heading: number, yaw: number, pitch: number, power: number) {
    const { holds, flights } = this, angle = this.angles.get(entity.id);
    const flight = this.launch(entity, from, player, heading, yaw, pitch, power);
    if (turns(entity)) this.angles.set(entity.id, this.angle(entity.id, heading));
    this.pickupHeading = holds.find(hold => hold.entity === entity)!.heading;
    this.flights = [...flights, flight];
    this.keep(holds.filter(hold => hold.entity !== entity));
    return () => {
      this.flights = flights;
      if (angle === undefined) this.angles.delete(entity.id);
      else this.angles.set(entity.id, angle);
      this.keep(holds);
    };
  }

  /** A tick of what is in the air; `hole`: it fell in a pit. Returns what came to rest, and whether it is back where it was before R-01 took it. */
  flyAll(seconds: number, air: Air, hole: (entity: Entity, at: Position) => boolean): { readonly entity: Entity; readonly back: boolean }[] {
    const ended: { entity: Entity; back: boolean }[] = [];
    // One after the other: what comes down first is there for the next to land on.
    for (const before of this.flights) {
      const { flight, end } = fly(before, seconds, air);
      this.flights = this.flights.flatMap(item => (item !== before ? [item] : end ? [] : [flight]));
      if (!end) continue;
      const back = end === 'lost' || hole(flight.entity, flight.at);
      if (!back) this.placements.set(flight.entity.id, flight.at);
      ended.push({ entity: flight.entity, back });
    }
    return ended;
  }

  /** Lets go of the thing just taken, where it lay (a take the room refused). */
  release() {
    this.keep(this.holds.slice(0, -1));
  }

  angle(id: string, heading: number) {
    let turned = this.angles.get(id) ?? 0;
    // What is held turns with the chassis.
    for (const hold of this.holds) if (hold.entity.id === id && turns(hold.entity)) turned += heading - hold.heading;
    return turned;
  }

  /** Moves an object that was put down (carried by a belt). */
  shift(entity: Entity, position: Position) {
    if (!this.things.includes(entity) && !this.flying(entity)) this.placements.set(entity.id, position);
  }

  /** What R and T turn: the last thing taken that turns. */
  get turning(): Entity | undefined {
    for (let i = this.things.length - 1; i >= 0; i--) if (turnable(this.things[i]!)) return this.things[i];
    return undefined;
  }

  rotate(direction: -1 | 1) {
    const id = this.turning?.id;
    if (id === undefined) return false;
    this.angles.set(id, ((this.angles.get(id) ?? 0) + direction * turnStep) % (2 * Math.PI));
    return true;
  }

  /** Puts `entity` down; returns what takes it back, as it was held. */
  place(entity: Entity, position: Position, heading: number) {
    const holds = this.holds;
    const previousAngle = this.angles.get(entity.id);
    if (turns(entity)) this.angles.set(entity.id, this.angle(entity.id, heading));
    const previous = this.placements.get(entity.id);
    this.placements.set(entity.id, position);
    this.pickupHeading = holds.find(hold => hold.entity === entity)?.heading ?? this.pickupHeading;
    this.keep(holds.filter(hold => hold.entity !== entity));
    return () => {
      if (previous) this.placements.set(entity.id, previous);
      else this.placements.delete(entity.id);
      if (previousAngle === undefined) this.angles.delete(entity.id);
      else this.angles.set(entity.id, previousAngle);
      this.keep(holds);
    };
  }
}

/**
 * What R and T turn, by steps, and that keeps its turn once put down: any plain thing or block
 * (MAINS-9), mirrors and the optical parts turning around Y (lot O6: lenses, splitters, prisms). A
 * diaphragm's angle input is its opening: carried, it never turns.
 */
function turnable(entity: Entity) {
  const type = entity.mechanism?.type;
  return !type || type === 'push-block' || type === 'mirror' || type === 'lens' || type === 'splitter' || type === 'prism';
}

/** What turns with R-01 as it holds it: a wide filter too, both arms are around it. */
const turns = (entity: Entity) => turnable(entity) || bulky(entity.size);
