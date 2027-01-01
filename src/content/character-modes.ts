import type { ModeTraits } from './mode-traits';
import { freshId, objectTriggers, roomIds, toId } from './reaction-words';
import { REACTION_LIMITS, walkSteps, type Condition, type Memory, type Reaction, type Step, type Trigger } from './reactions';
import type { Entity, Room } from './room';

/*
 * The modes of a character (docs/238 § 4): calm then angry, folded then standing, the stages of a boss.
 * They are the steps of a memory of the level, named by `entity.modes`; what a mode plays and what makes the
 * character pass from one to another are ordinary reactions, seen and changed in « Orchestrer ». The functions
 * here write those, and find again the ones the ateliers can show as simple choices.
 */
export interface CharacterModes { readonly memory: string; readonly names: readonly string[]; readonly start: string }
export const MODE_NAME = 30;

const steps = (room: Pick<Room, 'memories'>, id: string | undefined) => {
  const memory = room.memories?.find(item => item.id === id);
  return memory?.kind === 'steps' ? memory : undefined;
};
export function modesOf(room: Pick<Room, 'memories'>, entity: Pick<Entity, 'modes'> | undefined): CharacterModes | undefined {
  const memory = steps(room, entity?.modes);
  return memory && { memory: memory.id, names: memory.values, start: memory.initial ?? memory.values[0]! };
}
const withMemory = (room: Room, id: string, change: (memory: Extract<Memory, { kind: 'steps' }>) => Memory): Room =>
  ({ ...room, memories: room.memories!.map(item => (item.id === id && item.kind === 'steps' ? change(item) : item)) });
const withEntity = (room: Room, id: string, change: (entity: Entity) => Entity): Room => ({ ...room, entities: room.entities.map(item => (item.id === id ? change(item) : item)) });

/** One mode more; the first time, the character gets its two first ones: the one it has now, and `name`. */
export function addMode(room: Room, entity: string, name = 'Humeur 2'): { readonly room: Room; readonly mode: string } | undefined {
  const own = room.entities.find(item => item.id === entity), modes = modesOf(room, own);
  if (!own) return undefined;
  if (!modes) {
    if ((room.memories?.length ?? 0) >= REACTION_LIMITS.memories) return undefined;
    const memory: Memory = { id: freshId(toId(`${entity}-modes`), roomIds(room)), label: `Humeur : ${own.label}`.slice(0, 60), kind: 'steps', values: ['Normal', name] };
    return { room: withEntity({ ...room, memories: [...room.memories ?? [], memory] }, entity, item => ({ ...item, modes: memory.id })), mode: name };
  }
  if (modes.names.length >= REACTION_LIMITS.stepNames) return undefined;
  let mode = `Humeur ${modes.names.length + 1}`;
  for (let k = modes.names.length + 2; modes.names.includes(mode); k++) mode = `Humeur ${k}`;
  return { room: withMemory(room, modes.memory, memory => ({ ...memory, values: [...memory.values, mode] })), mode };
}

/** Every place of the level that names this step of this memory, whatever holds it (reactions, terminals, dialogues). */
function mapStep<T>(value: T, memory: string, from: string, to: string): T {
  if (Array.isArray(value)) {
    const next = value.map(item => mapStep(item, memory, from, to));
    return next.some((item, k) => item !== value[k]) ? next as T : value;
  }
  if (typeof value !== 'object' || value === null) return value;
  let next = value as Record<string, unknown>;
  for (const [key, item] of Object.entries(value)) {
    const own = (value as { memory?: unknown }).memory === memory && (key === 'step' || key === 'value') && item === from ? to : mapStep(item, memory, from, to);
    if (own !== item) next = { ...next, [key]: own };
  }
  return next as T;
}

