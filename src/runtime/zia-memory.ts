import type { FloorPlan } from '../content/room';
import { type Step, walkSteps } from '../content/reactions';
import { inRoom } from '../content/room-rects';
import { clampAffection, ZIA_AFFECTION_START, ZIA_NETWORK_DEFAULT, type ZiaMood, type ZiaNetwork } from '../content/zia';
import type { AiCastId } from '../content/ai-cast';

export type Vec3 = readonly [number, number, number];
export type ZiaStep = Extract<Step, { do: 'zia' }>;

export interface ZiaPost {
  /** Order of the message in the level, from 1; draws her generic line too. */
  readonly seq: number;
  /** Simulation time it arrived (s). */
  readonly at: number;
  /** Her words: the author's text, or the line drawn from a meaning (`say`, Z-7/Z-10). */
  readonly text?: string | undefined;
  /** A direction she shows (Z-10): a big symbol beside her words. */
  readonly symbol?: string | undefined;
  readonly mood?: ZiaMood | undefined;
  readonly choices?: ZiaStep['choices'];
  readonly image?: ZiaStep['image'];
  readonly via: 'network' | 'speaker';
  /** The speaker that said it (`via: 'speaker'`). */
  readonly speaker?: string | undefined;
  /** The answer picked (index of `choices`). */
  answered?: number | undefined;
  /** What the player wrote to her, that this message answers (ZA-3). */
  readonly asked?: string | undefined;
  /** Lot TEL-1: the player's own words to this question of a dialogue (one line per answer). */
  replied?: string | undefined;
  /** Lot IA-3: who of the cast wrote it (absent: ZIA). */
  readonly who?: Exclude<AiCastId, 'zia'> | undefined;
}

export interface ZiaState {
  seq: number;
  mood: ZiaMood;
  /** Lot IA-3: the mood of each other AI of the cast that changed it (absent: neutral). */
  moods?: Partial<Record<Exclude<AiCastId, 'zia'>, ZiaMood>> | undefined;
  /** ZA-4: her affection for R-01 (absent: `ZIA_AFFECTION_START`). */
  affection?: number | undefined;
  /** Lot ALL-IA (greg 2026-12-20): the affection of each other AI of the cast that changed it (absent: `ZIA_AFFECTION_START`). */
  affections?: Partial<Record<Exclude<AiCastId, 'zia'>, number>> | undefined;
  /** Lot ALL-IA: the counters of the player's conversation with each other AI (as `heard` is ZIA's). */
  heardBy?: Partial<Record<Exclude<AiCastId, 'zia'>, Record<string, number>>> | undefined;
  /** ZA-6: how often each keyword answered and each family was heard (`#id`). */
  heard?: Record<string, number> | undefined;
  /** ZA-7: the keyword that answered last (for her follow-ups). */
  lastKeyword?: string | undefined;
  override?: ZiaNetwork | undefined;
  /** RESEAU-2: the network the logic set in one room of the plan (`rooms`: the room's own, under a whole-level `override`). */
  roomOverrides?: Record<string, ZiaNetwork | 'rooms'> | undefined;
  posts: ZiaPost[];
  pending: Omit<ZiaPost, 'via' | 'at' | 'speaker'>[];
}

export type PlanRooms = Pick<FloorPlan, 'rooms' | 'height'> & Partial<Pick<FloorPlan, 'storeys'>>;

/** Floor heights of the storeys of a plan, roughly as the plan builds them (enough to tell R-01's storey). */
export function storeyFloors(plan: PlanRooms) {
  const floors = [0];
  for (let storey = 1; storey <= Math.max(...plan.rooms.map(room => room.storey ?? 0)); storey++) {
    const below = plan.rooms.filter(room => (room.storey ?? 0) === storey - 1);
    floors.push(floors[storey - 1]! + (plan.storeys?.[storey - 1]?.height ?? Math.max(plan.height, ...below.map(room => (room.elevation ?? 0) + (room.height ?? plan.height) + (room.raise ?? 0)))) + 0.2);
  }
  return floors;
}

/** Whether a level uses ZIA in play: a « ZIA écrit » action, or a room with a network setting. */
export function levelUsesZia(room: { readonly floorPlan?: PlanRooms | undefined; readonly reactions?: readonly { readonly do: readonly Step[] }[] | undefined }) {
  const has = (steps: readonly Step[]) => [...walkSteps(steps)].some(({ step }) => step.do === 'zia' || step.do === 'zia-network' || step.do === 'dialogue');
  return (room.floorPlan?.rooms.some(item => item.ziaNetwork !== undefined || item.ziaZones?.length) ?? false) || (room.reactions?.some(reaction => has(reaction.do)) ?? false);
}

/**
 * What the world keeps of its AIs in every level (lot OPTIM-5, docs/153): their moods, their
 * affection, their network, saved with the world and read by conditions, screens and statistics. A
 * level where no AI writes has only this: nothing is ever said (`Zia`, family « IA », says it).
 */
export class ZiaMemory {
  state: ZiaState = { seq: 0, mood: 'neutral', posts: [], pending: [] };
  private readonly floors: number[];

