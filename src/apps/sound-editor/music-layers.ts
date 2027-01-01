import { evolves, trackHeard, type Music, type MusicTrack } from '../../content/music';
import type { Room } from '../../content/room';
import { el, field } from '../dom';

/** What a music may follow in the level (MUSIQUE-5): its objectives and its counters; for one track (MUSIQUE-7), its yes/no memories and its switches. */
export interface Progress {
  readonly objectives: number;
  readonly counters: readonly { readonly id: string; readonly label: string; readonly min: number; readonly max: number }[];
  readonly flags?: readonly { readonly id: string; readonly label: string }[];
  readonly switches?: readonly { readonly id: string; readonly label: string }[];
}
export const progressOf = (room: Pick<Room, 'objectives' | 'memories' | 'entities'>): Progress => ({
  objectives: room.objectives?.steps.length ?? 0,
  counters: (room.memories ?? []).flatMap(memory => (memory.kind === 'counter' ? [{ id: memory.id, label: memory.label, min: memory.min, max: memory.max }] : [])),
  flags: (room.memories ?? []).filter(memory => memory.kind === 'flag').map(({ id, label }) => ({ id, label })),
  switches: room.entities.filter(entity => entity.mechanism?.type === 'switch' && !entity.backstage).map(({ id, label }) => ({ id, label })),
});

const bare = (track: MusicTrack): MusicTrack => { const next = { ...track }; delete next.from; delete next.until; return next; };
const without = (music: Music): Music => { const next = { ...music }; delete next.follow; delete next.whole; return next; };

/** Every track plays from the start again. */
export const steady = (music: Music): Music => ({ ...without(music), tracks: music.tracks.map(bare) });

/**
 * The music follows the objectives (no `follow`; `whole`: of every level of the game) or a counter. The first time, its tracks enter one
 * by one, a melody first (small speakers hardly play a bass alone), spread over the objectives of the level; the steps already chosen are kept afterwards.
 */
export function following(music: Music, follow: string | undefined, progress: Progress, whole = false): Music {
  const counter = progress.counters.find(item => item.id === follow);
  const span = follow === undefined ? progress.objectives : 0;
  const pace = Math.max(1, Math.floor(span / Math.max(1, music.tracks.length - 1)));
  const first = Math.max(0, music.tracks.findIndex(track => !track.muted && !/^basse|triangle|batterie/.test(track.instrument)));
  let order = 0;
  const tracks = evolves(music) ? music.tracks : music.tracks.map((track, index) => (index === first ? track : { ...track, from: (counter?.min ?? 0) + ++order * pace }));
  return { ...without(music), ...(follow !== undefined ? { follow } : whole ? { whole: true as const } : {}), tracks };
}

/** Another music in the same speaker: what it follows and when its tracks enter stay. */
export function sameSteps(next: Music, before: Music | undefined): Music {
  const flagged = before?.tracks.some(track => track.flag) ? { ...next, tracks: next.tracks.map((track, index) => ({ ...track, ...(before.tracks[index]?.flag ? { flag: before.tracks[index].flag } : {}) })) } : next;
  if (!before || !evolves(before) || evolves(next)) return flagged;
  next = flagged;
  return { ...next, ...(before.follow ? { follow: before.follow } : before.whole ? { whole: true as const } : {}), tracks: next.tracks.map((track, index) => {
    const { from, until } = before.tracks[index] ?? {};
    return { ...track, ...(from === undefined ? {} : { from }), ...(until === undefined ? {} : { until }) };
  }) };
}

/** The steps worth hearing: the start, then each one where a track enters or leaves. */
export function stepsOf(music: Music, progress: Progress): number[] {
  const start = music.follow === undefined ? 0 : progress.counters.find(item => item.id === music.follow)?.min ?? 0;
  return [...new Set([start, ...music.tracks.flatMap(track => [track.from ?? [], track.until ?? []].flat())])].filter(step => step >= start).sort((a, b) => a - b);
}

/** What keeps a track from ever being heard as the author means, in words. */
export function layerWarning(music: Music, track: MusicTrack, progress: Progress): string | undefined {
  const { from, until } = track;
  if (from !== undefined && until !== undefined && until <= from) return 'Elle sort avant d’entrer : elle ne joue jamais.';
  // What the other levels bring is not known here.
  if (from === undefined || music.whole) return undefined;
  if (music.follow === undefined) return from > progress.objectives ? `N’entre jamais : le niveau a ${progress.objectives} objectif${progress.objectives > 1 ? 's' : ''}.` : undefined;
  const counter = progress.counters.find(item => item.id === music.follow);
  return counter && from > counter.max ? `N’entre jamais : « ${counter.label} » s’arrête à ${counter.max}.` : undefined;
}

