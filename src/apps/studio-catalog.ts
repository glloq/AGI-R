import { pieceOptions } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { knownModels } from '../content/model-pieces';
export { catalogMarkup } from './studio-markup';

/**
 * Universal catalogue of AGI-R Studio: what can be added to the room, nothing else. Every element
 * uses the same drag-and-drop placement; its category only decides where it may land (see
 * pieceMount). Materials and textures are settings of the selection: they are chosen in the
 * inspector (docs/20-agir-studio.md, « Responsabilités des panneaux »). Only elements the engine
 * really supports are listed: missing families are tracked in docs/20, not faked here.
 */
const categories: readonly { id: string; label: string; match: (value: string) => boolean }[] = [
  { id: 'construction', label: 'Construction', match: value => ['block', 'surfaced-block', 'partition', 'ramp', 'stairs', 'bank', 'bump', 'jump-step', 'kit:pillar', 'kit:platform-plate', 'kit:platform-block', 'kit:girder', 'kit:pipe-vertical', 'kit:pipe-horizontal'].includes(value) },
  { id: 'furniture', label: 'Mobilier', match: value => ['kit:table', 'kit:chair', 'kit:shelf', 'kit:workbench', 'kit:locker', 'kit:server-rack', 'kit:monitor', 'kit:desk-lamp', 'kit:sofa', 'kit:bookcase', 'kit:filing-cabinet', 'kit:whiteboard', 'kit:desk', 'kit:office-chair', 'kit:armchair', 'kit:coffee-table', 'kit:rug', 'kit:tv-stand', 'kit:coat-rack', 'kit:corkboard', 'kit:storage-rack'].includes(value) },
  { id: 'kitchen', label: 'Cuisine et pause', match: value => ['kit:fridge', 'kit:kitchen-counter', 'kit:coffee-machine', 'kit:microwave', 'kit:vending-machine', 'kit:water-cooler'].includes(value) },
  { id: 'equipment', label: 'Équipement', match: value => ['kit:microscope', 'kit:beaker-rack', 'kit:computer-tower', 'kit:printer', 'kit:drill-press', 'kit:conveyor', 'kit:optical-table', 'kit:lens-mount', 'kit:generator', 'kit:tank'].includes(value) },
  { id: 'objects', label: 'Objets', match: value => ['portable', 'floppy', 'photo-floppy', 'kit:cargo-crate', 'kit:toolbox', 'kit:barrel', 'kit:cable-reel', 'kit:pallet', 'kit:traffic-cone', 'kit:plant', 'kit:trash-bin', 'kit:clock', 'kit:cardboard-box', 'kit:stacked-boxes'].includes(value) },
  { id: 'mechanisms', label: 'Mécanismes', match: value => ['switch', 'door', 'lift', 'lever', 'crank', 'selector', 'step-button', 'keypad', 'gear', 'slider', 'timed-button', 'counter', 'push-block', 'plate', 'weight-plate', 'security-camera', 'speaker'].includes(value) },
  { id: 'signals', label: 'Électricité et signaux', match: value => ['lamp', 'and', 'or', 'xor', 'not', 'latch', 'signal-timer', 'sequence', 'compare', 'sum', 'number-select', 'to-number'].includes(value) },
  { id: 'optics', label: 'Optique', match: value => ['portable-mirror', 'mirror', 'mirror-concave', 'mirror-convex', 'lens-convex', 'lens-concave', 'lens-cylinder', 'diaphragm', 'photo-matrix', 'photo-projector', 'beam-splitter', 'prism', 'optical-carriage', 'gimbal-mirror', 'portable-lens', 'light-sensor', 'laser', 'projector', 'receiver', 'optical-filter', 'facing-sensor'].includes(value) },
  { id: 'lighting', label: 'Éclairage', match: value => ['ceiling-light', 'spot-light'].includes(value) },
  { id: 'displays', label: 'Affichage', match: value => ['poster', 'painting', 'photo', 'plan', 'document'].includes(value) },
  { id: 'puzzles', label: 'Énigmes', match: value => ['decal', 'kit:sign', 'kit:keypad'].includes(value) },
  { id: 'gameplay', label: 'Gameplay', match: value => ['ai-console', 'terminal', 'module', 'exit', 'zone'].includes(value) },
  { id: 'decor', label: 'Décor', match: value => value.startsWith('kit:') },
];

/**
 * Families shown as chips above the catalogue, each made of a few categories (shown as small
 * headings): seven choices instead of fifteen folded lists. The search looks in every family.
 */
export const catalogFamilies: readonly { id: string; label: string; categories: readonly string[] }[] = [
  { id: 'construction', label: 'Construction', categories: ['Construction'] },
  { id: 'furniture', label: 'Mobilier et objets', categories: ['Mobilier', 'Cuisine et pause', 'Objets', 'Décor'] },
  { id: 'equipment', label: 'Équipement', categories: ['Équipement'] },
  { id: 'mechanisms', label: 'Mécanismes et signaux', categories: ['Mécanismes', 'Électricité et signaux', 'Gameplay'] },
  { id: 'light', label: 'Lumière et optique', categories: ['Éclairage', 'Optique'] },
  { id: 'displays', label: 'Affichage et indices', categories: ['Affichage', 'Énigmes'] },
  { id: 'prefabs', label: 'Assemblages', categories: ['Prefabs'] },
  // Models imported from Blender (docs/37), stored in this browser.
  { id: 'models', label: 'Mes modèles', categories: ['Modèles importés'] },
];

