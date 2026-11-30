import { pieceOptions } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { surfaceMaterials } from '../content/surface-materials';

/**
 * Universal catalogue of AGI-R Studio. Every element uses the same drag-and-drop placement; its
 * category only decides where it may land (see pieceMount). Only elements the engine really
 * supports are listed: missing families are tracked in docs/20-agir-studio.md, not faked here.
 */
const categories: readonly { id: string; label: string; match: (value: string) => boolean }[] = [
  { id: 'construction', label: 'Construction', match: value => ['block', 'surfaced-block', 'partition', 'ramp', 'kit:pillar', 'kit:platform-plate', 'kit:platform-block', 'kit:girder', 'kit:pipe-vertical', 'kit:pipe-horizontal'].includes(value) },
  { id: 'furniture', label: 'Mobilier', match: value => ['kit:table', 'kit:chair', 'kit:shelf', 'kit:workbench', 'kit:locker', 'kit:server-rack', 'kit:monitor', 'kit:desk-lamp'].includes(value) },
  { id: 'objects', label: 'Objets', match: value => ['portable', 'floppy', 'kit:cargo-crate', 'kit:toolbox', 'kit:barrel', 'kit:cable-reel', 'kit:pallet', 'kit:traffic-cone'].includes(value) },
  { id: 'mechanisms', label: 'Mécanismes', match: value => ['switch', 'door', 'lift'].includes(value) },
  { id: 'signals', label: 'Électricité et signaux', match: value => ['lamp'].includes(value) },
  { id: 'optics', label: 'Optique', match: value => ['portable-mirror', 'light-sensor'].includes(value) },
  { id: 'lighting', label: 'Éclairage', match: value => ['ceiling-light', 'spot-light'].includes(value) },
  { id: 'puzzles', label: 'Énigmes', match: value => ['decal', 'kit:sign', 'kit:keypad'].includes(value) },
  { id: 'gameplay', label: 'Gameplay', match: value => ['ai-console'].includes(value) },
  { id: 'decor', label: 'Décor', match: value => value.startsWith('kit:') },
];

export interface CatalogEntry { readonly value: string; readonly label: string; readonly category: string }

/** Every catalogue entry: palette pieces, kit decor, prefabs and materials. */
export function catalogEntries(): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const [value, label] of pieceOptions()) {
    const category = categories.find(item => item.match(value));
    if (category) entries.push({ value, label: label.replace(/^Décor · /, ''), category: category.label });
  }
  for (const [key, prefab] of Object.entries(prefabLibrary)) entries.push({ value: `prefab:${key}`, label: prefab.label, category: 'Prefabs' });
  for (const [id, material] of Object.entries(surfaceMaterials)) entries.push({ value: `material:${id}`, label: material.label, category: 'Matériaux' });
  return entries;
}

export const catalogMarkup = `
  <h2>Catalogue</h2>
  <label>Rechercher <input type="search" data-catalog-search placeholder="table, porte, béton…"></label>
  <p class="hint" data-catalog-hint>Glissez un élément dans la vue 3D (mode Édition). Vert : placement valide ; rouge : collision ou surface interdite.</p>
  <div class="catalog-groups" data-catalog-groups></div>`;

/**
 * Builds the catalogue panel. Dragging an entry previews its placement in the view; a click adds
 * it at the centre of the view. `textures` adds imported textures to the materials.
 */
export function mountCatalog(root: HTMLElement, actions: {
  dragStart(value: string): void;
  dragEnd(): void;
  add(value: string): void;
  textures(): Promise<readonly { id: string; label: string }[]>;
}) {
  const groups = root.querySelector<HTMLElement>('[data-catalog-groups]')!;
  const search = root.querySelector<HTMLInputElement>('[data-catalog-search]')!;
  const normalise = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  async function render() {
    const entries = catalogEntries();
    for (const texture of await actions.textures()) entries.push({ value: `material:${texture.id}`, label: `Texture · ${texture.label}`, category: 'Matériaux' });
    const query = normalise(search.value.trim());
    const order = [...categories.map(item => item.label).filter(label => label !== 'Décor'), 'Décor', 'Prefabs', 'Matériaux'];
    groups.replaceChildren(...order.flatMap(category => {
      const items = entries.filter(entry => entry.category === category && (!query || normalise(`${entry.label} ${category}`).includes(query)));
      if (!items.length) return [];
      const details = document.createElement('details');
      details.open = Boolean(query) || category === 'Construction' || category === 'Mobilier';
      const summary = document.createElement('summary');
      summary.textContent = `${category} (${items.length})`;
      const list = document.createElement('ul');
      for (const item of items) {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.draggable = true;
        button.textContent = item.label;
        button.dataset.catalogItem = item.value;
        button.title = item.value.startsWith('material:') ? 'Glisser sur une face (mur, sol, plafond, bloc)' : 'Glisser dans la vue, ou cliquer pour ajouter au centre';
        button.ondragstart = event => {
          event.dataTransfer?.setData('application/x-agir', item.value);
          event.dataTransfer?.setData('text/plain', item.label);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
          actions.dragStart(item.value);
        };
        button.ondragend = () => actions.dragEnd();
        button.onclick = () => actions.add(item.value);
        row.append(button);
        list.append(row);
      }
      details.append(summary, list);
      return [details];
    }));
  }
  search.oninput = () => void render();
  void render();
  return { refresh: () => void render() };
}
