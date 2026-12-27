import { COMPANION_GESTURES, type CompanionEvent, type CompanionGesture } from './companion';
import { freshId, roomIds } from './reaction-words';
import { walkSteps, type Reaction } from './reactions';
import type { Room } from './room';

/*
 * « Gestes » of a quadruped as its sheet edits them (lot CHIEN-1, docs/201): what it does at each
 * moment. Each choice is an ordinary reaction of the level, seen and changed in « Orchestrer ».
 */

/** A gesture (`g:sit`) or an animation of the level (`c:clip-id`); undefined: nothing of its own. */
export type CompanionChoice = `g:${CompanionGesture}` | `c:${string}`;

const reactionOf = (room: Pick<Room, 'reactions'>, id: string, event: CompanionEvent): Reaction | undefined => room.reactions?.find(({ when, if: only, do: steps }) => {
  const [first] = when, [step] = steps;
  return when.length === 1 && steps.length === 1 && !only && first!.on === 'companion' && first!.entity === id && first!.event === event
    && ((step!.do === 'companion' && step!.entity === id) || step!.do === 'play');
});

export function companionChoice(room: Pick<Room, 'reactions'>, id: string, event: CompanionEvent): CompanionChoice | undefined {
  const step = reactionOf(room, id, event)?.do[0];
  return step?.do === 'companion' ? `g:${step.gesture}` : step?.do === 'play' ? `c:${step.clip}` : undefined;
}

export function setCompanionMoment(room: Room, id: string, event: CompanionEvent, choice: CompanionChoice | undefined): Room {
  const old = reactionOf(room, id, event), others = room.reactions ?? [];
  if (!choice) {
    const next = { ...room, reactions: others.filter(reaction => reaction !== old) };
    if (!next.reactions.length) delete (next as Partial<Room>).reactions;
    return next;
  }
  const name = choice.slice(2);
  const step: Reaction['do'][number] = choice.startsWith('g:') ? { do: 'companion', entity: id, gesture: name as CompanionGesture } : { do: 'play', clip: name };
  const what = choice.startsWith('g:') ? COMPANION_GESTURES[name as CompanionGesture].label : room.animations?.clips.find(clip => clip.id === name)?.label ?? name;
  const label = `${room.entities.find(entity => entity.id === id)?.label ?? 'Robot chien'} : ${what}`.slice(0, 80);
  if (old) return { ...room, reactions: others.map(reaction => (reaction === old ? { ...old, label, do: [step] } : reaction)) };
  return { ...room, reactions: [...others, { id: freshId(`${id}-${event}`, roomIds(room)), label, when: [{ on: 'companion', entity: id, event }], do: [step], rerun: 'restart' }] };
}

/** Whether a reaction waits for this quadruped or asks it a gesture: it must go on minding R-01. */
export const companionUsed = (room: Pick<Room, 'reactions'>, id: string) => (room.reactions ?? []).some(reaction => reaction.when.some(trigger => trigger.on === 'companion' && trigger.entity === id)
  || [...walkSteps(reaction.do)].some(({ step }) => step.do === 'companion' && step.entity === id));
