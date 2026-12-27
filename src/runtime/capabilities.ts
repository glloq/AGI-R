import * as z from 'zod/mini';
import { EventBus } from '../core/bus';
import { capabilityCatalog } from '../content/capability-catalog';
import {
  capabilityHudState, capabilityIds, capabilityKnownAtStart, capabilityStatus,
  type CapabilityHudState, type CapabilityId, type CapabilityOp, type CapabilitySources, type CapabilityStart, type CapabilityStatus,
} from '../content/level-settings';

/**
 * The one owner of the robot's capability states in a room (ADR 0087): the level's sources and
 * start states, the campaign, the modules installed by floppy (a set shared by the rooms of one
 * visit), what reactions changed since (known, faulty, switched off) and what is in use now.
 *
 * Logic and presentation stay apart: `can` and `status` answer the World's guards; `active` is
 * presentation only (never saved, never consulted by a guard). Every change that alters what the
 * HUD would show is queued once on `events` and delivered by `flush` (at the end of a world tick,
 * or by the session after an input): the HUD is written on changes, never per frame.
 */
export interface CapabilityChange {
  readonly id: CapabilityId;
  readonly state: CapabilityHudState;
  readonly status: CapabilityStatus;
}

const list = z.array(z.enum(capabilityIds)).check(z.maxLength(capabilityIds.length));
/** Saved with the room (World snapshot); absent: the level's start states. */
export const capabilityStatesSchema = z.strictObject({ known: list, faulty: list, suspended: list, taught: z.optional(list) });
export type CapabilityStates = z.infer<typeof capabilityStatesSchema>;

export interface CapabilitySetup {
  /** `room.settings.capabilities`. */
  readonly sources?: CapabilitySources;
  /** `room.settings.capabilityStates`. */
  readonly start?: CapabilityStart;
  /** Campaign manifest `capabilities`. */
  readonly campaign?: CapabilitySources;
  /** Installed by floppy during the visit: shared, never emptied here. */
  readonly acquired: Set<CapabilityId>;
}

const sorted = (set: ReadonlySet<CapabilityId>) => capabilityIds.filter(id => set.has(id));
const same = (a: readonly CapabilityId[], b: readonly CapabilityId[]) => a.length === b.length && a.every((id, index) => id === b[index]);

export class RobotCapabilities {
  readonly events = new EventBus<CapabilityChange>();
  private readonly known = new Set<CapabilityId>();
  private readonly faulty = new Set<CapabilityId>();
  private readonly suspended = new Set<CapabilityId>();
  /** Being shown to the player (`teach`), until used once. */
  private readonly taught = new Set<CapabilityId>();
  private readonly inUse = new Set<CapabilityId>();
  /** HUD state last announced, per capability: a change is queued only when it differs. */
  private readonly shown = new Map<CapabilityId, CapabilityHudState>();
  private readonly initial: CapabilityStates;
  private changes = 0;
  /** The level's sources, which a straitjacket taken off can change (lot SORTIE-1, `setSources`). */
  private sources: CapabilitySources | undefined;

  constructor(private readonly setup: CapabilitySetup) {
    this.sources = setup.sources;
    for (const id of capabilityIds) {
      // Only what the level offers is in the bar; a module installed earlier in the visit too.
      if (capabilityKnownAtStart(id, setup.sources, setup.campaign, setup.start, setup.acquired)) this.known.add(id);
      if (setup.start?.[id]?.faulty) this.faulty.add(id);
    }
    this.initial = this.state;
    for (const id of capabilityIds) this.shown.set(id, this.hudState(id));
  }

  /** Bumped on every change of state (logic or presentation). */
  get revision() {
    return this.changes;
  }

  can(id: CapabilityId) {
    return this.status(id) === 'ready';
  }

  status(id: CapabilityId): CapabilityStatus {
    return capabilityStatus(id, {
      room: this.sources, campaign: this.setup.campaign, acquired: this.setup.acquired, faulty: this.faulty, suspended: this.suspended,
    });
  }

  /** Left at the engine default by the level and the campaign: usable, but out of the bar. */
  isDefault(id: CapabilityId) {
    const { campaign, start } = this.setup;
    return (this.sources?.[id] ?? campaign?.[id]) === undefined && !start?.[id]?.faulty;
  }

  isKnown(id: CapabilityId) {
    return this.known.has(id);
  }

  isActive(id: CapabilityId) {
    return this.inUse.has(id);
  }

  hudState(id: CapabilityId): CapabilityHudState {
    return capabilityHudState(this.status(id), this.known.has(id), this.inUse.has(id));
  }

