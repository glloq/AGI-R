import type { Entity } from '../content/room';
import { capsulePose, capsuleTransfer, type CapsuleMechanism, type CapsulePose } from '../content/capsule';

/** Where a capsule is: closed (a start capsule before the player takes the controls), opening, open. */
export type CapsulePhase = 'closed' | 'opening' | 'open';

export interface CapsuleState {
  phase: CapsulePhase;
  /** Share of the opening run (0 closed, 1 open). */
  progress: number;
  /** Energy left in the reserve (battery units). */
  reserve: number;
}

interface Capsule {
  readonly entity: Entity;
  readonly mechanism: CapsuleMechanism;
  state: CapsuleState;
}

/**
 * Workshop capsules of a room (v74, ADR 0148): the opening run on the simulation clock, and the
 * energy each one keeps for R-01. Pure state, owned by World and replayable; the World says
 * where the robot is, the view draws the pose.
 */
export class Capsules {
  private readonly list: Capsule[] = [];
  private readonly byId = new Map<string, Capsule>();
  /** The capsule R-01 starts in, if any. */
  readonly start?: Entity;

  constructor(entities: readonly Entity[]) {
    for (const entity of entities) {
      const mechanism = entity.mechanism;
      if (mechanism?.type !== 'capsule') continue;
      const item: Capsule = { entity, mechanism, state: { phase: mechanism.start ? 'closed' : 'open', progress: mechanism.start ? 0 : 1, reserve: mechanism.reserve } };
      this.list.push(item);
      this.byId.set(entity.id, item);
      if (mechanism.start && !this.start) this.start = entity;
    }
  }

  get count() {
    return this.list.length;
  }

  get entities(): readonly Capsule[] {
    return this.list;
  }

  /** The start capsule while it is not open yet: the player's controls only open it. */
  get starting(): CapsulePhase | undefined {
    const start = this.start && this.byId.get(this.start.id);
    return start && start.state.phase !== 'open' ? start.state.phase : undefined;
  }

  /** Opens the start capsule (a click, or the first move); false when there is nothing to open. */
  begin() {
    const start = this.start && this.byId.get(this.start.id);
    if (!start || start.state.phase !== 'closed') return false;
    start.state.phase = 'opening';
    return true;
  }

  /** Advances the opening runs; returns the ids of the capsules that just opened. */
  advance(seconds: number): string[] {
    const opened: string[] = [];
    for (const item of this.list) {
      if (item.state.phase !== 'opening') continue;
      item.state.progress = Math.min(1, item.state.progress + seconds / item.mechanism.openSeconds);
      if (item.state.progress >= 1) {
        item.state.phase = 'open';
        opened.push(item.entity.id);
      }
    }
    return opened;
  }

  /** Gives R-01 energy from this capsule's reserve; returns what was moved. */
  recharge(id: string, capacity: number, charge: number, seconds: number) {
    const item = this.byId.get(id);
    if (!item || item.state.phase !== 'open') return 0;
    const amount = capsuleTransfer(capacity, charge, item.state.reserve, item.mechanism.rechargeSeconds, seconds);
    item.state.reserve = Math.max(0, item.state.reserve - amount);
    return amount;
  }

  state(id: string): Readonly<CapsuleState> | undefined {
    return this.byId.get(id)?.state;
  }

  /** Pose of the moving parts, and the gauge (share of the reserve left, 0..1). */
  pose(id: string): (CapsulePose & { readonly progress: number; readonly gauge: number }) | undefined {
    const item = this.byId.get(id);
    if (!item) return undefined;
    const { progress, reserve } = item.state;
    const full = item.mechanism.reserve;
    return { ...capsulePose(item.mechanism.opening, progress), progress, gauge: full > 0 ? reserve / full : 0 };
  }

  get snapshot(): Record<string, CapsuleState> {
    return Object.fromEntries(this.list.map(item => [item.entity.id, { ...item.state }]));
  }

  /** Restores the states of a snapshot (absent: as the room starts); false when impossible. */
  restore(states: Readonly<Record<string, CapsuleState>> | undefined) {
    if (!states) return true;
    if (Object.keys(states).length !== this.list.length) return false;
    for (const item of this.list) {
      const state = states[item.entity.id];
      if (!state || state.progress < 0 || state.progress > 1 || state.reserve < 0 || state.reserve > item.mechanism.reserve + 1e-6) return false;
      if ((state.phase === 'open') !== (state.progress >= 1)) return false;
    }
    for (const item of this.list) item.state = { ...states[item.entity.id]! };
    return true;
  }
}
