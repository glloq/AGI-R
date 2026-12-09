import { isFlatDecor, pieceMount, pieceOptions } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { knownModels } from '../content/model-pieces';
import { FORM_FAMILIES, formLabel, formShapes } from '../content/forms';
import type { KitAssetId } from '../content/asset-kit';
import { ASSET_NAMES, ROUTE_PRESETS, type RouteAsset } from '../content/route-presets';
import { presetSwatch } from './route-tool';

/** Words an author may search for that the element's name does not say (docs/48, U1). */
const searchAliases: Readonly<Record<string, string>> = { 'ai-console': 'terminal du niveau programmable ordinateur', 'form:box': 'forme paramétrique', 'form:profile-i': 'poutrelle IPN', 'form:gear': 'roue dentée pignon' };
import { catalogFamilies as families, decorFunction, decorFunctions, itemValues, type CatalogItem, type DecorFunction } from '../content/catalog-sections';
export { catalogMarkup } from './studio-markup';

/*
 * Universal catalogue of AGI-R Studio: what can be added to the room, nothing else (docs/20 and
 * docs/engine/31). Its order is data (content/catalog-sections): families as chips, sections that
 * fold with their count, one tile per variant group with its variants behind « +N ». Decor is
 * sorted by room and filtered by function. Every element uses the same drag-and-drop placement;
 * materials and textures are settings of the selection, in the inspector.
 */

/** Families as chips: the data's, then the author's imported models (« Mes modèles », docs/37). */
export const catalogFamilies: readonly { id: string; label: string }[] = [
  ...families.map(({ id, label }) => ({ id, label })),
  { id: 'forms', label: 'Formes' },
  { id: 'models', label: 'Mes modèles' },
];

/**
 * The three parts of the catalogue (lot C3, docs/58): objects by family, ready-made assemblies,
 * and the routes drawn point by point in the view (markings, cables, pipes).
 */
export const catalogParts = [
  { id: 'objects', label: 'Objets', title: 'Objets du kit, mécanismes et modèles : glisser dans la vue' },
  { id: 'assemblies', label: 'Assemblages', title: 'Assemblages prêts : portes, énigmes, ateliers' },
  { id: 'routes', label: 'Tracés', title: 'Marquages au sol, câbles et tuyaux : un clic par point de passage dans la vue' },
] as const;
export type CatalogPart = (typeof catalogParts)[number]['id'];
const ROUTE_ASSETS: readonly RouteAsset[] = ['marking', 'cable', 'pipe', 'barrier', 'glow'];

export interface CatalogEntry {
  readonly value: string;
  readonly label: string;
  readonly family: string;
  /** Section key `family/section`. */
  readonly section: string;
  /** Section heading. */
  readonly category: string;
}

interface Section {
  readonly key: string;
  readonly family: string;
  readonly label: string;
  readonly items: readonly CatalogItem[];
}

function labels() {
  const names = new Map<string, string>(pieceOptions().map(([value, label]) => [value, label.replace(/^Décor · /, '')]));
  for (const [key, prefab] of Object.entries(prefabLibrary)) names.set(`prefab:${key}`, prefab.label);
  for (const model of knownModels()) names.set(`model:${model.id}`, model.label);
  for (const { id } of FORM_FAMILIES) for (const shape of formShapes(id)) names.set(`form:${shape}`, formLabel(shape));
  return names;
}

function sections(): Section[] {
  const list: Section[] = families.flatMap(family => family.sections.map(section => ({ key: `${family.id}/${section.id}`, family: family.id, label: section.label, items: section.items })));
  // Parametric forms (lot FP-1): their parameters stay editable in the inspector.
  for (const { id, label } of FORM_FAMILIES) list.push({ key: `forms/${id}`, family: 'forms', label, items: formShapes(id).map(shape => `form:${shape}`) });
  const models = knownModels().map(model => `model:${model.id}`);
  if (models.length) list.push({ key: 'models/imported', family: 'models', label: 'Modèles importés', items: models });
  return list;
}

