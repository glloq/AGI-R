import { syllables, type Syllable } from './catalogue/syllables';
import type { Cue, VariantId } from '../../audio/cues';
import { componentKind, soundDependencies } from '../../content/sound-bank';
import type { Room } from '../../content/room';
import { button, el } from '../dom';
import { icon } from '../icons';
import { searchPredicate, variant, variantId, type Entry } from './catalogue/model';
import { CATEGORIES, type Category } from './catalogue/taxonomy';

export type ComposerRef = Cue | VariantId;
export interface CueSection { readonly label: string; readonly cues: readonly Cue[] }
export const COMPOSER_DRAG = 'application/x-agi-r-sound';

const KIND_LABELS = {
  zzfx: 'ZzFX', sample: 'Importés', composite: 'Compositions', synth: 'Variantes réglées',
} as const;

export function composerGroups(room: Room | undefined, labels: Readonly<Record<Cue, string>>, sections: readonly CueSection[], own?: VariantId) {
  const library = room?.settings?.soundLibrary;
  // A composition may not reference itself, directly or through another sound.
  const entries = (Object.keys(library ?? {}) as VariantId[]).flatMap(ref => {
    const variant = library?.[ref];
    if (!variant || ref === own || (own && soundDependencies(library, [ref]).has(own))) return [];
    return [{ ref, label: variant.label, kind: componentKind(variant) }];
  });
  return [
    ...sections.map(section => ({ label: section.label, entries: section.cues.map(ref => ({ ref: ref as ComposerRef, label: labels[ref] })) })),
    ...Object.entries(KIND_LABELS).flatMap(([kind, label]) => {
      const members = entries.filter(entry => entry.kind === kind).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
      return members.length ? [{ label, entries: members }] : [];
    }),
  ];
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr-FR');

// Keep a small session history; ignore references not available in this level.
const recentRefs: ComposerRef[] = [];
const RECENT = '__recent__';
const BANK = '__bank__';
const FAMILY_PREFIX = 'ucs:';
const PAGE_SIZE = 12;
let pendingBank: Promise<Map<ComposerRef, Entry>> | undefined;
function loadBank() {
  pendingBank ??= import('./catalogue/recipes').then(({ buildRecipes }) => new Map(buildRecipes().map(entry => [variantId(entry), entry])));
  return pendingBank.catch(error => { pendingBank = undefined; throw error; });
}

export function composerCatalogue(
  groups: ReturnType<typeof composerGroups>,
  actions: {
    add: (ref: ComposerRef) => void; preview: (ref: ComposerRef) => void;
    syllable: (model: Syllable, preview: boolean) => void;
    dragStart: (ref: ComposerRef) => void; dragEnd: () => void;
  },
) {
  const search = el('input', { type: 'search', placeholder: 'Chercher un son…', ariaLabel: 'Chercher dans le catalogue' });
  const family = el('select', { className: 'compo-catalogue-filter', ariaLabel: 'Famille de sons' });
  let bank: Map<ComposerRef, Entry> | undefined;
  let loading = false;
  let failed = false;
  let page = 0;
  let previousScope = '';
  const openBank = () => { family.value = BANK; refresh(); };
  const recent = button('Récents', () => {
    family.value = family.value === RECENT ? '' : RECENT;
    refresh();
  }, 'Afficher les derniers sons ajoutés à une piste');
  const result = el('div', { className: 'compo-catalogue-list' });
  const pane = el('section', { className: 'compo-catalogue', ariaLabel: 'Catalogue du compositeur' },
    el('h3', {}, 'Catalogue'), search, el('div', { className: 'compo-catalogue-filters' }, family, recent), result);
  let replacing = false;
  const model = el('select', { ariaLabel: 'Modèle de syllabe' }, ...syllables.map(([ipa, onset, vowel]) =>
    el('option', { value: ipa }, `/${ipa}/ · ${onset}${vowel}`)));
  const useModel = (preview: boolean) => actions.syllable(syllables[model.selectedIndex]!, preview);
  const models = el('details', {}, el('summary', {}, 'Syllabes · 2 blocs'),
    el('p', { className: 'hint' }, 'Ajouter en fin de piste puis régler chaque bloc.'),
    model, el('div', { className: 'compo-bank-pages' },
      button('Écouter', () => useModel(true), 'Écouter la syllabe'),
      button('Insérer', () => useModel(false), 'Insérer la syllabe')));
  const expanded = new Set(['Robot', 'ZzFX']);
  const refresh = () => {
    const value = family.value;
    const native = groups.filter(group => group.entries.length);
    family.replaceChildren(el('option', { value: '' }, 'Toutes les familles'), el('option', { value: RECENT }, 'Sons récents'),
      el('option', { value: BANK }, 'Banque ZzFX'),
      el('optgroup', { label: 'Sons du Lab' }, ...native.map(group => el('option', { value: group.label }, group.label))),
      el('optgroup', { label: 'Familles de la banque ZzFX' }, ...Object.entries(CATEGORIES).map(([id, label]) => el('option', { value: FAMILY_PREFIX + id }, label))));
    family.value = Array.from(family.options).some(option => option.value === value) ? value : '';
    const current = family.value;
    const searchKey = search.value.trim();
    const scope = `${current}/${searchKey}`;
    if (previousScope !== scope) { previousScope = scope; page = 0; }
    const bankScope = current === BANK || current.startsWith(FAMILY_PREFIX);
    const wantsBank = bankScope || (!current && !!searchKey) || (current === RECENT && recentRefs.some(ref => ref.startsWith('son-ucs-')));
    if (wantsBank && !bank && !loading && !failed) {
      loading = true;
      void loadBank().then(entries => { bank = entries; }).catch(() => { failed = true; }).finally(() => {
        loading = false;
        if (pane.isConnected) refresh();
      });
    }
    recent.setAttribute('aria-pressed', String(current === RECENT));
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = (label: string, group: string) => terms.every(term => fold(`${label} ${group}`).includes(term));
    const row = ({ ref, label }: { ref: ComposerRef; label: string }) => {
      const insert = button(label, () => actions.add(ref), `Ajouter ${label} sur une piste ou le glisser sur la ligne de temps`);
      insert.draggable = !replacing;
      if (replacing) insert.title = `Remplacer le son par ${label}`;
      insert.dataset.compoSound = ref;
      insert.ondragstart = event => {
        if (!event.dataTransfer) return;
        event.dataTransfer.setData(COMPOSER_DRAG, ref);
        event.dataTransfer.effectAllowed = 'copy';
        actions.dragStart(ref);
      };
      insert.ondragend = actions.dragEnd;
      const preview = button('', () => actions.preview(ref), `Écouter ${label}`);
      preview.ariaLabel = `Écouter ${label}`;
      preview.insertAdjacentHTML('afterbegin', icon('play'));
      return el('div', { className: 'compo-catalogue-row' }, insert, preview);
    };
    const predicate = searchPredicate(searchKey);
    const bankStatus = () => failed
      ? button('Réessayer de charger la banque', () => { failed = false; refresh(); })
      : el('p', { className: 'hint', role: 'status' }, 'Chargement de la banque ZzFX…');
    if (current === RECENT) {
      const usable = new Map(groups.flatMap(group => group.entries.filter(entry => matches(entry.label, group.label)).map(entry => [entry.ref, entry] as const)));
      const rows = recentRefs.flatMap(ref => {
        const entry = usable.get(ref);
        const recipe = bank?.get(ref);
        return entry ? [row(entry)] : recipe && predicate(recipe) ? [row({ ref, label: recipe.label })] : [];
      });
      result.replaceChildren(...rows, ...(wantsBank && !bank ? [bankStatus()] : !rows.length
        ? [el('p', { className: 'hint' }, terms.length ? 'Aucun son récent ne correspond.' : 'Les derniers sons ajoutés à une piste apparaîtront ici.')]
        : []));
      return;
    }
    const children: HTMLElement[] = groups.flatMap(group => {
      if (current && group.label !== current) return [];
      const entries = group.entries.filter(entry => matches(entry.label, group.label));
      if (!entries.length) return [];
      const section = el('details', { open: Boolean(current || terms.length || expanded.has(group.label)) }, el('summary', {}, `${group.label} · ${entries.length}`));
      section.ontoggle = () => {
        if (family.value || search.value.trim() || !section.isConnected) return;
        if (section.open) expanded.add(group.label);
        else expanded.delete(group.label);
      };
      section.append(...entries.map(row));
      return [section];
    });
    if (wantsBank) {
      const section = el('section', { className: 'compo-bank', ariaLabel: 'Banque de recettes ZzFX' });
      if (!bank) section.append(bankStatus());
      else {
        const category = current.startsWith(FAMILY_PREFIX) ? current.slice(FAMILY_PREFIX.length) as Category : undefined;
        const nativeIds = new Set(native.flatMap(group => group.entries.map(entry => entry.ref)));
        const matches = [...bank].filter(([ref, entry]) => (!category || entry.category === category) && predicate(entry) && (bankScope || !nativeIds.has(ref)));
        const shown = matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
        section.append(el('h4', {}, `Banque ZzFX · ${matches.length}`));
        if (shown.some(([, entry]) => entry.category === 'PAR')) {
          section.append(el('p', { className: 'hint' }, 'Parlé · expérimental — cherchez un mot ou /ɛ̃/.'));
        }
        if (!matches.length) section.append(el('p', { className: 'hint' }, 'Aucune recette ne correspond.'));
        if (category === 'PAR' && !searchKey && !replacing) section.append(models);
        let subgroup = '';
        for (const [ref, entry] of shown) {
          if (category === 'PAR' && subgroup !== entry.subcategory) {
            subgroup = entry.subcategory;
            section.append(el('h4', {}, subgroup));
          }
          section.append(row({ ref, label: entry.label }));
        }
        if (matches.length > PAGE_SIZE) {
          const flip = (offset: number, label: string) => {
            page += offset;
            refresh();
            (result.querySelector<HTMLElement>(`[data-bank-page="${label}"]:not(:disabled)`)
              ?? result.querySelector<HTMLElement>('[data-bank-page]:not(:disabled)'))?.focus();
          };
          const prev = button('←', () => flip(-1, 'prev'), 'Recettes précédentes');
          prev.ariaLabel = 'Recettes précédentes'; prev.dataset.bankPage = 'prev'; prev.disabled = page === 0;
          const next = button('→', () => flip(1, 'next'), 'Recettes suivantes');
          next.ariaLabel = 'Recettes suivantes'; next.dataset.bankPage = 'next'; next.disabled = (page + 1) * PAGE_SIZE >= matches.length;
          section.append(el('div', { className: 'compo-bank-pages' }, prev, el('span', {}, `${page + 1} / ${Math.ceil(matches.length / PAGE_SIZE)}`), next));
        }
      }
      children.push(section);
    } else if (!current) children.unshift(el('div', { className: 'compo-bank-entry' }, button('Explorer la banque ZzFX', openBank)));
    result.replaceChildren(...(children.length ? children : [el('p', { className: 'hint' }, 'Aucun son ne correspond.')]));
  };
  search.oninput = refresh;
  family.onchange = refresh;
  refresh();
  const remember = (ref: ComposerRef) => {
    const previous = recentRefs.indexOf(ref);
    if (previous === 0) return;
    if (previous !== -1) recentRefs.splice(previous, 1);
    recentRefs.unshift(ref);
    if (recentRefs.length > 8) recentRefs.pop();
    if (family.value !== RECENT) return;
    const active = document.activeElement as HTMLElement | null;
    const restore = result.contains(active) && active?.dataset.compoSound === ref;
    refresh();
    if (restore) [...result.querySelectorAll<HTMLButtonElement>('[data-compo-sound]')].find(item => item.dataset.compoSound === ref)?.focus();
  };
  return {
    pane, remember,
    showSpeech() { family.value = FAMILY_PREFIX + 'PAR'; refresh(); },
    setReplacing(active: boolean) {
      replacing = active;
      refresh();
      if (active) search.focus();
    },
    recipe: (ref: ComposerRef) => bank?.get(ref),
    makeVariant: (ref: ComposerRef) => { const entry = bank?.get(ref); return entry && variant(entry); },
  };
}
