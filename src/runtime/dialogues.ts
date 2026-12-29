import type { AiCastId } from '../content/ai-cast';
import type { FaceId } from '../content/console-faces';
import { exitTargets, speakerOf, type Dialogue, type DialogueExit, type DialogueNode } from '../content/dialogues';
import { ZIA_ANSWER_NETWORK, type ZiaMood } from '../content/zia';
import { type ZiaKeywords } from '../content/zia-keywords';
import { families, family } from './families';
import type { Condition, Step } from '../content/reactions';

type ZiaStep = Extract<Step, { do: 'zia' }>;

/** The message an answer of a dialogue's question sends when its choice sends none (never heard by the logic). */
export const DIALOGUE_SILENT = 'dialogue-suite';

/** One dialogue running: where it is, what it waits for. */
export interface DialogueRun {
  readonly dialogue: string;
  node: string;
  /** A wait: the time it ends. A question that nudges the player: when she writes again. */
  until?: number | undefined;
  /** A question asked: the seq of the AI's message. */
  seq?: number | undefined;
  /** ZN-1: how many turns each loop entered has made. */
  loops?: Record<string, number> | undefined;
  /** ZN-1: a turn made without a wait nor a question: it goes on at this time. */
  rest?: number | undefined;
  /** REPLIQUES-3: how many times she wrote again about the question asked. */
  nudged?: number | undefined;
}

export interface DialoguesState {
  runs: DialogueRun[];
  /** Faces shown for a while by a node (animation, a wait that thinks): per AI, until a time. */
  faces?: Partial<Record<AiCastId, { readonly face: FaceId; readonly until: number }>> | undefined;
  /** ZN-1: per output with several possible nodes, the last one picked (1 to N). */
  picks?: Record<string, number> | undefined;
}

/** What the runner asks of the world. */
export interface DialogueHost {
  /** Posts a message of an AI on a channel; returns the seq it took (0 when nothing was said). */
  post(step: ZiaStep, channel: 'phone' | 'notify' | 'speaker'): number;
  /** The answer picked for the message `seq` (index of its choices), once the player answered. */
  answered(seq: number): number | undefined;
  mood(who: AiCastId, mood: ZiaMood | undefined, affection: number | undefined): void;
  /** A message to the level's logic. */
  send(message: string): void;
  /** Lot TEL-1: the player's own words to the question `seq` of an AI, kept in her conversation. */
  replied?(who: AiCastId, seq: number, text: string): void;
  /** Lot DG-4a: whether a condition of the level's logic holds now. */
  holds(condition: Condition): boolean;
  /** ZN-1: the quality of the AIs' network where R-01 stands (0 none to 3 good). */
  network(): number;
}

/** At most this many nodes are crossed in one tick by a run (a graph without wait never loops forever). */
const HOPS = 64;
/** ZN-1: seconds between two turns of a circuit that neither waits nor asks anything. */
const BREATH = 1;
const WAIT_FACES = { thinking: 'thinking', scanning: 'scanning', loading: 'loading' } as const satisfies Record<string, FaceId>;

/**
 * Dialogues of the level's AIs (lot DG-1, docs/98): started by Orchestrer (« Lancer le dialogue »),
 * they walk their graph — messages, questions, waits, moods, faces — until they end. Deterministic
 * and saved with the world, like ZIA. A dialogue started while it runs is ignored.
 */
export class Dialogues {
  state: DialoguesState = { runs: [] };
  private readonly byId: ReadonlyMap<string, Dialogue>;

  constructor(dialogues: readonly Dialogue[] | undefined, private readonly keywords?: ZiaKeywords) {
    this.byId = new Map((dialogues ?? []).map(item => [item.id, item]));
  }

  get active() {
    return this.state.runs.length > 0;
  }

  start(id: string) {
    const dialogue = this.byId.get(id);
    if (!dialogue || this.state.runs.some(run => run.dialogue === id)) return false;
    const start = dialogue.nodes.find(node => node.kind === 'start');
    if (!start) return false;
    this.state.runs.push({ dialogue: id, node: start.id });
    return true;
  }

  /** The face a node shows on the screens of `who` at `time`, if any. */
  faceOf(who: AiCastId, time: number): FaceId | undefined {
    const face = this.state.faces?.[who];
    return face && time < face.until ? face.face : undefined;
  }

  /** Advances every run; returns whether anything changed. */
  step(time: number, host: DialogueHost) {
    let changed = false;
    for (const run of [...this.state.runs]) if (this.advance(run, time, host)) changed = true;
    if (this.state.faces) {
      for (const [who, face] of Object.entries(this.state.faces)) if (face && time >= face.until) { delete this.state.faces[who as AiCastId]; changed = true; }
      if (!Object.keys(this.state.faces).length) delete this.state.faces;
    }
    return changed;
  }

