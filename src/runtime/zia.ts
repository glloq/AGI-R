import type { Entity, Mechanism } from '../content/room';
import { inRoom } from '../content/room-rects';
import { affectionTone, SPEAKER_REACH, ZIA_ANSWER_NETWORK, ZIA_LIMITS, type ZiaReply } from '../content/zia';
import { ziaSays } from '../content/zia-lines';
import { ZiaMemory, type PlanRooms, type Vec3, type ZiaPost, type ZiaStep } from './zia-memory';
import { ZIA_KEYWORD_LIMITS, type ZiaKeywords } from '../content/zia-keywords';
import { families } from './families';
import type { TermReader } from '../content/reactions';
import type { AiCastId } from '../content/ai-cast';

/**
 * ZIA in the world (lots Z-3 to Z-7, docs/72 § 7): what she said, her mood, her network. Pure
 * simulation state, deterministic and saved with the world; the session decides how it shows (her
 * notification, the phone, a bubble by a speaker).
 *
 * Where R-01 has her network (1 to 3), a message goes to her notification (`via: 'network'`).
 * Without it, she speaks through the nearest speaker of the room within `SPEAKER_REACH`
 * (`via: 'speaker'`), shown in the 3D view without any answer; with no speaker either, the
 * message waits and comes once the network is back.
 *
 * COMPLEXE-5 (docs/178): an AI set to speak by the speakers (`settings.voices[who].speaker`) uses
 * the one near R-01 even with her network; with none near, a question, a picture or an answer to
 * what the player wrote, her words go the usual way.
 */

type SpeakerAi = Extract<Mechanism, { type: 'speaker' }>['ai'];

export class Zia extends ZiaMemory {
  private readonly speakers: readonly { readonly id: string; readonly position: Vec3; readonly ai?: SpeakerAi | undefined }[];

  constructor(plan: PlanRooms | undefined, entities: readonly Entity[], private readonly replies?: readonly ZiaReply[],
    private readonly voices?: Partial<Record<AiCastId, { readonly speaker?: boolean | undefined }>>,
    /** VALEURS-2: her words with the values the memories they name have now. */
    private readonly values: (text: string) => string = text => text) {
    super(plan);
    this.speakers = entities.flatMap(({ id, position, mechanism, soundDecor }) => mechanism?.type === 'speaker' && !soundDecor ? [{ id, position, ai: mechanism.ai }] : []);
  }

  /** Her states alone, in a level without any reaction to read. */
  private readonly reader: TermReader = {
    signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined,
    ziaMood: who => this.moodOf(who ?? 'zia'), ziaAffection: who => this.affectionOf(who ?? 'zia'), ziaHeard: (id, who) => this.heard(id, who),
  };

