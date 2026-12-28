import type { Music } from '../../content/music';
import { button, el } from '../dom';
import { icon } from '../icons';
import { normalize } from './catalogue/taxonomy';
import type { Tune } from './music-library';

export type { Tune } from './music-library';

type Library = typeof import('./music-library');

const USES = [['', 'Tout'], ['boucle', 'Ambiance'], ['une-fois', 'Réactions']] as const;
const USE_HELP = { '': 'Musiques d’ambiance et petits sons de réaction', boucle: 'Musiques de fond, jouées en boucle', 'une-fois': 'Petits sons de quelques secondes, joués une fois à un déclenchement' } as const;
/** The two parts of the list, never mixed: the music of a place, and the short answers to an event. */
const PARTS = [['boucle', 'Musiques d’ambiance', 'En boucle, pour le fond d’un lieu.'], ['une-fois', 'Petits sons de réaction', 'Joués une fois, à un déclenchement.']] as const;

export interface MusicBrowserHost {
  /** Plays a tune without putting it in the level, or stops it. */
  listen(tune: Tune, load: () => Promise<Music>): void;
  /** Gives it to the speaker, or puts a new one that plays it. */
  choose(tune: Tune, load: () => Promise<Music>): void;
  /** The tune heard from the list now. */
  playing(): string | undefined;
  /** Title of the speaker's music. */
  current(): string | undefined;
  /** In the library (MUSIQUE-4), shown at once: where a click on a title puts the tune, in words. */
  target?(): string;
}

const duration = (tune: Tune) => {
  const seconds = Math.max(1, Math.round(tune.temps * 60 / tune.bpm));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')}`;
};

/**
 * The ready tunes of a speaker (docs/185): searched, by mood, heard or chosen in one click. The
 * list is loaded when it is first opened, a tune when it is heard or chosen. The element is kept
 * from one drawing of the inspector to the next, with the words typed and the moods open.
 */