const clipsOf = (room: Room, entity: string, change: (mode: string) => string | undefined): Room => (!room.animations ? room : {
  ...room, animations: { ...room.animations, clips: room.animations.clips.map(clip => {
    if (clip.mode === undefined || !clip.tracks.some(track => 'targets' in track && (track.targets as readonly string[]).includes(entity))) return clip;
    const { mode, ...rest } = clip, next = change(mode);
    return next === undefined ? rest : { ...rest, mode: next };
  }) },
});
const traitsBy = (room: Room, entity: string, change: (mode: string) => string | undefined): Room => withEntity(room, entity, item => {
  const { modeTraits, ...rest } = item;
  const kept = Object.entries(modeTraits ?? {}).flatMap(([mode, own]) => { const next = change(mode); return next === undefined ? [] : [[next, own] as const]; });
  return kept.length ? { ...rest, modeTraits: Object.fromEntries(kept) } : rest;
});

export function renameMode(room: Room, entity: string, from: string, typed: string): Room {
  const modes = modesOf(room, room.entities.find(item => item.id === entity)), to = typed.trim().slice(0, MODE_NAME);
  if (!modes || !to || to === from || modes.names.includes(to)) return room;
  const change = (mode: string) => (mode === from ? to : mode);
  const renamed = withMemory(mapStep(room, modes.memory, from, to), modes.memory, memory => ({ ...memory, values: memory.values.map(change), ...(memory.initial === from ? { initial: to } : {}) }));
  return traitsBy(clipsOf(renamed, entity, change), entity, change);
}

export function startMode(room: Room, entity: string, mode: string): Room {
  const modes = modesOf(room, room.entities.find(item => item.id === entity));
  return modes ? withMemory(room, modes.memory, memory => ({ ...memory, initial: mode })) : room;
}

/** SOUVENIR-1: its mood found again in the other levels where a character's moods bear this name; undefined: each level on its own. */
export function carryMode(room: Room, entity: string, name: string | undefined): Room {
  const modes = modesOf(room, room.entities.find(item => item.id === entity));
  return modes ? withMemory(room, modes.memory, ({ carry: _old, ...memory }) => { void _old; return name ? { ...memory, carry: name } : memory; }) : room;
}
export const carriedAs = (room: Pick<Room, 'memories'>, entity: Pick<Entity, 'modes'>) => steps(room, entity.modes)?.carry;

// ---- What the ateliers write --------------------------------------------------------------------

export const inMode = (memory: string, mode: string): Condition => ({ mode: 'all', terms: [{ memory, step: mode }] });
/** The mode a condition asks for, when it asks for nothing else. */
export function askedMode(condition: Condition | undefined, memory: string): string | undefined {
  const [term] = condition?.terms ?? [];
  return condition?.terms.length === 1 && term && 'step' in term && term.memory === memory ? term.step : undefined;
}
const outOf = (memory: string, modes: readonly string[]): Condition => ({ mode: 'all', terms: [{ is: false, group: { mode: 'any', terms: modes.map(step => ({ memory, step })) } }] });
/** The modes left out by a condition that does only that. */
export function leftOut(condition: Condition | undefined, memory: string): string[] | undefined {
  const [term] = condition?.terms ?? [];
  if (condition?.terms.length !== 1 || !term || !('group' in term) || term.is) return undefined;
  const names = term.group.terms.map(item => ('step' in item && item.memory === memory ? item.step : undefined));
  return names.every(name => name !== undefined) ? names : undefined;
}
/** « In every mode but these », whatever the character. */
export const isLeftOut = ({ terms: [term, more] }: Condition) => !more && term !== undefined && 'group' in term && !term.is && term.group.terms.every(item => 'step' in item && leftOut({ mode: 'all', terms: [term] }, item.memory));
/** The same reaction in every mode but these. */
export function outside(reaction: Reaction, memory: string, modes: readonly string[]): Reaction {
  const { if: _if, ...rest } = reaction;
  void _if;
  return modes.length ? { ...rest, if: outOf(memory, modes.slice(0, REACTION_LIMITS.terms)) } : rest;
}