export interface CatalogEntry { readonly value: string; readonly label: string; readonly category: string }

/** Every catalogue entry: palette pieces, kit decor and prefabs. */
export function catalogEntries(): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const [value, label] of pieceOptions()) {
    const category = categories.find(item => item.match(value));
    if (category) entries.push({ value, label: label.replace(/^Décor · /, ''), category: category.label });
  }
  for (const [key, prefab] of Object.entries(prefabLibrary)) entries.push({ value: `prefab:${key}`, label: prefab.label, category: 'Prefabs' });
  for (const model of knownModels()) entries.push({ value: `model:${model.id}`, label: model.label, category: 'Modèles importés' });
  return entries;
}


/**
 * Builds the catalogue panel. Dragging an entry previews its placement in the view; a click adds
 * it at the centre of the view.
 */
export function mountCatalog(root: HTMLElement, actions: {
  dragStart(value: string): void;
  dragEnd(): void;
  add(value: string): void;
}) {
  const groups = root.querySelector<HTMLElement>('[data-catalog-groups]')!;
  const search = root.querySelector<HTMLInputElement>('[data-catalog-search]')!;
  const normalise = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const pictures = new Map<string, string>();
  const controller = new AbortController();
  let requested = false;

  /**
   * Pictures are rendered once, progressively, after the catalogue is first shown: never while
   * it is hidden, so a start in play mode does not render ~140 pictures in a second WebGL context
   * (docs/32 § 6, C4). The entries on screen come first.
   */
  let shownOnce = typeof IntersectionObserver === 'undefined';
  const watch = shownOnce ? undefined : new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    shownOnce = true;
    watch?.disconnect();
    render();
  });
  watch?.observe(groups);
  async function loadPictures(values: readonly string[]) {
    if (requested || !shownOnce) return;
    requested = true;
    const { renderThumbnails, pictureOf } = await import('../rendering/thumbnails');
    for (const value of values) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    // Imported models bring the picture rendered by the importer.
    await renderThumbnails(values.filter(value => !value.startsWith('model:')), show, controller.signal);
  }

  function show(value: string, url: string) {
    pictures.set(value, url);
    for (const image of groups.querySelectorAll<HTMLImageElement>(`[data-catalog-item="${CSS.escape(value)}"] img`)) image.src = url;
  }

  /** The family shown when the search is empty (Construction first: walls and blocks). */
  let family = catalogFamilies[0]!.id;
  const chips = root.querySelector<HTMLElement>('[data-catalog-families]')!;
  for (const item of catalogFamilies) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.catalogFamily = item.id;
    chip.textContent = item.label;
    chip.onclick = () => {
      family = item.id;
      search.value = '';
      render();
    };
    chips.append(chip);
  }

  function render() {
    const entries = catalogEntries();
    const query = normalise(search.value.trim());
    for (const chip of chips.querySelectorAll<HTMLButtonElement>('[data-catalog-family]')) {
      chip.setAttribute('aria-pressed', String(!query && chip.dataset.catalogFamily === family));
    }
    // Every element is in the page (pictures load once); only the chosen family, or the search
    // results across all families, are shown.
    groups.replaceChildren(...catalogFamilies.flatMap(item => item.categories.flatMap(category => {
      const all = entries.filter(entry => entry.category === category);
      if (!all.length) return [];
      const shown = all.filter(entry => query ? normalise(`${entry.label} ${category} ${item.label}`).includes(query) : item.id === family);
      const section = document.createElement('section');
      section.dataset.catalogCategory = category;
      section.hidden = !shown.length;
      const heading = document.createElement('h3');
      heading.textContent = `${category} (${shown.length})`;
      const list = document.createElement('ul');
      for (const entry of all) {
        const row = document.createElement('li');
        row.hidden = !shown.includes(entry);
        const button = document.createElement('button');
        button.type = 'button';
        button.draggable = true;
        button.dataset.catalogItem = entry.value;
        button.title = `${entry.label} : glisser dans la vue, ou cliquer pour ajouter au centre`;
        // The picture is the main cue; the caption keeps the element findable and accessible.
        const image = document.createElement('img');
        image.alt = '';
        image.width = image.height = 64;
        image.draggable = false;
        const known = pictures.get(entry.value) ?? (entry.value.startsWith('model:') ? knownModels().find(model => `model:${model.id}` === entry.value)?.picture : undefined);
        if (known) image.src = known;
        const caption = document.createElement('span');
        caption.textContent = entry.label;
        button.append(image, caption);
        button.ondragstart = event => {
          event.dataTransfer?.setData('application/x-agir', entry.value);
          event.dataTransfer?.setData('text/plain', entry.label);
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'copy';
            if (image.complete && image.naturalWidth) event.dataTransfer.setDragImage(image, 32, 32);
          }
          actions.dragStart(entry.value);
        };
        button.ondragend = () => actions.dragEnd();
        button.onclick = () => actions.add(entry.value);
        row.append(button);
        list.append(row);
      }
      section.append(heading, list);
      return [section];
    })));
    // The family or search results on screen first, then the rest of the catalogue.
    const visible = new Set([...groups.querySelectorAll<HTMLElement>('li:not([hidden]) [data-catalog-item]')].map(button => button.dataset.catalogItem!));
    void loadPictures([...visible, ...entries.map(entry => entry.value).filter(value => !visible.has(value))]);
  }
  search.oninput = () => render();
  render();
  return { refresh: () => render(), dispose: () => { watch?.disconnect(); controller.abort(); } };
}
