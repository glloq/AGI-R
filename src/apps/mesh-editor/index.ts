import './mesh-editor.css';
import { describeError } from '../../content/validation-messages';
import { levelPalette } from '../../content/mesh-palette';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import type { StoredModel } from '../../loading/model-store';
import type { MeshDraft } from '../../loading/mesh-asset-store';
import type { MeshAsset } from '../../content/mesh-asset';
import type { Entity } from '../../content/room';
import { kitAssetFor } from '../../content/asset-kit';
import { kitAssets } from '../../content/kit-catalog';
import { button, h } from '../terminal-editor/dom';
import { mountInspector } from './inspector';
import { mountLibrary } from './library';
import { MeshEditorModel, meshModes, type MeshMode } from './model';
import { AssetLibrary, download, exportForBlender, importGlb, newAssetId, nowIso, publishAsset } from './persistence';
import { DraftKeeper } from '../draft-keeper';
import { mountViewport } from './viewport';
import { mountTopBar } from './topbar';

/** What the Lab gives the atelier. */
export interface MeshEditorHost {
  readonly host: HTMLElement;
  readonly editor: ReturnType<typeof mountSandboxEditor>;
  session(): ReturnType<typeof startSession>;
  /** A model was published: the catalogue lists it, the room can use it at once. */
  published(id: string): Promise<void>;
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

  // ——— Header ———
  const title = h('strong', { className: 'mesh-title' });
  title.dataset.meshTitle = '';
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
  const fileInput = h('input', { type: 'file', accept: '.glb,model/gltf-binary', hidden: true });
  const header = h('header', { className: 'mesh-header' },
    h('span', { className: 'mesh-brand', textContent: 'Asset' }), title,
    button('Nouveau', () => void confirmLeave().then(ok => { if (ok) { model.create(); viewport.frame(); } }), 'Nouvel asset vide', { meshNew: '' }),
    button('Enregistrer', () => void save(), 'Enregistrer une révision dans « Mes créations » (Ctrl+S)', { meshSave: '' }),
    button('Publier', () => void publish(), 'Compiler et ajouter au catalogue « Mes modèles » de la salle', { meshPublish: '' }),
    button('Importer GLB', () => fileInput.click(), 'Ouvrir un GLB (Blender, autre outil) comme nouvel asset éditable', { meshImport: '' }),
    button('Exporter GLB', () => void exportGlb(), 'Exporter l’arborescence pour Blender (source éditable incluse)', { meshExport: '' }),
    fileInput);

  // ——— Modes ———
  const modeButtons = meshModes.map(mode => {
    const control = button(mode.label, () => setMode(mode.id), `${mode.hint} (${mode.key})`, { meshMode: mode.id });
    control.setAttribute('aria-pressed', 'false');
    if (mode.id === 'textures') control.classList.add('mesh-mode-off');
    return control;
  });
  const modeBar = h('nav', { className: 'mesh-modes', ariaLabel: 'Modes de l’atelier Meshs' }, ...modeButtons);

  // ——— View ———
  const view = h('div', { className: 'mesh-view' });
  view.dataset.meshViewport = '';
  const offers = h('div', { className: 'mesh-drafts', role: 'region', ariaLabel: 'Travail non enregistré' });
  offers.dataset.meshDrafts = '';
  offers.hidden = true;
  const center = h('section', { className: 'mesh-center' }, offers, view);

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
  // The bar over the top of the view: the tools of the mode and of what is chosen, then the view's settings.
  const topBar = mountTopBar(model, viewport);
  view.append(topBar.element);
  const inspector = mountInspector(model, { measured: () => viewport.scene.measured, publish: () => void publish(), save: () => void save() });
  const left = mountLibrary(model, library, {
    open: async id => {
      if (!(await confirmLeave())) return;
      const record = library.get(id);
      if (!record) return;
      model.open(record.asset);
      model.report(`« ${record.asset.label} » ouvert (révision ${record.asset.revision}).`);
      viewport.frame();
    },
    reference: id => {
      const record = library.get(id);
      if (record) model.addReference(record.asset);
    },
    editModel: async (stored: StoredModel) => {
      if (!(await confirmLeave())) return;
      await task(async () => {
        const result = await importGlb(await stored.bytes.arrayBuffer(), stored.label);
        model.open({ ...result.asset, origin: { kind: 'model', ref: stored.id } }, false);
        viewport.frame();
        return [`Copie éditable de « ${stored.label} ».`, ...result.warnings].join(' ');
      });
    },
    status: text => model.report(text),
  });
  dock.replaceChildren(header, modeBar, h('div', { className: 'mesh-body' }, left.element, center, inspector.element), h('div', { className: 'mesh-statusbar' }, status, message));