type Keyed = <T extends HTMLElement>(control: T, key: string) => T;

/** « Évolution »: what the music follows, and the steps to hear it at. */
export function evolutionFields(music: Music, progress: Progress, set: (next: Music) => void,
  listen: { readonly stage: number | undefined; hearAt(stage: number | undefined): void; /** « Réglages du niveau › Objectifs », over the atelier. */ openObjectives?(): void }, keyed: Keyed) {
  const on = evolves(music);
  const counters = progress.counters;
  const source = keyed(el('select', {},
    el('option', { value: 'off' }, 'Non : la même du début à la fin'),
    el('option', { value: 'objectives' }, 'Avec les objectifs de ce niveau'),
    el('option', { value: 'whole' }, 'Avec les objectifs de toute la partie'),
    ...counters.map(item => el('option', { value: `memory:${item.id}` }, `Avec le compteur « ${item.label} »`))), 'music-follow');
  if (on && music.follow && !counters.some(item => item.id === music.follow)) source.append(el('option', { value: `memory:${music.follow}` }, 'Compteur supprimé'));
  source.value = !on ? 'off' : music.follow ? `memory:${music.follow}` : music.whole ? 'whole' : 'objectives';
  source.dataset.musicFollow = '';
  source.onchange = () => set(source.value === 'off' ? steady(music) : following(music, source.value.startsWith('memory:') ? source.value.slice(7) : undefined, progress, source.value === 'whole'));
  const box = el('div', { className: 'music-evolution' }, field('Évolue avec le joueur', source));
  if (!on) return box;
  const what = music.follow ? 'la valeur du compteur' : 'le nombre d’objectifs accomplis';
  box.append(el('p', { className: 'hint' }, `Chaque piste entre et sort au début d’une mesure, selon ${what}. ${music.follow
    ? 'Une réaction d’Orchestrer fait avancer ce compteur.' : music.whole
      ? 'Ceux des autres niveaux du jeu comptent aussi. Un niveau testé seul ne compte que les siens.' : 'Les objectifs se règlent dans Réglages du niveau › Objectifs.'}`));
  const bar = keyed(el('input', { type: 'number', min: '0.5', max: '16', step: '0.5', value: String(music.bar ?? 4) }), 'music-bar');
  bar.dataset.musicBar = '';
  bar.onchange = () => {
    if (!bar.reportValidity() || bar.value === '') return;
    const next = { ...music };
    if (bar.valueAsNumber === 4) delete next.bar; else next.bar = bar.valueAsNumber;
    set(next);
  };
  box.append(field('Temps par mesure', bar));
  if (!music.follow && !music.whole && !progress.objectives) {
    const none = el('p', { className: 'hint', role: 'status' }, 'Ce niveau n’a pas encore d’objectif : seules les pistes du début jouent.');
    none.dataset.musicNoObjective = '';
    box.append(none);
  }
  if (!music.follow && listen.openObjectives) {
    const open = keyed(el('button', { type: 'button', onclick: () => listen.openObjectives!() }, progress.objectives ? 'Voir les objectifs…' : 'Ajouter des objectifs…'), 'music-objectives');
    open.dataset.musicObjectives = '';
    box.append(open);
  }
  const steps = stepsOf(music, progress);
  const hear = (stage: number | undefined, label: string) => {
    const heard = music.tracks.filter(track => trackHeard(track, stage)).length;
    const control = keyed(el('button', { type: 'button', ariaPressed: String(listen.stage === stage), title: `${heard} piste${heard > 1 ? 's' : ''}` }, label), `music-stage-${stage ?? 'all'}`);
    control.dataset.musicStage = String(stage ?? 'all');
    control.onclick = () => listen.hearAt(stage);
    return control;
  };
  box.append(el('div', { className: 'music-steps', role: 'group', ariaLabel: 'Écouter à cet avancement' },
    el('span', {}, 'Écouter à'), ...steps.map(step => hear(step, String(step))), hear(undefined, 'Tout')));
  return box;
}

/**
 * A switch of the level turns a track on and off (MUSIQUE-7): a yes/no memory the track follows, and
 * the reaction by which the switch turns it over, both seen in Orchestrer. One already made is used again.
 */
