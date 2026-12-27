import { layParts, newClip, addClip, type PartKeys } from './animation/edit';
import { clerkEvents, type ClerkEvent } from './clerk';
import { CLERK_GESTURES, type ClerkGesture } from './clerk-gestures';
import { freshId, roomIds } from './reaction-words';
import type { Reaction } from './reactions';
import type { Entity, Room } from './room';

/*
 * « Gestes » of a counter as its sheet edits them (lot CLERK-2, docs/197 § 7): what CLERK does at each
 * moment. Each choice is an ordinary reaction of the level, seen and changed in « Orchestrer ».
 */

/** What it does by itself at that moment: what « Modifier dans Animer » starts from. */
export const momentGesture: Readonly<Record<ClerkEvent, ClerkGesture>> = { arrives: 'wave', checks: 'check', stamps: 'stamp', denied: 'refuse', pestered: 'patience', leaves: 'type', passed: 'type' };
export const clerkMoments = clerkEvents;

/** A gesture (`g:wave`) or an animation of the level (`c:clip-id`); undefined: its own way. */
export type MomentChoice = `g:${ClerkGesture}` | `c:${string}`;

/** The reaction the sheet writes for a moment: this event alone, one gesture or one animation. */
const momentReaction = (room: Pick<Room, 'reactions'>, clerk: string, event: ClerkEvent): Reaction | undefined => room.reactions?.find(({ when, if: only, do: steps }) => {
  const [first] = when, [step] = steps;
  return when.length === 1 && steps.length === 1 && !only && first!.on === 'clerk' && first!.entity === clerk && first!.event === event
    && ((step!.do === 'clerk' && step!.entity === clerk && step!.gesture !== undefined) || step!.do === 'play');
});

export function momentChoice(room: Pick<Room, 'reactions'>, clerk: string, event: ClerkEvent): MomentChoice | undefined {
  const step = momentReaction(room, clerk, event)?.do[0];
  return step?.do === 'clerk' && step.gesture ? `g:${step.gesture}` : step?.do === 'play' ? `c:${step.clip}` : undefined;
}

export function setMoment(room: Room, clerk: string, event: ClerkEvent, choice: MomentChoice | undefined): Room {
  const old = momentReaction(room, clerk, event);
  const others = room.reactions ?? [];
  if (!choice) {
    const next = { ...room, reactions: others.filter(reaction => reaction !== old) };
    if (!next.reactions.length) delete (next as Partial<Room>).reactions;
    return next;
  }
  const name = choice.slice(2);
  const step: Reaction['do'][number] = choice.startsWith('g:') ? { do: 'clerk', entity: clerk, gesture: name as ClerkGesture } : { do: 'play', clip: name };
  const what = choice.startsWith('g:') ? CLERK_GESTURES[name as ClerkGesture].label : room.animations?.clips.find(clip => clip.id === name)?.label ?? name;
  const label = `CLERK : ${what}`.slice(0, 80);
  if (old) return { ...room, reactions: others.map(reaction => (reaction === old ? { ...old, label, do: [step] } : reaction)) };
  return { ...room, reactions: [...others, { id: freshId(`${clerk}-${event}`, roomIds(room)), label, when: [{ on: 'clerk', entity: clerk, event }], do: [step], rerun: 'restart' }] };
}

/** An animation of the level made of the keys of a gesture, ready to change; CLERK goes back to its work at its end. */
export const gestureClip = (room: Room, clerk: Pick<Entity, 'id' | 'label'>, gesture: ClerkGesture, keys: readonly PartKeys[]) => readyClip(room, clerk, CLERK_GESTURES[gesture], 'CLERK', keys);
/** The same for any object with ready-made gestures; `who` ends the name of the animation. */
export function readyClip(room: Room, clerk: Pick<Entity, 'id' | 'label'>, gesture: { readonly label: string; readonly seconds: number; readonly loop?: true }, who: string, keys: readonly PartKeys[]): { room: Room; clip: string } | undefined {
  const { label, seconds, loop: loops } = gesture;
  const made = newClip(room.animations, `${label} (${who})`, { duration: seconds, end: 'reset', ...(loops ? { loop: 'loop' as const } : {}) });
  const laid = layParts(made, clerk.id, keys, seconds, 0, clerk.label);
  return laid && { room: { ...room, animations: addClip(room.animations, laid) }, clip: laid.id };
}

/** The animations of the level that move this counter. */
export const clerkClips = (room: Pick<Room, 'animations'>, clerk: string) =>
  (room.animations?.clips ?? []).filter(clip => clip.tracks.some(track => track.type === 'keys' && track.property === 'model.part' && track.targets.includes(clerk)));
