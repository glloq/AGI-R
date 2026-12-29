import { clipUsers, removeClip } from './animation/edit';
import { ownClips } from './characters';
import { askedMode, inMode, modePlay, modesOf, setModePlay } from './character-modes';
import { freshId, objectTriggers, reactionObjects, roomIds } from './reaction-words';
import { walkSteps, type Reaction, type Trigger } from './reactions';
import { routeStep, setRouteStep, type RouteStep } from './route-steps';
import type { Entity, Room } from './room';

/*
 * « Autres déclenchements » of a character (docs/238 § 3): one of its animations, at one instant of the level, in
 * every mode or in one. Each is an ordinary reaction, seen and changed in « Orchestrer »; what the character itself
 * meets (its gestures, its events) has its own lines (`clerk-moments.ts`).
 */
export interface Play { readonly clip: string; readonly when: Trigger; readonly mode?: string | undefined }
export interface WrittenPlay extends Play { readonly reaction: Reaction }

/** What its own lines already offer. */
const ownMoment = (when: Trigger, entity: string) => 'event' in when && 'entity' in when && when.entity === entity;
export const playTriggers = (entity: Entity, room: Room) => objectTriggers(entity, room).filter(choice => !ownMoment(choice.make(), entity.id));

export function playsOf(room: Room, entity: Entity): WrittenPlay[] {
  const own = new Set(ownClips(room, entity.id).map(({ id }) => id)), memory = modesOf(room, entity)?.memory;
  return (room.reactions ?? []).flatMap(reaction => {
    const [when, other] = reaction.when, [step, more] = reaction.do;
    const mode = memory === undefined ? undefined : askedMode(reaction.if, memory);
    if (!when || other || more || step?.do !== 'play' || !own.has(step.clip) || (reaction.if && mode === undefined)) return [];
    // What it plays on coming to a mode is said by the mode.
    if (ownMoment(when, entity.id) || (when.on === 'memory-step' && when.memory === memory)) return [];
    return [{ reaction, clip: step.clip, when, mode }];
  });
}

/** Writes one, in place of `old` when it is one; `undefined` takes it away. */
export function setPlay(room: Room, id: string, play: Play | undefined, old?: string): Room {
  const entity = room.entities.find(item => item.id === id), all = room.reactions ?? [];
  if (!entity) return room;
  if (!play) {
    const { reactions: _reactions, ...rest } = room, kept = all.filter(item => item.id !== old);
    void _reactions;
    return kept.length ? { ...rest, reactions: kept } : rest;
  }
  const memory = modesOf(room, entity)?.memory;
  const what = room.animations?.clips.find(clip => clip.id === play.clip)?.label ?? play.clip;
  const label = (what.startsWith(entity.label.split(' (')[0]!) ? what : `${entity.label} : ${what}`).slice(0, 80);
  const { if: _if, ...before }: Partial<Reaction> = all.find(item => item.id === old) ?? {};
  void _if;
  const written: Reaction = { rerun: 'restart', ...before, id: old ?? freshId(`${id}-joue`, roomIds(room)), label, when: [play.when], do: [{ do: 'play', clip: play.clip }], ...(play.mode !== undefined && memory ? { if: inMode(memory, play.mode) } : {}) };
  return { ...room, reactions: old === undefined ? [...all, written] : all.map(item => (item.id === old ? written : item)) };
}

/** The first one offered: an animation that nothing plays yet, at the first handling of what is there to handle. */
export function firstPlay(room: Room, entity: Entity, idle: (clip: string) => boolean, mode?: string): Play | undefined {
  const clips = ownClips(room, entity.id), clip = clips.find(({ id }) => idle(id)) ?? clips[0];
  const others = reactionObjects(room).filter(item => item.id !== entity.id && objectTriggers(item, room).length);
  const from = others.find(item => item.mechanism) ?? others[0];
  const when = playTriggers(entity, room)[0]?.make() ?? (from && objectTriggers(from, room)[0]!.make());
  return clip && when ? { clip: clip.id, when, mode } : undefined;
}

/**
 * Takes an animation of a character away with what the ateliers wrote to play it: its route, its modes, its moments.
 * The names of what still uses it by hand (a reaction of « Orchestrer », an object): it stays as long as they do.
 */
export function removeMove(room: Room, entity: Entity, clip: string): { readonly room: Room } | { readonly uses: string[] } {
  let next = room;
  const modes = modesOf(room, entity);
  for (const mode of modes?.names ?? []) {
    const { enter, stay } = modePlay(next, modes!.memory, mode);
    if (enter === clip || stay === clip) next = setModePlay(next, entity.id, mode, { enter: enter === clip ? undefined : enter, stay: stay === clip ? undefined : stay });
  }
  const { route } = entity;
  const stages: RouteStep[] = route ? ['move', 'home', ...route.points.keys()] : [];
  for (const step of stages) if (routeStep(route!, step) === clip) next = setRouteStep(next, entity.id, step, undefined);
  for (const reaction of next.reactions ?? []) {
    const [step, voice, more] = reaction.do, [when] = reaction.when;
    // One play of it, with at most the voice of a gesture at a moment of its own.
    if (step?.do === 'play' && step.clip === clip && (!voice || (!more && when && ownMoment(when, entity.id)))) next = setPlay(next, entity.id, undefined, reaction.id);
  }
  const uses = [...(next.reactions ?? []).filter(reaction => [...walkSteps(reaction.do)].some(({ step }) => 'clip' in step && step.clip === clip) || reaction.when.some(when => 'clip' in when && when.clip === clip)), ...clipUsers(next, clip)].map(({ label }) => label);
  return uses.length ? { uses } : { room: removeClip(next, clip).room };
}