  function drawStatus() {
    const { asset, selection } = model;
    const summary = model.summary();
    const measured = viewport.scene.measured;
    const picked = model.mode === 'assemble' ? `${selection.nodes.length} élément(s)` : model.element === 'face' ? `${selection.faces.length} face(s)` : model.element === 'edge' ? `${model.edges.length} arête(s)` : `${selection.vertices.length} sommet(s)`;
    status.textContent = `${summary.triangles} tri. · ${asset.nodes.length} élément(s) · ${summary.materials} mat. · vue ${measured.calls} appel(s) · ${picked} · historique ${(model.historyBytes / 1024 / 1024).toFixed(1)} Mio`;
    status.dataset.triangles = String(summary.triangles);
    status.dataset.calls = String(measured.calls);
    message.textContent = model.message;
    title.textContent = `${asset.label} · r${asset.revision}${model.dirty ? ' •' : ''}`;
    title.title = model.dirty ? 'Modifications non enregistrées' : 'Enregistré';
    dock.dataset.dirty = String(model.dirty);
    if (on) editor.drawHistory();
  }
  viewport.onStats(() => drawStatus());

  function setMode(mode: MeshMode) {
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
      if (model.mode === 'uv' && topBar.display !== 'checker') topBar.setDisplay('checker');
      else if (model.mode !== 'uv' && topBar.display === 'checker') topBar.setDisplay('solid');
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

  async function confirmLeave() {
    if (!model.dirty || !model.asset.nodes.length) return true;
    const ok = window.confirm(`« ${model.asset.label} » a des modifications non enregistrées. Les abandonner ?`);
    // Abandoned on purpose: its recovery draft goes too.
    if (ok) void keeper.discard(model.asset.id);
    return ok;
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
      if (model.asset.id !== draft.asset.id && !(await confirmLeave())) return;
      model.open(draft.asset, false);
      drop();
      viewport.frame();
      model.report(`« ${draft.asset.label} » repris tel qu’il était ${today ? `à ${time}` : `le ${when.toLocaleDateString('fr-FR')}`} : Enregistrer (Ctrl+S) pour le garder.`);
    }
    return row;
  }

  function save() {
    return task(async () => {
      const picture = viewport.picture();
      const record = await library.save(model.asset, picture);
      // The saved revision becomes the document (same content, revision number moved on).
      model.markSaved(record.asset);
      left.reveal('mine');
      return `« ${record.asset.label} » enregistré (révision ${record.asset.revision}) dans « Mes créations ».`;
    });
  }

  function publish() {
    return task(async () => {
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
      return `${applied}Publié : ${result.triangles} triangles, ${result.drawCalls} appel(s) de dessin, ${(result.bytes / 1024).toFixed(1)} Kio${result.manifest.parts.length ? `, ${result.manifest.parts.length} pièce(s) mobile(s) (${result.manifest.parts.map(part => part.id).join(', ')})` : ''}${result.manifest.clips.length ? `, ${result.manifest.clips.length} clip(s) (${result.manifest.clips.map(clip => clip.id).join(', ')})` : ''}${result.manifest.colliders.length ? `, ${result.manifest.colliders.length} boîte(s) de collision` : ''} — catalogue › Mes modèles.`;
    });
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
    void confirmLeave().then(ok => {
      if (!ok) return;
      void task(async () => {
        const result = await importGlb(await file.arrayBuffer(), file.name);
        model.open(result.asset, false);
        viewport.frame();
        return [`« ${result.asset.label} » importé${result.exact ? ' avec sa source Meshs (copie)' : ''}.`, ...result.warnings].join(' ');
      });
    });
  };