/** What a mode plays: once when the character comes to it, then again and again as long as it stays. */
export interface ModePlay { readonly enter?: string | undefined; readonly stay?: string | undefined }
const playSteps = (memory: string, mode: string, { enter, stay }: ModePlay): Step[] => [
  ...(enter ? [{ do: 'play' as const, clip: enter }] : []),
  ...(enter && stay ? [{ do: 'wait-clip' as const, clip: enter }] : []),
  ...(stay ? [{ do: 'play' as const, clip: stay }, { do: 'wait-until' as const, until: outOf(memory, [mode]) }, { do: 'stop' as const, clip: stay }] : []),
];
/** « It comes to this mode »: during the level, or as it starts, when it begins in it. */
const comes = (memory: string, step: string): Trigger[] => [{ on: 'memory-step', memory, step }, { on: 'level-starts' }];
/** The mode such triggers name; one written before the second was there counts too. */
function comesTo([first, second, more]: readonly Trigger[], memory: string): string | undefined {
  return !more && first?.on === 'memory-step' && first.memory === memory && (!second || second.on === 'level-starts') ? first.step : undefined;
}
function entering(room: Pick<Room, 'reactions'>, memory: string, mode: string): { readonly reaction: Reaction; readonly play: ModePlay } | undefined {
  for (const reaction of room.reactions ?? []) {
    if (comesTo(reaction.when, memory) !== mode || (reaction.if && askedMode(reaction.if, memory) !== mode)) continue;
    const clips = reaction.do.flatMap(step => (step.do === 'play' ? [step.clip] : [])), stays = reaction.do.at(-1)?.do === 'stop';
    const play: ModePlay = stays ? { enter: clips.length > 1 ? clips[0] : undefined, stay: clips.at(-1) } : { enter: clips[0] };
    if (clips.length && JSON.stringify(playSteps(memory, mode, play).map(step => step.do)) === JSON.stringify(reaction.do.map(step => step.do))) return { reaction, play };
  }
  return undefined;
}
export const modePlay = (room: Pick<Room, 'reactions'>, memory: string, mode: string): ModePlay => entering(room, memory, mode)?.play ?? {};
const withReactions = (room: Room, reactions: readonly Reaction[]): Room => {
  const { reactions: _old, ...rest } = room;
  void _old;
  return reactions.length ? { ...rest, reactions: [...reactions] } : rest;
};
export function setModePlay(room: Room, entity: string, mode: string, play: ModePlay): Room {
  const own = room.entities.find(item => item.id === entity), modes = modesOf(room, own);
  if (!own || !modes) return room;
  const old = entering(room, modes.memory, mode)?.reaction, all = room.reactions ?? [];
  if (!play.enter && !play.stay) return withReactions(room, all.filter(item => item !== old));
  const next: Reaction = { ...(old ?? { id: freshId(`${entity}-mode`, roomIds(room)), label: `${own.label} : ${mode}`.slice(0, 80), rerun: 'restart' }), when: comes(modes.memory, mode), if: inMode(modes.memory, mode), do: playSteps(modes.memory, mode, play) };
  const written = withReactions(room, old ? all.map(item => (item === old ? next : item)) : [...all, next]);
  // What it does as long as it stays goes round.
  return play.stay && written.animations ? { ...written, animations: { ...written.animations, clips: written.animations.clips.map(clip => (clip.id === play.stay && clip.loop === 'none' ? { ...clip, loop: 'loop' } : clip)) } } : written;
}

/** From a mode (absent: any) to another, at an instant of the level or after some seconds. */
export interface Passage { readonly from?: string | undefined; readonly to: string; readonly when: Trigger | { readonly after: number } }
export interface ModePassage extends Passage { readonly reaction: Reaction }

