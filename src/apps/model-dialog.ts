import './model-dialog.css';
import {
  MODEL_LIMITS, modelIdOf, modelManifestSchema, modelRoleLabels, modelRoles,
  type ModelManifest, type ModelManifestInput, type ModelPart, type ModelRole,
} from '../content/model-manifest';
import { diffModel, mergeManifest, unresolved, type Mapping, type ModelDiff, type ModelShape } from '../content/model-diff';
import { describeError } from '../content/validation-messages';
import type { StoredModel } from '../loading/model-store';
import type { AnalysedModel, ModelRig } from '../rendering/imported-model';
import type { ModelPreview } from '../rendering/model-preview';

export type ModelDialogMode = { mode: 'import' } | { mode: 'edit'; stored: StoredModel } | { mode: 'replace'; stored: StoredModel };

const roleHelp: Record<ModelRole, string> = {
  decor: 'Posé dans le niveau, il ne bouge pas. Les boîtes COL_ du fichier deviennent ses collisions (le robot passe sous une table).',
  item: 'Le robot le saisit et le transporte comme un module. Jamais solide.',
  switch: 'Le robot l’actionne (E). Le modèle s’illumine quand il est actif : l’indice reste visible dans tous les profils.',
  door: 'Monte de sa hauteur quand son entrée est active. Tout le modèle bouge, sa collision avec.',
  slider: 'Glisse de sa largeur selon le nombre reçu (50 % par cran).',
  lever: 'Le robot le bascule entre trois crans ; tout le modèle tourne autour du centre de sa boîte.',
  crank: 'Le robot la tourne cran par cran (8 crans par tour) autour du centre de sa boîte.',
  articulated: 'Seules ses pièces mobiles (PIVOT_, SLIDE_) et ses animations bougent, selon l’entrée oui/non « in » et le nombre « value ». Sa collision reste sa boîte.',
};

const markup = `
  <form method="dialog" class="model-dialog-form">
    <header><h2 data-model-dialog-title>Importer un modèle 3D</h2><button type="button" data-model-close aria-label="Fermer">×</button></header>
    <div class="model-dialog-body">
      <section class="model-dialog-view">
        <label data-model-file-wrap>Fichier GLB
          <input type="file" accept=".glb,model/gltf-binary" data-model-file>
        </label>
        <p class="model-dialog-hint">Blender : Fichier › Exporter › glTF 2.0, format « glTF binaire (.glb) », « Propriétés personnalisées » cochées. 1 unité = 1 m. Nommez COL_… les boîtes de collision, PIVOT_… les pièces qui tournent (origine sur la charnière), SLIDE_… celles qui glissent.</p>
        <canvas data-model-preview width="360" height="250" aria-label="Aperçu du modèle : glisser pour tourner, molette pour zoomer"></canvas>
        <p data-model-stats></p>
        <ul class="model-dialog-errors" data-model-errors></ul>
        <ul class="model-dialog-warnings" data-model-warnings></ul>
        <details><summary>Nœuds du fichier</summary><ul class="model-dialog-nodes" data-model-nodes></ul></details>
      </section>
      <section class="model-dialog-settings" data-model-settings hidden>
        <div class="model-dialog-diff" data-model-diff hidden></div>
        <label>Nom <input data-model-label maxlength="40"></label>
        <label>Usage <select data-model-role></select></label>
        <p class="model-dialog-hint" data-model-role-help></p>
        <label class="model-dialog-check" data-model-solid-wrap><input type="checkbox" data-model-solid> Bloque le robot (collision de sa boîte)</label>
        <label data-model-axis-wrap>Tourne autour de <select data-model-axis>
          <option value="x">X (gauche-droite)</option><option value="y">Y (verticale)</option><option value="z">Z (avant-arrière)</option>
        </select></label>
        <fieldset data-model-parts-wrap>
          <legend>Pièces mobiles</legend>
          <p class="model-dialog-hint">Par pièce : mouvement, axe local du nœud, course (° ou m), entrée, % par cran (entrée nombre), durée en secondes, curseur d’essai.</p>
          <div class="model-dialog-table" data-model-parts></div>
          <label>Ajouter une pièce <select data-model-add-part></select></label>
        </fieldset>
        <fieldset data-model-clips-wrap>
          <legend>Animations (clips)</legend>
          <div class="model-dialog-table" data-model-clips></div>
        </fieldset>
      </section>
    </div>
    <footer>
      <p role="status" data-model-dialog-status></p>
      <button type="button" data-model-cancel>Annuler</button>
      <button type="button" data-model-save disabled>Ajouter au catalogue</button>
    </footer>
  </form>`;

