import type { Cue, SoundKey } from '../../audio/cues';
import type { Room } from '../../content/room';
import { button, el } from '../dom';
import { icon } from '../icons';
import type { AvailableSound, SoundGroup } from './catalogue/available';
import { searchTerms } from './catalogue/taxonomy';

type Bank = typeof import('./catalogue/available');
let pending: Promise<Bank> | undefined;
let loaded: Bank | undefined;
/** The bank of ready sounds, loaded the first time the library or a choice of sound is shown. */
export function loadBank(): Promise<Bank> {
  pending ??= import('./catalogue/available').then(bank => loaded = bank);
  return pending.catch((error: unknown) => { pending = undefined; throw error; });
}

const SHAPES = [['', 'Tous'], ['simple', 'Simples'], ['composite', 'Composés']] as const;
const SHAPE_HELP = { '': 'Tous les sons', simple: 'Un seul son', composite: 'Plusieurs sons placés dans le temps, comme dans l’Atelier ZzFX' } as const;
/** Most rows drawn for a search: beyond, the author narrows it. */
const MOST_FOUND = 80;

export interface SoundBrowserHost {
  room(): Room | undefined;
  readonly labels: Readonly<Record<Cue, string>>;
  listen(sound: AvailableSound): void;
  readonly favourites: { has(key: string): boolean; toggle(key: string): void };
  /** The second button of a row, in the library: opens the sound's editor. */
  edit?(sound: AvailableSound): void;
  /** Choosing a sound for a place: its name takes it, « Écouter » only plays it. */
  choose?: {
    pick(sound: AvailableSound): void;
    /** The sound the place plays now, marked in the list. */
    current(): SoundKey | undefined;
    /** Families shown first and open: those that suit the place. */
    suited(): readonly SoundGroup[];
    /** Only the sounds that can turn in a loop. */
    loops(): boolean;
  };
}

/**
 * The list of every sound there is (lot SONS-8, docs/148): searched, by family, simple or put
 * together, favourites. The same in « Bibliothèque » (to listen and to edit) and in the inspector
 * (to choose the sound of a place). Its element stays the same through every refresh: the text
 * typed, the families open and the scroll are kept.
 */
