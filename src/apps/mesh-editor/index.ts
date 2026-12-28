import './mesh-editor.css';
import { describeError } from '../../content/validation-messages';
import { levelPalette } from '../../content/mesh-palette';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import type { StoredModel } from '../../loading/model-store';
import type { MeshDraft } from '../../loading/mesh-asset-store';
import type { MeshAsset } from '../../content/mesh-asset';
import type { Entity } from '../../content/room';
import { kitAssetFor, kitColors } from '../../content/asset-kit';
import { mobileRobot } from '../../content/mobile-robots';
import { kitEnds, publishedEnds, refitParts, type PartEnds } from '../../content/clerk-copy';
import { puppetIn, puppetOf } from '../../content/puppets';
import { knownModel } from '../../content/model-pieces';
import { isMovingMachine, type MovingMachine } from '../../content/moving-machines';
import { localSize } from '../../content/room-edit';
import { kitGameSetup } from '../../content/pieces';
import { modelRoles, type ModelRole } from '../../content/model-manifest';
import { kitAssets } from '../../content/kit-catalog';
import { button, h } from '../terminal-editor/dom';
import { mountInspector } from './inspector';
import { mountLibrary, type LeftView } from './library';
import { MeshEditorModel, meshModes, type MeshMode } from './model';
import { AssetLibrary, download, exportForBlender, importGlb, newAssetId, nowIso, publishAsset } from './persistence';
import { DraftKeeper } from '../draft-keeper';
import { mountViewport } from './viewport';
import { mountShapeWindow } from './shape-window';
import { mountTopBar } from './topbar';
import { ask } from './ask';
import { assetKind, assetKinds, kindIcon } from './kind';
import { applyPiece, pieceAsset, type PieceLink } from './piece-tab';
import { assetCost } from './cost';
import { pictureCost, sourceSize } from './pictures';
import { levelObjects, mountWelcome } from './welcome';
import { copyAsset } from '../../content/mesh-asset-edit';
import { prefabEntities } from '../../content/assembly-motion';
import type { KitAssetId } from '../../content/asset-kit';
import { MESH_TAB_LIMIT, MeshTabs } from './tabs';
import { threeColumns } from '../panel-columns';

/** What draws a room object: an imported model (with the other models of its asset), or a kit element. */
type Drawn = { model: string; family?: readonly string[] } | { kit: KitAssetId };
/** The room object an asset was opened for, and whether publishing updates it alone or all that shared its model. */
interface Source { entity: string; label: string; scope: 'one' | 'all'; drawn: Drawn }

/** What the Lab gives the atelier. */
export interface MeshEditorHost {
  readonly host: HTMLElement;
  readonly editor: ReturnType<typeof mountSandboxEditor>;
  session(): ReturnType<typeof startSession>;
  /** A model was published: the catalogue lists it, the room can use it at once. */
  published(id: string): Promise<void>;
  /** Leaves for « Construire » with this model placed at the centre of the view, chosen (docs/140, LIENS-13). */
  place?(id: string): void;
}

/**
 * The « Meshs » atelier of the Studio (docs/53): create and edit low-poly assets for the rooms —
 * primitives, kit elements and imported models made editable, assembled, modelled, painted,
 * projected in UV, checked against their budget, configured, saved in « Mes créations » and
 * published to the catalogue as models. A page of the Studio: loaded on first use only, drawing
 * with the room's own renderer, which it gives back when another atelier opens.
 */