  // ——— Keyboard: the atelier's shortcuts, never the room's while it is open ———
  const keys = (event: KeyboardEvent) => {
    if (!on || dock.hidden) return;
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
    let handled = true;
    if (ctrl && key === 'z' && !event.shiftKey) model.undo();
    else if (ctrl && (key === 'y' || (key === 'z' && event.shiftKey))) model.redo();
    else if (ctrl && key === 's') void save();
    else if (ctrl && key === 'd') model.duplicate(false);
    else if (event.altKey && key === 'd') model.duplicate(true);
    else if (ctrl && key === 'g') model.group();
    else if (ctrl && key === 'i') model.invertSelection();
    else if (ctrl && key === 'r' && model.mode === 'model' && model.element === 'edge' && model.edges.length) model.loopCut();
    else if (ctrl && key === 'r' && model.mode === 'model') viewport.tools.setTool('loopcut');
    else if (ctrl && key === 'b' && model.mode === 'model' && model.element !== 'face') model.bevel(topBar.bevelWidth(), topBar.bevelSegments());
    else if (event.altKey && key === 'z') topBar.press('xray');
    else if (ctrl || event.altKey) handled = false;
    else if (key === 'delete' || key === 'backspace') { if (model.mode === 'assemble') model.remove(); else model.deleteElements(); }
    else if (key === 'escape') { if (!viewport.cancel()) model.select([]); }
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
    else if (key === 'c' && model.mode === 'model') viewport.tools.setTool('loopcut');
    else if (key === 'i' && model.mode === 'paint') viewport.tools.setTool('pipette');
    else if (key === 'h' && event.altKey) model.revealFaces();
    else if (key === 'h' && event.shiftKey && model.mode !== 'assemble') model.hideFaces();
    else if (key === 'h') viewport.tools.setTool('view');
    else if (key === 'v') viewport.tools.setTool('select');
    else if (key === 'g') viewport.tools.setTool(model.mode === 'configure' ? 'pivot' : 'move');
    else if (key === 'r') viewport.tools.setTool('rotate');
    else if (key === 's') viewport.tools.setTool('scale');
    else if (key === 'p' && model.mode === 'paint') model.paint('selection');
    else if (key === 'j' && model.mode === 'model') model.connectVertices();
    // Tab: Point → Arête → Face (edges only in Modélisation).
    else if (key === 'tab') model.setElement(model.mode === 'model' ? ({ vertex: 'edge', edge: 'face', face: 'vertex' } as const)[model.element] : model.element === 'face' ? 'vertex' : 'face');
    else if (/^[1-7]$/.test(key)) setMode(meshModes[Number(key) - 1]!.id);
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
  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      shell.dataset.meshes = 'on';
      // The room's selection and shortcuts rest while the atelier is open.
      editor.select(undefined);
      editor.setHistoryOwner(history);
      // The colours of the room being edited: the palette of « Peinture » (docs/53 § 7.5).
      model.palette = levelPalette(editor.document);
      // The palette the author fixes here is the room's (v52): one step of the room's history.
      model.writeRoomPalette = colors => {
        const room = editor.document;
        if (!room) return 'Pas de salle en édition.';
        const next: Record<string, unknown> = { ...room, palette: colors };
        if (!colors) delete next.palette;
        if (!editor.commit(next)) return 'La salle a refusé la palette.';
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
      if (first) {
        first = false;
        viewport.frame();
        model.report('Atelier Meshs : ajoutez une primitive (bibliothèque à gauche), puis modelez, peignez, enregistrez et publiez.');
        await offerDrafts().catch(() => undefined);
      }
      viewport.focus();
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
  }

  /**
   * From the room's inspector (« Ouvrir dans Meshs »): the atelier opens on what draws `entity`.
   * A model published from « Mes créations » opens its source asset; another imported model, an
   * editable copy; a kit element, an editable copy in a new asset. The room does not change until
   * the author publishes and uses the result.
   */
  /** The room object « Ouvrir dans Meshs » came from, and the asset opened for it. */
  let source: { entity: string; label: string; asset: string } | undefined;
  /** Publishing the asset opened from a room object draws that object with the new model (one room step). */
  function applyToSource(published: string): string {
    const room = editor.document;
    if (!source || source.asset !== model.asset.id || !room) return '';
    const target = room.entities.find(entity => entity.id === source!.entity);
    if (!target) return '';
    if (target.importedModel === published) return '';
    const entities = room.entities.map(entity => entity.id === target.id ? { ...entity, importedModel: published } : entity);
    return editor.commit({ ...room, entities }) ? `« ${source.label} » est maintenant dessiné par ce modèle. ` : `« ${source.label} » n’a pas pu prendre ce modèle. `;
  }

  async function openEntity(entity: Entity) {
    await setOn(true);
    if (!on || !(await confirmLeave())) return;
    source = undefined;
    const name = entity.label;
    const before = model.asset.id;
    await task(async () => {
      if (entity.importedModel) {
        await library.reload();
        const source = library.list.find(record => record.asset.published.some(item => item.model === entity.importedModel));
        if (source) {
          model.open(source.asset);
          viewport.frame();
          return `« ${source.asset.label} » ouvert : l’asset d’où vient le modèle de « ${name} ». Publiez-le pour mettre ce modèle à jour.`;
        }
        const stored = await import('../../loading/model-store').then(module => module.listModels()).then(list => list.find(item => item.id === entity.importedModel)).catch(() => undefined);
        if (stored) {
          const result = await importGlb(await stored.bytes.arrayBuffer(), stored.label);
          model.open({ ...result.asset, origin: { kind: 'model', ref: stored.id } }, false);
          viewport.frame();
          return [`Copie éditable du modèle de « ${name} » (« ${stored.label} »).`, ...result.warnings].join(' ');
        }
      }
      const kit = kitAssetFor(entity);
      const [{ editableFromKit }, { loadKitAssets }] = await Promise.all([import('../../rendering/mesh-asset/kit-source'), import('../../rendering/kit/decor-lots')]);
      await loadKitAssets([kit]);
      model.create(`${kitAssets[kit].label} (copie)`);
      const made = editableFromKit(kit, entity.color);
      model.addKit(made.mesh, made.label, made.indicator);
      viewport.frame();
      return `Copie éditable de « ${kitAssets[kit].label} », le modèle de « ${name} ». Modifiez-la, puis « Publier » : « ${name} » prendra le nouveau modèle.`;
    });
    if (model.asset.id !== before || entity.importedModel) source = { entity: entity.id, label: name, asset: model.asset.id };
  }

  return {
    get on() { return on; },
    toggle: () => setOn(!on),
    setOn,
    openEntity,
    model,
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