export function modePassages(room: Pick<Room, 'reactions'>, memory: string): { readonly passages: ModePassage[]; readonly others: Reaction[] } {
  const passages: ModePassage[] = [], others: Reaction[] = [];
  for (const reaction of room.reactions ?? []) {
    if (![...walkSteps(reaction.do)].some(({ step }) => 'memory' in step && step.memory === memory)) continue;
    const [when, more] = reaction.when, [first, second, third] = reaction.do;
    const from = askedMode(reaction.if, memory), after = comesTo(reaction.when, memory);
    if (when && !more && first?.do === 'set-memory' && !second && (!reaction.if || from !== undefined)) passages.push({ reaction, when, from, to: String(first.value) });
    else if (after !== undefined && !reaction.if && first?.do === 'wait' && second?.do === 'if' && !third && !second.else && askedMode(second.if, memory) === after && second.then.length === 1 && second.then[0]!.do === 'set-memory') {
      passages.push({ reaction, when: { after: first.seconds }, from: after, to: String(second.then[0]!.value) });
    } else others.push(reaction);
  }
  return { passages, others };
}
function passageReaction(memory: string, { from, to, when }: Passage): Pick<Reaction, 'when' | 'if' | 'do' | 'rerun'> {
  const pass: Step = { do: 'set-memory', memory, value: to };
  if (!('after' in when)) return { when: [when], ...(from === undefined ? {} : { if: inMode(memory, from) }), do: [pass], rerun: 'ignore' };
  // Left before its time, it does not pass; come back to, the wait starts again.
  return { when: comes(memory, from!), do: [{ do: 'wait', seconds: when.after }, { do: 'if', if: inMode(memory, from!), then: [pass] }], rerun: 'restart' };
}
/** Writes a passage, in place of `old` when it is one; `undefined` takes it away. */
export function setPassage(room: Room, entity: string, passage: Passage | undefined, old?: string): Room {
  const own = room.entities.find(item => item.id === entity), modes = modesOf(room, own), all = room.reactions ?? [];
  if (!own || !modes) return room;
  if (!passage) return withReactions(room, all.filter(item => item.id !== old));
  const from = passage.from ?? ('after' in passage.when ? modes.start : undefined);
  const written = passageReaction(modes.memory, { ...passage, from });
  const label = `${own.label} : devient ${passage.to}`.slice(0, 80);
  if (old === undefined) return withReactions(room, [...all, { id: freshId(`${entity}-passe`, roomIds(room)), label, ...written }]);
  return withReactions(room, all.map(item => {
    if (item.id !== old) return item;
    const { if: _if, ...rest } = item;
    void _if;
    return { ...rest, label, ...written };
  }));
}
/** The first passage offered: what this character does itself, else some time in its first mode. */
export function firstPassage(room: Room, entity: Entity, modes: CharacterModes, to: string): Passage {
  const own = objectTriggers(entity, room)[0], from = modes.names.find(name => name !== to);
  return { from, to, when: own ? own.make() : { after: 5 } };
}
/** What may bring it to this mode: from the one before, at a shot where the level has one. */
export function nextPassage(room: Room, entity: Entity, modes: CharacterModes, to: string): Passage {
  const own = objectTriggers(entity, room), shot = own.find(({ value }) => value === 'shot') ?? own[0];
  return { from: modes.names[modes.names.indexOf(to) - 1] ?? modes.names.find(name => name !== to), to, when: shot ? shot.make() : { after: 5 } };
}

/**
 * Takes a mode away, with what the ateliers wrote for it; the last but one takes them all. The names of the
 * reactions written by hand in « Orchestrer » that still use it: it stays as long as they do.
 */
