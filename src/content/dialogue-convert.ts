import { freeId } from './dialogue-edit';
import { DIALOGUE_LIMITS, dialoguesSchema, type Dialogue, type DialogueNode } from './dialogues';
import type { Reaction, Step } from './reactions';
import type { Room } from './room';

/**
 * Lot DG-4 (docs/98, greg's answer 941): an exchange of ZIA (a reaction of Orchestrer where she
 * speaks) becomes a dialogue. Its words, waits, moods and branches become nodes; an answer whose
 * follow-up only speaks (a reaction started by that answer alone) is taken into the dialogue too.
 * The reaction keeps its trigger and only « Lancer le dialogue ». An exchange that also changes the
 * level (a memory, the network, a door…) is not converted: that part is Orchestrer's.
 */
export interface Conversion {
  readonly room: Room;
  readonly dialogue: Dialogue;
  /** The follow-up reactions taken into the dialogue (removed from Orchestrer). */
  readonly absorbed: readonly string[];
}

const TALK = new Set(['zia', 'wait', 'if']);
const talks = (steps: readonly Step[]): boolean => steps.every(step => TALK.has(step.do) && !(step.do === 'wait' && step.from !== undefined) && (step.do !== 'if' || (talks(step.then) && talks(step.else ?? []))));

/** Whether an exchange can become a dialogue (only words, waits and branches). */
export function convertible(reaction: Pick<Reaction, 'do'>) {
  return reaction.do.length > 0 && talks(reaction.do) && reaction.do.some(step => step.do === 'zia' || step.do === 'if');
}

export function exchangeToDialogue(room: Room, reactionId: string): Conversion | undefined {
  const reactions = room.reactions ?? [];
  const reaction = reactions.find(item => item.id === reactionId);
  if (!reaction || !convertible(reaction) || (room.dialogues ?? []).length >= DIALOGUE_LIMITS.dialogues) return undefined;
  const nodes: DialogueNode[] = [];
  const taken = new Set<string>();
  const absorbed: string[] = [];
  const name = (base: string) => { const id = freeId(base, taken); taken.add(id); return id; };
  /** The follow-up of an answer, if it only speaks and only this answer starts it. */
  const followUp = (message: string) => {
    const listeners = reactions.filter(item => item.when.some(trigger => trigger.on === 'message' && trigger.message === message));
    const [only] = listeners;
    const sent = reactions.filter(item => JSON.stringify(item.do).includes(`"send":"${message}"`));
    return listeners.length === 1 && only && only.id !== reaction.id && !absorbed.includes(only.id) && sent.length === 1 && !only.if
      && only.when.every(trigger => trigger.on === 'message' && trigger.message === message) && only.do.length > 0 && talks(only.do) ? only : undefined;
  };
  /** The nodes of `steps`, leading to `next` at their end; returns the first node's id (or `next`). */
  const chain = (steps: readonly Step[], next: string | undefined): string | undefined => {
    let cursor = next;
    for (const step of [...steps].reverse()) {
      const to = cursor ? { next: cursor } : {};
      if (step.do === 'wait') {
        const id = name('attente');
        nodes.push({ kind: 'wait', id, ...to, seconds: Math.min(DIALOGUE_LIMITS.wait, Math.max(0.1, step.seconds)), look: 'none' });
        cursor = id;
      } else if (step.do === 'if') {
        const id = name('condition');
        const then = chain(step.then, cursor);
        const otherwise = chain(step.else ?? [], cursor);
        nodes.push({ kind: 'if', id, if: step.if, ...(then ? { then: { next: then } } : {}), ...(otherwise ? { else: { next: otherwise } } : {}) });
        cursor = id;
      } else if (step.do === 'zia') {
        const who = step.who && step.who !== 'zia' ? { who: step.who } : {};
        if (step.choices) {
          const id = name('question');
          const choices = step.choices.map(choice => {
            const follow = followUp(choice.send);
            if (!follow) return { label: choice.label, send: choice.send, ...(cursor ? { next: cursor } : {}) };
            absorbed.push(follow.id);
            const first = chain(follow.do, cursor);
            return { label: choice.label, ...(first ? { next: first } : {}) };
          });
          nodes.push({ kind: 'choice', id, ...who, text: step.text ?? 'Tu réponds ?', choices });
          cursor = id;
        } else if (step.text || step.say) {
          const id = name('message');
          nodes.push({ kind: 'say', id, ...to, ...who, channel: 'notify', ...(step.text ? { text: step.text } : { say: step.say! }), ...(step.mood ? { mood: step.mood } : {}),
            ...(step.image ? { image: step.image } : {}), ...(step.direction ? { direction: step.direction } : {}) });
          cursor = id;
        }
        // Her mood and affection change as the message comes (a node just before it).
        // A message carries its mood; a question or a lone mood, and the affection, take a node just before.
        const spoken = !step.choices && (step.text || step.say);
        const mood = spoken ? undefined : step.mood;
        if (mood || step.affection) {
          const id = name('humeur');
          nodes.push({ kind: 'mood', id, ...(cursor ? { next: cursor } : {}), ...who, ...(mood ? { mood } : {}), ...(step.affection ? { affection: step.affection } : {}) });
          cursor = id;
        }
      }
    }
    return cursor;
  };
  name('depart');
  const first = chain(reaction.do, undefined);
  const id = freeId(reaction.id, (room.dialogues ?? []).map(item => item.id));
  // Laid out by the editor (no `at`): the start first.
  const dialogue: Dialogue = { id, label: reaction.label.slice(0, 40), nodes: [{ kind: 'start', id: 'depart', ...(first ? { next: first } : {}) }, ...nodes.reverse()] };
  const dialogues = [...(room.dialogues ?? []), dialogue];
  if (!dialoguesSchema.safeParse(dialogues).success) return undefined;
  const next = reactions
    .filter(item => !absorbed.includes(item.id))
    .map(item => item.id === reaction.id ? { ...item, do: [{ do: 'dialogue' as const, dialogue: id }] } : item);
  return { room: { ...room, dialogues, reactions: next }, dialogue, absorbed };
}
