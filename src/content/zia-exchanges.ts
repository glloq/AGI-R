import type { Room } from './room';
import type { Reaction, Step, Trigger } from './reactions';
import type { ZiaMood } from './zia';
import type { AiCastId } from './ai-cast';
import { uniqueId } from './terminal-nodes';

/**
 * ZIA's exchanges (lot ZA-1, docs/85): the reactions of the level in which she speaks, read as
 * conversations. No data of their own: an exchange IS a reaction of « Orchestrer » (greg's answer
 * 487, one source), and an answer of the player IS a message that starts the follow-up reaction.
 * Pure functions: the atelier ZIA commits what they return, one undo step each.
 */

type ZiaStep = Extract<Step, { do: 'zia' }>;
/** Where a step lies in a reaction: indices, and `then` / `else` / `steps` for nested lists. */
export type StepPath = readonly (number | 'then' | 'else' | 'steps')[];

export const ZIA_GROUP = 'ZIA';

/** Every step of a list, nested ones included, with its path. */
export function walkSteps(steps: readonly Step[], base: StepPath = []): { step: Step; path: StepPath }[] {
  const out: { step: Step; path: StepPath }[] = [];
  steps.forEach((step, index) => {
    const path = [...base, index];
    out.push({ step, path });
    if (step.do === 'if') {
      out.push(...walkSteps(step.then, [...path, 'then']));
      if (step.else) out.push(...walkSteps(step.else, [...path, 'else']));
    } else if (step.do === 'repeat') out.push(...walkSteps(step.steps, [...path, 'steps']));
  });
  return out;
}

const speaks = (reaction: Reaction) => walkSteps(reaction.do).some(({ step }) => step.do === 'zia' || step.do === 'zia-network');

/** The messages the player's answers send in a reaction (in order, once each). */
export function answerMessages(reaction: Reaction): string[] {
  const seen: string[] = [];
  for (const { step } of walkSteps(reaction.do)) {
    if (step.do !== 'zia') continue;
    for (const choice of step.choices ?? []) if (!seen.includes(choice.send)) seen.push(choice.send);
  }
  return seen;
}

/** The reactions started by a message. */
export const reactionsOn = (room: Pick<Room, 'reactions'>, message: string) =>
  (room.reactions ?? []).filter(reaction => reaction.when.some(trigger => trigger.on === 'message' && trigger.message === message));

export interface Exchange {
  readonly reaction: Reaction;
  /** Started by an answer of another exchange: shown under it. */
  readonly answerOf?: string | undefined;
}

/**
 * ZIA's exchanges in the level's order: every reaction in which she speaks (or in the group « ZIA »).
 * One started only by an answer of another exchange is that exchange's follow-up.
 */
/** Lot ALL-IA: who of the cast an exchange belongs to — who writes its first message (absent: ZIA). */
export function exchangeOwner(reaction: Reaction): AiCastId {
  for (const { step } of walkSteps(reaction.do)) if (step.do === 'zia') return step.who ?? 'zia';
  return 'zia';
}

/** Lot ALL-IA: `who` in a message step (nothing for ZIA, the default). */
const by = (who: AiCastId | undefined) => (who && who !== 'zia' ? { who } : {});

export function ziaExchanges(room: Pick<Room, 'reactions'>): Exchange[] {
  const reactions = room.reactions ?? [];
  const mine = reactions.filter(reaction => speaks(reaction) || reaction.group === ZIA_GROUP);
  const parentOf = new Map<string, string>();
  for (const parent of mine) {
    for (const message of answerMessages(parent)) {
      for (const child of reactionsOn(room, message)) {
        if (child.id !== parent.id && !parentOf.has(child.id) && child.when.every(trigger => trigger.on === 'message')) parentOf.set(child.id, parent.id);
      }
    }
  }
  return mine.map(reaction => ({ reaction, answerOf: parentOf.get(reaction.id) }));
}

// ---- Steps by path ---------------------------------------------------------------------------

export function stepAt(steps: readonly Step[], path: StepPath): Step | undefined {
  let list: readonly Step[] = steps;
  let step: Step | undefined;
  for (let at = 0; at < path.length; at++) {
    const part = path[at]!;
    if (typeof part === 'number') { step = list[part]; if (!step) return undefined; continue; }
    if (!step) return undefined;
    const next = part === 'steps' && step.do === 'repeat' ? step.steps : step.do === 'if' ? (part === 'then' ? step.then : part === 'else' ? step.else : undefined) : undefined;
    if (!next) return undefined;
    list = next;
  }
  return step;
}

/** The list a path's last index points into, changed by `change` (a new list; the rest kept). */
function editList(steps: readonly Step[], path: StepPath, change: (list: Step[], index: number) => Step[]): Step[] {
  const [head, ...rest] = path;
  if (typeof head !== 'number') throw new Error('Chemin d’étape invalide.');
  if (!rest.length) return change([...steps], head);
  const step = steps[head];
  const [field, ...inner] = rest;
  if (!step || typeof field !== 'string') throw new Error('Chemin d’étape invalide.');
  const copy = [...steps];
  if (field === 'steps' && step.do === 'repeat') copy[head] = { ...step, steps: editList(step.steps, inner, change) };
  else if (step.do === 'if' && field === 'then') copy[head] = { ...step, then: editList(step.then, inner, change) };
  else if (step.do === 'if' && field === 'else') copy[head] = { ...step, else: editList(step.else ?? [], inner, change) };
  else throw new Error('Chemin d’étape invalide.');
  return copy;
}