export function removeMode(room: Room, entity: string, mode: string): { readonly room: Room } | { readonly uses: string[] } {
  const modes = modesOf(room, room.entities.find(item => item.id === entity));
  if (!modes) return { room };
  const { memory, names } = modes, last = names.length <= 2, gone = last ? names : [mode];
  const written = new Set([...modePassages(room, memory).passages.filter(({ from, to }) => gone.includes(to) || (from !== undefined && gone.includes(from))).map(({ reaction }) => reaction),
    ...gone.flatMap(name => entering(room, memory, name)?.reaction ?? [])]);
  const kept = (room.reactions ?? []).flatMap(reaction => {
    const asked = askedMode(reaction.if, memory), out = leftOut(reaction.if, memory);
    if (written.has(reaction) || (asked !== undefined && gone.includes(asked))) return [];
    return [out ? outside(reaction, memory, out.filter(name => !gone.includes(name))) : reaction];
  });
  const without = withReactions(room, kept);
  const { memories: _memories, ...outer } = without;
  void _memories;
  const text = (value: unknown) => JSON.stringify(value) ?? '';
  const uses_ = (value: unknown) => (last ? text(value).includes(`"${memory}"`) : gone.some(name => mapStep(value, memory, name, `${name}\n`) !== value));
  const uses = kept.filter(uses_).map(({ label }) => label);
  const { reactions: _reactions, entities, ...elsewhere } = outer;
  void _reactions;
  if (!uses.length && uses_([elsewhere, entities.map(({ modes: named, ...item }) => (item.id === entity ? item : [named, item]))])) uses.push('un terminal, un objectif ou un dialogue');
  if (uses.length) return { uses };
  const keep = (name: string) => (gone.includes(name) ? undefined : name);
  const cleared = traitsBy(clipsOf(without, entity, keep), entity, keep);
  if (!last) return { room: withMemory(cleared, memory, ({ initial, ...item }) => ({ ...item, values: item.values.filter(name => name !== mode), ...(initial && initial !== mode ? { initial } : {}) })) };
  const memories = cleared.memories!.filter(item => item.id !== memory);
  const next = withEntity({ ...cleared, memories }, entity, ({ modes: _modes, ...item }) => { void _modes; return item as Entity; });
  if (!memories.length) delete (next as Partial<Room>).memories;
  return { room: next };
}

/** Changes what is a character's own in a mode; an `undefined` is as in the others, and nothing left is no field. */
export function withTraits(entity: Entity, mode: string, change: { readonly [K in keyof ModeTraits]?: ModeTraits[K] | undefined }): Entity {
  const { modeTraits, ...rest } = entity, { [mode]: own, ...others } = modeTraits ?? {};
  const kept = Object.fromEntries(Object.entries({ ...own, ...change }).filter(([, value]) => value !== undefined)) as ModeTraits;
  const next = Object.keys(kept).length ? { ...others, [mode]: kept } : others;
  return Object.keys(next).length ? { ...rest, modeTraits: next } : rest;
}

// ---- Ready-made ---------------------------------------------------------------------------------