  /** Every capability in the order of the bar, with its HUD state. */
  views(): readonly CapabilityChange[] {
    return capabilityCatalog.map(({ id }) => ({ id, state: this.hudState(id), status: this.status(id) }));
  }

  /** Modules installed by floppy so far (the visit's set). */
  get installed(): readonly CapabilityId[] {
    return sorted(this.setup.acquired);
  }

  /**
   * A change asked by a reaction (or a floppy, `grant`); true when something changed. `grant`
   * installs the module for the visit and, as a new module, makes it known and working.
   */
  apply(op: CapabilityOp, id: CapabilityId): boolean {
    const before = this.signature(id);
    switch (op) {
      case 'reveal': this.known.add(id); break;
      case 'hide': this.known.delete(id); break;
      case 'fault': this.faulty.add(id); break;
      case 'repair': this.faulty.delete(id); break;
      case 'disable': this.suspended.add(id); break;
      case 'enable': this.suspended.delete(id); break;
      case 'teach': this.taught.add(id); break;
      case 'grant':
        this.setup.acquired.add(id);
        this.known.add(id);
        this.faulty.delete(id);
        break;
    }
    if (this.signature(id) === before) return false;
    this.changes++;
    this.announce(id);
    return true;
  }

  /**
   * The level's sources change while playing (lot SORTIE-1: a trainee's straitjacket taken off
   * gives its gripper back). A capability the new sources offer becomes known, as it would have
   * been at the start; the HUD hears of every difference. True when something changed.
   */
  setSources(next: CapabilitySources | undefined): boolean {
    const before = capabilityIds.map(id => this.hudState(id) + this.status(id)).join();
    this.sources = next;
    for (const id of capabilityIds) {
      if (capabilityKnownAtStart(id, next, this.setup.campaign, this.setup.start, this.setup.acquired)) this.known.add(id);
    }
    if (capabilityIds.map(id => this.hudState(id) + this.status(id)).join() === before) return false;
    this.changes++;
    for (const id of capabilityIds) this.announce(id);
    return true;
  }

  isTaught(id: CapabilityId) {
    return this.taught.has(id);
  }

  /** The player has used it: its lesson is over. */
  learnt(id: CapabilityId) {
    if (this.taught.delete(id)) this.changes++;
  }

  /** In use now or not (lamp lit, projector on, object held, robot view…): presentation only. */
  setActive(id: CapabilityId, active: boolean) {
    if (this.inUse.has(id) === active) return false;
    if (active) this.inUse.add(id);
    else this.inUse.delete(id);
    this.changes++;
    this.announce(id);
    return true;
  }

  /** Delivers the queued changes to the subscribers (end of a world tick, or after an input). */
  flush() {
    this.events.flush();
  }

  /** What reactions changed since the level started; undefined when nothing did. */
  get snapshot(): CapabilityStates | undefined {
    const state = this.state;
    return same(state.known, this.initial.known) && same(state.faulty, this.initial.faulty) && same(state.suspended, this.initial.suspended) && !state.taught
      ? undefined : state;
  }

  /** Back to a saved state (or the level's start without one); the HUD hears of every difference. */
  restore(state: CapabilityStates | undefined) {
    const next = state ?? this.initial;
    const assign = (set: Set<CapabilityId>, ids: readonly CapabilityId[]) => { set.clear(); for (const id of ids) set.add(id); };
    assign(this.known, next.known);
    // Installed modules are known, whatever the save says (the set is shared with the visit).
    for (const id of this.setup.acquired) this.known.add(id);
    assign(this.faulty, next.faulty);
    assign(this.suspended, next.suspended);
    assign(this.taught, next.taught ?? []);
    this.changes++;
    for (const id of capabilityIds) this.announce(id);
  }

  /** The acquired set changed from outside (a floppy installed by the World): HUD follows. */
  refresh() {
    for (const id of capabilityIds) {
      if (this.setup.acquired.has(id)) this.known.add(id);
      this.announce(id);
    }
  }

  private get state(): CapabilityStates {
    return { known: sorted(this.known), faulty: sorted(this.faulty), suspended: sorted(this.suspended), ...(this.taught.size ? { taught: sorted(this.taught) } : {}) };
  }

  private signature(id: CapabilityId) {
    return `${this.setup.acquired.has(id)}${this.known.has(id)}${this.faulty.has(id)}${this.suspended.has(id)}${this.taught.has(id)}`;
  }

  private announce(id: CapabilityId) {
    const state = this.hudState(id);
    if (this.shown.get(id) === state) return;
    this.shown.set(id, state);
    this.events.emit({ id, state, status: this.status(id) });
  }
}