/** Every catalogue entry, variants included, in screen order. */
export function catalogEntries(): CatalogEntry[] {
  const names = labels();
  return sections().flatMap(section => section.items.flatMap(itemValues).map(value => ({
    value, label: names.get(value) ?? value, family: section.family, section: section.key, category: section.label,
  })));
}

/** Functions of a decor entry for the filter: what it is, then where it goes. */
function functionsOf(value: string): DecorFunction[] {
  if (!value.startsWith('kit:')) return [];
  const asset = value.slice(4) as KitAssetId;
  const mount = pieceMount(value);
  return [decorFunction(asset), ...(mount === 'wall' ? ['mur' as const] : mount === 'ceiling' ? ['plafond' as const] : []), ...(isFlatDecor(asset) ? ['sol' as const] : [])];
}

/** The short name on a tile: a prefab's details in brackets stay in the tooltip. */
const shortName = (label: string) => label.replace(/\s*\(.*\)\s*$/, '');

/**
 * Builds the catalogue panel. Dragging an entry previews its placement in the view; a click adds
 * it at the centre of the view.
 */
export function mountCatalog(root: HTMLElement, actions: {
  dragStart(value: string): void;
  dragEnd(): void;
  add(value: string): void;
  /** The pointer or the keyboard is on an entry (its label and tile), or left it (undefined). */
  hover?(value: string | undefined, label?: string, anchor?: HTMLElement): void;
  /** A route model chosen in « Tracés »: draw it in the view, point by point (lot C3). */
  route?(asset: RouteAsset, preset: string): void;
}) {
  const groups = root.querySelector<HTMLElement>('[data-catalog-groups]')!;
  const search = root.querySelector<HTMLInputElement>('[data-catalog-search]')!;
  const normalise = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const pictures = new Map<string, string>();
  const controller = new AbortController();
  let requested = false;

  /**
   * Pictures are rendered once, progressively, after the catalogue is first shown: never while
   * it is hidden, so a start in play mode does not render ~600 pictures in a second WebGL context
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
    await renderThumbnails(values.filter(value => !value.startsWith('model:')), show, controller.signal, onScreen);
  }

  /** Entries shown now (open sections of the family or the search): their pictures come first. */
  const onScreen = () => [...groups.querySelectorAll<HTMLElement>('details[open] li:not([hidden]) [data-catalog-item]')].map(button => button.dataset.catalogItem!);

  function show(value: string, url: string) {
    pictures.set(value, url);
    for (const image of groups.querySelectorAll<HTMLImageElement>(`[data-catalog-item="${CSS.escape(value)}"] img`)) image.src = url;
  }

  /** The family shown when the search is empty (Construction first: walls and blocks). */
  let family = catalogFamilies[0]!.id;
  /** Decor function filter ('' = all). */
  let filter: DecorFunction | '' = '';
  /** Sections the author unfolded, and variant groups shown open (by their first value). */
  const opened = new Set<string>();
  const expanded = new Set<string>();

  /** The part shown (lot C3): objects by family, assemblies, or routes. */
  let part: CatalogPart = 'objects';
  const tabs = document.createElement('div');
  tabs.className = 'catalog-parts';
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Parties du catalogue');
  for (const item of catalogParts) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.dataset.catalogPart = item.id;
    tab.textContent = item.label;
    tab.title = item.title;
    tab.onclick = () => {
      part = item.id;
      search.value = '';
      if (part === 'assemblies') family = 'assemblies';
      else if (family === 'assemblies') family = catalogFamilies[0]!.id;
      render();
    };
    tabs.append(tab);
  }
  search.closest('label')!.before(tabs);
  const searchLabel = search.closest('label')!;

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
  // Function filter of the decor: a second row of chips, shown with the decor family.
  const filters = document.createElement('div');
  filters.className = 'catalog-functions';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filtrer le décor par fonction');
  filters.dataset.catalogFunctions = '';
  for (const [id, label] of [['', 'Tout'], ...decorFunctions.map(item => [item.id, item.label])] as [DecorFunction | '', string][]) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.catalogFunction = id;
    chip.textContent = label;
    chip.onclick = () => {
      filter = id;
      render();
    };
    filters.append(chip);
  }
  chips.after(filters);

  function tile(value: string, label: string, variants: number, groupKey: string | undefined) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.draggable = true;
    button.dataset.catalogItem = value;
    button.title = `${label}${variants ? ` (+${variants} variante${variants > 1 ? 's' : ''})` : ''} : glisser dans la vue, ou cliquer pour ajouter au centre`;
    // The picture is the main cue; the short caption keeps the element findable and accessible.
    const image = document.createElement('img');
    image.alt = '';
    image.width = image.height = 48;
    image.draggable = false;
    const known = pictures.get(value) ?? (value.startsWith('model:') ? knownModels().find(model => `model:${model.id}` === value)?.picture : undefined);
    if (known) image.src = known;
    const caption = document.createElement('span');
    caption.textContent = shortName(label);
    button.append(image, caption);
    button.ondragstart = event => {
      event.dataTransfer?.setData('application/x-agir', value);
      event.dataTransfer?.setData('text/plain', label);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'copy';
        if (image.complete && image.naturalWidth) event.dataTransfer.setDragImage(image, 24, 24);
      }
      actions.dragStart(value);
    };
    button.ondragend = () => actions.dragEnd();
    button.onclick = () => actions.add(value);
    if (actions.hover) {
      const hover = actions.hover;
      button.addEventListener('pointerenter', () => hover(value, shortName(label), button));
      button.addEventListener('focus', () => hover(value, shortName(label), button));
      button.addEventListener('pointerleave', () => hover(undefined));
      button.addEventListener('blur', () => hover(undefined));
    }
    row.append(button);
    if (variants && groupKey) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'catalog-more';
      more.dataset.catalogMore = groupKey;
      more.textContent = `+${variants}`;
      const open = expanded.has(groupKey);
      more.setAttribute('aria-expanded', String(open));
      more.title = open ? 'Masquer les variantes' : `Voir les ${variants + 1} variantes`;
      more.onclick = () => {
        if (expanded.has(groupKey)) expanded.delete(groupKey);
        else expanded.add(groupKey);
        render();
      };
      row.append(more);
    }
    return row;
  }

  /** « Tracés »: one section per asset, one tile per model; a click starts drawing it in the view. */
  function renderRoutes() {
    groups.replaceChildren(...ROUTE_ASSETS.map(asset => {
      const element = document.createElement('details');
      element.open = true;
      element.dataset.catalogSection = `routes/${asset}`;
      const heading = document.createElement('summary');
      const title = document.createElement('span');
      title.textContent = asset === 'marking' ? 'Marquages au sol' : asset === 'cable' ? 'Câbles' : asset === 'pipe' ? 'Tuyaux' : asset === 'barrier' ? 'Bordures et rambardes' : 'Balisage lumineux';
      const badge = document.createElement('span');
      badge.className = 'catalog-count';
      badge.textContent = String(ROUTE_PRESETS[asset].length);
      heading.append(title, badge);
      const list = document.createElement('ul');
      for (const preset of ROUTE_PRESETS[asset]) {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'catalog-route';
        button.dataset.catalogRoute = `${asset}:${preset.id}`;
        button.title = `${ASSET_NAMES[asset]} « ${preset.label} » : ${preset.help}. Cliquez puis posez ses points dans la vue (Entrée pour terminer)`;
        const swatch = document.createElement('span');
        swatch.className = 'route-swatch';
        swatch.style.setProperty('--swatch', presetSwatch(preset));
        if (asset === 'marking' && (preset.settings as { style?: string }).style === 'hazard') swatch.dataset.hazard = '';
        const caption = document.createElement('span');
        caption.textContent = preset.label;
        button.append(swatch, caption);
        button.onclick = () => actions.route?.(asset, preset.id);
        row.append(button);
        list.append(row);
      }
      element.append(heading, list);
      return element;
    }));
    const hint = document.createElement('p');
    hint.className = 'hint catalog-route-hint';
    hint.textContent = 'Choisissez un modèle, puis cliquez dans la vue un point par passage ; la fenêtre « Tracés » donne les étapes, « Relier deux objets » et la liste des tracés de la salle.';
    groups.append(hint);
  }

  function render() {
    for (const tab of tabs.querySelectorAll<HTMLButtonElement>('[data-catalog-part]')) tab.setAttribute('aria-pressed', String(tab.dataset.catalogPart === part));
    root.dataset.catalogPart = part;
    searchLabel.hidden = part === 'routes';
    chips.hidden = part !== 'objects';
    if (part === 'routes') {
      filters.hidden = true;
      renderRoutes();
      return;
    }
    const names = labels();
    const all = sections();
    const query = normalise(search.value.trim());
    for (const chip of chips.querySelectorAll<HTMLButtonElement>('[data-catalog-family]')) {
      chip.setAttribute('aria-pressed', String(!query && chip.dataset.catalogFamily === family));
      chip.hidden = chip.dataset.catalogFamily === 'assemblies' || (chip.dataset.catalogFamily === 'models' && !all.some(section => section.family === 'models'));
    }
    const filtering = !query && family === 'decor';
    filters.hidden = !filtering;
    for (const chip of filters.querySelectorAll<HTMLButtonElement>('[data-catalog-function]')) chip.setAttribute('aria-pressed', String(chip.dataset.catalogFunction === filter));
    const active = filtering && filter !== '';
    const matches = (value: string, section: Section) => normalise(`${names.get(value) ?? value} ${section.label} ${searchAliases[value] ?? ''}`).includes(query);

    // Every element is in the page (pictures load once); only the chosen family, or the search
    // results across all families, are shown. A search lists every matching variant on its own.
    groups.replaceChildren(...all.map(section => {
      const inFamily = section.family === family;
      const element = document.createElement('details');
      element.dataset.catalogSection = section.key;
      const list = document.createElement('ul');
      let count = 0;
      for (const item of section.items) {
        const values = itemValues(item);
        const groupKey = values.length > 1 ? values[0] : undefined;
        const kept = query ? values.filter(value => matches(value, section))
          : !inFamily ? [] : active ? values.filter(value => functionsOf(value).includes(filter as DecorFunction)) : values;
        const open = query || active || (groupKey !== undefined && expanded.has(groupKey));
        values.forEach((value, index) => {
          const visible = kept.includes(value) && (open || index === 0);
          const row = tile(value, names.get(value) ?? value, index === 0 && !query && !active ? values.length - 1 : 0, index === 0 ? groupKey : undefined);
          if (index > 0) row.classList.add('catalog-variant');
          row.hidden = !visible;
          list.append(row);
        });
        count += kept.length;
      }
      element.hidden = !count;
      const single = all.filter(other => other.family === section.family).length === 1;
      element.open = Boolean(query) || active || single || opened.has(section.key);
      element.ontoggle = () => {
        if (query || active || single) return;
        if (element.open) opened.add(section.key);
        else opened.delete(section.key);
      };
      const heading = document.createElement('summary');
      const title = document.createElement('span');
      title.textContent = section.label;
      const badge = document.createElement('span');
      badge.className = 'catalog-count';
      badge.textContent = String(count);
      heading.append(title, badge);
      element.append(heading, list);
      return element;
    }));
    // The family or search results on screen first, then the rest of the catalogue.
    const visible = new Set(onScreen());
    void loadPictures([...visible, ...all.flatMap(section => section.items.flatMap(itemValues)).filter(value => !visible.has(value))]);
  }
  search.oninput = () => render();
  render();
  return { refresh: () => render(), dispose: () => { watch?.disconnect(); controller.abort(); } };
}