/** Whole sets of modes to start from: names, passages and speeds, all changed afterwards like any other. */
export const readyModes = {
  angry: { label: 'Calme, puis en colère', title: 'Un événement le fâche : il va plus vite pendant 8 s, puis se calme' },
  broken: { label: 'En marche, puis en panne', title: 'Un événement le met en panne ; il se répare avec E, ou au bout de 10 s' },
  beaten: { label: 'En forme, puis vaincu', title: 'Un tir laser le met hors d’action, ou plusieurs : « Encaisse », dans Combat. Donne aussi le tir laser à R-01' },
  boss: { label: 'Boss en trois phases', title: 'À chaque tir laser reçu, une phase de plus : toujours plus rapide, puis vaincu et immobile. Un slime tire dès la phase 2 (il sonne R-01). Donne aussi le tir laser à R-01' },
  remembers: { label: 'Se souvient de R-01', title: 'Un mauvais coup le rend méfiant, une aide en fait un ami ; il s’en souvient jusqu’à la fin du niveau, sauvegarde comprise' },
} as const;
export type ReadyModes = keyof typeof readyModes;
export function layModes(room: Room, id: string, ready: ReadyModes): Room {
  const entity = room.entities.find(item => item.id === id);
  if (!entity || modesOf(room, entity)) return room;
  const names = ready === 'boss' ? ['Phase 1', 'Phase 2', 'Phase 3', 'Vaincu'] : ready === 'broken' ? ['En marche', 'En panne'] : ready === 'beaten' ? ['En forme', 'Vaincu'] : ready === 'remembers' ? ['Neutre', 'Méfiant', 'Ami'] : ['Calme', 'En colère'];
  const made = addMode(room, id);
  if (!made) return room;
  let next = withMemory(made.room, modesOf(made.room, made.room.entities.find(item => item.id === id))!.memory, memory => ({ ...memory, values: names }));
  const traits = (mode: string, change: Parameters<typeof withTraits>[2]) => { next = withEntity(next, id, item => withTraits(item, mode, change)); };
  if (ready === 'remembers') {
    // What R-01 does that hurts, and what helps, as far as this character can tell; the rest is chosen in « Construire ».
    const known = objectTriggers(entity, room), first = (values: readonly string[]) => values.map(value => known.find(item => item.value === value)).find(item => item !== undefined);
    const hurt = first(['shot', ...(entity.companion?.knock ? ['companion-falls'] : []), 'companion-blocked', 'clerk-pestered', 'z-pet-annoyed']), help = first(['clerk-stamps', 'activated', 'companion-leaves', 'courier-delivers', 'slime-loses']);
    for (const from of ['Neutre', 'Ami']) if (hurt) next = setPassage(next, id, { from, to: 'Méfiant', when: hurt.make() });
    if (help) next = setPassage(next, id, { from: 'Neutre', to: 'Ami', when: help.make() });
    // Forgiven: it takes a help, then another to be a friend.
    if (help) next = setPassage(next, id, { from: 'Méfiant', to: 'Neutre', when: help.make() });
    traits('Méfiant', { speed: 1.4, ...(entity.slime ? { temper: 'hunter' as const } : {}) });
    if (entity.slime) for (const mode of ['Neutre', 'Ami']) traits(mode, { temper: 'curious', ...(entity.slime.laser ? { laser: false as const } : {}) });
    return next;
  }
  // A blow: a laser shot where the level has one, else what it notices first.
  const own = objectTriggers(entity, room), blow = (ready !== 'angry' ? own.find(({ value }) => value === 'shot') ?? own.find(({ value }) => value === 'slime-touches') : undefined) ?? own[0];
  names.slice(1).forEach((to, index) => { next = setPassage(next, id, { from: names[index]!, to, when: blow ? blow.make() : { after: 8 } }); });
  if (ready === 'angry') {
    next = setPassage(next, id, { from: 'En colère', to: 'Calme', when: { after: 8 } });
    traits('En colère', { speed: 1.6, ...(entity.slime ? { temper: 'hunter' as const } : {}) });
    if (entity.slime) traits('Calme', { temper: 'curious', ...(entity.slime.laser ? { laser: false as const } : {}) });
    return next;
  }
  if (ready === 'broken') {
    // Touched with E while it is out of order: what has something to touch is repaired so.
    const touch = entity.mechanism ? own.find(({ value }) => value === 'activated') : undefined;
    next = setPassage(next, id, { from: 'En panne', to: 'En marche', when: touch ? touch.make() : { after: 10 } });
    traits('En panne', { out: 'broken' });
    return next;
  }
  const beaten = () => traits('Vaincu', { speed: 0, out: 'beaten', ...(entity.slime ? { laser: false as const } : {}) });
  if (ready === 'beaten') { beaten(); return next; }
  // A boss that never fights back is none: a slime without guns gets those that only stun.
  if (entity.slime && !entity.slime.laser) next = withEntity(next, id, item => ({ ...item, slime: { ...item.slime!, laser: 'stun' } }));
  if (entity.slime) traits('Phase 1', { laser: false });
  traits('Phase 2', { speed: 1.4 });
  traits('Phase 3', { speed: 1.8, ...(entity.slime ? { temper: 'hunter' as const } : {}) });
  beaten();
  return next;
}
