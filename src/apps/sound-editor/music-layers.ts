import { evolves, trackHeard, type Music, type MusicTrack } from '../../content/music';
import type { Room } from '../../content/room';
import { el, field } from '../dom';

/** What a music may follow in the level (MUSIQUE-5): its objectives, and its counters. */
export interface Progress {
  readonly objectives: number;
  readonly counters: readonly { readonly id: string; readonly label: string; readonly min: number; readonly max: number }[];
}
export const progressOf = (room: Pick<Room, 'objectives' | 'memories'>): Progress => ({
  objectives: room.objectives?.steps.length ?? 0,
  counters: (room.memories ?? []).flatMap(memory => (memory.kind === 'counter' ? [{ id: memory.id, label: memory.label, min: memory.min, max: memory.max }] : [])),
});

const bare = (track: MusicTrack): MusicTrack => { const next = { ...track }; delete next.from; delete next.until; return next; };
const without = (music: Music): Music => { const next = { ...music }; delete next.follow; delete next.whole; return next; };

/** Every track plays from the start again. */
export const steady = (music: Music): Music => ({ ...without(music), tracks: music.tracks.map(bare) });

/**
 * The music follows the objectives (no `follow`; `whole`: of every level of the game) or a counter. The first time, its tracks enter one
 * by one, spread over the objectives of the level; the steps already chosen are kept afterwards.
 */
export function following(music: Music, follow: string | undefined, progress: Progress, whole = false): Music {
  const counter = progress.counters.find(item => item.id === follow);
  const span = follow === undefined ? progress.objectives : 0;
  const pace = Math.max(1, Math.floor(span / Math.max(1, music.tracks.length - 1)));
  const tracks = evolves(music) ? music.tracks : music.tracks.map((track, index) => (index ? { ...track, from: (counter?.min ?? 0) + index * pace } : track));
  return { ...without(music), ...(follow !== undefined ? { follow } : whole ? { whole: true as const } : {}), tracks };
}

/** Another music in the same speaker: what it follows and when its tracks enter stay. */
export function sameSteps(next: Music, before: Music | undefined): Music {
  if (!before || !evolves(before) || evolves(next)) return next;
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