  /**
   * The player wrote on the phone, to the AI `to` (absent: whoever asks): a run of hers waiting on a
   * typed question takes it. Returns whether one did (not when she chats about something else, `chat`).
   */
  typed(text: string, time: number, host: DialogueHost, to?: AiCastId) {
    for (const run of this.state.runs) {
      const node = this.node(run);
      if (node?.kind !== 'typed' || run.seq === undefined) continue;
      const who = speakerOf(this.byId.get(run.dialogue)!, node);
      if (to && who !== to) continue;
      const { heardOut, wordFamilies } = family('talk');
      const at = heardOut(node, text, wordFamilies(this.keywords), this.keywords?.talk && families.loaded('talk_typos')?.mend);
      // docs/192: off the subject, she answers with her own words and her question still waits.
      if (at < 0 && node.chat) return false;
      host.replied?.(who, run.seq, text);
      run.seq = undefined;
      this.follow(run, node.outs[at] ?? node.other ?? {}, host, time, `out.${at}`);
      if (!this.sent) this.advance(run, time, host);
      return true;
    }
    return false;
  }

  /** The AIs whose question waits for the player's own words: the phone then offers to write to them, keywords or not. */
  awaits(): readonly AiCastId[] {
    return this.state.runs.flatMap(run => {
      const dialogue = this.byId.get(run.dialogue);
      const node = this.node(run);
      return dialogue && node?.kind === 'typed' && run.seq !== undefined ? [speakerOf(dialogue, node)] : [];
    });
  }

  /** TEL-2: whether the message `seq` is a question that waits for the player's own words. */
  asks(seq: number) {
    return this.state.runs.some(run => run.seq === seq && this.node(run)?.kind === 'typed');
  }

  /** REPLIQUES-3: whether a dialogue still waits for the answer to the message `seq`, whatever was written since. */
  waits(seq: number) {
    return this.state.runs.some(run => run.seq === seq);
  }

  /** A question left without answer: she writes again, where the player can read her. Returns whether anything changed. */
  private nudge(run: DialogueRun, node: Extract<DialogueNode, { kind: 'choice' | 'typed' }>, who: AiCastId, time: number, host: DialogueHost) {
    const { nudge } = node;
    if (!nudge || (run.nudged ?? 0) >= nudge.times) return false;
    if (run.until === undefined) { run.until = time + nudge.after; return true; }
    if (time < run.until) return false;
    run.until = time + nudge.after;
    if (host.network() <= 0) return true;
    run.nudged = (run.nudged ?? 0) + 1;
    host.post({ do: 'zia', ...(nudge.text !== undefined ? { text: nudge.text } : { say: 'nudge' }), ...(who === 'zia' ? {} : { who }) }, 'notify');
    return true;
  }

  private node(run: DialogueRun) {
    return this.byId.get(run.dialogue)?.nodes.find(node => node.id === run.node);
  }

  /** VALEURS-2: the exit just taken sent a message; the reactions hear it before her next words, which may say what it changed. */
  private sent = false;

  /** Takes an exit: sends its message, moves to its node or ends the run. */
  private follow(run: DialogueRun, exit: DialogueExit, host: DialogueHost, time = 0, key = '') {
    this.sent = exit.send !== undefined;
    if (exit.send) host.send(exit.send);
    run.until = undefined;
    run.seq = undefined;
    delete run.nudged;
    const next = exit.also ? this.pick(run, exit, time, key) : exit.next;
    if (next) run.node = next;
    else this.state.runs = this.state.runs.filter(item => item !== run);
  }

  /** ZN-1: one of the nodes an output may lead to; at random (by the time, never the same twice in a row) or in turn. */
  private pick(run: DialogueRun, exit: DialogueExit, time: number, key: string) {
    const nodes = exitTargets(exit);
    const name = `${run.dialogue}/${run.node}/${key}`;
    const last = this.state.picks?.[name] ?? 0;
    let at = Math.min(last, nodes.length - 1);
    if (exit.vary !== 'order' && nodes.length > 1) {
      const draw = Math.imul(Math.round(time * 20) + 1, 2654435761) >>> 8;
      at = last ? (last + draw % (nodes.length - 1)) % nodes.length : draw % nodes.length;
    }
    this.state.picks = { ...this.state.picks, [name]: at + 1 };
    return nodes[at];
  }

  private face(who: AiCastId, face: FaceId, until: number) {
    this.state.faces = { ...this.state.faces, [who]: { face, until } };
  }

