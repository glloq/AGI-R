import './mesh-editor.css';
import { describeError } from '../../content/validation-messages';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import type { StoredModel } from '../../loading/model-store';
import { button, h } from '../terminal-editor/dom';
import { mountInspector } from './inspector';
import { mountLibrary } from './library';
import { MeshEditorModel, meshModes, type MeshMode } from './model';
import { AssetLibrary, download, exportForBlender, importGlb, newAssetId, nowIso, publishAsset } from './persistence';
import { mountViewport } from './viewport';
import type { DisplayMode, ViewPreset } from '../../rendering/mesh-asset/viewport-scene';

/** What the Lab gives the atelier. */
export interface MeshEditorHost {
  readonly host: HTMLElement;
  readonly editor: ReturnType<typeof mountSandboxEditor>;
  session(): ReturnType<typeof startSession>;
  /** A model was published: the catalogue lists it, the room can use it at once. */
  published(id: string): Promise<void>;
}

/**
 * The « Meshs » atelier of the Studio (docs/49): create and edit low-poly assets for the rooms —
 * primitives, kit elements and imported models made editable, assembled, modelled, painted,
 * projected in UV, checked against their budget, configured, saved in « Mes créations » and
 * published to the catalogue as models. A page of the Studio: loaded on first use only, drawing
 * with the room's own renderer, which it gives back on « Fermer ».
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

  // ——— Header ———
  const title = h('strong', { className: 'mesh-title' });
  title.dataset.meshTitle = '';
  const undo = button('↶', () => model.undo(), 'Annuler (Ctrl+Z)', { meshUndo: '' });
  const redo = button('↷', () => model.redo(), 'Rétablir (Ctrl+Y)', { meshRedo: '' });
  const fileInput = h('input', { type: 'file', accept: '.glb,model/gltf-binary', hidden: true });
  const header = h('header', { className: 'mesh-header' },
    h('span', { className: 'mesh-brand', textContent: 'Meshs' }), title,
    button('Nouveau', () => void confirmLeave().then(ok => { if (ok) { model.create(); viewport.frame(); } }), 'Nouvel asset vide', { meshNew: '' }),
    button('Enregistrer', () => void save(), 'Enregistrer une révision dans « Mes créations » (Ctrl+S)', { meshSave: '' }),
    button('Publier', () => void publish(), 'Compiler et ajouter au catalogue « Mes modèles » de la salle', { meshPublish: '' }),
    button('Importer GLB', () => fileInput.click(), 'Ouvrir un GLB (Blender, autre outil) comme nouvel asset éditable', { meshImport: '' }),
    button('Exporter GLB', () => void exportGlb(), 'Exporter l’arborescence pour Blender (source éditable incluse)', { meshExport: '' }),
    undo, redo,
    button('Fermer', () => void setOn(false), 'Revenir à « Construire » : la salle est intacte', { meshClose: '' }),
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
  const tools = h('div', { className: 'mesh-tools', role: 'toolbar', ariaLabel: 'Outils du mode' });
  tools.dataset.meshTools = '';
  const display = h('select', { title: 'Affichage' });
  display.setAttribute('aria-label', 'Affichage');
  for (const [value, label] of [['solid', 'Solide'], ['flat', 'Plat'], ['colors', 'Couleurs'], ['wire', 'Filaire'], ['checker', 'Damier UV'], ['normals', 'Normales']] as const) display.append(h('option', { value, textContent: label }));
  display.onchange = () => viewport.display(display.value as DisplayMode);
  const views = h('select', { title: 'Vue' });
  views.setAttribute('aria-label', 'Vue');
  for (const [value, label] of [['three-quarter', '3/4'], ['front', 'Face'], ['back', 'Arrière'], ['left', 'Gauche'], ['right', 'Droite'], ['top', 'Dessus'], ['bottom', 'Dessous']] as const) views.append(h('option', { value, textContent: label }));
  views.onchange = () => viewport.view(views.value as ViewPreset);
  const ortho = h('input', { type: 'checkbox' });
  ortho.setAttribute('aria-label', 'Vue orthographique');
  ortho.onchange = () => viewport.projection(ortho.checked);
  const camera = h('div', { className: 'mesh-camera' }, display, views, h('label', { className: 'mesh-inline' }, ortho, 'Ortho'), button('Cadrer', () => viewport.frame(), 'Cadrer la sélection ou l’asset (F)'));
  const center = h('section', { className: 'mesh-center' }, h('div', { className: 'mesh-bar' }, tools), view);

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
  // The camera controls float over the view's top-right corner: the tools keep the whole bar.
  view.append(camera);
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

  // ——— Toolbox (per mode) ———
  const numberInput = (value: number, label: string, step: number, data: string) => {
    const control = h('input', { type: 'number', value: String(value), step: String(step) });
    control.setAttribute('aria-label', label);
    control.dataset.meshTool = data;
    control.className = 'mesh-number';
    return control;
  };
  const extrudeDistance = numberInput(0.05, 'Distance d’extrusion (m)', 0.01, 'extrude-distance');
  const insetAmount = numberInput(0.02, 'Retrait de l’inset (m)', 0.005, 'inset-amount');
  const weldDistance = numberInput(0.001, 'Distance de soudure (m)', 0.001, 'weld-distance');
  const arrayCount = numberInput(3, 'Nombre de copies', 1, 'array-count');
  const arrayStep = numberInput(0.5, 'Pas (m) en X', 0.05, 'array-step');
  const uvDensity = numberInput(1, 'Densité UV (répétitions par mètre)', 0.25, 'uv-density');
  const paintColor = h('input', { type: 'color' });
  paintColor.setAttribute('aria-label', 'Couleur de peinture');
  paintColor.dataset.meshTool = 'paint-color';
  paintColor.oninput = () => { model.color = Number.parseInt(paintColor.value.slice(1), 16); };
  const value = (input: HTMLInputElement, fallback: number) => (Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : fallback);
  const tool = (label: string, action: () => unknown, title: string, data: string) => button(label, () => { action(); viewport.focus(); }, title, { meshAction: data });
  const elementSwitch = () => {
    const faces = tool('Faces', () => model.setElement('face'), 'Choisir des faces (Tab)', 'element-face');
    const vertices = tool('Sommets', () => model.setElement('vertex'), 'Choisir des sommets (Tab)', 'element-vertex');
    faces.setAttribute('aria-pressed', String(model.element === 'face'));
    vertices.setAttribute('aria-pressed', String(model.element === 'vertex'));
    return h('span', { className: 'mesh-segment' }, faces, vertices);
  };
  const group = (...children: HTMLElement[]) => h('span', { className: 'mesh-group' }, ...children);

  function drawTools() {
    const items: HTMLElement[] = [];
    switch (model.mode) {
      case 'assemble':
        items.push(
          group(tool('Dupliquer', () => model.duplicate(false), 'Copie indépendante (Ctrl+D)', 'duplicate'), tool('Copie liée', () => model.duplicate(true), 'Copie qui partage la géométrie (Alt+D)', 'duplicate-linked'),
            tool('Supprimer', () => model.remove(), 'Supprimer (Suppr)', 'remove')),
          group(tool('Grouper', () => model.group(), 'Grouper la sélection (Ctrl+G)', 'group'), tool('Dégrouper', () => model.ungroup(), 'Dégrouper', 'ungroup'), tool('Fusionner', () => model.merge(), 'Fusion géométrique en un mesh', 'merge')),
          group(tool('Au sol', () => model.dropToGround(), 'Poser la sélection au sol', 'drop'), tool('Origine', () => model.originToBase(), 'Origine de l’asset au centre de sa base', 'origin'),
            tool('Aligner X', () => model.align(0, 'center'), 'Centrer sur l’élément actif en X', 'align-x'), tool('Aligner Y', () => model.align(1, 'min'), 'Même base que l’élément actif', 'align-y'), tool('Aligner Z', () => model.align(2, 'center'), 'Centrer sur l’élément actif en Z', 'align-z')),
          group(tool('Miroir X', () => model.mirrorCopy(0), 'Copie miroir liée en X', 'mirror-copy'), arrayCount, arrayStep,
            tool('Répéter', () => model.array('linear', value(arrayCount, 3), [value(arrayStep, 0.5), 0, 0]), 'Copies liées en ligne (X)', 'array-linear'),
            tool('Cercle', () => model.array('circular', value(arrayCount, 3) + 1), 'Copies liées en cercle autour de Y', 'array-circular')),
          group(tool('Appliquer', () => model.applyTransform(), 'Écrire la transformation dans les sommets', 'apply-transform')));
        break;
      case 'model':
        items.push(elementSwitch(),
          group(tool('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all'), tool('Lié', () => model.selectLinked(), 'Partie connectée (L)', 'select-linked')),
          group(extrudeDistance, tool('Extruder', () => model.extrude(value(extrudeDistance, 0.05)), 'Extruder les faces (E)', 'extrude'),
            insetAmount, tool('Inset', () => model.inset(value(insetAmount, 0.02)), 'Inset des faces (I)', 'inset')),
          group(tool('Supprimer', () => model.deleteElements(), 'Supprimer faces ou sommets (Suppr)', 'delete-elements'), tool('Inverser', () => model.flip(), 'Inverser les normales', 'flip'),
            tool('Boucher', () => model.fill(), 'Boucher les trous', 'fill'), tool('Séparer', () => model.separate(), 'Les faces choisies deviennent un élément', 'separate')),
          group(weldDistance, tool('Souder', () => model.weld(value(weldDistance, 0.001)), 'Souder les sommets proches', 'weld'),
            tool('Miroir X', () => model.mirrorGeometry(0), 'Symétrie de la géométrie en X (soudée)', 'mirror-x'), tool('Aplatir Y', () => model.flatten(1), 'Aligner les sommets choisis en Y', 'flatten-y')),
          group(tool('Lisse', () => model.smooth(true), 'Ombrage lisse', 'smooth'), tool('Plat', () => model.smooth(false), 'Ombrage plat', 'flat')));
        break;
      case 'paint':
        paintColor.value = `#${model.color.toString(16).padStart(6, '0')}`;
        items.push(elementSwitch(), group(paintColor, tool('Peindre', () => model.paint('selection'), 'Peindre la sélection (P)', 'paint'), tool('Tout l’élément', () => model.paint('object'), 'Peindre tout l’élément', 'paint-object')),
          group(tool('Pipette', () => viewport.pipette(true), 'Prendre la couleur d’une face (clic dans la vue)', 'pipette'), tool('Même couleur', () => model.selectSameColor(), 'Choisir les faces de même couleur', 'same-color'),
            tool('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all')));
        break;
      case 'uv':
        items.push(group(tool('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all')), group(uvDensity,
          tool('Boîte', () => model.project('box', value(uvDensity, 1)), 'Projection boîte', 'uv-box'), tool('Plan X', () => model.project('planar-x', value(uvDensity, 1)), 'Projection plane X', 'uv-x'),
          tool('Plan Y', () => model.project('planar-y', value(uvDensity, 1)), 'Projection plane Y', 'uv-y'), tool('Plan Z', () => model.project('planar-z', value(uvDensity, 1)), 'Projection plane Z', 'uv-z'),
          tool('Cylindre', () => model.project('cylinder', value(uvDensity, 1)), 'Projection cylindrique', 'uv-cylinder'), tool('Retirer', () => model.clearUv(), 'Retirer les UV', 'uv-clear')),
        group(tool('Damier', () => { display.value = 'checker'; viewport.display('checker'); }, 'Afficher le damier de contrôle', 'uv-checker')));
        break;
      case 'textures':
        items.push(h('span', { className: 'mesh-note', textContent: 'Textures : lot M08, non disponible dans cette version.' }));
        break;
      case 'optimize':
        items.push(group(tool('Nettoyer', () => model.clean(), 'Souder, retirer les faces dégénérées et sommets isolés, réorienter', 'clean'),
          weldDistance, tool('Souder', () => model.weld(value(weldDistance, 0.001)), 'Souder les sommets proches', 'weld'),
          tool('Partager les matériaux', () => model.shareMaterials(), 'Fusionner les matériaux identiques (moins d’appels de dessin)', 'share-materials')));
        break;
      case 'configure':
        items.push(elementSwitch(), group(tool('Protéger', () => model.protect(true), 'Protéger les faces choisies (indices)', 'protect'), tool('Libérer', () => model.protect(false), 'Retirer la protection', 'unprotect')),
          group(tool('Origine', () => model.originToBase(), 'Origine au centre de la base', 'origin')));
        break;
    }
    tools.replaceChildren(...items);
  }

  function drawStatus() {
    const { asset, selection } = model;
    const summary = model.summary();
    const measured = viewport.scene.measured;
    const picked = model.mode === 'assemble' ? `${selection.nodes.length} élément(s)` : model.element === 'face' ? `${selection.faces.length} face(s)` : `${selection.vertices.length} sommet(s)`;
    status.textContent = `${summary.triangles} tri. · ${asset.nodes.length} élément(s) · ${summary.materials} mat. · vue ${measured.calls} appel(s) · ${picked} · historique ${(model.historyBytes / 1024 / 1024).toFixed(1)} Mio`;
    status.dataset.triangles = String(summary.triangles);
    status.dataset.calls = String(measured.calls);
    message.textContent = model.message;
    title.textContent = `${asset.label}${model.dirty ? ' •' : ''} · r${asset.revision}`;
    title.title = model.dirty ? 'Modifications non enregistrées' : 'Enregistré';
    dock.dataset.dirty = String(model.dirty);
    undo.disabled = !model.canUndo;
    redo.disabled = !model.canRedo;
    undo.title = model.undoLabel ? `Annuler : ${model.undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)';
    redo.title = model.redoLabel ? `Rétablir : ${model.redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)';
  }
  viewport.onStats(() => drawStatus());

  function setMode(mode: MeshMode) {
    model.setMode(mode);
  }

  /** Redraws what depends on what changed (panels are small: a full redraw stays cheap). */
  model.on(reason => {
    if (!on) return;
    if (reason === 'mode') {
      for (const control of modeButtons) control.setAttribute('aria-pressed', String(control.dataset.meshMode === model.mode));
      dock.dataset.activeMode = model.mode;
      if (model.mode === 'uv' && display.value !== 'checker') { display.value = 'checker'; viewport.display('checker'); }
      else if (model.mode !== 'uv' && display.value === 'checker') { display.value = 'solid'; viewport.display('solid'); }
      drawTools();
    }
    if (reason === 'selection' || reason === 'mode') drawTools();
    if (reason !== 'message') {
      left.drawTree();
      inspector.draw();
    }
    if (reason === 'document') left.draw();
    drawStatus();
  });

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
    return window.confirm(`« ${model.asset.label} » a des modifications non enregistrées. Les abandonner ?`);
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
      return `Publié : ${result.triangles} triangles, ${result.drawCalls} appel(s) de dessin, ${(result.bytes / 1024).toFixed(1)} Kio — catalogue › Mes modèles.`;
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
    let handled = true;
    if (ctrl && key === 'z' && !event.shiftKey) model.undo();
    else if (ctrl && (key === 'y' || (key === 'z' && event.shiftKey))) model.redo();
    else if (ctrl && key === 's') void save();
    else if (ctrl && key === 'd') model.duplicate(false);
    else if (event.altKey && key === 'd') model.duplicate(true);
    else if (ctrl && key === 'g') model.group();
    else if (ctrl || event.altKey) handled = false;
    else if (key === 'delete' || key === 'backspace') { if (model.mode === 'assemble') model.remove(); else model.deleteElements(); }
    else if (key === 'escape') model.select([]);
    else if (key === 'f') viewport.frame();
    else if (key === 'a') model.selectAll();
    else if (key === 'l') model.selectLinked();
    else if (key === 'e' && model.mode === 'model') model.extrude(value(extrudeDistance, 0.05));
    else if (key === 'i' && model.mode === 'model') model.inset(value(insetAmount, 0.02));
    else if (key === 'p' && model.mode === 'paint') model.paint('selection');
    else if (key === 'tab') model.setElement(model.element === 'face' ? 'vertex' : 'face');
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
      viewport.open();
      for (const control of modeButtons) control.setAttribute('aria-pressed', String(control.dataset.meshMode === model.mode));
      dock.dataset.activeMode = model.mode;
      drawTools();
      left.drawTree();
      inspector.draw();
      drawStatus();
      await left.refresh();
      if (first) { first = false; viewport.frame(); model.report('Atelier Meshs : ajoutez une primitive (bibliothèque à gauche), puis modelez, peignez, enregistrez et publiez.'); }
      viewport.focus();
      return;
    }
    on = false;
    viewport.close();
    leased = undefined;
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.meshes;
  }

  return {
    get on() { return on; },
    toggle: () => setOn(!on),
    setOn,
    model,
    dispose() {
      modeWatch.disconnect();
      clearInterval(sessionWatch);
      window.removeEventListener('keydown', keys, { capture: true });
      void setOn(false);
      viewport.dispose();
    },
  };
}

export type MeshEditor = ReturnType<typeof mountMeshEditor>;
