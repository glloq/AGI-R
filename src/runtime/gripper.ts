import type { Entity } from '../content/room';

type Position = Entity['position'];
export const gripReach = 0.4;
export const gripHeight = 0.11;
const turnStep = Math.PI / 12;

export class Gripper {
  held?: Entity;
  private pickupHeading = 0;
  private readonly placements = new Map<string, Position>();
  private readonly angles = new Map<string, number>();

  front(player: Position, heading: number, height: number): Position {
    return [player[0] - gripReach * Math.sin(heading), player[1] + height, player[2] - gripReach * Math.cos(heading)];
  }

  position(entity: Entity, player: Position, heading: number) {
    return this.held === entity ? this.front(player, heading, gripHeight) : this.placements.get(entity.id);
  }

  take(entity: Entity, heading: number) {
    this.held = entity;
    this.pickupHeading = heading;
  }

  angle(id: string, heading: number) {
    const followsChassis = this.held?.id === id && this.held.mechanism?.type === 'mirror';
    return (this.angles.get(id) ?? 0) + (followsChassis ? heading - this.pickupHeading : 0);
  }

  rotate(direction: -1 | 1) {
    if (this.held?.mechanism?.type !== 'mirror') return false;
    const id = this.held.id;
    this.angles.set(id, ((this.angles.get(id) ?? 0) + direction * turnStep) % (2 * Math.PI));
    return true;
  }

  place(position: Position, heading: number) {
    const entity = this.held!;
    const previousAngle = this.angles.get(entity.id);
    if (entity.mechanism?.type === 'mirror') this.angles.set(entity.id, this.angle(entity.id, heading));
    const previous = this.placements.get(entity.id);
    this.placements.set(entity.id, position);
    this.held = undefined;
    return () => {
      if (previous) this.placements.set(entity.id, previous);
      else this.placements.delete(entity.id);
      if (previousAngle === undefined) this.angles.delete(entity.id);
      else this.angles.set(entity.id, previousAngle);
      this.held = entity;
    };
  }
}
