import type { Reaction } from '../reactions';
import { freshId, reactionObjects, reactionShortcuts, roomIds } from '../reaction-words';
import type { Entity, Room } from '../room';
import { clipStarters, type ClipStarter } from './clip-starters';
import { clipReferences, clipUsers } from './edit';

/**
 * LIENS-8 (docs/140): an animation launched by an object, from « Animer » itself. One step writes
 * the reaction of « Orchestrer » and stops the animation from starting with the level.
 */
export const clipCues = (room: Room): { entity: Entity; label: string }[] =>
  reactionObjects(room).flatMap(entity => {
    const cue = reactionShortcuts(room, entity).starts;
    return cue ? [{ entity, label: `« ${entity.label} » ${cue.label}` }] : [];
  });

export function withClipCue(room: Room, clipId: string, entityId: string): { room: Room; reaction: Reaction } | undefined {
  const clip = room.animations?.clips.find(item => item.id === clipId);
  const entity = room.entities.find(item => item.id === entityId);
  const cue = entity && reactionShortcuts(room, entity).starts;
  if (!clip || !cue || !room.animations) return undefined;
  const reaction: Reaction = {
    id: freshId(`lancer-${clip.id}`, roomIds(room)), label: `Lancer ${clip.label}`.slice(0, 80),
    when: [cue.make()], do: [{ do: 'play', clip: clip.id }], rerun: 'ignore',
  };
  const animations = { ...room.animations, clips: room.animations.clips.map(item => (item.id === clipId ? { ...item, autoplay: false } : item)) };
  return { room: { ...room, animations, reactions: [...room.reactions ?? [], reaction] }, reaction };
}

/** What starts an animation, as the sentence of « Animer » says it (docs/248): the level, one object by the plain reaction above, something richer written elsewhere, or nothing yet. */
export type ClipStart =
  | { readonly kind: 'level' }
  | { readonly kind: 'object'; readonly entity: string; readonly reaction: string }
  | { readonly kind: 'other'; readonly text: string; readonly starter?: ClipStarter }
  | { readonly kind: 'none' };

const PLAIN: ReadonlySet<string> = new Set(['id', 'label', 'when', 'do', 'rerun']);
/** The object whose first cue launches this animation and nothing else, when the reaction is only that. */
function plainCue(room: Room, reaction: Reaction, clipId: string): string | undefined {
  const { when: [trigger, more], do: [step, then] } = reaction;
  if (!trigger || more || !step || then || step.do !== 'play' || step.clip !== clipId || Object.keys(step).length > 2 || Object.keys(reaction).some(key => !PLAIN.has(key))) return undefined;
  const entity = 'entity' in trigger ? room.entities.find(item => item.id === trigger.entity) : undefined;
  const cue = entity && reactionShortcuts(room, entity).starts;
  return entity && cue && JSON.stringify(cue.make()) === JSON.stringify(trigger) ? entity.id : undefined;
}
const started = (starter: ClipStarter) => {
  switch (starter.kind) {
    case 'reaction': return `la réaction « ${starter.label} » la lance${starter.off ? ' (désactivée)' : ''}`;
    case 'terminal': return `le programme « ${starter.label} » du terminal la lance`;
    case 'route': return `« ${starter.label} » suit son trajet`;
    case 'own': return `« ${starter.label} » fait ce mouvement (Personnages)`;
  }
};
export function clipStart(room: Room, clipId: string): ClipStart {
  if (room.animations?.clips.find(clip => clip.id === clipId)?.autoplay) return { kind: 'level' };
  for (const reaction of room.reactions ?? []) {
    const entity = plainCue(room, reaction, clipId);
    if (entity) return { kind: 'object', entity, reaction: reaction.id };
  }
  const [starter] = clipStarters(room).get(clipId) ?? [];
  if (starter) return { kind: 'other', text: started(starter), starter };
  if (clipUsers(room, clipId).some(entity => entity.mechanism?.type === 'animation')) return { kind: 'other', text: 'un signal du câblage la commande' };
  if (room.animations && clipReferences(room.animations, clipId).length) return { kind: 'other', text: 'une autre animation la lance' };
  return { kind: 'none' };
}

/** The level with this animation started another way: the plain reaction it had is replaced, anything richer stays. */
export function withClipStart(room: Room, clipId: string, start: 'level' | 'none' | { readonly entity: string }): Room | undefined {
  if (!room.animations?.clips.some(clip => clip.id === clipId)) return undefined;
  const kept = (room.reactions ?? []).filter(reaction => plainCue(room, reaction, clipId) === undefined);
  const next: Room = { ...room, animations: { ...room.animations, clips: room.animations.clips.map(clip => (clip.id === clipId ? { ...clip, autoplay: start === 'level' } : clip)) } };
  if (kept.length) next.reactions = kept; else delete next.reactions;
  return typeof start === 'string' ? next : withClipCue(next, clipId, start.entity)?.room;
}