export const replaceStep = (steps: readonly Step[], path: StepPath, step: Step) => editList(steps, path, (list, index) => { list[index] = step; return list; });
export const insertStep = (steps: readonly Step[], path: StepPath, step: Step) => editList(steps, path, (list, index) => { list.splice(index, 0, step); return list; });
export const removeStep = (steps: readonly Step[], path: StepPath) => editList(steps, path, (list, index) => { list.splice(index, 1); return list; });
/** One place up (-1) or down (+1) in its list. */
export const moveStep = (steps: readonly Step[], path: StepPath, by: -1 | 1) => editList(steps, path, (list, index) => {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const [item] = list.splice(index, 1);
  list.splice(to, 0, item!);
  return list;
});

// ---- Room edits ----------------------------------------------------------------------------------

const ids = (room: Pick<Room, 'reactions' | 'entities'>) => [...(room.reactions ?? []).map(reaction => reaction.id), ...room.entities.map(entity => entity.id)];

export function withReaction<R extends Pick<Room, 'reactions'>>(room: R, reaction: Reaction): R {
  const list = room.reactions ?? [];
  const at = list.findIndex(item => item.id === reaction.id);
  return { ...room, reactions: at < 0 ? [...list, reaction] : list.map((item, index) => (index === at ? reaction : item)) };
}

/** A new exchange: ZIA says one line when `when` happens (once, by default). */
export function newExchange<R extends Pick<Room, 'reactions' | 'entities'>>(room: R, label: string, when: Trigger, text = 'Bonjour, R-01.', mood?: ZiaMood, who?: AiCastId): { room: R; id: string } {
  const id = uniqueId(`${who && who !== 'zia' ? who : 'zia'}-${label}`, ids(room));
  const step: ZiaStep = { do: 'zia', text, ...(mood ? { mood } : {}), ...by(who) };
  return { room: withReaction(room, { id, label, group: ZIA_GROUP, when: [when], do: [step], rerun: 'ignore', once: true }), id };
}

/**
 * ZIA asks a question at `path` (the step there and after move down): her words and one button per
 * answer, each answer a message that starts a new follow-up exchange where she replies.
 */
export function addQuestion<R extends Pick<Room, 'reactions' | 'entities'>>(room: R, exchange: string, path: StepPath, question: string, answers: readonly { label: string; reply: string; mood?: ZiaMood; affection?: number }[], who?: AiCastId): R {
  const parent = room.reactions?.find(item => item.id === exchange);
  if (!parent) throw new Error('Échange introuvable.');
  let next: R = room;
  const choices: { label: string; send: string }[] = [];
  for (const answer of answers) {
    const taken = [...ids(next), ...(next.reactions ?? []).flatMap(answerMessages)];
    const message = uniqueId(`${exchange}-${answer.label}`, taken);
    choices.push({ label: answer.label, send: message });
    next = withReaction(next, {
      id: message, label: `${parent.label} : ${answer.label}`, group: parent.group ?? ZIA_GROUP,
      when: [{ on: 'message', message }], do: [{ do: 'zia', text: answer.reply, ...(answer.mood ? { mood: answer.mood } : {}), ...(answer.affection ? { affection: answer.affection } : {}), ...by(who) }], rerun: 'ignore',
    });
  }
  const ask: ZiaStep = { do: 'zia', text: question, choices, ...by(who) };
  const current = next.reactions!.find(item => item.id === exchange)!;
  return withReaction(next, { ...current, do: insertStep(current.do, path, ask) });
}

/** An answer button added to ZIA's question at `path`, with its follow-up exchange. */
export function addAnswer<R extends Pick<Room, 'reactions' | 'entities'>>(room: R, exchange: string, path: StepPath, label: string, reply: string): R {
  const parent = room.reactions?.find(item => item.id === exchange);
  const step = parent && stepAt(parent.do, path);
  if (!parent || step?.do !== 'zia') throw new Error('Question introuvable.');
  if ((step.choices?.length ?? 0) >= 4) throw new Error('Quatre réponses au plus.');
  const message = uniqueId(`${exchange}-${label}`, [...ids(room), ...(room.reactions ?? []).flatMap(answerMessages)]);
  const withChild = withReaction(room, {
    id: message, label: `${parent.label} : ${label}`, group: parent.group ?? ZIA_GROUP,
    when: [{ on: 'message', message }], do: [{ do: 'zia', text: reply, ...by(step.who) }], rerun: 'ignore',
  });
  return withReaction(withChild, { ...parent, do: replaceStep(parent.do, path, { ...step, choices: [...(step.choices ?? []), { label, send: message }] }) });
}

/** An exchange removed, with the follow-ups only its answers start (they would be orphans). */
export function removeExchange<R extends Pick<Room, 'reactions'>>(room: R, exchange: string): R {
  const all = ziaExchanges(room);
  const gone = new Set([exchange]);
  for (let grew = true; grew;) {
    grew = false;
    for (const item of all) if (item.answerOf && gone.has(item.answerOf) && !gone.has(item.reaction.id)) { gone.add(item.reaction.id); grew = true; }
  }
  return { ...room, reactions: (room.reactions ?? []).filter(reaction => !gone.has(reaction.id)) };
}

/** The triggers offered first by the atelier ZIA (the rest stays in « Orchestrer »). */
export type SimpleTrigger = 'level-starts' | 'activated' | 'turns-on' | 'message' | 'every' | 'objectives-done';
export const SIMPLE_TRIGGER_WORDS: Readonly<Record<SimpleTrigger, string>> = {
  'level-starts': 'le niveau commence',
  activated: 'le joueur actionne un objet',
  'turns-on': 'un objet s’active',
  message: 'un message est envoyé',
  every: 'à intervalle régulier',
  'objectives-done': 'tous les objectifs sont atteints',
};
