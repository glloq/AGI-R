import type { KitAssetId } from '../../content/asset-kit';
import { kitAssets, offeredKitIds } from '../../content/kit-catalog';
import type { AssetNode } from '../../content/mesh-asset';
import { primitives, type PrimitiveId } from '../../geometry/primitives';
import { catalogImage } from '../plan/kit-pictures';
import type { StoredModel } from '../../loading/model-store';
import { describeError } from '../../content/validation-messages';
import { kitFamilies, kitGroupOf, kitGroups, noteRecent, readRecent, RECENT_KEY, searchEntries, type Searchable } from './library-index';
import { button, h } from '../terminal-editor/dom';
import type { MeshEditorModel } from './model';
import type { AssetLibrary } from './persistence';
import type { PickedImage } from './picture-picker';
import { panelFor } from '../../content/mesh-asset-pictures';
import { movingSections } from '../../content/moving-catalog';
import { prefabLibrary } from '../../content/prefabs';
import { dressings } from '../../content/dressed-prefabs';
import { kitGameSetup } from '../../content/pieces';
import { MOVING_MACHINES, isMovingMachine, type MovingMachine } from '../../content/moving-machines';
import { assetKind } from './kind';
import type { MeshAsset } from '../../content/mesh-asset';

/** The animated assemblies of the catalogue (« En mouvement », lot MA-1): prefab keys, in catalogue order. */
function animatedAssemblies() {
  const keys = movingSections().flatMap(section => section.items.flatMap(item => (typeof item === 'string' ? [item] : [...item])));
  return [...new Set(keys.filter(value => value.startsWith('prefab:')).map(value => value.slice(7)))].filter(key => prefabLibrary[key]);
}

/**
 * Left column of the Meshs atelier (docs/53 § 5.1–5.2): the library (primitives with their
 * parameters, profiles, mechanical parts, the AGI-R kit, « Mes créations », imported models),
 * searchable (industrial colours are styles of a zone: Apparence, docs/59 § 5); the tree of the asset's elements;
 * the tools of the mode. One of the three at a time, chosen by the tabs on top (docs/106).
 */
export interface LibraryActions {
  open(id: string): Promise<void>;
  reference(id: string): void;
  editModel(model: StoredModel): Promise<void>;
  status(text: string): void;
  /** The atelier's own yes/no box (docs/59 § 3.2). */
  confirm(title: string, text: string, yes: string): Promise<boolean>;
  /** A piece of the assembly in a tab of its own (docs/59 § 4.3): a mesh, or the asset it references. */
  editPiece(node: string): void;
  /** An animated assembly of the catalogue opened as one mechanism asset (lot MA-1). */
  assembly(key: string): void;
  /** The workshop robot arm cut into its pieces, joints ready (lot AR-2): the example of « liaisons ». */
  riggedArm(): void;
  /** The game's yellow robot arm (the one of Complexe's animations), its six liaisons ready (lot BRAS-JAUNE). */
  yellowArm(): void;
  /** A machine of the line or a mobile robot of the kit, its moving parts and its cycle ready (MESHS-9). */
  machine(id: MovingMachine): void;
  /** Panneau image (lot MR-6): an image of the Lab's store, or a new one imported into it. */
  pickImage(): Promise<PickedImage | undefined>;
  /** A shape added at once, its settings in a window over the view (docs/128). */
  shape(id: PrimitiveId): void;
  /** Closes the shape window, the shape kept as it is. */
  close?(): void;
  /** A tab of the column chosen by hand (remembered for the mode). */
  chose?(view: LeftView): void;
}

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** What the left column shows: the library, the asset's elements, or the tools of the mode. */
export type LeftView = 'library' | 'tree' | 'tools';