function element<T extends HTMLElement = HTMLElement>(tag: string, props: Record<string, string> = {}, ...children: (Node | string)[]): T {
  const node = document.createElement(tag) as T;
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function select(options: readonly (readonly [string, string])[], value: string, label: string) {
  const control = element<HTMLSelectElement>('select');
  control.setAttribute('aria-label', label);
  for (const [key, text] of options) control.append(new Option(text, key));
  control.value = value;
  return control;
}

function numberInput(value: number, label: string, step: number, min: number, max: number) {
  const control = element<HTMLInputElement>('input', { type: 'number', value: String(value), step: String(step), min: String(min), max: String(max) });
  control.setAttribute('aria-label', label);
  return control;
}

/**
 * The importer (docs/37 § 5): reads a GLB, shows its budgets and nodes, lets the author choose
 * how the model is used, test each moving part and clip, and stores it in « Mes modèles ». In
 * `replace` mode it shows what changed against the stored version and refuses to apply while a
 * part or clip is left without its node (P3d). Resolves with the stored model, or undefined.
 */
export function openModelDialog(host: HTMLElement, options: ModelDialogMode): Promise<StoredModel | undefined> {
  const dialog = element<HTMLDialogElement>('dialog', { className: 'model-dialog' });
  dialog.dataset.modelDialog = options.mode;
  dialog.innerHTML = markup;
  dialog.setAttribute('aria-labelledby', 'model-dialog-title');
  dialog.querySelector('[data-model-dialog-title]')!.id = 'model-dialog-title';
  host.append(dialog);
  const $ = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;
  const title = $<HTMLElement>('[data-model-dialog-title]');
  const file = $<HTMLInputElement>('[data-model-file]');
  const canvas = $<HTMLCanvasElement>('[data-model-preview]');
  const stats = $<HTMLElement>('[data-model-stats]');
  const errorList = $<HTMLUListElement>('[data-model-errors]');
  const warningList = $<HTMLUListElement>('[data-model-warnings]');
  const nodeList = $<HTMLUListElement>('[data-model-nodes]');
  const settings = $<HTMLElement>('[data-model-settings]');
  const diffBox = $<HTMLElement>('[data-model-diff]');
  const labelInput = $<HTMLInputElement>('[data-model-label]');
  const roleSelect = $<HTMLSelectElement>('[data-model-role]');
  const roleHelpLine = $<HTMLElement>('[data-model-role-help]');
  const solid = $<HTMLInputElement>('[data-model-solid]');
  const axisSelect = $<HTMLSelectElement>('[data-model-axis]');
  const partsBox = $<HTMLElement>('[data-model-parts]');
  const addPart = $<HTMLSelectElement>('[data-model-add-part]');
  const clipsBox = $<HTMLElement>('[data-model-clips]');
  const status = $<HTMLElement>('[data-model-dialog-status]');
  const save = $<HTMLButtonElement>('[data-model-save]');
  for (const role of modelRoles) roleSelect.append(new Option(modelRoleLabels[role], role));
  title.textContent = options.mode === 'import' ? 'Importer un modèle 3D' : options.mode === 'edit' ? `Régler « ${options.stored.label} »` : `Remplacer « ${options.stored.label} »`;
  save.textContent = options.mode === 'import' ? 'Ajouter au catalogue' : options.mode === 'edit' ? 'Enregistrer les réglages' : 'Appliquer le remplacement';
  $<HTMLElement>('[data-model-file-wrap]').hidden = options.mode === 'edit';

  let preview: ModelPreview | undefined;
  let analysed: AnalysedModel | undefined;
  let bytes: ArrayBuffer | undefined;
  let manifest: ModelManifestInput | undefined;
  let rig: ModelRig | undefined;
  let diff: ModelDiff | undefined;
  let shape: ModelShape | undefined;
  const partMap: Record<string, string> = {};
  const clipMap: Record<string, string> = {};
  let closed = false;

  let resolve!: (value: StoredModel | undefined) => void;
  const result = new Promise<StoredModel | undefined>(done => { resolve = done; });
  function close(value?: StoredModel) {
    if (closed) return;
    closed = true;
    rig?.dispose();
    analysed?.dispose();
    preview?.dispose();
    dialog.close();
    dialog.remove();
    resolve(value);
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  $<HTMLButtonElement>('[data-model-close]').onclick = () => close();
  $<HTMLButtonElement>('[data-model-cancel]').onclick = () => close();

  /** Manifest as stored (defaults applied), or the issues that block it. */
  function parsed(): { manifest?: ModelManifest; issues: string[] } {
    if (!manifest) return { issues: [] };
    const outcome = modelManifestSchema.safeParse(manifest);
    return outcome.success ? { manifest: outcome.data, issues: [] } : { issues: outcome.error.issues.map(issue => issue.message) };
  }

  /** The rig of the preview follows the current parts (parts back at rest first). */
  async function rebuildRig() {
    if (!analysed) return;
    if (rig) {
      for (const part of manifest?.parts ?? []) rig.pose(part.id, 0);
      rig.dispose();
    }
    rig = undefined;
    const { manifest: current } = parsed();
    if (!current) return;
    const { ModelRig } = await import('../rendering/imported-model');
    // Every part and clip found in the model, whatever the role (the test sliders need them).
    rig = new ModelRig(analysed.scene, current, analysed.animations);
  }

  function refreshChecks() {
    const { issues } = parsed();
    const blocking = [...(analysed?.report.errors ?? []), ...issues];
    const pending = diff ? unresolved(diff, partMap, clipMap) : [];
    if (pending.length) blocking.push(`À résoudre avant d’appliquer : ${pending.join(', ')}.`);
    errorList.replaceChildren(...blocking.map(text => element('li', { textContent: text })));
    save.disabled = !analysed || blocking.length > 0;
  }

  function renderParts() {
    const parts = manifest?.parts ?? [];
    partsBox.replaceChildren();
    if (!parts.length) partsBox.append(element('p', { className: 'model-dialog-hint', textContent: 'Aucune pièce mobile : nommez PIVOT_… ou SLIDE_… un nœud dans Blender, ou ajoutez-en une ci-dessous.' }));
    parts.forEach((part, index) => {
      const row = element('div', { className: 'model-dialog-row' });
      row.dataset.modelPart = part.id;
      const update = (change: Partial<ModelPart>) => {
        manifest!.parts = parts.map((item, i) => i === index ? { ...item, ...change } : item);
        void rebuildRig().then(() => { renderParts(); refreshChecks(); preview?.request(); });
      };
      const kind = select([['turn', 'Tourne (°)'], ['slide', 'Glisse (m)']], part.kind, `Mouvement de ${part.id}`);
      kind.onchange = () => update({ kind: kind.value as ModelPart['kind'], travel: kind.value === 'turn' ? 90 : 0.2 });
      const axis = select([['x', 'X'], ['y', 'Y'], ['z', 'Z']], part.axis, `Axe de ${part.id}`);
      axis.onchange = () => update({ axis: axis.value as ModelPart['axis'] });
      const travel = numberInput(part.travel, `Course de ${part.id}`, part.kind === 'turn' ? 5 : 0.01, -3600, 3600);
      travel.onchange = () => update({ travel: Number(travel.value) });
      const input = select([['in', 'Oui/non « in »'], ['value', 'Nombre « value »']], part.input, `Entrée de ${part.id}`);
      input.onchange = () => update({ input: input.value as ModelPart['input'] });
      const seconds = numberInput(part.seconds ?? 0.4, `Durée de ${part.id}`, 0.1, 0, 10);
      seconds.onchange = () => update({ seconds: Number(seconds.value) });
      const step = numberInput(part.positions && 'step' in part.positions ? part.positions.step : 100, `Part de la course par cran de ${part.id}`, 5, -1000, 1000);
      step.hidden = part.input !== 'value';
      step.title = '% de la course par cran du nombre reçu (1 → 0 %, 2 → ce pourcentage…)';
      step.onchange = () => update({ positions: { start: 0, step: Number(step.value) } });
      const test = element<HTMLInputElement>('input', { type: 'range', min: '0', max: '100', value: '0' });
      test.setAttribute('aria-label', `Essayer ${part.id}`);
      test.oninput = () => { rig?.pose(part.id, Number(test.value) / 100); preview?.request(); };
      const remove = element('button', { type: 'button', textContent: 'Retirer' });
      remove.setAttribute('aria-label', `Retirer la pièce ${part.id}`);
      remove.onclick = () => {
        rig?.pose(part.id, 0);
        manifest!.parts = parts.filter((_, i) => i !== index);
        void rebuildRig().then(() => { renderParts(); refreshChecks(); preview?.request(); });
      };
      row.append(element('strong', { textContent: part.node }), kind, axis, travel, input, step, seconds, test, remove);
      partsBox.append(row);
    });
    // Any visible node may become a part (a lid not named PIVOT_ in Blender).
    const used = new Set(parts.map(part => part.node));
    const candidates = (analysed?.report.nodes ?? []).filter(node => (node.role === 'mesh' || node.role === 'pivot' || node.role === 'slide') && !used.has(node.name) && node.depth > 0);
    addPart.replaceChildren(new Option('— nœud —', ''), ...candidates.map(node => new Option(node.name, node.name)));
    addPart.disabled = !candidates.length || parts.length >= MODEL_LIMITS.parts;
  }

  function renderClips() {
    const clips = manifest?.clips ?? [];
    clipsBox.replaceChildren();
    if (!clips.length) clipsBox.append(element('p', { className: 'model-dialog-hint', textContent: 'Aucun clip dans le fichier (actions Blender exportées en animations).' }));
    clips.forEach((clip, index) => {
      const row = element('div', { className: 'model-dialog-row' });
      row.dataset.modelClip = clip.id;
      const duration = analysed?.report.clips.find(item => item.name === clip.name)?.duration ?? 0;
      const input = select([['in', 'Joue tant que « in » est actif (et revient)'], ['value', 'Position selon le nombre « value »'], ['loop', 'Boucle tant que « in » est actif']], clip.input, `Lecture de ${clip.name}`);
      input.onchange = () => {
        manifest!.clips = clips.map((item, i) => i === index ? { ...item, input: input.value as typeof clip.input } : item);
        void rebuildRig().then(() => { renderClips(); refreshChecks(); });
      };
      const test = element<HTMLInputElement>('input', { type: 'range', min: '0', max: '100', value: '0' });
      test.setAttribute('aria-label', `Essayer ${clip.name}`);
      test.oninput = () => { rig?.pose(clip.id, Number(test.value) / 100); preview?.request(); };
      const remove = element('button', { type: 'button', textContent: 'Ignorer' });
      remove.onclick = () => {
        manifest!.clips = clips.filter((_, i) => i !== index);
        void rebuildRig().then(() => { renderClips(); refreshChecks(); });
      };
      row.append(element('strong', { textContent: `${clip.name} · ${duration.toFixed(1)} s` }), input, test, remove);
      clipsBox.append(row);
    });
  }

  function renderRole() {
    const role = (manifest?.role ?? 'decor') as ModelRole;
    roleSelect.value = role;
    roleHelpLine.textContent = roleHelp[role];
    const forced = role === 'item' || role === 'switch' || role === 'lever' || role === 'crank';
    $<HTMLElement>('[data-model-solid-wrap]').hidden = forced || role === 'door';
    solid.checked = manifest?.solid ?? true;
    $<HTMLElement>('[data-model-axis-wrap]').hidden = role !== 'lever' && role !== 'crank';
    axisSelect.value = manifest?.axis ?? 'x';
    $<HTMLElement>('[data-model-parts-wrap]').hidden = role !== 'articulated';
    $<HTMLElement>('[data-model-clips-wrap]').hidden = role !== 'articulated';
  }

  function renderDiff() {
    diffBox.hidden = !diff;
    if (!diff || options.mode !== 'replace') return;
    const { stored } = options;
    const lines = [
      element('h3', { textContent: 'Changements par rapport à la version enregistrée' }),
      element('p', { textContent: `${diff.kept.length} pièce(s) retrouvée(s) · ${diff.renamed.length} renommée(s) · ${diff.added.length} nouvelle(s) · ${diff.clipsKept.length} clip(s) retrouvé(s), ${diff.clipsAdded.length} nouveau(x).` }),
      element('p', { textContent: diff.sizeChange > 0.01
        ? `Taille : ${stored.manifest.size.map(v => v.toFixed(2)).join(' × ')} m → ${shape!.size.map(v => v.toFixed(2)).join(' × ')} m (${Math.round(diff.sizeChange * 100)} %). Les objets déjà posés gardent leur boîte et leur collision ; le visuel s’y ajuste.`
        : 'Taille inchangée.' }),
      element('p', { className: 'model-dialog-hint', textContent: 'Les niveaux, liaisons, identifiants et réglages des objets posés ne changent pas : seul le visuel est remplacé.' }),
    ];
    diffBox.replaceChildren(...lines);
    const choice = (kind: 'part' | 'clip', id: string, label: string, candidates: readonly string[]) => {
      const map = kind === 'part' ? partMap : clipMap;
      const control = select([['', '— choisir —'], ...candidates.map(name => [name, kind === 'part' ? `Suivre le nœud ${name}` : `Utiliser le clip ${name}`] as const), ['remove', 'Retirer']], map[id] ?? '', `Remplacement de ${label}`);
      control.dataset.modelMapping = id;
      control.onchange = () => {
        if (control.value) map[id] = control.value;
        else delete map[id];
        recomputeMerge();
      };
      diffBox.append(element('label', { className: 'model-dialog-broken' }, `Référence cassée : ${label} `, control));
    };
    for (const part of diff.broken) choice('part', part.id, `pièce « ${part.id} » (nœud ${part.node} introuvable)`, diff.free);
    for (const clip of diff.clipsBroken) choice('clip', clip.id, `clip « ${clip.name} » introuvable`, shape!.clips.filter(name => !diff!.clipsKept.some(item => item.name === name)));
  }

  /** Replace mode: the merged manifest once every broken reference has a choice. */
  function recomputeMerge() {
    if (!diff || !shape || options.mode !== 'replace') return;
    if (!unresolved(diff, partMap, clipMap).length) {
      try {
        manifest = mergeManifest(options.stored.manifest, shape, diff, partMap as Mapping, clipMap as Mapping);
      } catch (error) {
        status.textContent = describeError(error);
      }
    } else manifest = { ...options.stored.manifest, parts: diff.kept, clips: diff.clipsKept };
    void rebuildRig().then(() => { renderAll(); preview?.request(); });
  }

  function renderAll() {
    settings.hidden = !analysed;
    labelInput.value = manifest?.label ?? '';
    renderRole();
    renderParts();
    renderClips();
    refreshChecks();
  }

  labelInput.oninput = () => { if (manifest) { manifest.label = labelInput.value; refreshChecks(); } };
  /** Parts and clips put aside while another role is chosen (back with « Modèle articulé »). */
  let aside: Pick<ModelManifestInput, 'parts' | 'clips'> | undefined;
  roleSelect.onchange = () => {
    if (!manifest) return;
    manifest.role = roleSelect.value as ModelRole;
    if (manifest.role !== 'articulated' && (manifest.parts?.length || manifest.clips?.length)) {
      for (const part of manifest.parts ?? []) rig?.pose(part.id, 0);
      aside = { parts: manifest.parts, clips: manifest.clips };
      manifest.parts = [];
      manifest.clips = [];
      status.textContent = 'Pièces mobiles et clips mis de côté : ils ne servent qu’au rôle « Modèle articulé ».';
    } else if (manifest.role === 'articulated' && aside) {
      manifest.parts = aside.parts;
      manifest.clips = aside.clips;
      aside = undefined;
    }
    void rebuildRig().then(() => { renderAll(); preview?.request(); });
  };
  solid.onchange = () => { if (manifest) manifest.solid = solid.checked; };
  axisSelect.onchange = () => { if (manifest) manifest.axis = axisSelect.value as 'x' | 'y' | 'z'; };
  addPart.onchange = () => {
    if (!manifest || !addPart.value) return;
    const name = addPart.value;
    const taken = new Set((manifest.parts ?? []).map(part => part.id));
    void import('../content/model-manifest').then(({ partIdOf }) => {
      manifest!.parts = [...(manifest!.parts ?? []), { id: partIdOf(name, taken), node: name, kind: 'turn', axis: 'x', travel: 90, input: 'in', seconds: 0.4 }];
      manifest!.role = 'articulated';
      return rebuildRig();
    }).then(() => { renderAll(); preview?.request(); });
  };

  async function load(source: ArrayBuffer, name: string) {
    status.textContent = 'Lecture du modèle…';
    rig?.dispose();
    rig = undefined;
    analysed?.dispose();
    analysed = undefined;
    const { analyseModel } = await import('../rendering/imported-model');
    const base = options.mode === 'edit' ? options.stored.manifest : undefined;
    analysed = await analyseModel(source, name, base);
    if (closed) {
      analysed.dispose();
      return;
    }
    bytes = source;
    const { report } = analysed;
    manifest = structuredClone(analysed.manifest);
    diff = undefined;
    if (options.mode === 'replace') {
      shape = {
        nodes: report.nodes, clips: report.clips.map(clip => clip.name),
        size: manifest.size, center: manifest.center, colliders: manifest.colliders ?? [],
      };
      diff = diffModel(options.stored.manifest, shape);
      for (const key of Object.keys(partMap)) delete partMap[key];
      for (const key of Object.keys(clipMap)) delete clipMap[key];
    }
    stats.textContent = `${report.triangles} / ${MODEL_LIMITS.triangles} triangles · ${report.meshes} / ${MODEL_LIMITS.meshes} maillages · texture ${report.texture || '—'} px · ${report.bones} os · ${report.clips.length} clip(s) · ${manifest.size.map(v => v.toFixed(2)).join(' × ')} m`;
    warningList.replaceChildren(...report.warnings.map(text => element('li', { textContent: text })));
    const badge: Record<string, string> = { mesh: 'visible', collider: 'COL · collision', pivot: 'PIVOT · tourne', slide: 'SLIDE · glisse', ignored: 'ignoré' };
    nodeList.replaceChildren(...report.nodes.map(node => {
      const item = element('li', { textContent: `${'  '.repeat(node.depth)}${node.name} · ${badge[node.role]}${node.triangles ? ` · ${node.triangles} tri.` : ''}` });
      item.dataset.role = node.role;
      return item;
    }));
    if (!preview) {
      const { ModelPreview } = await import('../rendering/model-preview');
      if (closed) return;
      try {
        preview = new ModelPreview(canvas);
      } catch {
        status.textContent = 'Aperçu WebGL indisponible : les réglages restent utilisables.';
      }
    }
    preview?.show(analysed.scene, { center: manifest.center, size: manifest.size });
    if (options.mode === 'replace') recomputeMerge();
    else {
      await rebuildRig();
      renderAll();
    }
    renderDiff();
    status.textContent = report.errors.length ? 'Modèle refusé : voir les erreurs.' : 'Modèle lu. Vérifiez l’usage, testez les pièces, puis enregistrez.';
  }

  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > MODEL_LIMITS.bytes) throw new Error('Le fichier dépasse 25 Mio.');
      await load(await selected.arrayBuffer(), selected.name);
    } catch (error) {
      status.textContent = describeError(error);
      errorList.replaceChildren(element('li', { textContent: describeError(error) }));
      save.disabled = true;
    }
  };

  save.onclick = async () => {
    const { manifest: current } = parsed();
    if (!current || !bytes || save.disabled) return;
    save.disabled = true;
    try {
      // The catalogue picture shows the model at rest.
      for (const part of current.parts) rig?.pose(part.id, 0);
      for (const clip of current.clips) rig?.pose(clip.id, 0);
      const picture = preview?.picture();
      const store = await import('../loading/model-store');
      const id = options.mode === 'import' ? await modelIdOf(new Uint8Array(bytes)) : options.stored.id;
      if (options.mode === 'import' && await store.readModel(id)) throw new Error('Ce modèle est déjà dans « Mes modèles » : utilisez « Régler… » ou « Remplacer… ».');
      const stored = await store.storeModel({
        id, label: current.label, bytes: new Blob([bytes], { type: 'model/gltf-binary' }), manifest: current,
        ...(picture ? { picture } : {}),
      }, options.mode !== 'import');
      close(stored);
    } catch (error) {
      status.textContent = describeError(error);
      save.disabled = false;
    }
  };

  dialog.showModal();
  if (options.mode !== 'import') {
    if (options.mode === 'edit') void options.stored.bytes.arrayBuffer().then(source => load(source, options.stored.label)).catch(error => { status.textContent = describeError(error); });
    else status.textContent = 'Choisissez la nouvelle version du fichier (exportée de Blender).';
  }
  return result;
}
