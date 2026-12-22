import type { AiCastId } from '../content/ai-cast';
import type { FaceId } from '../content/console-faces';
import { speakerOf, type Dialogue, type DialogueNode } from '../content/dialogues';
import type { ZiaMood } from '../content/zia';
import { type ZiaKeywords } from '../content/zia-keywords';
import { keywordFits, wordFamilies } from '../content/zia-answers';
import type { Condition, Step } from '../content/reactions';

type ZiaStep = Extract<Step, { do: 'zia' }>;

/** The message an answer of a dialogue's question sends when its choice sends none (never heard by the logic). */
export const DIALOGUE_SILENT = 'dialogue-suite';

/** One dialogue running: where it is, what it waits for. */
export interface DialogueRun {
  readonly dialogue: string;
  node: string;
  /** A wait: the time it ends. */
  until?: number | undefined;
  /** A question asked: the seq of the AI's message. */
  seq?: number | undefined;
}

export interface DialoguesState {
  runs: DialogueRun[];
  /** Faces shown for a while by a node (animation, a wait that thinks): per AI, until a time. */
  faces?: Partial<Record<AiCastId, { readonly face: FaceId; readonly until: number }>> | undefined;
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
  /** Lot DG-4a: whether a condition of the level's logic holds now. */
  holds(condition: Condition): boolean;
}

/** At most this many nodes are crossed in one tick by a run (a graph without wait never loops forever). */
const HOPS = 64;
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

  /** The player wrote on the phone: a run waiting on a typed question takes it. Returns whether one did. */
  typed(text: string, time: number, host: DialogueHost) {
    for (const run of this.state.runs) {
      const node = this.node(run);
      if (node?.kind !== 'typed' || run.seq === undefined) continue;
      const families = wordFamilies(this.keywords);
      const out = node.outs.find(item => keywordFits({ id: 'x', words: item.words, ...(item.families ? { families: item.families } : {}) }, text, families));
      run.seq = undefined;
      this.follow(run, out ?? node.other ?? {}, host);
      this.advance(run, time, host);
      return true;
    }
    return false;
  }

  private node(run: DialogueRun) {
    return this.byId.get(run.dialogue)?.nodes.find(node => node.id === run.node);
  }

  /** Takes an exit: sends its message, moves to its node or ends the run. */
  private follow(run: DialogueRun, exit: { readonly next?: string | undefined; readonly send?: string | undefined }, host: DialogueHost) {
    if (exit.send) host.send(exit.send);
    run.until = undefined;
    run.seq = undefined;
    if (exit.next) run.node = exit.next;
    else this.state.runs = this.state.runs.filter(item => item !== run);
  }

  private face(who: AiCastId, face: FaceId, until: number) {
    this.state.faces = { ...this.state.faces, [who]: { face, until } };
  }

  private advance(run: DialogueRun, time: number, host: DialogueHost) {
    const dialogue = this.byId.get(run.dialogue);
    let changed = false;
    for (let hop = 0; hop < HOPS && dialogue && this.state.runs.includes(run); hop++) {
      const node: DialogueNode | undefined = this.node(run);
      if (!node) { this.state.runs = this.state.runs.filter(item => item !== run); return true; }
      const who = 'who' in node ? speakerOf(dialogue, node) : speakerOf(dialogue, {});
      const as = who === 'zia' ? {} : { who };
      switch (node.kind) {
        case 'start': this.follow(run, node, host); break;
        case 'say': {
          const words = node.text !== undefined ? { text: node.text } : node.say ? { say: node.say } : {};
          host.post({ do: 'zia', ...words, ...as, ...(node.mood ? { mood: node.mood } : {}), ...(node.image ? { image: node.image } : {}), ...(node.direction ? { direction: node.direction } : {}) }, node.channel);
          this.follow(run, node, host);
          break;
        }
        case 'choice': {
          if (run.seq === undefined) {
            run.seq = host.post({ do: 'zia', text: node.text, ...as, choices: node.choices.map(choice => ({ label: choice.label, send: choice.send ?? DIALOGUE_SILENT })) }, 'phone');
            changed = true;
            if (!run.seq) { this.follow(run, {}, host); return true; }
          }
          const answer = host.answered(run.seq);
          if (answer === undefined) return changed;
          // The answer's own message was sent by the world (`choices[].send`): only the way on here.
          this.follow(run, { next: node.choices[answer]?.next }, host);
          break;
        }
        case 'typed':
          if (run.seq === undefined) {
            run.seq = host.post({ do: 'zia', text: node.text, ...as }, 'phone') || -1;
            return true;
          }
          return changed;
        case 'wait':
          if (run.until === undefined) {
            run.until = time + node.seconds;
            if (node.look !== 'none') this.face(who, WAIT_FACES[node.look], run.until);
            changed = true;
          }
          if (time < run.until) return changed;
          this.follow(run, node, host);
          break;
        case 'mood': host.mood(who, node.mood, node.affection); this.follow(run, node, host); break;
        case 'face': this.face(who, node.face, time + node.seconds); this.follow(run, node, host); break;
        case 'if': this.follow(run, (host.holds(node.if) ? node.then : node.else) ?? {}, host); break;
        case 'end': this.follow(run, { send: node.send }, host); break;
      }
      changed = true;
    }
    return changed;
  }

  snapshot(): DialoguesState | undefined {
    if (!this.state.runs.length && !this.state.faces) return undefined;
    return { runs: this.state.runs.map(run => ({ ...run })), ...(this.state.faces ? { faces: { ...this.state.faces } } : {}) };
  }

  restore(state: DialoguesState | undefined) {
    this.state = state ? { runs: state.runs.map(run => ({ ...run })), ...(state.faces ? { faces: { ...state.faces } } : {}) } : { runs: [] };
  }
}
