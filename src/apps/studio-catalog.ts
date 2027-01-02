import { isFlatDecor, pieceMount, pieceOptions } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { knownModels } from '../content/model-pieces';
import { movingSections } from '../content/moving-catalog';
import { FORM_FAMILIES, formLabel, formShapes } from '../content/forms';
import { drawnPictures } from './drawn-pictures';
import type { KitAssetId } from '../content/asset-kit';
import { clickTile } from './equipment-side';
import { TOOL_GROUPS } from './route-tool';

/** Other words for what the tools of « Outils » make (FINITION-9). */
const toolWords: Readonly<Record<string, string>> = {
  rooms: 'mur sol plafond plinthe pilier cloison étage meubler ameublement thème bureau', 'low-wall': 'mur bas brique', light: 'lumière veilleuse bandeau LED', ducts: 'tunnel passage aération', doors: 'ouverture sas',
  stairs: 'rampe marche', display: 'poster texte panneau document', machine: 'télévision moniteur', projector: 'image diaporama', speaker: 'enceinte voix', camera: 'surveillance', ambience: 'bruit musique',
  level: 'capsule fin arrivée recharge reprise', actuator: 'bouton levier interrupteur digicode plaque zone détection', platform: 'tapis robot trou tremplin', minigame: 'arcade borne jeu', enemy: 'compagnon ennemi CLERK slime jouet chien robot',
  notes: 'commentaire remarque mémo post-it à faire annotation', teleport: 'piège', furnishing: 'meuble étagère bureau', industry: 'machine bras palette', cable: 'câble prise fil gaine', pipe: 'tube conduite', barrier: 'barrière garde-corps cordon main', marking: 'ligne flèche peinture usure trace',
};

/** Words an author may search for that the element's name does not say (docs/48, U1). */
const searchAliases: Readonly<Record<string, string>> = {
  'ai-console': 'terminal du niveau programmable ordinateur', 'form:box': 'forme paramétrique', 'form:profile-i': 'poutrelle IPN', 'form:gear': 'roue dentée pignon',
  // RANGEMENT-1 (docs/182): other words for what R-01 meets, and the room of a lamp now sorted with the lamps.
  'z-pet': 'ami jouet peluche animal compagnon robot oiseau oreilles parle furby mascotte',
  clerk: 'greffier contrôle robot fixe dossier tampon passage conduit bureau', slime: 'ennemi monstre adversaire boule', capsule: 'début commencer apparition', exit: 'sortie arrivée finir terminer invisible point', checkpoint: 'sauvegarde respawn', 'capsule-station': 'batterie',
  ...Object.fromEntries(['old-robot', 'wreck-headless', 'wreck-tipped', 'wreck-crushed', 'wreck-scattered', 'wreck-overturned', 'wreck-trackless', 'wreck-burnt', 'wreck-rusted', 'wreck-halved', 'wreck-raised', 'wreck-opened', 'wreck-side-hit', 'wreck-front-hit', 'wreck-heap', 'wreck-chassis', 'robot-head', 'spare-track', 'wreck-arm', 'wreck-battery'].map(id => [`kit:${id}`, 'épave vieux robot cassé hors service casse'])),
  lift: 'plateforme élévatrice monte-charge', pit: 'vide piège chute', conveyor: 'tapis roulant', 'push-block': 'caisse à pousser', zone: 'détection présence', plate: 'dalle',
  'kit:quadruped': 'quadrupède compagnon animal personnage', 'kit:agv': 'chariot AGV', 'kit:drone': 'volant',
  'kit:desk-lamp': 'bureau', 'kit:architect-lamp': 'bureau', 'kit:exam-lamp': 'infirmerie', 'kit:safelight': 'laboratoire photo', 'kit:magnifier-lamp': 'atelier', 'kit:grow-lamp': 'serre', 'kit:hanging-neon': 'abandon',
  'kit:tv-stand': 'télévision', 'kit:ceiling-projector': 'réunion', 'kit:projection-screen': 'réunion',
};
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
 * The parts of the catalogue (lot C3, docs/58): objects by family, ready-made assemblies, and what
 * moves once placed (lot OU-2, réponse 305). The routes and the other guided tools left for the
 * « Outils » tab (lot OU-1, greg 2026-12-11).
 */
