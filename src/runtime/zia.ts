import type { Entity, FloorPlan } from '../content/room';
import type { Step } from '../content/reactions';
import { inRoom } from '../content/room-rects';
import { affectionTone, clampAffection, ZIA_AFFECTION_START, ZIA_ANSWER_NETWORK, ZIA_LIMITS, ZIA_NETWORK_DEFAULT, type ZiaMood, type ZiaNetwork, type ZiaReply } from '../content/zia';
import { ziaSays } from '../content/zia-lines';
import { answerTyped, remember, ZIA_KEYWORD_LIMITS, type ZiaKeywords } from '../content/zia-keywords';
import type { TermReader } from '../content/reactions';
import type { AiCastId } from '../content/ai-cast';

type Vec3 = readonly [number, number, number];
type ZiaStep = Extract<Step, { do: 'zia' }>;

/**
 * ZIA in the world (lots Z-3 to Z-7, docs/72 § 7): what she said, her mood, her network. Pure
 * simulation state, deterministic and saved with the world; the session decides how it shows (her
 * notification, the phone, a bubble by a speaker).
 *
 * Where R-01 has her network (1 to 3), a message goes to her notification (`via: 'network'`).
 * Without it, she speaks through the nearest speaker of the room within `SPEAKER_REACH`
 * (`via: 'speaker'`), shown in the 3D view without any answer; with no speaker either, the
 * message waits and comes once the network is back.
 */

/** How far a speaker carries her voice when the network is cut (m, same room). */
export const SPEAKER_REACH = 8;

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
  posts: ZiaPost[];
  pending: Omit<ZiaPost, 'via' | 'at' | 'speaker'>[];
}

type PlanRooms = Pick<FloorPlan, 'rooms' | 'height'>;

/** Floor heights of the storeys of a plan, roughly as the plan builds them (enough to tell R-01's storey). */
function storeyFloors(plan: PlanRooms) {
  const floors = [0];
  for (let storey = 1; storey < 3; storey++) {
    const below = plan.rooms.filter(room => (room.storey ?? 0) === storey - 1);
    floors.push(floors[storey - 1]! + Math.max(plan.height, ...below.map(room => (room.height ?? plan.height) + (room.raise ?? 0))) + 0.2);
  }
  return floors;
}

/** Whether a level uses ZIA in play: a « ZIA écrit » action, or a room with a network setting. */
export function levelUsesZia(room: { readonly floorPlan?: PlanRooms | undefined; readonly reactions?: readonly { readonly do: readonly Step[] }[] | undefined }) {
  const has = (steps: readonly Step[]): boolean => steps.some(step => step.do === 'zia' || step.do === 'zia-network' || step.do === 'dialogue'
    || (step.do === 'repeat' && has(step.steps)) || (step.do === 'if' && (has(step.then) || has(step.else ?? []))));
  return (room.floorPlan?.rooms.some(item => item.ziaNetwork !== undefined) ?? false) || (room.reactions?.some(reaction => has(reaction.do)) ?? false);
}

export class Zia {
  state: ZiaState = { seq: 0, mood: 'neutral', posts: [], pending: [] };
  private readonly floors: number[];
  private readonly speakers: readonly Pick<Entity, 'id' | 'position'>[];