export function mountMeshEditor(lab: MeshEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const dock = host.querySelector<HTMLElement>('[data-mesh-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-meshes-mode]')!;
  const library = new AssetLibrary();
  const model = new MeshEditorModel({ newId: newAssetId, now: nowIso, resolve: library.resolve });
  // Several assets open at once, one edited (docs/59 § 3).
  const tabs = new MeshTabs(model);
  let on = false;
  let busy = false;
  // Work not saved yet survives a reload or a crash (docs/53 § 15 bis): a draft written when the
  // changes pause, offered back when the atelier opens.
  const drafts = () => import('../../loading/mesh-asset-store');
  const keeper = new DraftKeeper<MeshAsset>({
    write: async draft => (await drafts()).storeDraft({ asset: draft.doc, at: draft.at }),
    clear: async id => (await drafts()).clearDraft(id),
  }, {
    // An emptied asset is nothing to recover: the draft before it stays.
    worth: asset => asset.nodes.length > 0,
    failed: error => model.report(`Brouillon de secours non écrit : ${describeError(error)}. Enregistrez (Ctrl+S) pour ne rien perdre.`) });

  // ——— Header: the tabs of the open assets, then the asset's actions ———
  const strip = h('div', { className: 'mesh-tabs', role: 'tablist', ariaLabel: 'Assets ouverts' });
  strip.dataset.meshTabs = '';
  const newTab = button('+', () => void openTab(undefined, () => { model.create(freshLabel()); return 'Nouvel asset vide.'; }), `Nouvel onglet : un asset vide (${MESH_TAB_LIMIT} onglets au plus)`, { meshNewTab: '' });
  newTab.classList.add('mesh-tab-new');
  // Annuler / Rétablir and the way back to the room are the Lab's header (docs/41 § 3.2): the
  // atelier is a layout of the same window, its asset's history takes the header's arrows.
  const history = {
    undo: () => model.undo(),
    redo: () => model.redo(),
    get canUndo() { return model.canUndo; },
    get canRedo() { return model.canRedo; },
    get undoLabel() { return model.undoLabel; },
    get redoLabel() { return model.redoLabel; },
  };
  // A piece of an assembly edited in its own tab goes back with this (docs/59 § 4.3).
  const applyPieceButton = button('Rendre à l’assemblage', () => void applyBack(), 'Remettre la forme de cette pièce dans son assemblage (une étape d’annulation de l’assemblage) ; Ctrl+S fait de même', { meshApplyPiece: '' });
  applyPieceButton.hidden = true;
  const fileInput = h('input', { type: 'file', accept: '.glb,model/gltf-binary', hidden: true });
  const header = h('header', { className: 'mesh-header' },
    strip, newTab,
    button('Nouveau', () => void openTab(undefined, () => { model.create(freshLabel()); return 'Nouvel asset vide.'; }), 'Nouvel asset vide, dans un nouvel onglet', { meshNew: '' }),
    applyPieceButton,
    button('Enregistrer', () => void save(), 'Enregistrer une révision dans « Mes créations » (Ctrl+S)', { meshSave: '' }),
    button('Publier', () => void publish(), 'Compiler et ajouter au catalogue « Mes modèles » du niveau', { meshPublish: '' }),
    ...(lab.place ? [button('Poser', () => void publish(true), 'Publier, puis poser l’objet au centre de la vue de « Construire », choisi, prêt à être réglé et relié', { meshPlace: '' })] : []),
    button('Importer GLB', () => fileInput.click(), 'Ouvrir un GLB (Blender, autre outil) comme nouvel asset éditable', { meshImport: '' }),
    button('Exporter GLB', () => void exportGlb(), 'Exporter l’arborescence pour Blender (source éditable incluse)', { meshExport: '' }),
    fileInput);

  // ——— Modes ———
  const modeButtons = meshModes.map(mode => {
    const control = button(mode.label, () => setMode(mode.id), `${mode.hint} (${mode.key})`, { meshMode: mode.id });
    control.setAttribute('aria-pressed', 'false');
    return control;
  });
  // The kind of the edited asset first (piece, assembly, mechanism: docs/59 § 4.2).
  const kindBadge = h('span', { className: 'mesh-kind-badge' });
  kindBadge.dataset.meshKindBadge = '';
  const modeBar = h('nav', { className: 'mesh-modes', ariaLabel: 'Modes de l’atelier Meshs' }, kindBadge, ...modeButtons);

  // ——— View ———
  const view = h('div', { className: 'mesh-view' });
  view.dataset.meshViewport = '';
  const offers = h('div', { className: 'mesh-drafts', role: 'region', ariaLabel: 'Travail non enregistré' });
  offers.dataset.meshDrafts = '';
  offers.hidden = true;
  const center = h('section', { className: 'mesh-center' }, offers, view);

  // ——— Cost line: in Meshs, the line of the level's resources shows the asset's (docs/59 § 8) ———
  const costFill = h('span', { className: 'mesh-cost-fill' });
  const costValue = h('output', { className: 'mesh-cost-value' });
  const costTarget = h('span', { className: 'mesh-cost-target' });
  const costTrack = h('button', { type: 'button', className: 'mesh-cost-track', title: 'Coût de l’asset en jeu : le détail dans Optimisation' }, costFill);
  costTrack.onclick = () => setMode('optimize');
  const costLine = h('div', { className: 'mesh-cost-line', ariaLabel: 'Coût de l’asset en jeu' }, h('span', { className: 'mesh-cost-label', textContent: 'Coût de l’asset' }), costTrack, costTarget, costValue);
  costLine.dataset.meshCost = '';
  host.querySelector('[data-resource-bar]')?.after(costLine);

  // ——— Status ———
  const status = h('footer', { className: 'mesh-status', role: 'status' });
  status.dataset.meshStatus = '';
  const message = h('span', { className: 'mesh-message' });
  message.dataset.meshMessage = '';

  const viewport = mountViewport(view, model, () => {
    try {
      const lease = lab.session().edit.lend();
      leased = lab.session();
      return lease;
    } catch (error) {
      model.report(`La vue 3D n’a pas pu être prêtée : ${describeError(error)}`);
      return undefined;
    }
  });
  let leased: ReturnType<typeof startSession> | undefined;
  // The bar over the top of the view: the view's settings; the tools of the mode go to the left column.
  const topBar = mountTopBar(model, viewport, { separateToTab: () => separateToTab(), duplicateHere: () => duplicateHere(), paste: () => pasteHere(), stage: view });
  view.append(topBar.element);
  // Unfoldings keep the proportions of the zone's image, once it is known.
  model.imageRatio = material => {
    const picture = model.asset.materials[material]?.picture;
    const size = picture?.kind === 'image' ? sourceSize(picture.texture) : undefined;
    return size ? size[0] / size[1] : 1;
  };
  // The settings of a shape just added, over the view (docs/128).
  const shapeWindow = mountShapeWindow(view, model);
  const inspector = mountInspector(model, { measured: () => viewport.scene.measured, publish: () => void publish(), save: () => void save(), particles: jets => viewport.particles(jets) });
  const left = mountLibrary(model, library, {
    open: id => openFromLibrary(id),
    reference: id => {
      const record = library.get(id);
      if (record) model.addReference(record.asset);
    },
    editModel: async (stored: StoredModel) => {
      await task(async () => {
        const result = await importGlb(await stored.bytes.arrayBuffer(), stored.label);
        return openTab(undefined, () => {
          model.open({ ...result.asset, origin: { kind: 'model', ref: stored.id } }, false);
          return [`Copie éditable de « ${stored.label} ».`, ...result.warnings].join(' ');
        });
      });
    },
    status: text => model.report(text),
    editPiece: node => void editPiece(node),
    assembly: key => void openPrefab(key),
    shape: id => { shapeWindow.open(id); },
    close: () => shapeWindow.close(),
    riggedArm: () => void openRiggedArm(),
    yellowArm: () => void openYellowArm(),
    machine: id => void openMachine(id),
    pickImage: async () => (await import('./picture-picker')).pickImage(dock),
    chose: view => leftViews.set(model.mode, view),
    confirm: async (title, text, yes) => await ask(dock, { title, text, choices: [{ id: 'yes', label: yes, tone: 'danger' }, { id: 'no', label: 'Annuler' }], focus: 'no' }) === 'yes',
  }, topBar.tools);
  /**
   * The tab of the left column for each mode (docs/106): Assemblage starts on the library (what to
   * add), the others on their tools; a tab chosen by hand is kept for its mode during the visit.
   */
  const leftViews = new Map<MeshMode, LeftView>();
  const leftViewOf = (mode: MeshMode): LeftView => leftViews.get(mode) ?? (mode === 'assemble' ? 'library' : 'tools');
  function syncLeft() {
    left.nameTools(meshModes.find(item => item.id === model.mode)!.label);
    left.show(leftViewOf(model.mode));
  }
  syncLeft();
  /** The strip of tabs: type icon, name, « • » when modified, ×. */
  function drawTabs() {
    const list = tabs.tabs;
    strip.replaceChildren(...list.map((tab, index) => {
      // An empty asset never saved has nothing to lose: no « • ».
      const dirty = tab.dirty && (tab.asset.nodes.length > 0 || tab.asset.revision > 1);
      const name = h('span', { className: 'mesh-tab-name', textContent: `${tab.asset.label}${tab.active ? ` · r${tab.asset.revision}` : ''}${dirty ? ' •' : ''}` });
      if (tab.active) name.dataset.meshTitle = '';
      const close = h('button', { type: 'button', className: 'mesh-tab-close', textContent: '×', title: dirty ? 'Fermer (modifications non enregistrées : on vous demandera quoi en faire)' : 'Fermer cet onglet' });
      close.setAttribute('aria-label', `Fermer « ${tab.asset.label} »`);
      close.dataset.meshTabClose = tab.key;
      close.onclick = event => { event.stopPropagation(); void closeTab(tab.key); };
      const element = h('div', { className: 'mesh-tab', role: 'tab', tabIndex: tab.active ? 0 : -1 }, kindIcon(assetKind(tab.asset)), name, close);
      element.setAttribute('aria-selected', String(tab.active));
      element.title = `${tab.asset.label} · révision ${tab.asset.revision}${dirty ? ' · modifications non enregistrées' : ''}${tab.active ? '' : ` · ${(tab.bytes / 1024 / 1024).toFixed(1)} Mio d’historique gardé`}`;
      element.dataset.meshTab = tab.key;
      element.dataset.dirty = String(dirty);
      element.draggable = true;
      element.onclick = () => switchTab(tab.key);
      element.onauxclick = event => { if (event.button === 1) { event.preventDefault(); void closeTab(tab.key); } };
      element.onkeydown = event => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = list[(index + step + list.length) % list.length]!;
        switchTab(next.key);
        strip.querySelector<HTMLElement>(`[data-mesh-tab="${next.key}"]`)?.focus();
      };
      element.ondragstart = event => event.dataTransfer?.setData('text/x-mesh-tab', tab.key);
      element.ondragover = event => { if (event.dataTransfer?.types.includes('text/x-mesh-tab')) event.preventDefault(); };
      element.ondrop = event => {
        const key = event.dataTransfer?.getData('text/x-mesh-tab');
        if (!key) return;
        event.preventDefault();
        tabs.move(key, index);
        drawTabs();
      };
      return element;
    }));
    strip.dataset.count = String(list.length);
    newTab.disabled = false;
    newTab.title = tabs.full ? `${MESH_TAB_LIMIT} onglets ouverts : le plus ancien non modifié sera fermé` : `Nouvel onglet : un asset vide (${MESH_TAB_LIMIT} onglets au plus)`;
  }

  /** « Nouvel asset », « Nouvel asset 2 »… : a name no open tab has. */
  function freshLabel() {
    const taken = new Set(tabs.tabs.map(tab => tab.asset.label));
    let n = 1;
    while (taken.has(n === 1 ? 'Nouvel asset' : `Nouvel asset ${n}`)) n++;
    return n === 1 ? 'Nouvel asset' : `Nouvel asset ${n}`;
  }

  function switchTab(key: string) {
    if (key === tabs.active) return;
    viewport.cancel();
    tabs.activate(key);
    viewport.frame();
    drawTabs();
    model.report(`« ${model.asset.label} » repris là où vous l’aviez laissé.`);
  }

  /**
   * Opens an asset in a tab: the tab that already holds asset `id`, else a new one (the empty tab
   * being edited is reused), `load` putting the asset in the model. At the limit the oldest
   * unmodified tab closes; when every tab is modified, nothing opens and the author is told.
   */
  async function openTab(id: string | undefined, load: () => string | undefined): Promise<string | undefined> {
    const holding = id ? tabs.holding(id) : undefined;
    if (holding) {
      switchTab(holding);
      return undefined;
    }
    viewport.cancel();
    let said: string | undefined;
    const opened = tabs.add(() => { said = load(); });
    if (!opened) {
      model.report(`${MESH_TAB_LIMIT} onglets ouverts, tous modifiés : enregistrez ou fermez-en un pour ouvrir un autre asset.`);
      return undefined;
    }
    viewport.frame();
    drawTabs();
    const text = `${said ?? ''}${opened.closed ? ` (onglet « ${opened.closed.label} », non modifié, fermé : ${MESH_TAB_LIMIT} onglets au plus)` : ''}`;
    if (text) model.report(text);
    return text;
  }

  /** Closes a tab; modified, the author chooses first (atelier's own box, not the browser's). */
  async function closeTab(key: string) {
    const tab = tabs.tabs.find(item => item.key === key);
    if (!tab) return;
    if (tab.dirty && tab.asset.nodes.length) {
      const answer = await ask(dock, {
        title: 'Modifications non enregistrées',
        text: `« ${tab.asset.label} » a des modifications non enregistrées. Que voulez-vous en faire ?`,
        choices: [
          pieces.has(tab.asset.id)
            ? { id: 'save', label: 'Rendre à l’assemblage et fermer', tone: 'primary', title: 'Remettre cette pièce dans son assemblage, puis fermer' }
            : { id: 'save', label: 'Enregistrer et fermer', tone: 'primary', title: 'Enregistrer une révision dans « Mes créations », puis fermer' },
          { id: 'drop', label: 'Fermer sans enregistrer', tone: 'danger', title: 'Les modifications depuis le dernier enregistrement sont perdues' },
          { id: 'cancel', label: 'Annuler', title: 'Garder l’onglet ouvert' },
        ],
        focus: 'save',
      });
      if (answer === 'save') {
        if (tab.key !== tabs.active) switchTab(tab.key);
        await save();
        if (model.dirty) return;
      } else if (answer === 'drop') void keeper.discard(tab.asset.id);
      else return;
    }
    viewport.cancel();
    sources.delete(tab.asset.id);
    pieces.delete(tab.asset.id);
    tabs.close(key, () => model.create());
    viewport.frame();
    drawTabs();
    model.report(`Onglet « ${tab.asset.label} » fermé.`);
  }

  // Pieces of assemblies open in tabs of their own: piece asset id → its assembly and node.
  const pieces = new Map<string, PieceLink>();

  const welcome = mountWelcome(library, () => editor.document, {
    chosen: () => rested,
    start: kind => {
      const label = { piece: 'Nouvelle pièce', assembly: 'Nouvel assemblage', mechanism: 'Nouveau mécanisme' }[kind];
      model.apply(`Commencer : ${assetKinds[kind].label.toLowerCase()}`, asset => ({ ...asset, label }));
      if (kind === 'piece') {
        left.browse('primitives');
        model.report('Pièce : choisissez une forme de départ (Primitives, Profilés, Pièces mécaniques), puis Modélisation et Peinture.');
      } else {
        left.browse('kit');
        model.report(kind === 'assembly'
          ? 'Assemblage : ajoutez des pièces (Primitives, Kit, Mes créations « Insérer »), placez-les ; ✎ dans « Éléments » modifie une pièce dans son onglet.'
          : 'Mécanisme : assemblez les pièces, puis Mouvement › Pièces mobiles pour ce qui tourne ou coulisse, et ses animations.');
      }
    },
    entity: entity => void openEntity(entity),
    assembly: (instance, members) => void openAssembly(instance, members),
    open: id => void openFromLibrary(id),
    browse: section => left.browse(section),
    importGlb: () => fileInput.click(),
    close: () => { welcomeClosed.add(model.asset.id); drawWelcome(); },
  });
  welcome.element.hidden = true;
  center.append(welcome.element);
  // Closed by its × or by choosing another mode: the author knows where to go.
  const welcomeClosed = new Set<string>();
  function drawWelcome() {
    const shown = model.asset.nodes.length === 0 && !model.canUndo && !pieces.has(model.asset.id) && model.mode === 'assemble' && !welcomeClosed.has(model.asset.id);
    if (shown && welcome.element.hidden) welcome.draw();
    welcome.element.hidden = !shown;
    dock.dataset.welcome = String(shown);
  }

  async function openFromLibrary(id: string) {
    const record = library.get(id);
    if (!record) return;
    await openTab(id, () => {
      model.open(record.asset);
      return `« ${record.asset.label} » ouvert (révision ${record.asset.revision}).`;
    });
  }

  /** Maj + D: a copy in place, then it follows the pointer until a click (docs/106 § MESHS-5). */
  let grabs = 0;
  function duplicateHere() {
    const step = `duplicate-${++grabs}`;
    if (model.duplicateHere(step)) viewport.grab(step);
  }
  /** Ctrl + V: the clipboard (from this tab or another one), then it follows the pointer. */
  function pasteHere() {
    const step = `paste-${++grabs}`;
    if (model.paste(step)) viewport.grab(step);
  }
  /** « Séparer › onglet » (P): the choice becomes an element, then that piece opens in its own tab. */
  function separateToTab() {
    const made = model.separate();
    if (made) void editPiece(made);
  }

  /** ✎ in « Éléments »: a reference opens its asset; a mesh of an assembly, a piece tab. */
  async function editPiece(node: string) {
    const target = model.node(node);
    if (!target) return;
    if (target.asset) {
      if (library.get(target.asset.id)) await openFromLibrary(target.asset.id);
      else model.report('Cet asset n’est plus dans « Mes créations ».');
      return;
    }
    const parent = model.asset;
    for (const [id, link] of pieces) {
      const holding = link.parent === parent.id && link.node === node ? tabs.holding(id) : undefined;
      if (holding) { switchTab(holding); return; }
    }
    const piece = pieceAsset(parent, node, newAssetId(), nowIso());
    if (typeof piece === 'string') { model.report(piece); return; }
    await openTab(undefined, () => {
      pieces.set(piece.id, { parent: parent.id, node, label: target.label });
      model.open(piece);
      // The piece is what this tab is for: chosen at once.
      model.select([node]);
      return `« ${target.label} » seule dans cet onglet : modifiez-la, puis « Rendre à l’assemblage » (Ctrl+S).`;
    });
  }

  /** The piece of this tab back into its assembly (one step of the assembly's history). */
  async function applyBack() {
    const link = pieces.get(model.asset.id);
    if (!link) return false;
    const piece = model.asset;
    const here = tabs.active;
    const parentTab = tabs.holding(link.parent);
    if (!parentTab) {
      model.report('L’assemblage de cette pièce n’est plus ouvert : rouvrez-le, puis ✎ sur la pièce.');
      return false;
    }
    tabs.activate(parentTab);
    const result = applyPiece(model.asset, link.node, piece);
    const ok = typeof result !== 'string' && model.apply(`Modifier « ${link.label} »`, () => result);
    const parentLabel = model.asset.label;
    tabs.activate(here);
    if (typeof result === 'string') { model.report(result); return false; }
    if (!ok) return false;
    model.markSaved(model.asset);
    void keeper.discard(piece.id);
    model.report(`« ${link.label} » rendue à « ${parentLabel} » (une étape d’annulation dans son onglet).`);
    return true;
  }

  // The Lab's three parts, the same controls as Construire and Animer (q. 800): widths and folds remembered.
  const meshBody = h('div', { className: 'mesh-body' });
  threeColumns(meshBody, left.element, center, inspector.element, {
    key: 'meshs',
    left: { label: 'Bibliothèque, éléments et outils', min: 170, max: 460 },
    right: { label: 'Inspecteur de l’asset', min: 200, max: 480 },
  });
  dock.replaceChildren(header, modeBar, meshBody, h('div', { className: 'mesh-statusbar' }, status, message));

  function drawStatus() {
    const { asset, selection } = model;
    const summary = model.summary();
    const measured = viewport.scene.measured;
    const picked = model.mode === 'assemble' || model.mode === 'game' ? `${selection.nodes.length} élément(s)` : model.element === 'face' ? `${selection.faces.length} face(s)` : model.element === 'edge' ? `${model.edges.length} arête(s)` : `${selection.vertices.length} sommet(s)`;
    status.textContent = `${summary.triangles} tri. · ${asset.nodes.length} élément(s) · ${summary.materials} mat. · vue ${measured.calls} appel(s) · ${picked} · historique ${(model.historyBytes / 1024 / 1024).toFixed(1)} Mio`;
    status.dataset.triangles = String(summary.triangles);
    const cost = assetCost(asset, summary, pictureCost(asset, model.resolve).bytes);
    costLine.dataset.state = cost.state;
    costLine.dataset.share = String(Math.round(cost.share * 100));
    costFill.style.width = `${Math.min(100, Math.round(cost.share * 100))}%`;
    costTarget.textContent = `${cost.target} · ${cost.gauges.map(gauge => `${gauge.label.toLowerCase()} ${gauge.text}`).join(' · ')}`;
    costValue.textContent = cost.refused ? '▲ refusé' : `${{ optimal: '✓', watch: '!', near: '!!', over: '▲' }[cost.state]} ${Math.round(cost.share * 100)} %`;
    status.dataset.calls = String(measured.calls);
    message.textContent = model.message;
    drawTabs();
    const kind = assetKind(asset);
    if (kindBadge.dataset.kind !== kind) {
      kindBadge.dataset.kind = kind;
      kindBadge.replaceChildren(kindIcon(kind), h('span', { textContent: assetKinds[kind].label }));
      kindBadge.title = assetKinds[kind].hint;
    }
    applyPieceButton.hidden = !pieces.has(asset.id);
    drawWelcome();
    dock.dataset.dirty = String(model.dirty);
    if (on) editor.drawHistory();
  }
  viewport.onStats(() => drawStatus());

  function setMode(mode: MeshMode) {
    if (mode !== 'assemble') welcomeClosed.add(model.asset.id);
    model.setMode(mode);
  }

  /** Redraws what depends on what changed (panels are small: a full redraw stays cheap). */
  model.on(reason => {
    if (reason === 'change' || reason === 'document' || reason === 'saved') keeper.note(model.asset, model.dirty);
    if (!on) return;
    // « Essayer » (a pose of the moving parts) only changes the view: the slider being dragged
    // must not be redrawn under the pointer.
    if (reason === 'preview') { inspector.syncPreview(); return; }
    if (reason === 'mode') {
      for (const control of modeButtons) control.setAttribute('aria-pressed', String(control.dataset.meshMode === model.mode));
      dock.dataset.activeMode = model.mode;
      syncLeft();
      viewport.tools.draw();
      // Peinture starts with the brush in hand.
      if (model.mode === 'paint' && viewport.tools.tool === 'select') viewport.tools.setTool('brush');
    }
    if (reason !== 'message' && reason !== 'saved') topBar.draw();
    if (reason === 'document') left.draw();
    // An edit (a drag sends one per pointer move) redraws the panels at most 20 times a second;
    // anything else (selection, mode, open, undo) at once.
    if (reason === 'change') {
      panelsTimer ??= setTimeout(panels, 50);
      return;
    }
    if (reason !== 'message') panels();
    else drawStatus();
  });
  let panelsTimer: ReturnType<typeof setTimeout> | undefined;
  function panels() {
    clearTimeout(panelsTimer);
    panelsTimer = undefined;
    if (!on) return;
    left.drawTree();
    inspector.draw();
    drawStatus();
  }

  async function task(action: () => Promise<string | undefined>) {
    if (busy) return;
    busy = true;
    dock.dataset.busy = 'true';
    try {
      const text = await action();
      if (text) model.report(text);
    } catch (error) {
      model.report(describeError(error));
    } finally {
      busy = false;
      dock.dataset.busy = 'false';
    }
  }

  /** The drafts left by an earlier visit (a reload, a closed tab, a crash), offered back once. */
  async function offerDrafts() {
    const list = (await (await drafts()).listDrafts()).filter(draft => {
      // A draft no newer than the revision saved since (its clear did not go through) is stale.
      const stored = library.get(draft.asset.id)?.asset;
      return !stored || stored.revision <= draft.asset.revision && stored.updatedAt < draft.asset.updatedAt;
    });
    keeper.adopt(list.map(draft => draft.asset.id));
    offers.replaceChildren(...list.map(offer));
    offers.hidden = !list.length;
    if (list.length) model.report(`${list.length === 1 ? 'Un asset a' : `${list.length} assets ont`} du travail non enregistré d’une visite précédente : Reprendre ou Écarter (au‑dessus de la vue).`);
  }

  function offer(draft: MeshDraft) {
    const when = new Date(draft.at);
    const today = when.toDateString() === new Date().toDateString();
    const time = when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const row = h('div', { className: 'mesh-draft' },
      h('span', { textContent: `« ${draft.asset.label} » · ${draft.asset.nodes.length} élément(s) · non enregistré, ${today ? `à ${time}` : `le ${when.toLocaleDateString('fr-FR')} à ${time}`}` }),
      button('Reprendre', () => void resume(), `Rouvrir « ${draft.asset.label} » tel qu’il était, puis l’enregistrer (Ctrl+S) pour le garder`, { meshDraftResume: draft.asset.id }),
      // Said once the draft is really gone from the store: a reload right after must not bring it back.
      button('Écarter', () => void keeper.discard(draft.asset.id).then(() => { drop(); model.report(`Travail non enregistré de « ${draft.asset.label} » écarté.`); }), 'Effacer ce brouillon de secours (la révision enregistrée reste)', { meshDraftDiscard: draft.asset.id }));
    row.dataset.meshDraft = draft.asset.id;
    function drop() {
      row.remove();
      offers.hidden = !offers.childElementCount;
    }
    async function resume() {
      const said = `« ${draft.asset.label} » repris tel qu’il était ${today ? `à ${time}` : `le ${when.toLocaleDateString('fr-FR')}`} : Enregistrer (Ctrl+S) pour le garder.`;
      const holding = tabs.holding(draft.asset.id);
      if (holding) {
        switchTab(holding);
        model.open(draft.asset, false);
        model.report(said);
      } else if (!(await openTab(undefined, () => { model.open(draft.asset, false); return said; }))) return;
      drop();
    }
    return row;
  }

  function save() {
    if (pieces.has(model.asset.id)) return applyBack();
    return task(async () => {
      const picture = viewport.picture();
      const record = await library.save(model.asset, picture);
      // The saved revision becomes the document (same content, revision number moved on).
      model.markSaved(record.asset);
      left.reveal('mine');
      return `« ${record.asset.label} » enregistré (révision ${record.asset.revision}) dans « Mes créations ».`;
    });
  }

  async function publish(place = false) {
    if (pieces.has(model.asset.id)) {
      model.report('Une pièce d’assemblage se publie avec lui : « Rendre à l’assemblage », puis publiez l’assemblage.');
      return;
    }
    let made: string | undefined;
    await task(async () => {
      const picture = viewport.picture();
      const result = await publishAsset(model.asset, library.resolve, picture);
      const at = nowIso();
      // Publishing saves: the entry names the revision this save writes.
      const published = [...model.asset.published.filter(entry => entry.model !== result.model), { model: result.model, revision: library.nextRevision(model.asset), at }].slice(-32);
      model.apply('Publier', asset => ({ ...asset, published }));
      const record = await library.save(model.asset, picture);
      model.markSaved(record.asset);
      left.reveal('mine');
      await lab.published(result.model);
      const applied = applyToSource(result.model);
      made = result.model;
      return `${applied}Publié : ${result.triangles} triangles, ${result.drawCalls} appel(s) de dessin, ${(result.bytes / 1024).toFixed(1)} Kio${result.manifest.parts.length ? `, ${result.manifest.parts.length} pièce(s) mobile(s) (${result.manifest.parts.map(part => part.id).join(', ')})` : ''}${result.manifest.clips.length ? `, ${result.manifest.clips.length} clip(s) (${result.manifest.clips.map(clip => clip.id).join(', ')})` : ''}${result.manifest.colliders.length ? `, ${result.manifest.colliders.length} boîte(s) de collision` : ''}${result.pictures.length ? `, ${result.pictures.length} image(s) de panneau (${result.pictures.map(size => `${size.width}×${size.height}`).join(', ')} px)` : ''} — catalogue › Mes modèles.${result.missingPictures.length ? ` Image absente de ce navigateur, panneau en couleur unie : ${result.missingPictures.join(', ')}.` : ''}`;
    });
    if (place && made) lab.place?.(made);
  }

  function exportGlb() {
    return task(async () => {
      const bytes = await exportForBlender(model.asset);
      download(`${model.asset.label}.glb`, bytes, 'model/gltf-binary');
      return `« ${model.asset.label} » exporté pour Blender (${(bytes.byteLength / 1024).toFixed(1)} Kio, source éditable dans les propriétés personnalisées).`;
    });
  }

  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    void task(async () => {
      const result = await importGlb(await file.arrayBuffer(), file.name);
      return openTab(undefined, () => {
        model.open(result.asset, false);
        return [`« ${result.asset.label} » importé${result.exact ? ' avec sa source Meshs (copie)' : ''}.`, ...result.warnings].join(' ');
      });
    });
  };

  // ——— Keyboard: the atelier's shortcuts, never the room's while it is open ———
  const keys = (event: KeyboardEvent) => {
    if (!on || dock.hidden || dock.querySelector('dialog[open]')) return;
    const target = event.target as HTMLElement | null;
    if (target && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable)) return;
    if (target && target !== document.body && !dock.contains(target) && !(target instanceof HTMLCanvasElement)) return;
    const key = event.key.toLowerCase();
    const ctrl = event.ctrlKey || event.metaKey;
    // A control of the atelier with the focus (a button, a key of a clip's strip…) keeps its own
    // keys: Tab moves the focus on, Enter and Space press it, arrows and Delete act on it.
    const control = target && target !== document.body && !(target instanceof HTMLCanvasElement) && !target.matches('[data-mesh-view]') ? target.closest('button, a[href], summary, [tabindex]') : null;
    if (control && !ctrl && !event.altKey && /^(tab|enter| |delete|backspace|arrow\w+|home|end|pageup|pagedown)$/.test(key)) return;
    // A key point of a clip's curves being dragged takes Échap (the value given back).
    if (target?.closest('[data-dragging]')) return;
    // A copy following the pointer is dropped where it is before any other key acts.
    if (viewport.grabbing && !/^(escape|enter|control|meta|shift|alt)$/.test(key)) viewport.finish();
    let handled = true;
    if (ctrl && key === 'z' && !event.shiftKey) model.undo();
    else if (ctrl && (key === 'y' || (key === 'z' && event.shiftKey))) model.redo();
    else if (ctrl && key === 's') void save();
    else if (ctrl && key === 'c' && !event.shiftKey) model.copy();
    else if (ctrl && key === 'v' && !event.shiftKey) pasteHere();
    else if (ctrl && key === 'd') model.duplicate(false);
    else if (event.altKey && key === 'd') model.duplicate(true);
    else if (ctrl && key === 'g') model.group();
    else if (ctrl && key === 'i') model.invertSelection();
    else if (ctrl && key === 'r' && model.mode === 'model' && model.element === 'edge' && model.edges.length) model.loopCut();
    else if (ctrl && key === 'r' && model.mode === 'model') viewport.tools.setTool('loopcut');
    else if (ctrl && key === 'b' && model.mode === 'model' && model.element !== 'face') model.bevel(topBar.bevelWidth(), topBar.bevelSegments());
    else if (event.altKey && key === 'z') topBar.press('xray');
    else if (ctrl || event.altKey) handled = false;
    // Maj + D: a copy in place that follows the pointer, as in Blender (docs/106 § MESHS-5).
    else if (key === 'd' && event.shiftKey) duplicateHere();
    else if (key === 'delete' || key === 'backspace') { if (model.mode === 'assemble') model.remove(); else if (model.mode === 'game') model.removeColliders(); else if (model.uvOpen) model.report('« UV (option) » ne retire rien de la forme : fermez-la, ou passez en Modélisation.'); else model.deleteElements(); }
    else if (key === 'escape') { if (viewport.tools.tool === 'circle') viewport.tools.setTool('select'); else if (!viewport.cancel()) model.select([]); }
    else if (key === 'enter' && viewport.finish()) { /* the knife's line cut */ }
    else if (key === '/') topBar.press('isolate');
    else if (key === 'f') viewport.frame();
    else if (key === 'a') model.selectAll();
    else if (key === 'l') model.selectLinked();
    else if (key === 'e' && model.mode === 'model') model.extrude(topBar.extrudeDistance());
    else if (key === 'i' && model.mode === 'model') model.inset(topBar.insetAmount());
    else if (key === 'b' && model.mode === 'paint') viewport.tools.setTool('brush');
    else if (key === 'k' && model.mode === 'paint') viewport.tools.setTool('fill');
    else if (key === 'k' && model.mode === 'model') viewport.tools.setTool('knife');
    // C: the selection circle, as in the usual modellers (« Coupe en boucle » stays on Ctrl + R).
    else if (key === 'c' && (model.mode === 'model' || model.mode === 'paint')) viewport.tools.setTool(viewport.tools.tool === 'circle' ? 'select' : 'circle');
    else if (key === 'i' && model.mode === 'paint') viewport.tools.setTool('pipette');
    else if (key === 'h' && event.altKey) model.revealFaces();
    else if (key === 'h' && event.shiftKey && model.mode !== 'assemble') model.hideFaces();
    else if (key === 'h') viewport.tools.setTool('view');
    else if (key === 'v') viewport.tools.setTool('select');
    else if (key === 'g') viewport.tools.setTool(model.mode === 'configure' || event.shiftKey ? 'pivot' : 'move');
    else if (key === 'r') viewport.tools.setTool('rotate');
    else if (key === 's') viewport.tools.setTool('scale');
    else if (key === 'p' && model.mode === 'paint') model.paint('selection');
    // P in Modélisation: the choice becomes an element, opened in a tab of its own (docs/106).
    else if (key === 'p' && model.mode === 'model') separateToTab();
    else if (key === 'j' && model.mode === 'model') model.connectVertices();
    // Tab: Point → Arête → Face (edges only in Modélisation).
    else if (key === 'tab') model.setElement(model.uvOpen ? (model.element === 'edge' ? 'face' : 'edge') : model.mode === 'model' ? ({ vertex: 'edge', edge: 'face', face: 'vertex' } as const)[model.element] : model.element === 'face' ? 'vertex' : 'face');
    else if (/^[1-6]$/.test(key)) setMode(meshModes[Number(key) - 1]!.id);
    else if (key.startsWith('arrow') && model.mode === 'assemble') {
      const step = event.shiftKey ? 0.1 : 0.01;
      const delta: [number, number, number] = key === 'arrowleft' ? [-step, 0, 0] : key === 'arrowright' ? [step, 0, 0] : key === 'arrowup' ? [0, 0, -step] : [0, 0, step];
      model.moveNodes(delta, 'arrows');
    } else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  window.addEventListener('keydown', keys, { capture: true });
  const hidden = () => { if (document.visibilityState === 'hidden') void keeper.flush(); };
  const leaving = () => void keeper.flush();
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', leaving);

  // « Tester »: the atelier steps aside while the level plays and comes back with « Éditer ».
  let resume = false;
  const modeWatch = new MutationObserver(() => {
    if (!editor.editing && on) { resume = true; void setOn(false); }
    else if (editor.editing && resume && !on) { resume = false; void setOn(true); }
  });
  const modeButton = host.querySelector('[data-edit-mode]');
  if (modeButton) modeWatch.observe(modeButton, { attributes: true, attributeFilter: ['aria-pressed'] });

  // A rebuilt room (another model changed, a room loaded) has a new session: the view borrows again.
  const sessionWatch = setInterval(() => {
    if (on && leased && lab.session() !== leased) {
      viewport.close();
      leased = undefined;
      viewport.open();
    }
  }, 1000);

  let first = true;
  /** What was chosen in the room when the atelier opened: offered first, chosen again on leaving (LIENS-2). */
  let rested: readonly string[] = [];
  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      shell.dataset.meshes = 'on';
      // The room's selection and shortcuts rest while the atelier is open.
      if (editor.selectedIds.length) rested = editor.selectedIds;
      editor.select(undefined);
      editor.setHistoryOwner(history);
      // The colours of the room being edited: the palette of « Peinture » (docs/53 § 7.5).
      model.palette = levelPalette(editor.document);
      // The palette the author fixes here is the room's (v52): one step of the room's history.
      model.writeRoomPalette = colors => {
        const room = editor.document;
        if (!room) return 'Pas de niveau en édition.';
        const next: Record<string, unknown> = { ...room, palette: colors };
        if (!colors) delete next.palette;
        if (!editor.commit(next)) return 'Le niveau a refusé la palette.';
        return levelPalette(editor.document);
      };
      viewport.open();
      for (const control of modeButtons) control.setAttribute('aria-pressed', String(control.dataset.meshMode === model.mode));
      dock.dataset.activeMode = model.mode;
      viewport.tools.draw();
      topBar.draw();
      left.drawTree();
      inspector.draw();
      drawStatus();
      await left.refresh();
      // The level and « Mes créations » may have changed since the last visit.
      if (!welcome.element.hidden) welcome.draw();
      if (first) {
        first = false;
        viewport.frame();
        model.report('Atelier Meshs : ajoutez une primitive (bibliothèque à gauche), puis modelez, peignez, enregistrez et publiez.');
        await offerDrafts().catch(() => undefined);
      }
      // The library took a while: an author already typing in the search keeps the keyboard.
      if (!(document.activeElement instanceof HTMLInputElement && dock.contains(document.activeElement))) viewport.focus();
      return;
    }
    on = false;
    void keeper.flush();
    viewport.close();
    leased = undefined;
    editor.setHistoryOwner(undefined);
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.meshes;
    // « Tester » only steps aside: the choice waits for the real way out.
    if (!editor.editing) return;
    if (!editor.selectedIds.length && rested.length) editor.selectGroup(rested);
    rested = [];
  }

  /**
   * From the room's inspector (« Ouvrir dans Meshs »): the atelier opens on what draws `entity`.
   * A model published from « Mes créations » opens its source asset; another imported model, an
   * editable copy; a kit element, an editable copy in a new asset. The room does not change until
   * the author publishes and uses the result.
   */
  /** The room object « Ouvrir dans Meshs » came from, per asset opened for one (one per tab). */
  const sources = new Map<string, Source>();
  /**
   * Publishing the asset opened from a room object draws that object with the new model, or every
   * object that shared its model when the author chose « tous » (one room step).
   */
  function applyToSource(published: string): string {
    const room = editor.document;
    const source = sources.get(model.asset.id);
    if (!source || !room) return '';
    const targets = new Set(source.scope === 'all' ? sharing(room.entities, source.drawn).map(entity => entity.id) : [source.entity]);
    targets.add(source.entity);
    const changed = room.entities.filter(entity => targets.has(entity.id) && entity.importedModel !== published);
    if (!changed.length) return '';
    // From now on these objects share the new model: « tous » follows it.
    source.drawn = { model: published };
    const { particles } = model.asset.config;
    const entities = room.entities.map(entity => targets.has(entity.id) && entity.importedModel !== published ? { ...entity, importedModel: published, modelGrainZones: undefined, ...(particles ? { particles: structuredClone(particles) } : {}) } : entity);
    // The keys of the level keep their angles whatever the new ends of the parts (CLERK-3).
    const after: PartEnds = new Map(model.asset.config.parts.map(part => [part.id, [part.min ?? 0, part.travel]]));
    // They all had the same model until now.
    const [{ importedModel }] = changed as [Entity], puppet = puppetOf(changed[0]!);
    const manifest = importedModel ? knownModel(importedModel)?.manifest : undefined;
    const before = manifest ? publishedEnds(manifest) : puppet && !importedModel ? kitEnds(puppet.parts) : undefined;
    const animations = room.animations && before ? refitParts(room.animations, new Set(changed.map(({ id }) => id)), before, after) : room.animations;
    if (!editor.commit({ ...room, entities, ...(animations ? { animations } : {}) })) return `« ${source.label} » n’a pas pu prendre ce modèle. `;
    return changed.length === 1 ? `« ${changed[0]!.label} » est maintenant dessiné par ce modèle. ` : `${changed.length} objets (« ${source.label} » et ceux qui partageaient son modèle) sont maintenant dessinés par ce modèle. `;
  }

  /** What draws an object: an imported model, or an element of the kit. */
  function drawnBy(entity: Entity): Drawn {
    return entity.importedModel ? { model: entity.importedModel } : { kit: kitAssetFor(entity) };
  }

  /** The objects of the room drawn by the same thing (the published models of one asset count as one). */
  function sharing(entities: readonly Entity[], drawn: Drawn) {
    return levelObjects({ entities: [...entities] }).filter(entity => {
      const other = drawnBy(entity);
      return 'model' in drawn ? 'model' in other && (other.model === drawn.model || !!drawn.family?.includes(other.model)) : 'kit' in other && other.kit === drawn.kit;
    });
  }

  /**
   * From the room (« Ouvrir dans Meshs », the welcome screen): the atelier opens on what draws
   * `entity`. When other objects of the level share that model, the author chooses: change it
   * for all of them, or a copy for this object only (docs/59 § 4.4).
   */
  async function openEntity(entity: Entity) {
    await setOn(true);
    if (!on) return;
    const name = entity.label;
    // The asset already opened for this object: its tab.
    for (const [asset, source] of sources) {
      const holding = source.entity === entity.id ? tabs.holding(asset) : undefined;
      if (holding) {
        switchTab(holding);
        setMode('paint');
        model.report(`« ${model.asset.label} » (déjà ouvert) : l’asset d’où vient le modèle de « ${name} ».`);
        return;
      }
    }
    const room = editor.document;
    let drawn = drawnBy(entity);
    let origin: MeshAsset | undefined;
    if ('model' in drawn) {
      await library.reload();
      const model = drawn.model;
      origin = library.list.find(record => record.asset.published.some(item => item.model === model))?.asset;
      if (origin) drawn = { model, family: origin.published.map(item => item.model) };
    }
    const others = room ? sharing(room.entities, drawn).filter(item => item.id !== entity.id) : [];
    let scope: 'one' | 'all' = 'one';
    if (others.length) {
      const names = others.slice(0, 4).map(item => `« ${item.label} »`).join(', ') + (others.length > 4 ? '…' : '');
      const answer = await ask(dock, {
        title: `Modifier « ${name} »`,
        text: `Son modèle dessine aussi ${others.length === 1 ? 'un autre objet' : `${others.length} autres objets`} du niveau : ${names}.`,
        choices: [
          { id: 'one', label: 'Cet objet seul (copie)', tone: 'primary', title: 'Un asset à part pour cet objet ; les autres gardent leur modèle' },
          { id: 'all', label: `Tous (${others.length + 1} objets)`, title: 'Publier mettra à jour tous les objets qui ont ce modèle' },
          { id: 'cancel', label: 'Annuler' },
        ],
        focus: 'one',
      });
      if (answer !== 'one' && answer !== 'all') return;
      scope = answer;
    }
    const opened = (id: string | undefined, load: () => string, moving?: { follows: boolean }) => openTab(id, () => {
      const said = load();
      // What comes out of the object of the level goes with it, unless its asset says otherwise.
      if (entity.particles && !model.asset.config.particles?.length || moving && entity.particles) model.configure({ config: { particles: structuredClone(entity.particles) } });
      setMode(moving ? 'configure' : 'paint');
      if (moving) startMachine();
      // A robot on its way, an arm of a line: the game moves them, a published model would not follow.
      if (!moving?.follows) sources.set(model.asset.id, { entity: entity.id, label: name, scope, drawn });
      return said;
    });
    const forWhom = scope === 'all' ? ` Publier mettra à jour les ${others.length + 1} objets qui l’utilisent.` : others.length ? ' Publier ne changera que cet objet.' : '';
    await task(async () => {
      if ('model' in drawn) {
        if (origin) {
          const source = origin;
          if (scope === 'one') {
            return opened(undefined, () => {
              model.open({ ...copyAsset(source, newAssetId(), nowIso()), label: `${source.label} · ${name}`.slice(0, 40) }, false);
              return `Copie de « ${source.label} » pour « ${name} » seul : modifiez-la, puis « Publier ».`;
            });
          }
          const holding = tabs.holding(source.id);
          if (holding) {
            switchTab(holding);
            sources.set(source.id, { entity: entity.id, label: name, scope, drawn });
            return `« ${source.label} » (déjà ouvert) : l’asset d’où vient le modèle de « ${name} ».${forWhom}`;
          }
          return opened(source.id, () => {
            model.open(source);
            return `« ${source.label} » ouvert : l’asset d’où vient le modèle de « ${name} ». Publiez-le pour mettre ce modèle à jour.${forWhom}`;
          });
        }
        const wanted = drawn.model;
        const stored = await import('../../loading/model-store').then(module => module.listModels()).then(list => list.find(item => item.id === wanted)).catch(() => undefined);
        if (stored) {
          const result = await importGlb(await stored.bytes.arrayBuffer(), stored.label);
          return opened(undefined, () => {
            model.open({ ...result.asset, origin: { kind: 'model', ref: stored.id } }, false);
            return [`Copie éditable du modèle de « ${name} » (« ${stored.label} »).${forWhom}`, ...result.warnings].join(' ');
          });
        }
        // Lot BRAS-JAUNE: the game's own yellow arm (a bundled file, not in the store), its liaisons rebuilt.
        const { bundledModel } = await import('../../content/bundled-models');
        if (bundledModel(wanted)?.manifest.role === 'articulated') {
          const { loadRiggedYellowArm } = await import('../../rendering/mesh-asset/bundled-arm-rig');
          const asset = await loadRiggedYellowArm(newAssetId(), nowIso());
          return opened(undefined, () => {
            model.open(asset, false);
            return `Bras robotique jaune, le modèle de « ${name} » : ${asset.config.parts.length} liaisons (Mouvement › Pièces mobiles). « Publier » : « ${name} » prendra le nouveau modèle.${forWhom}`;
          });
        }
      }
      const kit = kitAssetFor(entity);
      if (isMovingMachine(kit)) {
        const { machineAsset } = await import('../../rendering/mesh-asset/machine-source');
        const { mechanism } = entity;
        const made = machineAsset(kit, newAssetId(), nowIso(), {
          size: localSize(entity), color: entity.color, solid: entity.solid === true, ...(mechanism?.type === 'part-source' ? { shape: mechanism.shape } : {}),
        });
        const follows = mechanism?.type === 'part-arm' || (!!entity.route && !!mobileRobot(entity) && kit !== 'quadruped');
        return opened(undefined, () => {
          model.open(made.asset, false);
          if (puppetIn(made.asset.config.parts)) return [puppetSaid(made.asset), ...made.notes, `« Publier » : « ${name} » prendra ce modèle, ${kit === 'clerk-station' ? 'son guichet, ' : kit === 'quadruped' ? 'sa marche, ' : ''}ses gestes et ses animations suivront.${forWhom}`].join(' ');
          return [`Copie éditable de « ${kitAssets[kit].label} » : ${made.asset.config.parts.length} pièce(s) mobile(s), son mouvement dans le clip « cycle » (Mouvement › Clips).`, ...made.notes,
            follows ? `« ${name} » garde son modèle : le jeu le fait suivre ${mechanism?.type === 'part-arm' ? 'les pièces de la ligne' : 'son trajet'}. « Publier » en fait un modèle du catalogue.` : `« Publier » : « ${name} » prendra le nouveau modèle et bougera comme avant.${forWhom}`].join(' ');
        }, { follows });
      }
      const [{ editableFromKit }, { loadKitAssets }] = await Promise.all([import('../../rendering/mesh-asset/kit-source'), import('../../rendering/kit/decor-lots')]);
      await loadKitAssets([kit]);
      const made = editableFromKit(kit, entity.color);
      return opened(undefined, () => {
        model.create(`${kitAssets[kit].label} (copie)`);
        // En jeu starts from the object as the level has it: solid or not, its collision boxes.
        const kitGame = kitGameSetup(kit);
        const role = (modelRoles as readonly string[]).includes(entity.mechanism?.type ?? '') ? entity.mechanism!.type as ModelRole : kitGame.role;
        model.addKit(made.mesh, made.label, made.indicator, { solid: entity.solid === true, role, size: entity.size, ...(entity.colliders ? { colliders: entity.colliders } : {}) });
        return `Copie éditable de « ${kitAssets[kit].label} », le modèle de « ${name} ». Modifiez-la, puis « Publier » : « ${name} » prendra le nouveau modèle.${forWhom}`;
      });
    });
  }

  /**
   * Assemblages animés (lot MA-1, greg 2026-12-18): a whole assembly (`members`, from the level or
   * the catalogue) opens as one new mechanism asset in a tab of its own. Its pieces are editable
   * copies of their models, what moves a moving part; the level does not change.
   */
  async function openAssembly(instance: string, members: readonly Entity[], ref = `assembly:${instance}`) {
    // Lot BRAS-JAUNE: the yellow arm laid alone is a file of the game: its own rig, liaisons ready.
    if (members.length === 1 && members[0]!.mechanism?.type === 'articulated' && members[0]!.importedModel) {
      const { bundledModel } = await import('../../content/bundled-models');
      if (bundledModel(members[0]!.importedModel)) return openYellowArm();
    }
    await setOn(true);
    if (!on) return;
    const { assemblyLabel } = await import('../assembly-panel');
    const name = assemblyLabel(instance);
    await task(async () => {
      const [{ assetFromAssembly, assemblyKitAssets }, { loadKitAssets }] = await Promise.all([import('../../rendering/mesh-asset/assembly-source'), import('../../rendering/kit/decor-lots')]);
      await loadKitAssets(assemblyKitAssets(members));
      const made = assetFromAssembly(members, name, newAssetId(), nowIso(), ref);
      return openTab(undefined, () => {
        model.open(made.asset, false);
        // An assembly that runs by itself (a production line) shows it at once, as a machine alone does.
        const running = made.asset.config.clips.find(clip => clip.input === 'loop');
        setMode(running ? 'configure' : 'assemble');
        if (running) inspector.play(running.id);
        const parts = made.asset.config.parts.length;
        const moving = parts ? `${parts} pièce(s) mobile(s) (Mouvement › Pièces mobiles : essayer, régler, animer)` : 'aucune pièce ne bouge d’un bloc';
        return [`Assemblage « ${name} » en mécanisme : ${made.asset.nodes.filter(node => node.kind === 'mesh').length} pièces éditables, ${moving}. Le niveau ne change pas ; « Publier » en fait un modèle du catalogue.`, ...made.notes].join(' ');
      });
    });
  }

  /**
   * Lot AR-2 (greg 2026-12-18, docs/105): the workshop robot arm in pieces hung on each other, each
   * joint a moving part with its axis and its angle min/max, in a tab of its own.
   */
  async function openRiggedArm() {
    await setOn(true);
    if (!on) return;
    await task(async () => {
      const { riggedRobotArm } = await import('../../rendering/mesh-asset/robot-arm-rig');
      const asset = riggedRobotArm(newAssetId(), nowIso());
      return openTab(undefined, () => {
        model.open(asset, false);
        setMode('configure');
        return `Bras robotisé articulé : ${asset.config.parts.length} liaisons (Mouvement › Pièces mobiles : « Accrochée à », axe, min et max, « Essayer »). « Publier » en fait un modèle ; posé dans le niveau, ses curseurs sont dans Animer.`;
      });
    });
  }

  /**
   * Lot BRAS-JAUNE (greg 2026-12-21): the game's yellow robot arm (Complexe's animations), its file
   * rebuilt as a chain of liaisons (base, épaule, coude, poignet, doigts), in a tab of its own.
   */
  async function openYellowArm(say = '') {
    await setOn(true);
    if (!on) return;
    await task(async () => {
      const { loadRiggedYellowArm } = await import('../../rendering/mesh-asset/bundled-arm-rig');
      const asset = await loadRiggedYellowArm(newAssetId(), nowIso());
      return openTab(undefined, () => {
        model.open(asset, false);
        setMode('configure');
        return `${say}Bras robotique jaune : ${asset.config.parts.length} liaisons (Mouvement › Pièces mobiles : axe, min et max, « Essayer »). « Publier » en fait un modèle ; posé dans le niveau, ses curseurs sont dans Animer.`;
      });
    });
  }

  /** What moves is shown moving: the cycle of a machine, CLERK at its keyboard, the Z-PET dancing (CLERK-3). */
  function startMachine() {
    const puppet = puppetIn(model.asset.config.parts)?.puppet;
    if (puppet) void inspector.playGesture(puppet.first);
    else inspector.play('cycle');
  }
  const puppetSaid = (asset: MeshAsset) => {
    const { name } = puppetIn(asset.config.parts)!.puppet;
    return `${name} : ${asset.config.parts.length} pièces mobiles (Mouvement : curseurs, min et max de chacune), ses gestes à essayer dans « Gestes de ${name} ».`;
  };

  /** A machine of the production line or a mobile robot of the kit, in its moving parts (MESHS-9). */
  async function openMachine(id: MovingMachine) {
    await setOn(true);
    if (!on) return;
    await task(async () => {
      const { machineAsset } = await import('../../rendering/mesh-asset/machine-source');
      const made = machineAsset(id, newAssetId(), nowIso(), { color: kitColors[id] ?? '#8fa3ad', solid: kitGameSetup(id).solid });
      return openTab(undefined, () => {
        model.open(made.asset, false);
        setMode('configure');
        startMachine();
        if (puppetIn(made.asset.config.parts)) return [puppetSaid(made.asset), ...made.notes, '« Publier » en fait un modèle du catalogue ; pour changer celui d’un niveau, ouvrez-le depuis Construire.'].join(' ');
        return [`${kitAssets[id].label} : ${made.asset.config.parts.length} pièce(s) mobile(s), son mouvement dans le clip « cycle » (Mouvement › Clips : jouer, régler).`, ...made.notes, '« Publier » en fait un modèle du catalogue.'].join(' ');
      });
    });
  }

  /** An animated assembly of the catalogue (« Assemblages animés » of the library), as a mechanism. */
  async function openPrefab(key: string) {
    if (key === 'robot-arm') return openYellowArm();
    await openAssembly(key, prefabEntities(key), `prefab:${key}`);
  }

  return {
    get on() { return on; },
    toggle: () => setOn(!on),
    setOn,
    openEntity,
    openAssembly,
    model,
    tabs,
    /** Waits for the recovery drafts asked so far (tests). */
    drafted: () => keeper.flush(),
    dispose() {
      modeWatch.disconnect();
      clearInterval(sessionWatch);
      clearTimeout(panelsTimer);
      window.removeEventListener('keydown', keys, { capture: true });
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leaving);
      void setOn(false);
      void keeper.flush();
      keeper.dispose();
      topBar.dispose();
      viewport.dispose();
    },
  };
}

export type MeshEditor = ReturnType<typeof mountMeshEditor>;