export function musicBrowser(host: MusicBrowserHost) {
  const { target } = host;
  let library: Library | undefined;
  let loading = false;
  let failed = false;
  let use: '' | Tune['lecture'] = '';
  const open = new Set<string>();
  const search = el('input', { type: 'search', placeholder: 'Chercher : valse, stress, énigme…', ariaLabel: 'Chercher une musique' });
  search.dataset.tuneSearch = '';
  search.dataset.soundField = 'tune-search';
  search.oninput = () => fill();
  const uses = USES.map(([value, label]) => {
    const control = button(label, () => { use = value; fill(); }, USE_HELP[value]);
    control.dataset.tuneUse = value || 'all';
    return { value, label, control };
  });
  const count = el('p', { className: 'sound-result-count', role: 'status' });
  const list = el('div', { className: 'sound-library-list' });
  const where = el('p', { className: 'sound-source-type' });
  where.dataset.tuneTarget = '';
  const box = el('div', { className: 'sound-library' }, el('div', { className: 'sound-library-search' }, search),
    el('div', { className: 'sound-library-shapes', role: 'group', ariaLabel: 'Musiques d’ambiance ou petits sons de réaction' }, ...uses.map(item => item.control)),
    ...(target ? [where] : []), count, list);
  const element = target ? el('div', { className: 'music-library' }, box)
    : el('details', { className: 'music-library' }, el('summary', {}, 'Choisir une musique prête'), box);
  if (element instanceof HTMLDetailsElement) element.ontoggle = () => { if (element.open && !library) load(); };
  element.dataset[target ? 'libraryTunes' : 'tunes'] = '';

  function load() {
    if (loading) return;
    loading = true;
    failed = false;
    fill();
    import('./music-library').then(module => { library = module; }, () => { failed = true; }).finally(() => { loading = false; fill(); });
  }

  function row(tune: Tune, from: Library) {
    const get = () => from.loadTune(tune);
    const play = button('', () => host.listen(tune, get));
    play.className = 'sound-library-play';
    play.dataset.tuneListen = tune.id;
    play.dataset.soundField = `tune-listen:${tune.id}`;
    const name = button('', () => host.choose(tune, get), target ? `Utiliser « ${tune.titre} » dans le niveau` : `Mettre « ${tune.titre} » dans ce haut-parleur`);
    name.className = 'sound-library-name';
    name.dataset.tunePick = tune.id;
    name.dataset.soundField = `tune-pick:${tune.id}`;
    name.append(el('span', {}, tune.titre), el('small', {}, `${duration(tune)} · ${tune.famille.replace(/^Réactions · /, '')}`));
    return el('div', { className: 'sound-library-row' }, play, name);
  }

  /** What plays and what the speaker has, on the rows shown. */
  function refresh() {
    if (target) {
      if (element.hidden || element.parentElement?.hidden) return;
      const text = target();
      if (where.textContent !== text) where.textContent = text;
      if (!library && !failed) load();
    }
    if (!library) return;
    const playing = host.playing();
    const current = host.current();
    for (const tune of library.TUNES) {
      const play = list.querySelector<HTMLElement>(`[data-tune-listen="${tune.id}"]`);
      if (!play) continue;
      const heard = playing === tune.id;
      if (play.getAttribute('aria-pressed') !== String(heard)) {
        play.innerHTML = icon(heard ? 'stop' : 'play');
        play.setAttribute('aria-pressed', String(heard));
        play.setAttribute('aria-label', `${heard ? 'Arrêter' : 'Écouter'} ${tune.titre}`);
      }
      play.nextElementSibling!.setAttribute('aria-pressed', String(current === tune.titre));
    }
  }

  function fill() {
    if (!library) {
      count.hidden = true;
      list.replaceChildren(failed ? button('Réessayer de charger la liste', load) : el('p', { className: 'sound-result-count' }, 'Chargement des musiques…'));
      return;
    }
    const from = library;
    const words = normalize(search.value).split(/\s+/).filter(Boolean);
    const found = from.TUNES.filter(tune => {
      const text = normalize(`${tune.titre} ${tune.ambiance} ${tune.famille}`);
      return words.every(word => text.includes(word));
    });
    for (const { value, label, control } of uses) {
      control.replaceChildren(label, el('small', {}, String(value ? found.filter(tune => tune.lecture === value).length : found.length)));
      control.setAttribute('aria-pressed', String(use === value));
    }
    const shown = use ? found.filter(tune => tune.lecture === use) : found;
    count.textContent = shown.length ? '' : 'Aucune musique ne correspond.';
    count.hidden = !!shown.length;
    const moods = (part: readonly Tune[]) => [...new Set(part.map(tune => tune.ambiance))].map(mood => {
      const tunes = part.filter(tune => tune.ambiance === mood);
      const box = el('details', { className: 'sound-library-section' }, el('summary', {}, el('h3', {}, mood), el('small', {}, String(tunes.length))));
      box.dataset.tuneMood = mood;
      // The rows of a mood are made when it opens.
      const rows = () => { if (box.childElementCount === 1) { box.append(...tunes.map(tune => row(tune, from))); refresh(); } };
      box.open = !!words.length || open.has(mood);
      if (box.open) box.append(...tunes.map(tune => row(tune, from)));
      box.ontoggle = () => {
        if (box.open) rows();
        if (words.length || !box.isConnected) return;
        if (box.open) open.add(mood); else open.delete(mood);
      };
      return box;
    });
    list.replaceChildren(...PARTS.flatMap(([lecture, title, help]) => {
      const part = shown.filter(tune => tune.lecture === lecture);
      if (!part.length) return [];
      const section = el('section', { className: 'music-part', ariaLabel: title },
        el('h3', {}, title, el('small', {}, String(part.length))), el('p', { className: 'sound-source-type' }, help), ...moods(part));
      section.dataset.tunePart = lecture;
      return [section];
    }));
    refresh();
  }
  return { element, refresh };
}
