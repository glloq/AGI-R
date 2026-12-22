import type { Reaction } from '../reactions';
import { freshId, reactionObjects, reactionShortcuts, roomIds } from '../reaction-words';
import type { Entity, Room } from '../room';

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
