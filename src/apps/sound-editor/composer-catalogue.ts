import type { Cue, VariantId } from '../../audio/cues';
import { componentKind, soundDependencies } from '../../content/sound-bank';
import type { Room } from '../../content/room';
import { button, el } from '../dom';
import { icon } from '../icons';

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

export function composerCatalogue(
  groups: ReturnType<typeof composerGroups>,
  actions: { add: (ref: ComposerRef) => void; preview: (ref: ComposerRef) => void },
) {
  const search = el('input', { type: 'search', placeholder: 'Chercher un son…', ariaLabel: 'Chercher dans le catalogue' });
  const family = el('select', { className: 'compo-catalogue-filter', ariaLabel: 'Famille de sons' });
  const recent = button('Récents', () => {
    family.value = family.value === RECENT ? '' : RECENT;
    refresh();
  }, 'Afficher les derniers sons ajoutés à une piste');
  const result = el('div', { className: 'compo-catalogue-list' });
  const pane = el('section', { className: 'compo-catalogue', ariaLabel: 'Catalogue du compositeur' },
    el('h3', {}, 'Catalogue'), search, el('div', { className: 'compo-catalogue-filters' }, family, recent), result);
  const expanded = new Set(['Robot', 'ZzFX']);
  const refresh = () => {
    const value = family.value;
    family.replaceChildren(el('option', { value: '' }, 'Toutes les familles'), el('option', { value: RECENT }, 'Sons récents'),
      ...groups.filter(group => group.entries.length).map(group => el('option', { value: group.label }, group.label)));
    family.value = value === RECENT || groups.some(group => group.label === value && group.entries.length) ? value : '';
    const current = family.value;
    recent.setAttribute('aria-pressed', String(current === RECENT));
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = (label: string, group: string) => terms.every(term => fold(`${label} ${group}`).includes(term));
    const row = ({ ref, label }: { ref: ComposerRef; label: string }) => {
      const insert = button(label, () => actions.add(ref), `Ajouter ${label} sur une piste ou le glisser sur la ligne de temps`);
      insert.draggable = true;
      insert.dataset.compoSound = ref;
      insert.ondragstart = event => {
        if (!event.dataTransfer) return;
        event.dataTransfer.setData(COMPOSER_DRAG, ref);
        event.dataTransfer.effectAllowed = 'copy';
      };
      const preview = button('', () => actions.preview(ref), `Écouter ${label}`);
      preview.ariaLabel = `Écouter ${label}`;
      preview.insertAdjacentHTML('afterbegin', icon('play'));
      return el('div', { className: 'compo-catalogue-row' }, insert, preview);
    };
    if (current === RECENT) {
      const usable = new Map(groups.flatMap(group => group.entries.filter(entry => matches(entry.label, group.label)).map(entry => [entry.ref, entry] as const)));
      const rows = recentRefs.flatMap(ref => { const entry = usable.get(ref); return entry ? [row(entry)] : []; });
      result.replaceChildren(...(rows.length ? rows : [el('p', { className: 'hint' }, terms.length ? 'Aucun son récent ne correspond.' : 'Les derniers sons ajoutés à une piste apparaîtront ici.')]));
      return;
    }
    const children = groups.flatMap(group => {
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
  return { pane, remember };
}