  /**
   * The speaker that carries the voice of `who` to R-01 without network: the nearest of its room that
   * lets her speak, within its reach (`SPEAKER_REACH` unless its own, docs/213).
   */
  speakerFor(robot: Vec3, who: AiCastId = 'zia') {
    const here = this.roomAt(robot);
    let best: string | undefined;
    let nearest = Infinity;
    for (const speaker of this.speakers) {
      if (speaker.ai?.who && !speaker.ai.who.includes(who)) continue;
      const [x, y, z] = speaker.position;
      if (Math.abs(y - robot[1]) > 3.5) continue;
      // Of this room, not of the one stacked over it (docs/219).
      if (here && (!inRoom(here, x, z) || (this.roomAt([x, y - 0.5, z])?.storey ?? 0) !== (here.storey ?? 0))) continue;
      const distance = Math.hypot(x - robot[0], z - robot[2]);
      if (distance <= (speaker.ai?.reach ?? SPEAKER_REACH) && distance <= nearest) {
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
    const line = step.text ?? said?.text;
    // A long value never makes a message a save would refuse.
    const words = line && this.values(line).slice(0, 200);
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
      const near = this.speakerFor(robot, who);
      return near ? this.keep({ ...message, at: time, via: 'speaker', speaker: near }) : false;
    }
    const speaker = channel === 'phone' ? undefined : this.speakerFor(robot, who);
    const aloud = speaker !== undefined && !step.choices && !step.image && !asked && this.voices?.[who ?? 'zia']?.speaker === true;
    if (this.network(robot) > 0 && !aloud) return this.keep({ ...message, at: time, via: 'network' });
    // A question needs her network: without it, it waits (the speaker only says plain words).
    if (speaker && !step.choices) return this.keep({ ...message, at: time, via: 'speaker', speaker });
    this.state.pending.push(message);
    if (this.state.pending.length > ZIA_LIMITS.pending) this.state.pending.shift();
    return false;
  }

  private keep(post: ZiaPost) {
    const { posts } = this.state;
    posts.push(post);
    // Lot TEL-1: each AI has her own conversation, a talkative one never erases another's; nor do her
    // words by the speakers, which are no part of it (TEL-3).
    const own = posts.filter(item => item.who === post.who && item.via === post.via);
    if (own.length > ZIA_LIMITS.history) posts.splice(posts.indexOf(own[0]!), 1);
    return true;
  }

  /** Each tick while messages wait: they come once R-01 has her network. Returns whether one came. */
  deliver(time: number, robot: Vec3) {
    if (!this.state.pending.length || this.network(robot) === 0) return false;
    for (const message of this.state.pending.splice(0)) this.keep({ ...message, at: time, via: 'network' });
    return true;
  }

  /** Lot DG-1: the answer picked for message `seq`, once the player answered it. */
  answered(seq: number) {
    return this.state.posts.find(item => item.seq === seq)?.answered;
  }

  /** Lot TEL-1: the player's own words to a dialogue's question, kept under it (under her last message when the question had no words). */
  replied(who: AiCastId, seq: number, text: string) {
    const own = this.state.posts.filter(item => item.via === 'network' && (item.who ?? 'zia') === who);
    const post = own.find(item => item.seq === seq) ?? own.at(-1);
    if (post) post.replied = (post.replied ? `${post.replied}\n${text}` : text).slice(0, ZIA_LIMITS.replied);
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
    // docs/192: without the family of the player's words, the level listens to none.
    const kit = families.loaded('talk');
    if (!kit || !text || this.network(robot) < ZIA_ANSWER_NETWORK) return undefined;
    // Lot ALL-IA: the player writes to one AI of the cast; her entries, counters and affection answer.
    const other = to === 'zia' ? undefined : to;
    const memory = { heard: (other ? this.state.heardBy?.[other] : this.state.heard) ?? {}, seq: this.state.seq, last: this.state.lastKeyword };
    const reading: TermReader | undefined = reader && {
      ...reader, ziaMood: (who?: AiCastId) => this.moodOf(who ?? 'zia'), ziaAffection: (who?: AiCastId) => this.affectionOf(who ?? 'zia'),
      ziaHeard: (id: string, who?: AiCastId) => this.heard(id, who),
    };
    const answer = kit.answerTyped(keywords, text, memory, reading ?? this.reader, to, families.loaded(`talk_${to}`)?.talk, keywords?.talk && families.loaded('talk_typos')?.mend);
    const next = kit.remember(memory, answer);
    if (Object.keys(next.heard).length) {
      if (other) this.state.heardBy = { ...this.state.heardBy, [other]: next.heard };
      else this.state.heard = next.heard;
    }
    if (next.last) this.state.lastKeyword = next.last;
    else delete this.state.lastKeyword;
    const step: ZiaStep = {
      do: 'zia', ...(answer.text !== undefined ? { text: answer.text } : { say: answer.say! }), ...(answer.mood ? { mood: answer.mood } : {}),
      ...(answer.affection ? { affection: answer.affection } : {}), ...(other ? { who: other } : {}),
    };
    this.post(step, time, robot, text);
    // Lot Z-13: no keyword answered (or only « n'importe quoi »): she babbled, the message was for nothing.
    this.babbled = !next.last || answer.entry?.match === 'anything';
    return answer.send ?? '';
  }
}
