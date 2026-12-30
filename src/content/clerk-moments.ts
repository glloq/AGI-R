import { layParts, newClip, addClip, type PartKeys } from './animation/edit';
import { askedMode, inMode, isLeftOut, modesOf, outside } from './character-modes';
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

/** A mode of the character (docs/238 § 4): what it does at a moment then, in place of what it does in the others. */
export interface MomentMode { readonly memory: string; readonly name: string }

/** A moment as a trigger: an event of its kind, or a shot that reaches it (`shot`, `shot-hit`, `shot-parried`, docs/238 § 7). */
const triggerOf = (puppet: MomentActor, entity: string, event: string) => (event === 'shot' ? { on: 'shot', entity } : event.startsWith('shot-') ? { on: 'shot', entity, how: event.slice(5) } : { on: puppet.id, entity, event }) as Reaction['when'][number];

/** The reaction the sheet writes for a moment: this event alone, one gesture, or one animation (with the voice of a gesture). */
const momentReaction = (room: Pick<Room, 'reactions'>, entity: string, event: string, puppet: MomentActor, mode?: MomentMode): Reaction | undefined => room.reactions?.find(({ when, if: only, do: steps }) => {
  const [first] = when, [step, second] = steps;
  const asked = !only || (mode ? askedMode(only, mode.memory) === mode.name : isLeftOut(only));
  if (when.length !== 1 || !asked || (mode && !only)) return false;
  const asks = triggerOf(puppet, entity, event) as unknown as Record<string, unknown>, has = first as unknown as Record<string, unknown>;
  if (Object.keys(has).length !== Object.keys(asks).length || Object.keys(asks).some(key => has[key] !== asks[key])) return false;
  if (steps.length === 2) return puppet.voiced && step!.do === 'play' && stepGesture(puppet, entity, second!) !== undefined;
  return steps.length === 1 && (step!.do === 'play' || stepGesture(puppet, entity, step!) !== undefined);
});

export function momentChoice(room: Pick<Room, 'reactions'>, entity: string, event: string, puppet: MomentActor = PUPPETS.clerk, mode?: MomentMode): MomentChoice | undefined {
  const step = momentReaction(room, entity, event, puppet, mode)?.do[0];
  if (!step) return undefined;
  return step.do === 'play' ? `c:${step.clip}` : `g:${stepGesture(puppet, entity, step)!}`;
}

export function setMoment(room: Room, entity: string, event: string, choice: MomentChoice | undefined, puppet: MomentActor = PUPPETS.clerk, mode?: MomentMode): Room {
  const written = writeMoment(room, entity, event, choice, puppet, mode);
  const modes = modesOf(room, room.entities.find(item => item.id === entity));
  const common = modes && momentReaction(written, entity, event, puppet);
  if (!common) return written;
  // The choice of a mode takes the place of the common one, which says so itself.
  const own = modes.names.filter(name => momentReaction(written, entity, event, puppet, { memory: modes.memory, name }));
  return { ...written, reactions: written.reactions!.map(reaction => (reaction === common ? outside(reaction, modes.memory, own) : reaction)) };
}

function writeMoment(room: Room, entity: string, event: string, choice: MomentChoice | undefined, puppet: MomentActor, mode: MomentMode | undefined): Room {
  const old = momentReaction(room, entity, event, puppet, mode);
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
  const label = `${puppet.name}${mode ? ` (${mode.name})` : ''} : ${what}`.slice(0, 80);
  if (old) return { ...room, reactions: others.map(reaction => (reaction === old ? { ...old, label, do: steps } : reaction)) };
  return { ...room, reactions: [...others, { id: freshId(`${entity}-${event}`, roomIds(room)), label, when: [triggerOf(puppet, entity, event)], ...(mode ? { if: inMode(mode.memory, mode.name) } : {}), do: steps, rerun: 'restart' }] };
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
