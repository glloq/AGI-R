import { pieceOptions } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { surfaceMaterials } from '../content/surface-materials';

/**
 * Universal catalogue of AGI-R Studio. Every element uses the same drag-and-drop placement; its
 * category only decides where it may land (see pieceMount). Only elements the engine really
 * supports are listed: missing families are tracked in docs/20-agir-studio.md, not faked here.
 */
const categories: readonly { id: string; label: string; match: (value: string) => boolean }[] = [
  { id: 'construction', label: 'Construction', match: value => ['block', 'surfaced-block', 'partition', 'ramp', 'stairs', 'bank', 'bump', 'jump-step', 'kit:pillar', 'kit:platform-plate', 'kit:platform-block', 'kit:girder', 'kit:pipe-vertical', 'kit:pipe-horizontal'].includes(value) },
  { id: 'furniture', label: 'Mobilier', match: value => ['kit:table', 'kit:chair', 'kit:shelf', 'kit:workbench', 'kit:locker', 'kit:server-rack', 'kit:monitor', 'kit:desk-lamp', 'kit:sofa', 'kit:bookcase', 'kit:filing-cabinet', 'kit:whiteboard', 'kit:desk', 'kit:office-chair', 'kit:armchair', 'kit:coffee-table', 'kit:rug', 'kit:tv-stand', 'kit:coat-rack', 'kit:corkboard', 'kit:storage-rack'].includes(value) },
  { id: 'kitchen', label: 'Cuisine et pause', match: value => ['kit:fridge', 'kit:kitchen-counter', 'kit:coffee-machine', 'kit:microwave', 'kit:vending-machine', 'kit:water-cooler'].includes(value) },
  { id: 'equipment', label: 'Équipement', match: value => ['kit:microscope', 'kit:beaker-rack', 'kit:computer-tower', 'kit:printer', 'kit:drill-press', 'kit:conveyor', 'kit:optical-table', 'kit:lens-mount', 'kit:generator', 'kit:tank'].includes(value) },
  { id: 'objects', label: 'Objets', match: value => ['portable', 'floppy', 'kit:cargo-crate', 'kit:toolbox', 'kit:barrel', 'kit:cable-reel', 'kit:pallet', 'kit:traffic-cone', 'kit:plant', 'kit:trash-bin', 'kit:clock', 'kit:cardboard-box', 'kit:stacked-boxes'].includes(value) },
  { id: 'mechanisms', label: 'Mécanismes', match: value => ['switch', 'door', 'lift', 'lever', 'crank', 'gear', 'slider', 'timed-button', 'counter', 'push-block', 'plate', 'weight-plate'].includes(value) },
  { id: 'signals', label: 'Électricité et signaux', match: value => ['lamp', 'and', 'or', 'xor', 'not', 'latch', 'signal-timer', 'sequence'].includes(value) },
  { id: 'optics', label: 'Optique', match: value => ['portable-mirror', 'mirror', 'light-sensor', 'laser', 'projector', 'receiver', 'optical-filter', 'facing-sensor'].includes(value) },
  { id: 'lighting', label: 'Éclairage', match: value => ['ceiling-light', 'spot-light'].includes(value) },
  { id: 'displays', label: 'Affichage', match: value => ['poster', 'painting', 'photo', 'plan', 'document'].includes(value) },
  { id: 'puzzles', label: 'Énigmes', match: value => ['decal', 'kit:sign', 'kit:keypad'].includes(value) },
  { id: 'gameplay', label: 'Gameplay', match: value => ['ai-console', 'terminal', 'module', 'exit', 'zone'].includes(value) },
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
  const pictures = new Map<string, string>();
  const controller = new AbortController();
  let requested = false;

  /** Pictures are rendered once, progressively, after the catalogue is first shown. */
  async function loadPictures(values: readonly string[]) {
    if (requested) return;
    requested = true;
    const { renderThumbnails, pictureOf } = await import('../rendering/thumbnails');
    for (const value of values) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    await renderThumbnails(values, show, controller.signal);
    // Bundled images and imported textures: their own picture.
    const { pictureImage } = await import('../loading/pictures');
    for (const value of values.filter(item => item.startsWith('material:tex-') || item.startsWith('material:img-'))) {
      const image = await pictureImage(value.slice(9)).catch(() => undefined);
      if (!image || controller.signal.aborted) continue;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      canvas.getContext('2d')?.drawImage(image, 0, 0, 96, 96);
      show(value, canvas.toDataURL('image/png'));
    }
  }

  function show(value: string, url: string) {
    pictures.set(value, url);
    for (const image of groups.querySelectorAll<HTMLImageElement>(`[data-catalog-item="${CSS.escape(value)}"] img`)) image.src = url;
  }

  async function render() {
    const entries = catalogEntries();
    for (const texture of await actions.textures()) entries.push({ value: `material:${texture.id}`, label: `${texture.id.startsWith('img-') ? 'Image' : 'Texture'} · ${texture.label}`, category: 'Matériaux' });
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
        button.dataset.catalogItem = item.value;
        button.title = item.value.startsWith('material:') ? `${item.label} : glisser sur une face (mur, sol, plafond, bloc)` : `${item.label} : glisser dans la vue, ou cliquer pour ajouter au centre`;
        // The picture is the main cue; the caption keeps the element findable and accessible.
        const image = document.createElement('img');
        image.alt = '';
        image.width = image.height = 64;
        image.draggable = false;
        const known = pictures.get(item.value);
        if (known) image.src = known;
        const caption = document.createElement('span');
        caption.textContent = item.label;
        button.append(image, caption);
        button.ondragstart = event => {
          event.dataTransfer?.setData('application/x-agir', item.value);
          event.dataTransfer?.setData('text/plain', item.label);
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'copy';
            if (image.complete && image.naturalWidth) event.dataTransfer.setDragImage(image, 32, 32);
          }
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
    void loadPictures(entries.map(entry => entry.value));
  }
  search.oninput = () => void render();
  void render();
  return { refresh: () => void render(), dispose: () => controller.abort() };
}