export function soundBrowser(host: SoundBrowserHost) {
  let shape: '' | 'simple' | 'composite' = '';
  let failed = false;
  let shown = '';
  const open = new Set<string>(['level', 'engine']);
  const search = el('input', { type: 'search', placeholder: 'Chercher : choc métal, moteur, bip…', ariaLabel: 'Chercher dans la bibliothèque' });
  search.dataset.librarySearch = '';
  const family = el('select', { ariaLabel: 'Famille de sons' });
  family.dataset.libraryFilter = '';
  const shapes = SHAPES.map(([value, label]) => {
    const control = button(label, () => { shape = value; refresh(); }, SHAPE_HELP[value]);
    control.dataset.libraryShape = value || 'all';
    return { value, label, control };
  });
  const count = el('p', { className: 'sound-result-count', role: 'status' });
  const list = el('div', { className: 'sound-library-list' });
  const element = el('div', { className: 'sound-library' },
    el('div', { className: 'sound-library-search' }, search,
      el('div', { className: 'sound-library-shapes', role: 'group', ariaLabel: 'Sons simples ou composés' }, ...shapes.map(item => item.control)), family),
    count, list);
  search.oninput = () => refresh();
  family.onchange = () => refresh();

  function row(sound: AvailableSound) {
    const choose = host.choose;
    // A click lasts 0,03 s: « 0,0 s » said nothing.
    const digits = sound.seconds < 0.1 ? 2 : 1;
    const seconds = sound.seconds.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const about = el('small', {}, sound.parts ? `${sound.parts} sons · ${seconds} s` : `${seconds} s`);
    const play = button('', () => host.listen(sound), `Écouter ${sound.label}`);
    play.className = 'sound-library-play';
    play.insertAdjacentHTML('afterbegin', icon('play'));
    play.dataset.libraryListen = sound.key;
    const parts: HTMLElement[] = [play];
    if (choose) {
      const name = button(sound.label, () => choose.pick(sound), `Utiliser ${sound.label} ici`);
      name.className = 'sound-library-name';
      name.dataset.libraryPick = sound.key;
      name.append(about);
      parts.push(name);
      play.setAttribute('aria-label', `Écouter ${sound.label}`);
    } else {
      // In the library, the whole name plays the sound: trying one is a single click anywhere on it.
      play.append(el('span', {}, sound.label), about);
      play.classList.add('sound-library-name');
      play.setAttribute('aria-label', sound.label);
      const edit = button('', () => host.edit?.(sound), sound.key.startsWith('son-') && Object.keys(sound.variants).length ? `Modifier ${sound.label} : une copie dans ce niveau` : `Modifier ${sound.label} pour ce niveau`);
      edit.setAttribute('aria-label', `Modifier ${sound.label}`);
      edit.insertAdjacentHTML('afterbegin', icon('sliders'));
      edit.dataset.libraryEdit = sound.key;
      parts.push(edit);
    }
    const favourite = host.favourites.has(sound.key);
    const star = el('button', { type: 'button', className: 'sound-favourite', title: 'Favori' }, favourite ? '★' : '☆');
    star.setAttribute('aria-pressed', String(favourite));
    star.setAttribute('aria-label', `Favori : ${sound.label}`);
    star.dataset.favourite = sound.key;
    star.onclick = () => { host.favourites.toggle(sound.key); refresh(); };
    const line = el('div', { className: 'sound-library-row' }, ...parts, star);
    if (sound.parts) line.dataset.composite = '';
    line.dataset.sound = sound.key;
    return line;
  }

  function mark() {
    const current = host.choose?.current();
    for (const name of list.querySelectorAll<HTMLElement>('[data-library-pick]')) name.setAttribute('aria-pressed', String(name.dataset.libraryPick === current));
  }

  function refresh() {
    const room = host.room();
    if (!room) return;
    if (!loaded) {
      if (!failed) void loadBank().then(() => refresh()).catch(() => { failed = true; refresh(); });
      list.replaceChildren(failed ? button('Réessayer de charger les sons', () => { failed = false; refresh(); }) : el('p', { className: 'sound-result-count' }, 'Chargement des sons…'));
      return;
    }
    const bank = loaded;
    const loops = !!host.choose?.loops();
    const suited = host.choose?.suited() ?? [];
    const all = [...bank.levelSounds(room, host.labels), ...bank.readySounds()].filter(sound => !loops || sound.loops);
    const groups = [...suited, ...bank.SOUND_GROUPS.filter(group => !suited.includes(group))].filter(group => all.some(sound => sound.group === group));
    const wanted = family.value;
    const signature = JSON.stringify([room.settings?.soundLibrary, room.settings?.audio, search.value, shape, wanted, loops, suited, all.filter(sound => host.favourites.has(sound.key)).map(sound => sound.key)]);
    if (signature === shown) { mark(); return; }
    shown = signature;
    family.replaceChildren(el('option', { value: '' }, 'Toutes les familles'), el('option', { value: 'favourites' }, 'Favoris'),
      ...groups.map(group => el('option', { value: group }, bank.groupLabel(group))));
    family.value = [...family.options].some(option => option.value === wanted) ? wanted : '';
    const terms = searchTerms(search.value);
    // Searched, a ready sound already in the level shows once; browsing, it also keeps its place in its family.
    const inLevel = new Set(all.filter(sound => sound.group === 'level').map(sound => sound.key));
    const once = terms.length || family.value === 'favourites' ? all.filter(sound => sound.group === 'level' || !inLevel.has(sound.key)) : all;
    const found = once.filter(sound => (family.value === 'favourites' ? host.favourites.has(sound.key) : !family.value || sound.group === family.value)
      && terms.every(words => words.some(word => sound.words.includes(word))));
    for (const { value, label, control } of shapes) {
      const total = new Set(found.filter(sound => value === '' || !!sound.parts === (value === 'composite')).map(sound => sound.key)).size;
      control.replaceChildren(label, el('small', {}, String(total)));
      control.setAttribute('aria-pressed', String(shape === value));
    }
    const matching = shape === '' ? found : found.filter(sound => !!sound.parts === (shape === 'composite'));
    const narrowed = !!(terms.length || family.value || shape === 'composite');
    count.textContent = !matching.length ? 'Aucun son ne correspond.'
      : terms.length && matching.length > MOST_FOUND ? `${MOST_FOUND} premiers sons sur ${matching.length} : précisez la recherche.` : '';
    count.hidden = !count.textContent;
    let left = terms.length ? MOST_FOUND : Infinity;
    list.replaceChildren(...groups.flatMap(group => {
      const sounds = matching.filter(sound => sound.group === group);
      if (!sounds.length || left <= 0) return [];
      const rows = sounds.slice(0, left);
      left -= rows.length;
      const box = el('details', { className: 'sound-library-section' }, el('summary', {}, el('h3', {}, bank.groupLabel(group)), el('small', {}, String(sounds.length))));
      box.dataset.libraryGroup = group;
      // The rows of a family are made when it opens: 480 sounds, a few on screen.
      const fill = () => { if (box.childElementCount === 1) { box.append(...rows.map(row)); mark(); } };
      box.open = narrowed || open.has(group) || suited.includes(group);
      if (box.open) fill();
      box.ontoggle = () => {
        if (box.open) fill();
        if (narrowed || !box.isConnected) return;
        if (box.open) open.add(group); else open.delete(group);
      };
      return [box];
    }));
    mark();
  }
  return { element, refresh, focus: () => search.focus({ preventScroll: true }) };
}