  constructor(private readonly plan: PlanRooms | undefined) {
    this.floors = plan ? storeyFloors(plan) : [0];
  }

  /** The room of the plan R-01 stands in, storeys told apart (also counted by the statistics, Z-12). */
  roomAt(robot: Vec3) {
    const plan = this.plan;
    if (!plan) return undefined;
    let best: PlanRooms['rooms'][number] | undefined;
    for (const room of plan.rooms) {
      const storey = room.storey ?? 0;
      if (robot[1] < this.floors[storey]! - 0.5 || !inRoom(room, robot[0], robot[2])) continue;
      if (!best || storey > (best.storey ?? 0)) best = room;
    }
    return best;
  }

  /** Her network where R-01 stands: the logic's (in this room, else everywhere), else the zone's, else the room's, else good. */
  network(robot: Vec3): ZiaNetwork {
    const { override, roomOverrides } = this.state;
    if (override !== undefined && !roomOverrides) return override;
    const room = this.roomAt(robot);
    const here = (room && roomOverrides?.[room.id]) ?? override;
    if (here !== undefined && here !== 'rooms') return here;
    let network = room?.ziaNetwork ?? ZIA_NETWORK_DEFAULT;
    // RESEAU-1 (docs/213): a zone drawn in the room wins over it, the last drawn over the others.
    for (const zone of room?.ziaZones ?? []) if (inRoom(zone, robot[0], robot[2])) network = zone.network;
    return network as ZiaNetwork;
  }

  /** Lot IA-3: the mood of an AI of the cast (ZIA's own for `zia`). */
  moodOf(who: AiCastId): ZiaMood {
    return who === 'zia' ? this.state.mood : this.state.moods?.[who] ?? 'neutral';
  }

  /** Lot DG-1: a node changes the mood of an AI of the cast (and her affection, lot ALL-IA). */
  setMood(who: AiCastId, mood: ZiaMood | undefined, affection: number | undefined) {
    if (who === 'zia') {
      if (mood) this.state.mood = mood;
    } else if (mood) this.state.moods = { ...this.state.moods, [who]: mood };
    if (affection) this.setAffectionOf(who, this.affectionOf(who) + affection);
  }

  /** Her affection for R-01, 0 to 100 (ZA-4). */
  get affection() {
    return this.state.affection ?? ZIA_AFFECTION_START;
  }

  setAffection(value: number) {
    const next = clampAffection(value);
    if (next === ZIA_AFFECTION_START) delete this.state.affection;
    else this.state.affection = next;
  }

  /** Lot ALL-IA: the affection of an AI of the cast for R-01, 0 to 100 (ZIA's own for `zia`). */
  affectionOf(who: AiCastId) {
    return who === 'zia' ? this.affection : this.state.affections?.[who] ?? ZIA_AFFECTION_START;
  }

  setAffectionOf(who: AiCastId, value: number) {
    if (who === 'zia') return this.setAffection(value);
    const next = clampAffection(value);
    const rest = { ...this.state.affections };
    if (next === ZIA_AFFECTION_START) delete rest[who];
    else rest[who] = next;
    if (Object.keys(rest).length) this.state.affections = rest;
    else delete this.state.affections;
  }

  /**
   * The logic sets her network everywhere, or gives each room its own back; with `room`, in this room
   * only (RESEAU-2). The last action wins: one for the whole level forgets those of the rooms.
   */
  setNetwork(value: ZiaNetwork | 'rooms', room?: string) {
    if (room !== undefined) {
      const { [room]: _old, ...rest } = this.state.roomOverrides ?? {};
      void _old;
      const next = value === 'rooms' && this.state.override === undefined ? rest : { ...rest, [room]: value };
      if (Object.keys(next).length) this.state.roomOverrides = next;
      else delete this.state.roomOverrides;
      return;
    }
    delete this.state.roomOverrides;
    if (value === 'rooms') delete this.state.override;
    else this.state.override = value;
  }

  /** Lot Z-13: whether the last message the player wrote got only her babble. */
  babbled = false;

  /** ZA-6: how often a keyword answered (or a family was heard, `#id`). */
  heard(id: string, who: AiCastId = 'zia') {
    return (who === 'zia' ? this.state.heard : this.state.heardBy?.[who])?.[id] ?? 0;
  }

  snapshot(): ZiaState | undefined {
    const state = this.state;
    if (!state.seq && state.mood === 'neutral' && state.moods === undefined && state.override === undefined && state.roomOverrides === undefined && !state.pending.length && state.affection === undefined && state.affections === undefined && state.heard === undefined && state.heardBy === undefined && state.lastKeyword === undefined) return undefined;
    return { ...state, posts: state.posts.map(post => ({ ...post })), pending: state.pending.map(item => ({ ...item })) };
  }

  restore(state: ZiaState | undefined) {
    this.state = state ? { ...state, posts: state.posts.map(post => ({ ...post })), pending: state.pending.map(item => ({ ...item })) } : { seq: 0, mood: 'neutral', posts: [], pending: [] };
  }
}
