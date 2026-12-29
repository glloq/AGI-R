import { layParts, newClip, addClip, type PartKeys } from './animation/edit';
import { gestureStep, PUPPETS, stepGesture, type Puppet } from './puppets';
import { freshId, roomIds } from './reaction-words';
import type { Reaction, Step } from './reactions';
import type { Entity, Room } from './room';

/*
 * « Gestes » of a counter as its sheet edits them (lot CLERK-2, docs/197 § 7), and of a Z-PET
 * (docs/199): what the character does at each moment. Each choice is an ordinary reaction of the
 * level, seen and changed in « Orchestrer ».
 */

/** A gesture (`g:wave`) or an animation of the level (`c:clip-id`); undefined: its own way. */
export type MomentChoice = `g:${string}` | `c:${string}`;

/** Who has moments: a character of the kit, or a slime or a robot that carries, without ready-made gestures. */
export type MomentActor = Pick<Puppet, 'name' | 'gestures' | 'moments' | 'voiced'> & { readonly id: Puppet['id'] | 'slime' | 'courier' };

/** The reaction the sheet writes for a moment: this event alone, one gesture, or one animation (with the voice of a gesture). */
const momentReaction = (room: Pick<Room, 'reactions'>, entity: string, event: string, puppet: MomentActor): Reaction | undefined => room.reactions?.find(({ when, if: only, do: steps }) => {
  const [first] = when, [step, second] = steps;
  if (when.length !== 1 || only || first!.on !== puppet.id || !('entity' in first!) || first.entity !== entity || !('event' in first) || first.event !== event) return false;
  if (steps.length === 2) return puppet.voiced && step!.do === 'play' && stepGesture(puppet, entity, second!) !== undefined;
  return steps.length === 1 && (step!.do === 'play' || stepGesture(puppet, entity, step!) !== undefined);
});

export function momentChoice(room: Pick<Room, 'reactions'>, entity: string, event: string, puppet: MomentActor = PUPPETS.clerk): MomentChoice | undefined {
  const step = momentReaction(room, entity, event, puppet)?.do[0];
  if (!step) return undefined;
  return step.do === 'play' ? `c:${step.clip}` : `g:${stepGesture(puppet, entity, step)!}`;
}

export function setMoment(room: Room, entity: string, event: string, choice: MomentChoice | undefined, puppet: MomentActor = PUPPETS.clerk): Room {
  const old = momentReaction(room, entity, event, puppet);
  const others = room.reactions ?? [];
  if (!choice) {
    const next = { ...room, reactions: others.filter(reaction => reaction !== old) };
    if (!next.reactions.length) delete (next as Partial<Room>).reactions;
    return next;
  }
  const name = choice.slice(2), gesture = choice.startsWith('g:');
  const steps: Step[] = [gesture ? gestureStep(puppet, entity, name) : { do: 'play', clip: name }];
  if (!gesture && puppet.voiced) {
    // The animation has the moves, the gesture it comes from keeps the voice.
    const before = old?.do.map(step => stepGesture(puppet, entity, step)).find(Boolean) ?? puppet.moments.find(moment => moment.event === event)?.gesture;
    if (before) steps.push(gestureStep(puppet, entity, before));
  }
  const what = gesture ? puppet.gestures[name]!.label : room.animations?.clips.find(clip => clip.id === name)?.label ?? name;
  const label = `${puppet.name} : ${what}`.slice(0, 80);
  if (old) return { ...room, reactions: others.map(reaction => (reaction === old ? { ...old, label, do: steps } : reaction)) };
  return { ...room, reactions: [...others, { id: freshId(`${entity}-${event}`, roomIds(room)), label, when: [{ on: puppet.id, entity, event } as Reaction['when'][number]], do: steps, rerun: 'restart' }] };
}

/** An animation of the level made of the keys of a gesture, ready to change; the character goes back to what it did at its end. */
export function gestureClip(room: Room, entity: Pick<Entity, 'id' | 'label'>, gesture: string, keys: readonly PartKeys[], puppet: Puppet = PUPPETS.clerk): { room: Room; clip: string } | undefined {
  const { label, seconds, loop } = puppet.gestures[gesture]!;
  const made = newClip(room.animations, `${label} (${puppet.name})`, { duration: seconds, end: 'reset', ...(loop ? { loop: 'loop' as const } : {}) });
  const laid = layParts(made, entity.id, keys, seconds, 0, entity.label);
  return laid && { room: { ...room, animations: addClip(room.animations, laid) }, clip: laid.id };
}

/** The animations of the level that move this character. */
export const puppetClips = (room: Pick<Room, 'animations'>, entity: string) =>
  (room.animations?.clips ?? []).filter(clip => clip.tracks.some(track => track.type === 'keys' && track.property === 'model.part' && track.targets.includes(entity)));
