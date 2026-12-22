import type { AiCastId } from './ai-cast';
import { DIALOGUE_LIMITS, type Dialogue } from './dialogues';
import { newDialogue, withDialogue } from './dialogue-edit';
import type { Reaction } from './reactions';
import { freshId, reactionShortcuts, roomIds } from './reaction-words';
import type { Entity, Room } from './room';

/**
 * LIENS-2 (docs/140): the object chosen in « Construire », seen from the AIs' page — the dialogues
 * it launches, and a new one launched by it, with its reaction of « Orchestrer », in one step.
 */
export function dialoguesFrom(room: Pick<Room, 'dialogues' | 'reactions'>, entity: string): Dialogue[] {
  const launched = new Set((room.reactions ?? [])
    .filter(reaction => reaction.when.some(trigger => 'entity' in trigger && trigger.entity === entity))
    .flatMap(reaction => reaction.do.flatMap(step => step.do === 'dialogue' ? [step.dialogue] : [])));
  return (room.dialogues ?? []).filter(dialogue => launched.has(dialogue.id));
}

/** « Quand « Bouton » est actionné »: what a dialogue may wait for, if the object can start one. */
export const dialogueCue = (room: Room, entity: Entity) => reactionShortcuts(room, entity).starts;

/** The room with a new dialogue of `who` and the reaction by which `entity` launches it. */
export function withDialogueFrom(room: Room, entity: Entity, who: AiCastId): { room: Room; dialogue: Dialogue; reaction: Reaction } | undefined {
  const cue = dialogueCue(room, entity);
  if (!cue || (room.dialogues ?? []).length >= DIALOGUE_LIMITS.dialogues) return undefined;
  const dialogue = newDialogue(room, `Dialogue ${entity.label}`.slice(0, 40).trim(), who);
  const next = withDialogue(room, dialogue);
  if (!next) return undefined;
  const reaction: Reaction = { id: freshId(`lancer-${dialogue.id}`, roomIds(room)), label: `Lancer ${dialogue.label}`, when: [cue.make()], do: [{ do: 'dialogue', dialogue: dialogue.id }], rerun: 'ignore' };
  return { room: { ...next, reactions: [...room.reactions ?? [], reaction] }, dialogue, reaction };
}
