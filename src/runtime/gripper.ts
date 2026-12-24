import type { Entity } from '../content/room';
import { BOTH_HANDS_WIDTH, gripHeight, gripReach, type HeldBy } from './robot';

type Position = Entity['position'];
const turnStep = Math.PI / 12;

/** What a snapshot keeps of the hands (`world-snapshot.ts`); `by` only while a thing is held. */
export interface GripperState {
  held: string | null;
  pickupHeading: number;
  placements: Record<string, Position>;
  angles: Record<string, number>;
  by?: HeldBy | undefined;
}

/**
 * The hand a thing is taken with (MAINS-1): both for a wide one, else the hand of its side.
 * `lateral`: how far to the right of the robot's axis the thing lies (m, negative to the left);
 * straight ahead, within a millimetre, goes to the right hand.
 */
export function handsFor(entity: Pick<Entity, 'size'>, lateral: number): HeldBy {
  return Math.max(entity.size[0], entity.size[2]) > BOTH_HANDS_WIDTH ? 'both' : lateral < -0.001 ? 'L' : 'R';
}

/**
 * R-01's hands (lot MAINS-1): what it holds and with which hand, where the things it put down
 * are, how the optical parts are turned. A family loaded on demand (`families.ts`, docs/153): a
 * room with nothing to take runs without this code.
 */
export class Gripper {
  held?: Entity;
  /** The hand, or hands, that hold `held`: decided here when it is taken, shown by the arms. */
  by?: HeldBy;
  /** R-01's size in the level (robot.ts). */
  scale = 1;
  private pickupHeading = 0;
  private readonly placements = new Map<string, Position>();
  private readonly angles = new Map<string, number>();

  get state(): GripperState {
    return {
      held: this.held?.id ?? null,
      pickupHeading: this.pickupHeading,
      placements: Object.fromEntries(this.placements),
      angles: Object.fromEntries(this.angles),
      ...(this.by ? { by: this.by } : {}),
    };
  }

  /** Restores a snapshot; `find` resolves grippable entities of the same room. */
  restore(state: GripperState, find: (id: string) => Entity | undefined) {
    const held = state.held === null ? undefined : find(state.held);
    if (state.held !== null && !held) return false;
    // A hand that holds nothing is not a state of the game.
    if (state.by !== undefined && !held) return false;
    if (![...Object.keys(state.placements), ...Object.keys(state.angles)].every(id => find(id))) return false;
    this.held = held;
    // A save from before MAINS-1 does not say which hand: the one a thing straight ahead goes to.
    this.by = held ? state.by ?? handsFor(held, 0) : undefined;
    this.pickupHeading = state.pickupHeading;
    this.placements.clear();
    for (const [id, position] of Object.entries(state.placements)) this.placements.set(id, [...position]);
    this.angles.clear();
    for (const [id, angle] of Object.entries(state.angles)) this.angles.set(id, angle);
    return true;
  }

  front(player: Position, heading: number, height: number): Position {
    return [player[0] - gripReach * this.scale * Math.sin(heading), player[1] + height, player[2] - gripReach * this.scale * Math.cos(heading)];
  }

  position(entity: Entity, player: Position, heading: number) {
    return this.held === entity ? this.front(player, heading, gripHeight * this.scale) : this.placements.get(entity.id);
  }

  /** Takes `entity`, lying `lateral` metres to the right of the robot's axis (see `handsFor`). */
  take(entity: Entity, heading: number, lateral = 0) {
    this.held = entity;
    this.by = handsFor(entity, lateral);
    this.pickupHeading = heading;
  }

  /** Lets go of the thing just taken, where it lay (a take the room refused). */
  release() {
    this.held = undefined;
    this.by = undefined;
  }

  angle(id: string, heading: number) {
    const followsChassis = this.held?.id === id && turnable(this.held);
    return (this.angles.get(id) ?? 0) + (followsChassis ? heading - this.pickupHeading : 0);
  }

  /** Moves an object that was put down (carried by a belt). */
  shift(entity: Entity, position: Position) {
    if (this.held !== entity) this.placements.set(entity.id, position);
  }

  get turnsHeld() {
    return this.held !== undefined && turnable(this.held);
  }

  rotate(direction: -1 | 1) {
    if (!this.held || !this.turnsHeld) return false;
    const id = this.held.id;
    this.angles.set(id, ((this.angles.get(id) ?? 0) + direction * turnStep) % (2 * Math.PI));
    return true;
  }

  place(position: Position, heading: number) {
    const entity = this.held!;
    const previousAngle = this.angles.get(entity.id);
    if (turnable(entity)) this.angles.set(entity.id, this.angle(entity.id, heading));
    const previous = this.placements.get(entity.id);
    const by = this.by;
    this.placements.set(entity.id, position);
    this.held = undefined;
    this.by = undefined;
    return () => {
      if (previous) this.placements.set(entity.id, previous);
      else this.placements.delete(entity.id);
      if (previousAngle === undefined) this.angles.delete(entity.id);
      else this.angles.set(entity.id, previousAngle);
      this.held = entity;
      this.by = by;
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
