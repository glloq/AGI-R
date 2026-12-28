import type { AiCastId } from './ai-cast';
import { DIALOGUE_LIMITS, type Dialogue } from './dialogues';
import { freeId, newDialogue, nodeOuts, sendOut, withDialogue } from './dialogue-edit';
import { triggerObjects, type Reaction, type Step, type Trigger } from './reactions';
import { freshId, objectActions, objectTriggers, reactionObjects, reactionShortcuts, roomIds, startsReactions } from './reaction-words';
import type { Entity, Room } from './room';

/**
 * LIENS-2 (docs/140): the object chosen in « Construire », seen from the AIs' page — the dialogues
 * it launches, and a new one launched by it, with its reaction of « Orchestrer », in one step.
 */
export function dialoguesFrom(room: Pick<Room, 'dialogues' | 'reactions'>, entity: string): Dialogue[] {
  const launched = new Set((room.reactions ?? [])
    .filter(reaction => reaction.when.some(trigger => triggerObjects(trigger).includes(entity)))
    .flatMap(reaction => reaction.do.flatMap(step => step.do === 'dialogue' ? [step.dialogue] : [])));
  return (room.dialogues ?? []).filter(dialogue => launched.has(dialogue.id));
}

/** « Quand « Bouton » est actionné »: what a dialogue may wait for, if the object can start one. */
export const dialogueCue = (room: Room, entity: Entity) => reactionShortcuts(room, entity).starts;

/**
 * LIENS-30 (docs/140): what may launch a dialogue, chosen on the AIs' page — the level's start, then
 * each object of the level that says something, with the words « Orchestrer » uses.
 */
export const launchCues = (room: Room): { label: string; cues: { value: string; label: string; make(): Trigger }[] }[] => [
  { label: 'Le niveau', cues: [{ value: 'level-starts', label: 'le niveau commence', make: () => ({ on: 'level-starts' }) }] },
  ...reactionObjects(room).filter(startsReactions).map(entity => ({
    label: entity.label, cues: objectTriggers(entity, room).map(cue => ({ ...cue, value: `${entity.id}/${cue.value}` })),
  })).filter(group => group.cues.length > 0),
];

/** The room where `cue` launches the dialogue: one more reaction of « Orchestrer », in one step. */
export function withLaunch(room: Room, dialogueId: string, cue: string): { room: Room; reaction: Reaction } | undefined {
  const dialogue = room.dialogues?.find(item => item.id === dialogueId);
  const chosen = launchCues(room).flatMap(group => group.cues).find(item => item.value === cue);
  if (!dialogue || !chosen) return undefined;
  const reaction: Reaction = { id: freshId(`lancer-${dialogue.id}`, roomIds(room)), label: `Dialogue : ${dialogue.label}`, when: [chosen.make()], do: [{ do: 'dialogue', dialogue: dialogue.id }], rerun: 'ignore' };
  return { room: { ...room, reactions: [...room.reactions ?? [], reaction] }, reaction };
}

/** The room with a new dialogue of `who` and the reaction by which `entity` launches it. */
export function withDialogueFrom(room: Room, entity: Entity, who: AiCastId): { room: Room; dialogue: Dialogue; reaction: Reaction } | undefined {
  const cue = dialogueCue(room, entity);
  if (!cue || (room.dialogues ?? []).length >= DIALOGUE_LIMITS.dialogues) return undefined;
  const dialogue = newDialogue(room, entity.label.slice(0, 40).trim(), who);
  const next = withDialogue(room, dialogue);
  if (!next) return undefined;
  const reaction: Reaction = { id: freshId(`lancer-${dialogue.id}`, roomIds(room)), label: `Dialogue : ${dialogue.label}`, when: [cue.make()], do: [{ do: 'dialogue', dialogue: dialogue.id }], rerun: 'ignore' };
  return { room: { ...next, reactions: [...room.reactions ?? [], reaction] }, dialogue, reaction };
}

/** LIENS-9: what an answer may do to the level, by object: the first two verbs (« Ouvrir », « Fermer »). */
export const answerActions = (room: Room): { entity: Entity; actions: { value: string; label: string; make(): Step }[] }[] =>
  reactionObjects(room).flatMap(entity => {
    const actions = objectActions(room, entity).filter(action => action.value.startsWith('on:') || action.value.startsWith('off:')).slice(0, 2);
    return actions.length ? [{ entity, actions: actions.map(action => ({ ...action, value: `${entity.id}/${action.value}` })) }] : [];
  });

/** The objects an answer could command, if a wire did not already (an input takes one command). */
export const wiredTargets = (room: Room): Entity[] => {
  const free = new Set(answerActions(room).map(item => item.entity.id));
  const unwired = { ...room, links: [] };
  const wired = new Set((room.links ?? []).map(link => link.to));
  return answerActions(unwired).map(item => item.entity).filter(entity => !free.has(entity.id) && wired.has(entity.id));
};

/**
 * The room where an output of a dialogue acts on the level: the message it sends (kept when it has
 * one) and the reaction of « Orchestrer » that hears it, in one step.
 */
export function withAnswerAction(room: Room, dialogueId: string, nodeId: string, key: string, action: string): { room: Room; reaction: Reaction } | undefined {
  const dialogue = room.dialogues?.find(item => item.id === dialogueId);
  const node = dialogue?.nodes.find(item => item.id === nodeId);
  const out = node && (node.kind === 'end' ? { key: 'next', label: 'fin', send: node.send } : nodeOuts(node).find(item => item.key === key));
  const step = answerActions(room).flatMap(item => item.actions).find(item => item.value === action);
  if (!dialogue || !out || !step) return undefined;
  const taken = new Set([
    ...(room.reactions ?? []).flatMap(reaction => reaction.when.flatMap(trigger => (trigger.on === 'message' ? [trigger.message] : []))),
    ...(room.dialogues ?? []).flatMap(item => item.nodes.flatMap(one => (one.kind === 'end' ? [one.send ?? ''] : nodeOuts(one).map(exit => exit.send ?? '')))),
  ]);
  const message = out.send ?? freeId(`${dialogue.id.slice(0, 20)}-${out.label}`, taken);
  const next = out.send ? room : withDialogue(room, sendOut(dialogue, nodeId, key, message));
  if (!next) return undefined;
  const reaction: Reaction = {
    id: freshId(`reponse-${message}`, roomIds(room)), label: `${dialogue.label} : ${out.label}`.slice(0, 80),
    when: [{ on: 'message', message }], do: [step.make()], rerun: 'ignore',
  };
  return { room: { ...next, reactions: [...room.reactions ?? [], reaction] }, reaction };
}
