import { retargetClip, updateClip } from './animation/edit';
import { setOwnMove } from './built-moves';
import { characterOf, movesCharacter } from './characters';
import { addMode, modePassages, modePlay, modesOf, renameMode, setModePlay, setPassage, withTraits } from './character-modes';
import { puppetOf } from './puppets';
import { objectTriggers } from './reaction-words';
import type { Entity, Room } from './room';

/*
 * « Copier vers… » (docs/238 § 8): a movement or a mood given to another character of the level whose body has the
 * same parts. A copy stays apart from what it comes from: each is then changed on its own.
 */
/** What a body is made of: two characters with the same one have the same joints. */
const bodyOf = (entity: Entity) => (entity.slime ? 'slime' : entity.importedModel ? `model:${entity.importedModel}` : puppetOf(entity)?.id ?? entity.model);
export const twins = (room: Pick<Room, 'entities'>, entity: Entity): Entity[] => room.entities.filter(other => other.id !== entity.id && characterOf(other) !== undefined && bodyOf(other) === bodyOf(entity));

const nameOf = (entity: Pick<Entity, 'label'>) => entity.label.split(' (')[0]!.slice(0, 30);
/** Its own copy of an animation, named after it. */
function clipFor(room: Room, from: string, to: Entity, clip: string, mode: string | undefined): { readonly room: Room; readonly clip: string } | undefined {
  const source = room.animations?.clips.find(({ id }) => id === clip);
  if (!source) return undefined;
  const base = `${source.label.replace(/ \([^)]*\)( \d+)?$/, '').slice(0, 24)} (${nameOf(to)}${mode === undefined ? '' : `, ${mode}`})`.slice(0, 57);
  let label = base;
  for (let k = 2; room.animations!.clips.some(item => item.label === label); k++) label = `${base} ${k}`;
  const made = retargetClip(room.animations!, clip, new Map([[from, to.id]]), label);
  if (!made) return undefined;
  const animations = updateClip(made.animations, made.id, ({ mode: _mode, ...rest }) => { void _mode; return { ...rest, owner: to.id, ...(mode === undefined ? {} : { mode }) }; });
  return { room: { ...room, animations }, clip: made.id };
}
const entityIn = (room: Room, id: string) => room.entities.find(entity => entity.id === id);

/** Gives an animation to `to`; `move`: in place of this movement of its body, in the mood of the same name when it has it. */
export function copyMove(room: Room, from: string, to: string, clip: string, move?: string, mode?: string): { readonly room: Room; readonly clip: string } | undefined {
  const target = entityIn(room, to);
  if (!target) return undefined;
  const there = mode !== undefined && modesOf(room, target)?.names.includes(mode) ? mode : undefined;
  const made = clipFor(room, from, target, clip, there);
  return made && (move === undefined ? made : { ...made, room: setOwnMove(made.room, to, move, made.clip, there) });
}

/**
 * Gives a mood to `to`: its name, what is its own there, its movements and what it plays, and what leads to it or out of it
 * when that speaks of the character itself or of time. What speaks of the objects around the first one is left to choose. Undefined: `to` has as many moods as it may.
 */
export function copyMood(room: Room, from: string, to: string, mode: string): Room | undefined {
  const source = entityIn(room, from), modes = source && modesOf(room, source);
  if (!modes || !entityIn(room, to)) return undefined;
  let next = room;
  if (!modesOf(room, entityIn(room, to))?.names.includes(mode)) {
    const made = addMode(room, to, mode);
    if (!made) return undefined;
    next = made.mode === mode ? made.room : renameMode(made.room, to, made.mode, mode);
  }
  const copies = new Map<string, string | undefined>();
  const copied = (clip: string | undefined) => {
    if (clip === undefined || copies.has(clip)) return clip === undefined ? undefined : copies.get(clip);
    const own = room.animations?.clips.find(({ id }) => id === clip), made = own && movesCharacter(own, from) ? clipFor(next, from, entityIn(next, to)!, clip, mode) : undefined;
    if (made) next = made.room;
    copies.set(clip, made?.clip);
    return made?.clip;
  };
  const { way: _way, moves, life, ...traits } = source.modeTraits?.[mode] ?? {};
  void _way;
  const stands = Object.entries(moves ?? {}).flatMap(([move, clip]) => { const own = copied(clip); return own ? [[move, own] as const] : []; });
  const plays = life?.plays?.flatMap(play => (room.animations?.clips.some(({ id }) => id === play) ? copied(play) ?? [] : [play]));
  const { enter, stay } = modePlay(room, modes.memory, mode);
  const play = { enter: copied(enter), stay: copied(stay) };
  const { plays: _plays, ...still } = life ?? {};
  void _plays;
  const lives = life && { ...still, ...(plays?.length ? { plays } : {}) };
  next = { ...next, entities: next.entities.map(item => {
    if (item.id !== to) return item;
    const { modeTraits, ...rest } = item, { [mode]: _old, ...others } = modeTraits ?? {};
    void _old;
    const bare = Object.keys(others).length ? { ...rest, modeTraits: others } : rest;
    return withTraits(bare, mode, { ...structuredClone(traits), moves: stands.length ? Object.fromEntries(stands) : undefined, life: lives && Object.keys(lives).length ? lives : undefined });
  }) };
  return passagesFor(setModePlay(next, to, mode, play), from, to, mode);
}
/** The passages of a mood, between moods the other one has too, at the instants it has too. */
function passagesFor(room: Room, from: string, to: string, mode: string): Room {
  const source = modesOf(room, entityIn(room, from))!.memory, target = entityIn(room, to)!, { memory, names } = modesOf(room, target)!;
  const known = new Set(objectTriggers(target, room).map(item => JSON.stringify(item.make())));
  let next = room;
  for (const { from: left, to: come, when } of modePassages(room, source).passages) {
    if ((left !== mode && come !== mode) || !names.includes(come) || (left !== undefined && !names.includes(left))) continue;
    const own = 'entity' in when && when.entity === from ? { ...when, entity: to } : when;
    if (!('after' in own) && !known.has(JSON.stringify(own))) continue;
    const same = modePassages(next, memory).passages.some(item => item.from === left && item.to === come && JSON.stringify(item.when) === JSON.stringify(own));
    if (!same) next = setPassage(next, to, { from: left, to: come, when: own });
  }
  return next;
}