export function mountLibrary(model: MeshEditorModel, library: AssetLibrary, actions: LibraryActions, tools: HTMLElement) {
  const search = h('input', { type: 'search', placeholder: 'Chercher : forme, objet du kit, création…' });
  search.setAttribute('aria-label', 'Chercher dans la bibliothèque');
  search.dataset.meshSearch = '';
  // The kind of thing looked for (greg, 2026-12-18, docs/106): simple objects, assemblies of
  // objects, assemblies made to move. Sub-tabs on top of the library; the sources narrow them.
  const kinds = [['object', 'Objets', 'Objets simples : formes, panneaux, éléments du kit, pièces de « Mes créations », modèles importés'],
    ['assembly', 'Assemblages', 'Assemblages d’objets (plusieurs pièces fixes ensemble) de « Mes créations »'],
    ['animated', 'Animés', 'Assemblages prévus pour bouger : portes, trappes, bras articulé du kit, mécanismes de « Mes créations »']] as const;
  type Kind = (typeof kinds)[number][0];
  let kind: Kind = 'object';
  const kindTabs = h('div', { className: 'mesh-kinds', role: 'tablist', ariaLabel: 'Type d’élément' }, ...kinds.map(([id, label, title]) => {
    const tab = button(label, () => { kind = id; draw(); }, title, { meshType: id });
    tab.setAttribute('role', 'tab');
    return tab;
  }));
  /** What a saved asset is for the sub-tabs. */
  const kindOf = (asset: MeshAsset): Kind => ({ assembly: 'assembly', mechanism: 'animated' } as Partial<Record<string, Kind>>)[assetKind(asset)] ?? 'object';
  // What the library shows (docs/59 § 7): everything, or one source.
  const filters = [['all', 'Tout'], ['shapes', 'Formes'], ['kit', 'Kit'], ['mine', 'Mes créations'], ['models', 'Importés']] as const;
  type Filter = (typeof filters)[number][0];
  let filter: Filter = 'all';
  const chips = h('div', { className: 'mesh-filters', role: 'group', ariaLabel: 'Montrer' }, ...filters.map(([id, label]) => {
    const chip = button(label, () => { filter = id; draw(); }, `Montrer : ${label.toLowerCase()}`, { meshFilter: id });
    chip.setAttribute('aria-pressed', String(id === filter));
    return chip;
  }));
  const storage = (() => { try { return window.localStorage; } catch { return undefined; } })();
  // Pictures (default) or a compact list (docs/128): kept by the browser.
  const DISPLAY_KEY = 'agi-r.meshs.library-display';
  let display: 'tiles' | 'list' = (() => { try { return storage?.getItem(DISPLAY_KEY) === 'list' ? 'list' : 'tiles'; } catch { return 'tiles'; } })();
  const displayToggle = button('', () => {
    display = display === 'tiles' ? 'list' : 'tiles';
    try { storage?.setItem(DISPLAY_KEY, display); } catch { /* kept for this visit */ }
    showDisplay();
  }, undefined, { meshDisplay: '' });
  function showDisplay() {
    element.dataset.meshDisplay = display;
    displayToggle.textContent = display === 'tiles' ? '☰' : '▦';
    displayToggle.title = display === 'tiles' ? 'Montrer en liste compacte' : 'Montrer avec les images';
    displayToggle.setAttribute('aria-label', displayToggle.title);
  }
  let recent = readRecent(storage);
  /** An entry used: first of « Récents » (kept by the browser). */
  function remember(key: string) {
    recent = noteRecent(recent, key);
    try { storage?.setItem(RECENT_KEY, JSON.stringify(recent)); } catch { /* full or refused: kept for this visit */ }
  }
  const sections = h('div', { className: 'mesh-library-sections' });
  const tree = h('ul', { className: 'mesh-tree', role: 'tree', ariaLabel: 'Éléments de l’asset' });
  tree.dataset.meshTree = '';
  // One part at a time (greg, 2026-12-18): what to add, what the asset holds, or the tools of the
  // work being done (the mode's own tools, drawn by the top bar module into `tools`).
  const panes: Record<LeftView, HTMLElement> = {
    library: h('div', { className: 'mesh-library' }, kindTabs, h('div', { className: 'mesh-search-row' }, search, displayToggle), chips, sections),
    tree: h('div', { className: 'mesh-tree-box' }, tree),
    tools: h('div', { className: 'mesh-tools-box' }, tools),
  };
  const labels: Record<LeftView, string> = { library: 'Bibliothèque', tree: 'Éléments', tools: 'Outils' };
  const tabs = (Object.keys(panes) as LeftView[]).map(id => {
    const tab = button(labels[id], () => { show(id); actions.chose?.(id); }, {
      library: 'Bibliothèque : formes, kit, mes créations, modèles importés à ajouter',
      tree: 'Éléments de l’asset : arborescence, visibilité, verrou',
      tools: 'Outils du mode de travail choisi en haut (Assemblage, Modélisation…)',
    }[id], { meshLeftTab: id });
    tab.setAttribute('role', 'tab');
    return tab;
  });
  const element = h('aside', { className: 'mesh-left', ariaLabel: 'Bibliothèque, éléments et outils' },
    h('div', { className: 'mesh-left-tabs', role: 'tablist', ariaLabel: 'Montrer dans le volet' }, ...tabs),
    ...Object.values(panes));
  let view: LeftView = 'library';
  function show(id: LeftView) {
    view = id;
    element.dataset.meshLeftView = id;
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.meshLeftTab === id));
    for (const [key, pane] of Object.entries(panes)) pane.hidden = key !== id;
  }
  show(view);
  showDisplay();
  const open = new Set(['recent', 'primitives']);
  /** Kit groups folded by hand (the first group of a family is otherwise unfolded). */
  const closed = new Set<string>();
  let kitFamily = '';
  let models: StoredModel[] = [];

  function section(id: string, title: string, items: HTMLElement[], count = items.length) {
    const box = h('details', { className: 'mesh-section', open: open.has(id) }, h('summary', { textContent: `${title} (${count})` }), h('div', { className: 'mesh-items mesh-tiles' }, ...items));
    box.dataset.meshSection = id;
    box.addEventListener('toggle', () => { if (box.open) open.add(id); else open.delete(id); });
    return box;
  }

  /**
   * One entry: its picture (rendered by the catalogue's renderer, `picture` a catalogue value, or
   * an image address, or a glyph) above its name; a row in the compact list (docs/128).
   */
  function item(label: string, action: () => void, title?: string, data?: Record<string, string>, picture?: string) {
    const control = button('', action, title, data);
    control.className = 'mesh-item';
    control.dataset.search = label;
    let image: HTMLElement;
    if (picture && /^(kit|prefab|shape):/.test(picture)) image = catalogImage(picture);
    else if (picture && /^(data:|blob:|https?:|\/)/.test(picture)) image = h('img', { src: picture, alt: '' });
    else image = h('span', { textContent: picture ?? '◆' });
    image.classList.add('mesh-item-picture');
    image.setAttribute('aria-hidden', 'true');
    control.append(image, h('span', { className: 'mesh-item-label', textContent: label }));
    return control;
  }

  function primitiveItems(family: (typeof primitives)[PrimitiveId]['family']) {
    return (Object.keys(primitives) as PrimitiveId[]).filter(id => primitives[id].family === family).map(primitiveItem);
  }

  function primitiveItem(id: PrimitiveId) {
    const control = item(primitives[id].label, () => { remember(`shape:${id}`); actions.shape(id); },
      `${primitives[id].label} : ajouté dans la vue, réglé en direct dans sa fenêtre puis « Valider » (double-clic : ajouté tel quel)`, { meshPrimitive: id }, `shape:${id}`);
    // The click before already added the shape and opened its window: the double-click keeps it as it is.
    control.ondblclick = () => { actions.close?.(); };
    return control;
  }

  /** Panneaux (lot MR-6, docs/59 § 10): a flat panel carrying a text or an image. */
  function panelItem(kind: 'text' | 'image') {
    const label = kind === 'text' ? 'Panneau texte' : 'Panneau image…';
    return item(label, () => { remember(`panel:${kind}`); void addPanel(kind); }, kind === 'text'
      ? 'Un panneau avec un texte court (écrit à la taille vue en jeu, réglable dans Apparence)'
      : 'Un panneau avec une image du Lab ou importée : réduite et convertie selon sa taille en jeu', { meshPanel: kind }, kind === 'text' ? 'Aa' : '▣');
  }

  async function addPanel(kind: 'text' | 'image') {
    if (kind === 'text') { model.addPanel({ kind: 'text', text: 'Texte', ink: 0x1d2a33 }, { width: 0.8, height: 0.4 }, 'Panneau texte'); return; }
    const picked = await actions.pickImage();
    if (picked) model.addPanel({ kind: 'image', texture: picked.id }, panelFor(picked.width, picked.height), `Panneau ${picked.label}`.slice(0, 40));
  }

  /** MESHS-9: a machine or robot that moves opens as a mechanism, wherever it is listed. */
  function machineItem(id: MovingMachine) {
    const { label } = kitAssets[id];
    return item(label, () => { remember(`machine:${id}`); actions.machine(id); }, `${label} : un nouveau mécanisme, ses pièces mobiles et son mouvement du jeu (onglet à part)`, { meshMachine: id }, `kit:${id}`);
  }

  function kitItem(id: KitAssetId, where = false) {
    const control = item(kitAssets[id].label, () => { remember(`kit:${id}`); void addKit(id); }, `${kitAssets[id].label} (${kitGroupOf(id) || kitAssets[id].category}) : une copie éditable, au sol`, { meshKit: id }, `kit:${id}`);
    if (where) {
      control.classList.add('mesh-item-wide');
      control.append(h('small', { className: 'mesh-item-where', textContent: kitGroupOf(id) }));
    }
    return control;
  }

  function mineRow(record: (typeof library.list)[number]) {
    const row = h('div', { className: 'mesh-asset-row' },
      record.picture ? h('img', { src: record.picture, alt: '', width: 32, height: 32 }) : h('span', { className: 'mesh-thumb' }),
      h('span', { textContent: `${record.asset.label} · r${record.asset.revision}`, title: `${record.asset.label} — révision ${record.asset.revision}${record.asset.published.length ? `, publié ${record.asset.published.length} fois` : ''}` }),
      button('Ouvrir', () => { remember(`mine:${record.id}`); void actions.open(record.id); }, `Éditer « ${record.asset.label} »`),
      button('Insérer', () => { remember(`mine:${record.id}`); actions.reference(record.id); }, `Référencer « ${record.asset.label} » dans l’asset ouvert (il suivra ses révisions)`),
      menu(record.id, !!record.previous));
    row.dataset.search = record.asset.label;
    row.dataset.meshAsset = record.id;
    return row;
  }

  /** An animated assembly of the catalogue: opens as a new mechanism, in a tab of its own (lot MA-1). */
  function assemblyItem(key: string) {
    const label = prefabLibrary[key]!.label;
    const hint = key in dressings ? 'un nouvel assemblage, le meuble et chaque objet posé dessus éditables (onglet à part)' : 'un nouveau mécanisme, ses pièces éditables, ce qui bouge en pièce mobile (onglet à part)';
    return item(label, () => { remember(`assembly:${key}`); actions.assembly(key); }, `${label} : ${hint}`, { meshAssembly: key }, `prefab:${key}`);
  }

  /** Lot AR-2: the articulated workshop arm, a new mechanism whose joints show how « liaisons » work. */
  function riggedArmItem() {
    const label = 'Bras robotisé articulé';
    return item(label, () => { remember('rigged:robot-arm'); actions.riggedArm(); }, `${label} : le bras d’atelier en pièces accrochées l’une à l’autre (tourelle, bras, avant-bras, poignet, doigts), axes et angles min/max réglés, curseurs dans Animer`, { meshRiggedArm: '' }, 'kit:robot-arm');
  }

  /** Lot BRAS-JAUNE (greg 2026-12-21): the yellow arm of the game's animations, as a mechanism. */
  function yellowArmItem() {
    const label = 'Bras robotique jaune';
    return item(label, () => { remember('rigged:yellow-arm'); actions.yellowArm(); }, `${label} : le bras des animations du jeu (sortie de boîte, salut de la salle rouge), base, épaule, coude, poignet et deux doigts en liaisons réglées ; « Publier » en fait un modèle, ses curseurs sont dans Animer`, { meshYellowArm: '' }, 'prefab:robot-arm');
  }

  function modelItem(stored: StoredModel) {
    return item(stored.label, () => { remember(`model:${stored.id}`); void actions.editModel(stored); }, `Modifier une copie éditable de « ${stored.label} » (le modèle d’origine ne change pas)`, { meshModel: stored.id }, '⬚');
  }

  /** Every entry of the library as one searchable list, with the control that uses it. */
  function entries(): (Searchable & { source: Filter; kind: Kind; make(): HTMLElement })[] {
    const familyLabel = { primitives: 'Primitives forme', profiles: 'Profilés forme', mechanical: 'Pièces mécaniques forme', platforms: 'Plateformes forme', furniture: 'Meubles réglables forme étagère', stage: 'Socles et rideaux forme' } as const;
    return [
      ...(Object.keys(primitives) as PrimitiveId[]).map(id => ({ key: `shape:${id}`, label: primitives[id].label, where: familyLabel[primitives[id].family], source: 'shapes' as const, kind: 'object' as const, make: () => primitiveItem(id) })),
      ...(['text', 'image'] as const).map(panel => ({ key: `panel:${panel}`, label: panel === 'text' ? 'Panneau texte' : 'Panneau image', where: 'Panneaux forme affiche écriteau étiquette', source: 'shapes' as const, kind: 'object' as const, make: () => panelItem(panel) })),
      ...offeredKitIds.map(id => ({ key: `kit:${id}`, label: kitAssets[id].label, where: `${kitGroupOf(id)} ${kitAssets[id].category} kit`, source: 'kit' as const, kind: 'object' as const, make: () => kitItem(id, true) })),
      ...Object.keys(dressings).filter(key => !dressings[key]!.base.startsWith('form:')).map(key => ({ key: `assembly:${key}`, label: prefabLibrary[key]!.label, where: 'Mobilier garni assemblage d’objets fixes meuble kit', source: 'kit' as const, kind: 'assembly' as const, make: () => assemblyItem(key) })),
      ...animatedAssemblies().filter(key => key !== 'robot-arm').map(key => ({ key: `assembly:${key}`, label: prefabLibrary[key]!.label, where: 'Assemblages animés mécanisme porte kit', source: 'kit' as const, kind: 'animated' as const, make: () => assemblyItem(key) })),
      ...MOVING_MACHINES.map(id => ({ key: `machine:${id}`, label: kitAssets[id].label, where: 'Machines et robots qui bougent mécanisme ligne de production usine kit', source: 'kit' as const, kind: 'animated' as const, make: () => machineItem(id) })),
      { key: 'rigged:yellow-arm', label: 'Bras robotique jaune', where: 'Assemblages animés mécanisme bras robot articulé liaison jaune animations kit industrie', source: 'kit' as const, kind: 'animated' as const, make: () => yellowArmItem() },
      { key: 'rigged:robot-arm', label: 'Bras robotisé articulé', where: 'Assemblages animés mécanisme bras robot articulé liaison kit', source: 'kit' as const, kind: 'animated' as const, make: () => riggedArmItem() },
      ...library.list.map(record => ({ key: `mine:${record.id}`, label: record.asset.label, where: 'Mes créations', source: 'mine' as const, kind: kindOf(record.asset), make: () => mineRow(record) })),
      ...models.map(stored => ({ key: `model:${stored.id}`, label: stored.label, where: 'Modèles importés', source: 'models' as const, kind: 'object' as const, make: () => modelItem(stored) })),
    ];
  }

  async function addKit(id: KitAssetId) {
    // A machine or a robot, nothing begun: in its moving parts, as from « Animés » (greg: « beaucoup ne bouge pas »).
    const moves = isMovingMachine(id);
    if (moves && !model.asset.nodes.length) return actions.machine(id);
    try {
      // Decor objects of the kit load on demand (ADR 0106): this one first, if it is not yet.
      const [{ editableFromKit }, { loadKitAssets }] = await Promise.all([import('../../rendering/mesh-asset/kit-source'), import('../../rendering/kit/decor-lots')]);
      await loadKitAssets([id]);
      const made = editableFromKit(id, hex(model.color));
      model.addKit(made.mesh, made.label, made.indicator, kitGameSetup(id));
      if (moves) actions.status(`« ${kitAssets[id].label} » ajoutée d’un seul bloc, sans mouvement : « Animés » l’ouvre avec ses pièces mobiles.`);
    } catch (error) {
      actions.status(describeError(error));
    }
  }

  /** Rare actions on a saved asset, folded: copy, previous revision, removal (never silent). */
  function menu(id: string, previous: boolean) {
    const run = (action: () => Promise<string>) => () => void action().then(text => { actions.status(text); draw(); }, error => actions.status(describeError(error)));
    const label = () => library.get(id)?.asset.label ?? id;
    const body = h('div', { className: 'mesh-menu-body' },
      button('Copie indépendante', run(async () => `« ${(await library.duplicate(id)).asset.label} » créé.`), 'Nouvel asset, copie de celui-ci (nouvel identifiant)', { meshCopyAsset: '' }),
      ...(previous ? [button('Version précédente', run(async () => `« ${label()} » revient à la révision ${(await library.restorePrevious(id)).asset.revision}.`), 'Remettre la révision enregistrée avant la dernière', { meshPreviousAsset: '' })] : []),
      button('Supprimer…', run(async () => {
        const name = label();
        if (!(await actions.confirm('Supprimer un asset', `Supprimer « ${name} » de « Mes créations » ? Ses modèles publiés restent dans le catalogue.`, 'Supprimer'))) return 'Suppression annulée.';
        await library.remove(id);
        return `« ${name} » supprimé ; ses modèles publiés restent dans le catalogue.`;
      }), 'Supprimer (refusé si un autre asset le référence)', { meshDeleteAsset: '' }));
    const details = h('details', { className: 'mesh-menu' }, h('summary', { textContent: '⋯', title: 'Autres actions' }), body);
    return details;
  }

  function draw() {
    for (const chip of chips.querySelectorAll<HTMLElement>('[data-mesh-filter]')) chip.setAttribute('aria-pressed', String(chip.dataset.meshFilter === filter));
    for (const tab of kindTabs.querySelectorAll<HTMLElement>('[data-mesh-type]')) tab.setAttribute('aria-selected', String(tab.dataset.meshType === kind));
    element.dataset.meshLibraryType = kind;
    // Sources that hold something of this kind (Assemblages: the kit's dressed furniture and « Mes créations »).
    const sources: Record<Kind, readonly Filter[]> = { object: ['shapes', 'kit', 'mine', 'models'], assembly: ['kit', 'mine'], animated: ['kit', 'mine'] };
    for (const chip of chips.querySelectorAll<HTMLElement>('[data-mesh-filter]')) chip.hidden = chip.dataset.meshFilter !== 'all' && !sources[kind].includes(chip.dataset.meshFilter as Filter);
    if (filter !== 'all' && !sources[kind].includes(filter)) filter = 'all';
    const query = search.value.trim();
    const shows = (source: Filter) => filter === 'all' || filter === source;
    const mine = library.list.filter(record => kindOf(record.asset) === kind);
    if (query) {
      // One ranked list across the library (the sub-tab and the chips narrow it), best names first.
      const found = searchEntries(entries().filter(entry => entry.kind === kind && shows(entry.source)), query);
      const results = h('div', { className: 'mesh-results' }, ...(found.length ? found.map(entry => entry.make()) : [h('p', { className: 'mesh-empty', textContent: 'Rien ne correspond. Essayez un autre mot, un autre onglet, ou « Tout ».' })]));
      results.dataset.meshResults = String(found.length);
      sections.replaceChildren(h('h4', { textContent: `Résultats (${found.length}${found.length === 60 ? '+' : ''})` }), results);
      return;
    }
    const parts: HTMLElement[] = [];
    if (filter === 'all' && recent.length) {
      const all = new Map(entries().filter(entry => entry.kind === kind).map(entry => [entry.key, entry]));
      // Named by their key, not by the attributes of their own section: one control per entry.
      const items = recent.map(key => all.get(key)).filter(entry => entry !== undefined).map(entry => {
        const control = entry.make();
        for (const name of ['meshPrimitive', 'meshKit', 'meshAsset', 'meshModel', 'meshPanel', 'meshAssembly', 'meshRiggedArm', 'meshMachine']) delete control.dataset[name];
        control.dataset.meshRecent = entry.key;
        return control;
      });
      if (items.length) parts.push(section('recent', 'Récents', items));
    }
    if (kind === 'object' && shows('shapes')) {
      parts.push(section('primitives', 'Primitives', primitiveItems('primitives')), section('profiles', 'Profilés', primitiveItems('profiles')), section('mechanical', 'Pièces mécaniques', primitiveItems('mechanical')),
        section('furniture', 'Meubles réglables', primitiveItems('furniture')), section('stage', 'Socles et rideaux', primitiveItems('stage')), section('platforms', 'Plateformes', primitiveItems('platforms')), section('panels', 'Panneaux', [panelItem('text'), panelItem('image')]));
    }
    if (kind === 'object' && shows('kit')) {
      // The kit as the catalogue of « Construire » sorts it (docs/128): one family at a time, chosen
      // by its chip, its sections as folded groups of pictures (the first one unfolded).
      const families = kitFamilies();
      if (!families.some(family => family.id === kitFamily)) kitFamily = families[0]?.id ?? '';
      const familyChips = h('div', { className: 'mesh-kit-families', role: 'group', ariaLabel: 'Famille du kit' }, ...families.map(family => {
        const chip = button(family.label, () => { kitFamily = family.id; draw(); }, `Kit : ${family.label} (${family.count} éléments)`, { meshKitFamily: family.id });
        chip.setAttribute('aria-pressed', String(family.id === kitFamily));
        return chip;
      }));
      const shown = kitGroups().filter(group => group.id.split('/')[0] === kitFamily);
      const groups = shown.map((group, index) => {
        const key = `kit/${group.id}`;
        if (index === 0 && !closed.has(key)) open.add(key);
        const name = group.label.includes(' › ') ? group.label.slice(group.label.indexOf(' › ') + 3) : group.label.replace(/^Autres · /, '');
        const box = h('details', { className: 'mesh-subsection', open: open.has(key) }, h('summary', { textContent: `${name} (${group.items.length})` }));
        box.dataset.meshKitGroup = group.id;
        // Drawn when unfolded only: 500 buttons stay unbuilt until asked for.
        const fill = () => { if (box.childElementCount === 1) box.append(h('div', { className: 'mesh-items mesh-tiles' }, ...group.items.map(id => kitItem(id)))); };
        if (box.open) fill();
        box.addEventListener('toggle', () => { if (box.open) { open.add(key); closed.delete(key); fill(); } else { open.delete(key); closed.add(key); } });
        return box;
      });
      if (filter === 'kit') open.add('kit');
      const kit = section('kit', 'Kit AGI-R', [], offeredKitIds.length);
      kit.querySelector('.mesh-items')!.replaceWith(h('div', { className: 'mesh-subsections' }, familyChips, ...groups));
      parts.push(kit);
    }
    if (kind === 'animated' && shows('kit')) {
      // Lot MA-1: the catalogue's animated assemblies (ready doors, hatches, lifts…), as mechanisms.
      const assemblies = animatedAssemblies();
      parts.push(section('machines', 'Machines et robots du kit', MOVING_MACHINES.map(machineItem)));
      parts.push(section('assemblies', 'Assemblages animés du kit', [yellowArmItem(), riggedArmItem(), ...assemblies.filter(key => key !== 'robot-arm').map(assemblyItem)]));
    }
    if (kind === 'assembly' && shows('kit')) {
      // Lot HABILLAGE-1: the kit's bare furniture with its objects, opened as an editable assembly.
      parts.push(section('dressed', 'Mobilier garni du kit', Object.keys(dressings).filter(key => !dressings[key]!.base.startsWith('form:')).map(assemblyItem)));
    }
    if (shows('mine')) parts.push(section('mine', 'Mes créations', mine.map(mineRow)));
    if (kind === 'object' && shows('models')) parts.push(section('models', 'Modèles importés', models.map(modelItem)));
    if (kind === 'assembly' && !mine.length && filter === 'mine') {
      parts.push(h('p', { className: 'mesh-empty', textContent: 'Aucun assemblage enregistré. Pour en faire un : ajoutez plusieurs pièces (onglet « Objets ») dans un asset, puis « Enregistrer ».' }));
    }
    sections.replaceChildren(...parts);
  }

  /** The elements of the asset, as a tree (indent = depth), with visibility and lock. */
  function drawTree() {
    const { asset, selection } = model;
    const rows: HTMLElement[] = [];
    const visit = (parent: string | undefined, depth: number) => {
      for (const node of asset.nodes.filter(item => item.parent === parent)) {
        rows.push(treeRow(node, depth, selection.nodes.includes(node.id), node.id === selection.active));
        if (node.kind === 'group') visit(node.id, depth + 1);
      }
    };
    visit(undefined, 0);
    tree.replaceChildren(...(rows.length ? rows : [h('li', { className: 'mesh-empty', textContent: 'Asset vide : ajoutez une primitive ou un élément du kit.' })]));
  }

  function treeRow(node: AssetNode, depth: number, selected: boolean, active: boolean) {
    const kind = node.kind === 'group' ? '▸' : node.collider ? '▢' : node.asset ? '⧉' : node.link ? '⛓' : '◆';
    const meta = node.kind === 'group' ? 'groupe' : node.collider ? 'collision' : node.asset ? 'référence' : node.link ? 'copie liée' : `${model.meshOf(node.id)?.faces.length ?? 0} faces`;
    const name = h('button', { type: 'button', className: 'mesh-tree-name', textContent: `${kind} ${node.label}`, title: `${node.label} — ${meta}` });
    name.onclick = event => model.select([node.id], event.shiftKey || event.ctrlKey || event.metaKey);
    const eye = button(node.hidden ? '◌' : '●', () => model.setVisible(node.id, !node.hidden), node.hidden ? 'Afficher' : 'Masquer');
    eye.setAttribute('aria-pressed', String(!node.hidden));
    const lock = button(node.locked ? '🔒' : '·', () => model.setLocked(node.id, !node.locked), node.locked ? 'Déverrouiller' : 'Verrouiller');
    lock.setAttribute('aria-pressed', String(!!node.locked));
    // In an assembly, a piece opens in a tab of its own (its mesh), a reference opens its asset.
    const pieces = model.asset.nodes.filter(item => item.kind === 'mesh' && !item.collider).length;
    const alone = node.kind === 'mesh' && !node.collider && (node.asset || pieces > 1)
      ? button('✎', () => actions.editPiece(node.id), node.asset ? `Ouvrir l’asset « ${node.label} » dans un onglet` : `Modifier « ${node.label} » seule, dans un onglet (puis « Rendre à l’assemblage »)`, { meshEditPiece: node.id })
      : h('span');
    const row = h('li', { role: 'treeitem', className: 'mesh-tree-row' }, name, h('span', { className: 'mesh-tree-meta', textContent: meta }), alone, eye, lock);
    row.style.paddingLeft = `${4 + depth * 12}px`;
    row.setAttribute('aria-selected', String(selected));
    row.dataset.meshNode = node.id;
    if (active) row.dataset.active = 'true';
    return row;
  }

  search.oninput = () => draw();
  // Enter takes the first result: a shape's settings, a kit element added, an asset opened.
  search.onkeydown = event => {
    if (event.key !== 'Enter') return;
    const first = sections.querySelector<HTMLButtonElement>('.mesh-results button');
    if (!first) return;
    event.preventDefault();
    first.click();
  };
  return {
    element,
    async refresh() {
      await library.reload().catch(() => []);
      models = await import('../../loading/model-store').then(module => module.listModels()).catch(() => []);
      draw();
    },
    draw,
    drawTree,
    /** Unfolds a section (« Mes créations » after a save: the sub-tab of the saved asset) and draws the library again. */
    reveal(id: string) {
      if (id === 'mine') kind = kindOf(model.asset);
      open.add(id);
      draw();
    },
    show,
    get view() { return view; },
    /** The « Outils » tab names the mode whose tools it shows. */
    nameTools(mode: string) {
      const tab = tabs.find(item => item.dataset.meshLeftTab === 'tools')!;
      tab.title = `Outils du mode « ${mode} » (choisi en haut)`;
    },
    /** Unfolds a section, scrolls to it and puts the focus in the search (welcome screen). */
    browse(id: string) {
      show('library');
      if (id === 'kit' || id === 'primitives' || id === 'models') kind = 'object';
      else if (id === 'assemblies') kind = 'animated';
      open.add(id);
      search.value = '';
      draw();
      sections.querySelector(`[data-mesh-section="${id}"]`)?.scrollIntoView({ block: 'start' });
      search.focus();
    },
  };
}