export function withTrackSwitch(room: Room, speaker: string, index: number, source: string): Room {
  const button = room.entities.find(entity => entity.id === source);
  const entity = room.entities.find(item => item.id === speaker);
  const music = entity?.mechanism?.type === 'speaker' ? entity.mechanism.music : undefined;
  const track = music?.tracks[index];
  if (button?.mechanism?.type !== 'switch' || !entity || !music || !track) return room;
  const made = (room.reactions ?? []).find(reaction => reaction.id.startsWith('piste-') && reaction.when.length === 1 && reaction.when[0]!.on === 'activated' && reaction.when[0]!.entity === source);
  const known = made?.do.find(step => step.do === 'toggle-memory')?.memory;
  const taken = new Set([...(room.memories ?? []).map(item => item.id), ...(room.reactions ?? []).map(item => item.id), ...room.entities.map(item => item.id)]);
  let n = 1;
  while (taken.has(`piste-${n}`) || taken.has(`piste-${n}-bouton`)) n++;
  const flag = known ?? `piste-${n}`;
  const label = `Piste ${track.name ?? index + 1}`.slice(0, 40);
  return { ...room,
    entities: room.entities.map(item => item === entity ? { ...entity, mechanism: { ...entity.mechanism!, music: { ...music, tracks: music.tracks.map((other, k) => k === index ? { ...other, flag } : other) } } } as typeof item : item),
    ...(known ? {} : {
      memories: [...(room.memories ?? []), { id: flag, label, kind: 'flag' as const, initial: button.mechanism.initial }],
      reactions: [...(room.reactions ?? []), { id: `${flag}-bouton`, label, when: [{ on: 'activated' as const, entity: source }], do: [{ do: 'toggle-memory' as const, memory: flag }] }] as NonNullable<Room['reactions']>,
    }) };
}

/** « Joue » of a track: always, while a memory is yes, or with a switch of the level. */
export function trackFlagField(music: Music, index: number, progress: Progress, set: (next: Music) => void, useSwitch: (index: number, source: string) => void, keyed: Keyed): HTMLElement[] {
  const { flags = [], switches = [] } = progress;
  const track = music.tracks[index]!;
  if (!flags.length && !switches.length && !track.flag) return [];
  const choice = keyed(el('select', { ariaLabel: `Joue : ${track.name ?? `Piste ${index + 1}`}` },
    el('option', { value: '' }, 'Toujours'),
    ...flags.map(item => el('option', { value: `flag:${item.id}` }, `Si « ${item.label} » est oui`)),
    ...switches.map(item => el('option', { value: `switch:${item.id}` }, `Avec le bouton « ${item.label} »`))), `music-flag-${index}`);
  if (track.flag && !flags.some(item => item.id === track.flag)) choice.append(el('option', { value: `flag:${track.flag}` }, 'Mémoire supprimée'));
  choice.value = track.flag ? `flag:${track.flag}` : '';
  choice.dataset.musicFlag = String(index);
  choice.onchange = () => {
    if (choice.value.startsWith('switch:')) { useSwitch(index, choice.value.slice(7)); return; }
    const next: MusicTrack = { ...track };
    if (choice.value) next.flag = choice.value.slice(5); else delete next.flag;
    set({ ...music, tracks: music.tracks.map((item, k) => (k === index ? next : item)) });
  };
  return [el('label', { className: 'music-flag' }, 'Joue', choice)];
}

/** When a track enters and leaves, under its name. */
export function layerFields(music: Music, index: number, progress: Progress, set: (next: Music) => void, keyed: Keyed): HTMLElement[] {
  if (!evolves(music)) return [];
  const track = music.tracks[index]!;
  const name = track.name ?? `Piste ${index + 1}`;
  const step = (key: 'from' | 'until', label: string, empty: string) => {
    const input = keyed(el('input', { type: 'number', step: '1', min: '-9999', max: '9999', placeholder: empty, value: String(track[key] ?? ''), ariaLabel: `${label} : ${name}` }), `music-${key}-${index}`);
    input.dataset[key === 'from' ? 'musicFrom' : 'musicUntil'] = String(index);
    input.onchange = () => {
      if (!input.reportValidity()) return;
      const next: MusicTrack = { ...track };
      if (input.value === '') delete next[key]; else next[key] = input.valueAsNumber;
      set({ ...music, tracks: music.tracks.map((item, k) => (k === index ? next : item)) });
    };
    return el('label', {}, label, input);
  };
  const warning = layerWarning(music, track, progress);
  const line = el('div', { className: 'music-layer' }, step('from', 'Entre à', 'début'), step('until', 'Sort à', 'jamais'));
  if (!warning) return [line];
  const told = el('p', { className: 'hint', role: 'status' }, warning);
  told.dataset.musicWarning = String(index);
  return [line, told];
}
