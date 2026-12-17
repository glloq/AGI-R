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

export function composerCatalogue(
  groups: ReturnType<typeof composerGroups>,
  actions: { add: (ref: ComposerRef) => void; preview: (ref: ComposerRef) => void },
) {
  const search = el('input', { type: 'search', placeholder: 'Chercher un son…', ariaLabel: 'Chercher dans le catalogue' });
  const result = el('div', { className: 'compo-catalogue-list' });
  const pane = el('section', { className: 'compo-catalogue', ariaLabel: 'Catalogue du compositeur' }, el('h3', {}, 'Catalogue'), search, result);
  const expanded = new Set(['Robot', 'ZzFX']);
  const refresh = () => {
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
    const children = groups.flatMap(group => {
      const entries = group.entries.filter(entry => terms.every(term => fold(`${entry.label} ${group.label}`).includes(term)));
      if (!entries.length) return [];
      const section = el('details', { open: terms.length > 0 || expanded.has(group.label) }, el('summary', {}, `${group.label} · ${entries.length}`));
      section.ontoggle = () => {
        if (search.value.trim() || !section.isConnected) return;
        if (section.open) expanded.add(group.label);
        else expanded.delete(group.label);
      };
      for (const { ref, label } of entries) {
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
        section.append(el('div', { className: 'compo-catalogue-row' }, insert, preview));
      }
      return [section];
    });
    result.replaceChildren(...(children.length ? children : [el('p', { className: 'hint' }, 'Aucun son ne correspond.')]));
  };
  search.oninput = refresh;
  refresh();
  return pane;
}
