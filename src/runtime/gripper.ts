import type { Entity } from '../content/room';
import { BOTH_HANDS_WIDTH, gripHeight, gripReach, handSide, type HeldBy } from './robot';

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
}

/** A thing in hand: with which hand, and where R-01 was heading when it took it. */
interface Hold { readonly entity: Entity; readonly by: HeldBy; readonly heading: number }

/**
 * The hand a thing is taken with (MAINS-1): both for a wide one, else the hand of its side.
 * `lateral`: how far to the right of the robot's axis the thing lies (m, negative to the left);
 * straight ahead, within a millimetre, goes to the right hand.
 */
export function handsFor(entity: Pick<Entity, 'size'>, lateral: number): HeldBy {
  return Math.max(entity.size[0], entity.size[2]) > BOTH_HANDS_WIDTH ? 'both' : lateral < -0.001 ? 'L' : 'R';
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
    const holds: Hold[] = held ? [{ entity: held, by: state.by ?? handsFor(held, 0), heading: state.pickupHeading }] : [];
    if (state.first) {
      const first = find(state.first.held);
      // One thing a hand, never the same one twice.
      if (!first || first === held || state.first.by === 'both' || holds[0]!.by === 'both' || state.first.by === holds[0]!.by) return false;
      holds.unshift({ entity: first, by: state.first.by, heading: state.first.pickupHeading });
    }
    this.keep(holds);
    this.pickupHeading = state.pickupHeading;
    this.placements.clear();
    for (const [id, position] of Object.entries(state.placements)) this.placements.set(id, [...position]);
    this.angles.clear();
    for (const [id, angle] of Object.entries(state.angles)) this.angles.set(id, angle);
    return true;
  }

  /** The point R-01 holds a thing at, `side` metres to its right. */
  front(player: Position, heading: number, height: number, side = 0): Position {
    const sin = Math.sin(heading), cos = Math.cos(heading), ahead = gripReach * this.scale;
    return [player[0] - ahead * sin + side * cos, player[1] + height, player[2] - ahead * cos - side * sin];
  }

  /** How far to the right of the axis `entity` is held (m): straight ahead alone, each on its hand's side when there are two. */
  private side(by: HeldBy | undefined) {
    return by === 'both' ? 0 : (by === 'L' ? -handSide : handSide) * this.scale;
  }

  position(entity: Entity, player: Position, heading: number) {
    if (!this.things.includes(entity)) return this.placements.get(entity.id);
    return this.front(player, heading, gripHeight * this.scale, this.things.length > 1 ? this.side(this.by(entity)) : 0);
  }

  /** Where to put `entity` down, in the order to try them (metres to the right of the axis): where it is held, then beside. */
  sides(entity: Entity): readonly number[] {
    const by = this.by(entity);
    return by === 'both' ? [0] : this.things.length > 1 ? [this.side(by), 0] : [0, this.side(by)];
  }

  /** The hand that would take `entity`, `lateral` metres to the right of the axis (see `handsFor`); nothing: none is free for it. */
  free(entity: Entity, lateral = 0): HeldBy | undefined {
    const by = handsFor(entity, lateral);
    const taken = this.holds[0]?.by;
    if (!taken) return by;
    if (by === 'both' || taken === 'both' || this.holds.length > 1) return undefined;
    return taken === 'L' ? 'R' : 'L';
  }

  /** Takes `entity`, lying `lateral` metres to the right of the robot's axis, with a hand that is free. */
  take(entity: Entity, heading: number, lateral = 0) {
    const by = this.free(entity, lateral);
    if (!by || this.things.includes(entity)) return false;
    this.keep([...this.holds, { entity, by, heading }]);
    return true;
  }

  /** Lets go of the thing just taken, where it lay (a take the room refused). */
  release() {
    this.keep(this.holds.slice(0, -1));
  }

  angle(id: string, heading: number) {
    let turned = this.angles.get(id) ?? 0;
    // A held part turns with the chassis.
    for (const hold of this.holds) if (hold.entity.id === id && turnable(hold.entity)) turned += heading - hold.heading;
    return turned;
  }

  /** Moves an object that was put down (carried by a belt). */
  shift(entity: Entity, position: Position) {
    if (!this.things.includes(entity)) this.placements.set(entity.id, position);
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
    if (turnable(entity)) this.angles.set(entity.id, this.angle(entity.id, heading));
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
 * Held parts that turn with the gripper (by steps) and keep their angle once put down: mirrors and
 * the optical parts turning around Y (lot O6: lenses, splitters, prisms). A diaphragm's angle
 * input is its opening: carried, it never turns.
 */
function turnable(entity: Entity) {
  const type = entity.mechanism?.type;
  return type === 'mirror' || type === 'lens' || type === 'splitter' || type === 'prism';
}