export const catalogParts = [
  { id: 'objects', label: 'Objets', title: 'Objets du kit, mécanismes et modèles : glisser dans la vue' },
  { id: 'assemblies', label: 'Assemblages', title: 'Assemblages prêts : portes, énigmes, ateliers' },
  { id: 'moving', label: 'En mouvement', title: 'Ce qui bouge une fois placé, seul ou sur commande : portes, trappes, ascenseurs, convoyeurs, bras (aussi dans leurs familles)' },
] as const;
export type CatalogPart = (typeof catalogParts)[number]['id'];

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
 * Builds the catalogue panel. Dragging an entry previews its placement in the view; a click
 * hands it to the pointer, Entrée adds it at the centre of the view.
 */
export function mountCatalog(root: HTMLElement, actions: {
  dragStart(value: string): void;
  dragEnd(): void;
  add(value: string): void;
  /** A tile clicked with the pointer: its object follows it until a click in the view (POSE-1, docs/250). */
  pick?(value: string, label: string): void;
  /** The pointer or the keyboard is on an entry (its label and tile), or left it (undefined). */
  hover?(value: string | undefined, label?: string, anchor?: HTMLElement): void;
  /** Opens a tool of « Outils » (its key): what is drawn there is no tile here. */
  openTool?(key: string): void;
}) {
  const groups = root.querySelector<HTMLElement>('[data-catalog-groups]')!;
  const search = root.querySelector<HTMLInputElement>('[data-catalog-search]')!;
  // FINITION-9: a search says which tool makes what is not a tile (« muret », « plinthe », « conduit »).
  const toolHits = document.createElement('p');
  toolHits.className = 'catalog-tools';
  toolHits.dataset.catalogTools = '';
  toolHits.hidden = true;
  groups.before(toolHits);
  const normalise = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const pictures = new Map<string, string>(drawnPictures);
  const controller = new AbortController();

  /**
   * A picture is rendered when its entry is first shown (docs/236): never while the catalogue is
   * hidden, so a start in play mode opens no second WebGL context (docs/32 § 6, C4), and never for
   * the sections left folded: the whole kit is over 800 pictures, some twenty seconds of drawing
   * under the hands of an author who opens three sections.
   */
  let shownOnce = typeof IntersectionObserver === 'undefined';
  const watch = shownOnce ? undefined : new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    shownOnce = true;
    watch?.disconnect();
    void loadPictures();
  });
  watch?.observe(groups);
  /** Entries asked for in this visit, pictured or not: none is asked twice. */
  const asked = new Set<string>();
  let loading = false;
  async function loadPictures() {
    if (loading || !shownOnce) return;
    loading = true;
    try {
      for (;;) {
        // Imported models bring the picture rendered by the importer.
        const values = onScreen().filter(value => !asked.has(value) && !drawnPictures.has(value) && !value.startsWith('model:'));
        if (!values.length || controller.signal.aborted) return;
        for (const value of values) asked.add(value);
        const { renderThumbnails } = await import('../rendering/thumbnails');
        await renderThumbnails(values, show, controller.signal, onScreen);
      }
    } finally {
      loading = false;
    }
  }

  /** Entries shown now (open sections of the family or the search). */
  const onScreen = () => [...groups.querySelectorAll<HTMLElement>('details[open]:not([hidden]) [data-catalog-item]')].map(button => button.dataset.catalogItem!);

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

  /** The part shown (lot C3): objects by family, assemblies, or what moves (lot OU-2). */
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
    button.title = `${label}${variants ? ` (+${variants} variante${variants > 1 ? 's' : ''})` : ''} : cliquer, puis cliquer sa place dans la vue ; ou glisser`;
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
    button.onclick = event => clickTile(actions, event, value, shortName(label));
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

  /** The tools whose name or other words answer a search of three letters or more. */
  const toolsFor = (query: string) => (query.length < 3 ? [] : TOOL_GROUPS.flatMap(group => group.tools)
    .filter(tool => tool.kind !== 'soon' && tool.under === undefined && normalise(`${tool.name} ${toolWords[tool.key] ?? ''}`).split(/[\s’']+/).some(word => word.startsWith(query.replace(/s$/, '')))).slice(0, 4));

  function render() {
    for (const tab of tabs.querySelectorAll<HTMLButtonElement>('[data-catalog-part]')) tab.setAttribute('aria-pressed', String(tab.dataset.catalogPart === part));
    root.dataset.catalogPart = part;
    chips.hidden = part !== 'objects';
    const names = labels();
    // « En mouvement » (lot OU-2): its own sections, all shown, no family chips.
    const moving = part === 'moving';
    // The family's name finds its elements too (« industrie », « robots »); not « décor », which is everything.
    const familyNames = new Map(catalogFamilies.filter(item => item.id !== 'decor').map(item => [item.id, item.label]));
    const all: Section[] = moving ? movingSections().map(section => ({ ...section, family: 'moving' })) : sections();
    const query = normalise(search.value.trim());
    for (const chip of chips.querySelectorAll<HTMLButtonElement>('[data-catalog-family]')) {
      chip.setAttribute('aria-pressed', String(!query && chip.dataset.catalogFamily === family));
      chip.hidden = chip.dataset.catalogFamily === 'assemblies' || (chip.dataset.catalogFamily === 'models' && !all.some(section => section.family === 'models'));
    }
    const filtering = !query && !moving && family === 'decor';
    filters.hidden = !filtering;
    for (const chip of filters.querySelectorAll<HTMLButtonElement>('[data-catalog-function]')) chip.setAttribute('aria-pressed', String(chip.dataset.catalogFunction === filter));
    const active = filtering && filter !== '';
    const matches = (value: string, section: Section) => normalise(`${names.get(value) ?? value} ${section.label} ${familyNames.get(section.family) ?? ''} ${searchAliases[value] ?? ''}`).includes(query);

    const tools = query && actions.openTool ? toolsFor(query) : [];
    toolHits.hidden = !tools.length;
    toolHits.replaceChildren('Dans « Outils » : ', ...tools.map(tool => {
      const open = document.createElement('button');
      open.type = 'button';
      open.dataset.catalogTool = tool.key;
      open.textContent = tool.name;
      open.onclick = () => actions.openTool!(tool.key);
      return open;
    }));
    // A search shows first the sections where the word is in a name, not only in a family (« robot »).
    if (query) {
      const named = new Set(all.filter(section => section.items.flatMap(itemValues).some(value => normalise(names.get(value) ?? value).split(/[\s’'(-]+/).some(word => word.startsWith(query)))));
      all.sort((a, b) => Number(named.has(b)) - Number(named.has(a)));
    }
    // Only the entries of the chosen family, or the search results across all families, are built.
    // A search lists every matching variant on its own.
    groups.replaceChildren(...all.map(section => {
      const inFamily = moving || section.family === family;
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
          if (!kept.includes(value) || !(open || index === 0)) return;
          const row = tile(value, names.get(value) ?? value, index === 0 && !query && !active ? values.length - 1 : 0, index === 0 ? groupKey : undefined);
          if (index > 0) row.classList.add('catalog-variant');
          list.append(row);
        });
        count += kept.length;
      }
      element.hidden = !count;
      const single = all.filter(other => other.family === section.family).length === 1;
      element.open = Boolean(query) || active || single || opened.has(section.key);
      element.ontoggle = () => {
        if (element.open) void loadPictures();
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
    void loadPictures();
  }
  search.oninput = () => render();
  render();
  return {
    refresh: () => render(),
    /** Shows the author's models: one was just published from « Meshs ». */
    showModels() {
      part = 'objects';
      family = 'models';
      search.value = '';
      render();
    },
    /** Shows a part. */
    showPart(next: CatalogPart) {
      if (part === next) return;
      part = next;
      search.value = '';
      render();
    },
    dispose: () => { watch?.disconnect(); controller.abort(); } };
}
