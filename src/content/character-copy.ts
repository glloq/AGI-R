import { retargetClip, updateClip } from './animation/edit';
import { placeNear, setOwnMove } from './built-moves';
import { characterOf, movesCharacter, ownClips } from './characters';
import { addMode, modePassages, modePlay, modesOf, renameMode, setModePlay, setPassage, withTraits } from './character-modes';
import { copiedLogic, withCopiedLogic } from './logic-copy';
import { puppetOf } from './puppets';
import { objectTriggers } from './reaction-words';
import type { Entity, Room } from './room';
import { duplicateMontage } from './wiring-copy';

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

/** The names of animations kept in the settings of a character: each becomes that of its copy; one left out is taken away. */
function withClips(entity: Entity, clips: ReadonlyMap<string, string>, known: ReadonlySet<string>): Partial<Entity> {
  // A movement of its body (« wave ») is no animation of the level: it stays.
  const of = (id: string) => clips.get(id) ?? (known.has(id) ? undefined : id);
  const table = (moves: Readonly<Record<string, string>> | undefined) => moves && Object.fromEntries(Object.entries(moves).flatMap(([move, clip]) => { const own = of(clip); return own ? [[move, own]] : []; }));
  const list = (ids: readonly string[] | undefined) => ids?.flatMap(id => of(id) ?? []);
  const life = <T extends { readonly plays?: readonly string[] | undefined } | undefined>(value: T) => value && { ...value, ...(value.plays ? { plays: list(value.plays) } : {}) };
  const { moves, variants, modeTraits, route } = structuredClone(entity);
  return {
    ...(moves ? { moves: table(moves)! } : {}),
    ...(variants ? { variants: Object.fromEntries(Object.entries(variants).flatMap(([move, ids]) => { const own = list(ids)!; return own.length ? [[move, own]] : []; })) } : {}),
    ...(entity.life ? { life: life(structuredClone(entity.life))! } : {}),
    ...(modeTraits ? { modeTraits: Object.fromEntries(Object.entries(modeTraits).map(([mode, traits]) => [mode, { ...traits, ...(traits.moves ? { moves: table(traits.moves) } : {}), ...(traits.life ? { life: life(traits.life) } : {}) }])) } : {}),
    ...(route ? { route: { ...route, ...(route.move ? { move: of(route.move) } : {}), ...(route.play ? { play: of(route.play) } : {}), ...(route.legs ? { legs: route.legs.map(leg => (leg.play ? { ...leg, play: of(leg.play) } : leg)) } : {}) } } : {}),
  } as Partial<Entity>;
}
const bare = <T>(value: T): T => (Array.isArray(value) ? value.map(bare) as T : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).flatMap(([key, item]) => (item === undefined ? [] : [[key, bare(item)]]))) as T : value);

/**
 * « Dupliquer » (docs/238 § 2): the whole character beside the first one, with its own copies of its moods, its movements and its
 * reactions. What leads to a mood from elsewhere (a button, a door) leads the copy to it too; a reaction that commands
 * another object is left to the first one, and named.
 */
export function copyCharacter(room: Room, id: string): { readonly room: Room; readonly id: string; readonly skipped: readonly string[] } | { readonly refusal: string } {
  const source = entityIn(room, id), made = source && duplicateMontage(room, [id]);
  if (!source || !made) return { refusal: 'Ce personnage n’est plus dans le niveau.' };
  if ('refusal' in made) return made;
  const to = made.ids.get(id)!, floor = source.position[1] - source.size[1] / 2;
  const at = placeNear({ ...room, spawn: [source.position[0], floor, source.position[2]] }, { ...source, position: [0, source.size[1] / 2, 0] });
  if (!at) return { refusal: `Pas de place libre à côté de ${nameOf(source)} : faites-en dans Construire.` };
  const first = entityIn(made.room, to)!, copied = new Set(made.ids.values()), by = at.map((value, axis) => value - first.position[axis]!);
  const base = nameOf(source).replace(/ \d+$/, ''), labels = new Set(room.entities.map(({ label }) => label.split(' (')[0]!));
  let serial = 2;
  while (labels.has(`${base} ${serial}`)) serial++;
  let next: Room = { ...made.room, entities: made.room.entities.map(item => (copied.has(item.id) ? { ...item, ...(item.id === to ? { label: `${base} ${serial}` } : {}), position: item.position.map((value, axis) => Math.round((value + by[axis]!) * 1000) / 1000) as unknown as Entity['position'] } : item)) };
  const clips = new Map<string, string>();
  for (const clip of ownClips(room, id)) {
    // It moves something else too: the copy would move it as well.
    if (clip.tracks.some(track => 'targets' in track && track.targets.some(target => target !== id))) continue;
    const own = clipFor(next, id, entityIn(next, to)!, clip.id, clip.mode);
    if (own) { next = own.room; clips.set(clip.id, own.clip); }
  }
  const logic = copiedLogic(room, next, made.ids, { clips, memories: source.modes ? [source.modes] : [] });
  const memory = source.modes && logic.memoryIds.get(source.modes);
  next = withCopiedLogic(next, { ...logic, links: [], memories: logic.memories.map(item => { if (item.id !== memory) return item; const { carry: _carry, ...own } = item; void _carry; return own; }) });
  const { modeTraits, ...settings } = withClips(source, clips, new Set((room.animations?.clips ?? []).map(clip => clip.id)));
  return { id: to, skipped: logic.skipped, room: { ...next, entities: next.entities.map(item => (item.id === to ? bare({ ...item, ...settings, ...(memory ? { modes: memory, modeTraits } : {}) }) : item)) } };
}