  constructor(private readonly plan: PlanRooms | undefined, entities: readonly Entity[], private readonly replies?: readonly ZiaReply[]) {
    this.floors = plan ? storeyFloors(plan) : [0];
    this.speakers = entities.filter(entity => entity.mechanism?.type === 'speaker' && !entity.soundDecor);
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

  /** Her network where R-01 stands: the logic's, else the room's, else good. */
  network(robot: Vec3): ZiaNetwork {
    if (this.state.override !== undefined) return this.state.override;
    return (this.roomAt(robot)?.ziaNetwork ?? ZIA_NETWORK_DEFAULT) as ZiaNetwork;
  }

  /** The speaker that carries her voice to R-01 without network: the nearest of its room, `SPEAKER_REACH` at most. */
  speakerFor(robot: Vec3) {
    const here = this.roomAt(robot);
    let best: string | undefined;
    let nearest = SPEAKER_REACH;
    for (const speaker of this.speakers) {
      const [x, y, z] = speaker.position;
      if (Math.abs(y - robot[1]) > 3.5) continue;
      if (here && !inRoom(here, x, z)) continue;
      const distance = Math.hypot(x - robot[0], z - robot[2]);
      if (distance <= nearest) {
        nearest = distance;
        best = speaker.id;
      }
    }
    return best;
  }

  /** « ZIA écrit »: a message (or only a mood) arrives where R-01 stands. Returns whether anything shows. */
  post(step: ZiaStep, time: number, robot: Vec3, asked?: string, channel?: 'phone' | 'notify' | 'speaker') {
    const seq = this.state.seq + 1;
    // Lot IA-3: another AI of the cast speaks with her own mood; lot ALL-IA: and her own affection.
    const who = step.who && step.who !== 'zia' ? step.who : undefined;
    if (step.affection) this.setAffectionOf(who ?? 'zia', this.affectionOf(who ?? 'zia') + step.affection);
    // Her lines take the tone of her affection when the message names no mood (ZA-4).
    const tone = affectionTone(this.affectionOf(who ?? 'zia'), this.moodOf(who ?? 'zia'));
    const said = !step.text && step.say ? ziaSays(step.say, step.mood ?? tone, seq, this.replies, step.direction, who) : undefined;
    const mood = step.mood ?? said?.mood;
    if (mood && who) this.state.moods = { ...this.state.moods, [who]: mood };
    else if (mood) this.state.mood = mood;
    const words = step.text ?? said?.text;
    if (!words) return false;
    this.state.seq = seq;
    const message = {
      seq, text: words, ...(said?.symbol ? { symbol: said.symbol } : {}), ...(mood ? { mood } : {}), ...(who ? { who } : {}),
      ...(step.choices ? { choices: step.choices } : {}), ...(step.image ? { image: step.image } : {}),
      ...(asked ? { asked } : {}),
    };
    // Lot DG-1 (docs/98): a dialogue names its channel. The speaker only speaks near R-01 (else the
    // words are lost in an empty room). Without network (greg, answer 942) the phone waits; a
    // notification floats by a nearby speaker in the 3D world, as her plain words do, or waits.
    if (channel === 'speaker') {
      const near = this.speakerFor(robot);
      return near ? this.keep({ ...message, at: time, via: 'speaker', speaker: near }) : false;
    }
    if (this.network(robot) > 0) return this.keep({ ...message, at: time, via: 'network' });
    const speaker = channel === 'phone' ? undefined : this.speakerFor(robot);
    // A question needs her network: without it, it waits (the speaker only says plain words).
    if (speaker && !step.choices) return this.keep({ ...message, at: time, via: 'speaker', speaker });
    this.state.pending.push(message);
    if (this.state.pending.length > ZIA_LIMITS.pending) this.state.pending.shift();
    return false;
  }

  private keep(post: ZiaPost) {
    this.state.posts.push(post);
    if (this.state.posts.length > ZIA_LIMITS.history) this.state.posts.shift();
    return true;
  }

  /** Each tick while messages wait: they come once R-01 has her network. Returns whether one came. */
  deliver(time: number, robot: Vec3) {
    if (!this.state.pending.length || this.network(robot) === 0) return false;
    for (const message of this.state.pending.splice(0)) this.keep({ ...message, at: time, via: 'network' });
    return true;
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

  /** Lot DG-1: the answer picked for message `seq`, once the player answered it. */
  answered(seq: number) {
    return this.state.posts.find(item => item.seq === seq)?.answered;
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

  /** The logic sets her network everywhere, or gives each room its own back. */
  setNetwork(value: ZiaNetwork | 'rooms') {
    if (value === 'rooms') delete this.state.override;
    else this.state.override = value;
  }

  /**
   * The player answers message `seq` with its choice `index`: refused without a good enough network
   * (`ZIA_ANSWER_NETWORK`), on a message already answered or come through a speaker. Returns the
   * message the answer sends to the reactions.
   */
  answer(seq: number, index: number, robot: Vec3) {
    if (this.network(robot) < ZIA_ANSWER_NETWORK) return undefined;
    const post = this.state.posts.find(item => item.seq === seq);
    const choice = post?.via === 'network' && post.answered === undefined ? post.choices?.[index] : undefined;
    if (!post || !choice) return undefined;
    post.answered = index;
    return choice.send;
  }

  /**
   * The player writes to her (ZA-3, greg's answer 486): refused without a good enough network.
   * She answers the first keyword entry the text holds, else her fallback. Returns the message the
   * entry sends to the logic ('' when none), or undefined when refused.
   */
  type(typed: string, time: number, robot: Vec3, keywords: ZiaKeywords | undefined, reader?: TermReader, to: AiCastId = 'zia') {
    const text = typed.trim().slice(0, ZIA_KEYWORD_LIMITS.typed);
    if (!text || this.network(robot) < ZIA_ANSWER_NETWORK) return undefined;
    // Lot ALL-IA: the player writes to one AI of the cast; her entries, counters and affection answer.
    const other = to === 'zia' ? undefined : to;
    const memory = { heard: (other ? this.state.heardBy?.[other] : this.state.heard) ?? {}, seq: this.state.seq, last: this.state.lastKeyword };
    const reading: TermReader | undefined = reader && {
      ...reader, ziaMood: (who?: AiCastId) => this.moodOf(who ?? 'zia'), ziaAffection: (who?: AiCastId) => this.affectionOf(who ?? 'zia'),
      ziaHeard: (id: string, who?: AiCastId) => this.heard(id, who),
    };
    const answer = answerTyped(keywords, text, memory, reading, to);
    const next = remember(memory, answer);
    if (Object.keys(next.heard).length) {
      if (other) this.state.heardBy = { ...this.state.heardBy, [other]: next.heard };
      else this.state.heard = next.heard;
    }
    if (answer.entry) this.state.lastKeyword = answer.entry.id;
    else delete this.state.lastKeyword;
    const step: ZiaStep = {
      do: 'zia', ...(answer.text !== undefined ? { text: answer.text } : { say: answer.say! }), ...(answer.mood ? { mood: answer.mood } : {}),
      ...(answer.affection ? { affection: answer.affection } : {}), ...(other ? { who: other } : {}),
    };
    this.post(step, time, robot, text);
    // Lot Z-13: no keyword answered (or only « n'importe quoi »): she babbled, the message was for nothing.
    this.babbled = !answer.entry || answer.entry.match === 'anything';
    return answer.send ?? '';
  }

  /** Lot Z-13: whether the last message the player wrote got only her babble. */
  babbled = false;

  /** ZA-6: how often a keyword answered (or a family was heard, `#id`). */
  heard(id: string, who: AiCastId = 'zia') {
    return (who === 'zia' ? this.state.heard : this.state.heardBy?.[who])?.[id] ?? 0;
  }

  snapshot(): ZiaState | undefined {
    const state = this.state;
    if (!state.seq && state.mood === 'neutral' && state.moods === undefined && state.override === undefined && !state.pending.length && state.affection === undefined && state.affections === undefined && state.heard === undefined && state.heardBy === undefined && state.lastKeyword === undefined) return undefined;
    return { ...state, posts: state.posts.map(post => ({ ...post })), pending: state.pending.map(item => ({ ...item })) };
  }

  restore(state: ZiaState | undefined) {
    this.state = state ? { ...state, posts: state.posts.map(post => ({ ...post })), pending: state.pending.map(item => ({ ...item })) } : { seq: 0, mood: 'neutral', posts: [], pending: [] };
  }
}