  private advance(run: DialogueRun, time: number, host: DialogueHost) {
    const dialogue = this.byId.get(run.dialogue);
    let changed = false;
    if (run.rest !== undefined) {
      if (time < run.rest) return false;
      delete run.rest;
    }
    const crossed = new Set<string>();
    for (let hop = 0; hop < HOPS && dialogue && this.state.runs.includes(run); hop++) {
      const node: DialogueNode | undefined = this.node(run);
      if (!node) { this.state.runs = this.state.runs.filter(item => item !== run); return true; }
      // A circuit without a wait nor a question breathes between two turns: it never floods the game.
      if (crossed.has(node.id)) { run.rest = time + BREATH; return true; }
      if (node.kind !== 'choice' && node.kind !== 'typed' && node.kind !== 'wait') crossed.add(node.id);
      const who = 'who' in node ? speakerOf(dialogue, node) : speakerOf(dialogue, {});
      const as = who === 'zia' ? {} : { who };
      switch (node.kind) {
        case 'start': this.follow(run, node, host, time, 'next'); break;
        case 'say': {
          const words = node.text !== undefined ? { text: node.text } : node.say ? { say: node.say } : {};
          host.post({ do: 'zia', ...words, ...as, ...(node.mood ? { mood: node.mood } : {}), ...(node.image ? { image: node.image } : {}), ...(node.direction ? { direction: node.direction } : {}) }, node.channel);
          this.follow(run, node, host, time, 'next');
          break;
        }
        case 'choice': {
          if (run.seq === undefined) {
            run.seq = host.post({ do: 'zia', text: node.text, ...as, choices: node.choices.map(choice => ({ label: choice.label, send: choice.send ?? DIALOGUE_SILENT })) }, 'phone');
            changed = true;
            if (!run.seq) { this.follow(run, {}, host); return true; }
          }
          const answer = host.answered(run.seq);
          if (answer === undefined) return this.nudge(run, node, who, time, host) || changed;
          // The answer's own message was sent by the world (`choices[].send`): only the way on here.
          this.follow(run, { ...node.choices[answer], send: undefined }, host, time, `choice.${answer}`);
          break;
        }
        case 'typed':
          if (run.seq === undefined) {
            run.seq = (node.text !== undefined && host.post({ do: 'zia', text: node.text, ...as }, 'phone')) || -1;
            this.nudge(run, node, who, time, host);
            return true;
          }
          return this.nudge(run, node, who, time, host) || changed;
        case 'wait':
          if (run.until === undefined) {
            run.until = time + node.seconds;
            if (node.look !== 'none') this.face(who, WAIT_FACES[node.look], run.until);
            changed = true;
          }
          if (time < run.until) return changed;
          this.follow(run, node, host, time, 'next');
          break;
        case 'mood': host.mood(who, node.mood, node.affection); this.follow(run, node, host, time, 'next'); break;
        case 'face': this.face(who, node.face, time + node.seconds); this.follow(run, node, host, time, 'next'); break;
        case 'if': {
          const yes = host.holds(node.if);
          this.follow(run, (yes ? node.then : node.else) ?? {}, host, time, yes ? 'then' : 'else');
          break;
        }
        case 'cases': {
          const at = node.cases.findIndex(item => host.holds(item.if));
          this.follow(run, node.cases[at] ?? node.else ?? {}, host, time, at < 0 ? 'else' : `case.${at}`);
          break;
        }
        case 'loop': {
          const turns = run.loops?.[node.id] ?? 0;
          const again = node.body !== undefined && turns < node.times
            && (node.mode === 'times' || (node.mode === 'do' && !turns) || (node.if !== undefined && host.holds(node.if)));
          run.loops = { ...run.loops, [node.id]: again ? turns + 1 : 0 };
          this.follow(run, (again ? node.body : node.done) ?? {}, host, time, again ? 'body' : 'done');
          break;
        }
        case 'net': {
          const level = host.network();
          const by = level >= ZIA_ANSWER_NETWORK ? 'good' : level > 0 ? 'weak' : 'none';
          this.follow(run, node[by] ?? {}, host, time, by);
          break;
        }
        case 'end': this.follow(run, { send: node.send }, host); break;
      }
      changed = true;
      if (this.sent) return true;
    }
    return changed;
  }

  snapshot(): DialoguesState | undefined {
    if (!this.state.runs.length && !this.state.faces && !this.state.picks) return undefined;
    return structuredClone(this.state);
  }

  restore(state: DialoguesState | undefined) {
    this.state = state ? structuredClone(state) : { runs: [] };
  }
}
