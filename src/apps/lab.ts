import { writeStudioDraft } from './studio-draft';
import { checksMarkup, mountSandboxChecks } from './sandbox-checks';
import { loadingMode, nextPaint, reportBoot, robotDetail, saveRobotDetail, saveLoadingMode, type LoadingMode } from '../loading/browser';
import { findLabScene, labCatalog, resolveLabScene, type LabScene } from '../content/lab-catalog';
import { download, fillSceneOptions } from './layout';
import { studioLayout } from './studio-shell';
import { mountCatalog } from './studio-catalog';
import { mountStudioTools } from './studio-tools';
import { mountObjectPanel } from './object-panel';
import { mountFloorPlan } from './floor-plan-dialog';
import { applyFloorPlan, floorPlanRoom } from '../content/floor-plan';
import { mountSceneTree } from './scene-tree';
import { inferParents } from '../content/hierarchy';
import { mountTextures, texturesMarkup } from './studio-textures';
import { mountStudioKit, studioKitMarkup } from './studio-kit';
import { mountLightingPanel } from './lighting-panel';
import { roomSchema } from '../content/room';
import { buildTemplate, roomTemplates, type TemplateId } from '../content/room-templates';
import { imagePicker } from './image-picker';
import { describeError } from '../content/validation-messages';
import { replay } from '../runtime/replay';
import { startSession } from './session';
import { followActiveKit } from './active-kit';
import { mountSandboxEditor, sandboxEditorMarkup } from './sandbox-editor';
import type { Room } from '../content/room';
import type { RoomModel } from '../rendering/glb';
import type { EditLight } from '../rendering/view';

export function mount(host: HTMLElement) {
  const params = (name: string) => new URLSearchParams(location.search).get(name)
    ?? new URLSearchParams(location.hash.split('?')[1]).get(name);
  // A scene, or a station of a presentation room (the former scene keys keep working).
  const requested = resolveLabScene(params('scene')) ?? { scene: labCatalog[0]! };
  const initial = requested.scene;
  let currentStation = requested.station ?? (initial.stations?.some(item => item.key === params('station')) ? params('station')! : undefined);
  const stage = studioLayout(host, initial.label, sandboxEditorMarkup, `
    <section class="panel">
      <h2>Simulation</h2>
      <a data-scene-link> Lien direct vers la scène</a>
      <button type="button" data-pause aria-pressed="false">Pause simulation</button>
      <button type="button" data-step disabled>Avancer d’un tick</button>
      <button type="button" data-replay-check>Vérifier le rejeu</button>
      <button type="button" data-replay-export>Exporter l’état et le rejeu</button>
      <output data-replay-result></output>
      <fieldset class="debug-layers" data-debug-layers>
        <legend>Couches de débogage</legend>
        <label><input type="checkbox" data-debug="colliders"> Boîtes de collision (les objets mobiles suivent)</label>
        <label><input type="checkbox" data-debug="lights"> Lumières : cônes des spots, portée des lampes</label>
        <label><input type="checkbox" data-debug="zones"> Zones de déclenchement</label>
        <label><input type="checkbox" data-debug="optics"> Optique : projections, axes et foyers, raison de fin de chaque rayon</label>
        <output class="optic-reasons" data-optic-reason-list aria-live="polite"></output>
      </fieldset>
      <p data-edit-status role="status"></p>
      <h2>Trace des changements</h2>
      <pre data-trace aria-label="Trace de propagation"></pre>
      <details data-inspector>
        <summary>Signaux en direct</summary>
        <table>
          <thead><tr><th scope="col">Composant</th><th scope="col">Type</th><th scope="col">Valeur</th></tr></thead>
          <tbody data-signals></tbody>
        </table>
      </details>
    </section>
    <section class="panel studio-files">
      <h2>Fichiers</h2>
      <label for="studio-room-file">Ouvrir une salle JSON (seule ou avec ses images)</label>
      <input id="studio-room-file" type="file" accept=".json,application/json" data-room-file>
      <button type="button" data-room-export>Exporter la salle JSON</button>
      <button type="button" data-room-bundle title="Un seul fichier : la salle et les textures importées qu’elle utilise">Exporter la salle avec ses images</button>
      <button type="button" data-edit-scene title="La salle en cours s’ouvre dans le plan 2D ; « Revenir au Studio 3D » la rapporte ici">Plan 2D et fichiers</button>
      ${texturesMarkup}
      ${studioKitMarkup}
    </section>
    ${checksMarkup}`);
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const scene = host.querySelector<HTMLSelectElement>('[data-scene]')!;
  const nextLoading = host.querySelector<HTMLSelectElement>('[data-next-loading]')!;
  nextLoading.value = loadingMode();
  nextLoading.onchange = () => saveLoadingMode(nextLoading.value as LoadingMode);
  stage.addEventListener('agi-boot', () => { nextLoading.value = loadingMode(); });
  const detail = host.querySelector<HTMLSelectElement>('[data-robot-detail]')!;
  detail.value = robotDetail() ? 'detailed' : 'light';
  detail.onchange = () => saveRobotDetail(detail.value === 'detailed');
  const loadDetails = host.querySelector<HTMLOutputElement>('[data-load-details]')!;
  const title = host.querySelector('h1')!;
  const trace = host.querySelector<HTMLElement>('[data-trace]')!;
  const guide = host.querySelector<HTMLElement>('[data-guide]')!;
  const link = host.querySelector<HTMLAnchorElement>('[data-scene-link]')!;
  const inspector = host.querySelector<HTMLDetailsElement>('[data-inspector]')!;
  const body = host.querySelector<HTMLTableSectionElement>('[data-signals]')!;
  fillSceneOptions(scene, labCatalog);
  scene.value = initial.key;
  // Stations of a presentation room: choosing one places the robot in front of it.
  const stationSelect = host.querySelector<HTMLSelectElement>('[data-station]')!;
  const stationWrap = host.querySelector<HTMLElement>('[data-station-wrap]')!;
  function fillStations(selected: LabScene | undefined) {
    stationWrap.hidden = !selected?.stations;
    stationSelect.replaceChildren(new Option('Entrée de la salle', ''), ...(selected?.stations ?? []).map(item => new Option(item.label, item.key)));
    stationSelect.value = currentStation ?? '';
  }
  fillStations(initial);
  // Assigned once the first scene chunk is loaded; `active` guards every use before that.
  let session!: ReturnType<typeof startSession>;
  let generation = 0;
  /** Room GLB imported from Blender for the room shown (visuals only: logic stays in the JSON). */
  let roomModel: { roomId: string; model: RoomModel } | undefined;
  /** How the edit view is lit (« Éclairage » panel), kept across edit view rebuilds. */
  let editLight: EditLight = 'work';
  // The view clones the model's nodes: disposed once no session uses it (after the next start).
  const dropModel = () => {
    const dropped = roomModel?.model;
    roomModel = undefined;
    if (dropped) queueMicrotask(() => dropped.dispose());
  };
  const kitLifetime = new AbortController();
  const activeKit = followActiveKit(stage, kitLifetime.signal, pack => { if (active) session.applyKitPack(pack); });
  const checks = mountSandboxChecks(host, key => {
    const target = resolveLabScene(key);
    if (!target) return;
    scene.value = target.scene.key;
    currentStation = target.station;
    fillStations(target.scene);
    void reset().then(done => { if (done) history.replaceState(history.state, '', link.href); });
  });
  const pause = host.querySelector<HTMLButtonElement>('[data-pause]')!;
  const step = host.querySelector<HTMLButtonElement>('[data-step]')!;
  const edit = host.querySelector<HTMLButtonElement>('[data-edit-scene]')!;
  const editStatus = host.querySelector('[data-edit-status]')!;
  let paused = false;
  let active = false;
  let mounted = true;
  pause.onclick = () => {
    if (!active || editor.document) return;
    paused = !paused;
    session.setPaused(paused);
    pause.textContent = paused ? 'Reprendre la simulation' : 'Pause simulation';
    pause.setAttribute('aria-pressed', String(paused));
    step.disabled = !paused;
  };
  step.onclick = () => { if (active) session.step(); };
  const replayResult = host.querySelector<HTMLOutputElement>('[data-replay-result]')!;
  host.querySelector<HTMLButtonElement>('[data-replay-check]')!.onclick = () => {
    if (!active) return;
    const recording = session.recording();
    if (recording.truncated) {
      replayResult.textContent = 'Journal tronqué : rejeu non vérifiable.';
      return;
    }
    try {
      const replayed = replay(session.world.room, recording.entries, recording.ticks, recording.initial).snapshot();
      const same = JSON.stringify(replayed) === JSON.stringify(recording.final);
      replayResult.textContent = same
        ? `Rejeu identique · ${recording.ticks} ticks · ${recording.entries.length} entrées`
        : `Rejeu divergent après ${recording.ticks} ticks`;
    } catch (error) {
      replayResult.textContent = error instanceof Error ? error.message : String(error);
    }
  };
  host.querySelector<HTMLButtonElement>('[data-replay-export]')!.onclick = () => {
    if (!active) return;
    const recording = session.recording();
    download(`agi-r-replay-${currentStation ?? scene.value}.json`, JSON.stringify({ ...recording, scene: scene.value, ...(currentStation ? { station: currentStation } : {}), exportedAt: new Date().toISOString() }, null, 2), 'application/json');
  };
  edit.onclick = async () => {
    if (!active) return;
    edit.disabled = true;
    try {
      await writeStudioDraft({ json: JSON.stringify(editor.document ?? session.world.room, null, 2) });
      if (mounted) location.assign('./?page=atelier&resume=1&from=studio');
    } catch (error) {
      editStatus.textContent = error instanceof Error ? error.message : 'Impossible d’ouvrir la scène dans Studio.';
      edit.disabled = false;
    }
  };
  let cells: { id: string; cell: HTMLTableCellElement }[] = [];

  function updateSignals() {
    if (!inspector.open) return;
    for (const { id, cell } of cells) {
      const value = session.world.signalValue(id);
      cell.textContent = typeof value === 'number' ? `${value.toFixed(2)} rad`
        : value === undefined ? '—' : value ? 'actif' : 'inactif';
    }
  }

  // The objective of a scene appears over the view for a few seconds (also in « Aide »).
  const toast = host.querySelector<HTMLElement>('[data-toast]')!;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function showToast(text: string) {
    toast.textContent = text;
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 9000);
  }
  toast.onclick = () => { toast.hidden = true; };
  // Debug layers stay on across scene changes and edits.
  const debugInputs = [...host.querySelectorAll<HTMLInputElement>('[data-debug]')];
  const debugLayers = () => ({
    colliders: debugInputs.some(input => input.dataset.debug === 'colliders' && input.checked),
    lights: debugInputs.some(input => input.dataset.debug === 'lights' && input.checked),
    zones: debugInputs.some(input => input.dataset.debug === 'zones' && input.checked),
    optics: debugInputs.some(input => input.dataset.debug === 'optics' && input.checked),
  });
  // The reasons written by the view on the canvas (optics layer), shown under the layer list.
  const reasons = host.querySelector<HTMLOutputElement>('[data-optic-reason-list]');
  const showReasons = () => {
    const canvas = host.querySelector<HTMLCanvasElement>('canvas[data-robot-model]');
    const optics = debugInputs.some(input => input.dataset.debug === 'optics' && input.checked);
    const text = optics ? canvas?.dataset.opticReasons ?? '' : '';
    if (reasons && reasons.textContent !== text) reasons.textContent = text;
  };
  const reasonWatch = new MutationObserver(showReasons);
  for (const input of debugInputs) input.addEventListener('change', showReasons);
  reasonWatch.observe(host, { subtree: true, attributes: true, attributeFilter: ['data-optic-reasons'] });
  for (const input of debugInputs) input.onchange = () => { if (active) session.setDebug(debugLayers()); };

  function describe(selected: LabScene, stationKey = currentStation) {
    session.setDebug(debugLayers());
    const station = selected.stations?.find(item => item.key === stationKey);
    checks.start(station?.key ?? selected.key, session.world, profile.value);
    title.textContent = station?.label ?? selected.label;
    guide.textContent = station?.guide ?? selected.guide;
    showToast(station?.guide ?? selected.guide);
    link.setAttribute('href', `./?page=sandbox&scene=${station?.key ?? selected.key}`);
    body.replaceChildren();
    const linked = new Set(session.world.room.links.flatMap(({ from, to }) => [from, to]));
    cells = session.world.room.entities.flatMap(entity => {
      if (!linked.has(entity.id) && entity.mechanism?.type !== 'receiver') return [];
      const row = body.insertRow();
      row.insertCell().textContent = entity.label;
      row.insertCell().textContent = entity.mechanism?.type ?? '—';
      return [{ id: entity.id, cell: row.insertCell() }];
    });
    updateSignals();
  }

  inspector.ontoggle = updateSignals;
  profile.onchange = () => {
    if (!active) return;
    session.setProfile(profile.value);
    checks.profile(profile.value);
  };
  /**
   * Loads the selected scene chunk, then replaces the session. A newer selection or an unmount
   * makes an older load obsolete: it never reaches the DOM or the GPU.
   */
  async function reset() {
    const selected = findLabScene(scene.value);
    if (!selected) return false;
    const token = ++generation;
    // The station asked for when this load started (a later choice starts a newer load).
    const station = currentStation;
    let room: unknown;
    try {
      room = await selected.load(station);
    } catch (error) {
      if (token === generation && mounted) {
        // Keep the selector on the scene that is actually running.
        const running = active ? labCatalog.find(entry => entry.roomId === session.world.room.id) : undefined;
        scene.value = running?.key ?? initial.key;
        reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      }
      return false;
    }
    if (token !== generation || !mounted) return false;
    if (active) {
      // The loading card is on screen before the running scene is freed and the next one built
      // (docs/32 § 6, C1): both steps block the page for a while.
      reportBoot(stage, { state: 'loading', text: 'Préparation de la scène…' });
      await nextPaint();
      if (token !== generation || !mounted) return false;
    }
    const previous = active ? session.world.room.id : undefined;
    editor.cancel();
    pause.disabled = false;
    step.disabled = !paused;
    try {
      if (active) session.dispose();
      active = false;
      // A GLB imported for this room keeps dressing it; another room drops it.
      const parsedId = (room as { id?: unknown }).id;
      if (roomModel && roomModel.roomId !== parsedId) dropModel();
      session = startSession(stage, room, roomModel?.model);
      active = true;
      const pack = activeKit();
      if (pack) session.applyKitPack(pack);
      session.setProfile(profile.value);
      session.setPaused(paused);
      trace.textContent = '';
      replayResult.textContent = '';
      describe(selected, station);
      return true;
    } catch (error) {
      scene.value = labCatalog.find(entry => entry.roomId === previous)?.key ?? initial.key;
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }
  /** Editor rebuilds keep the camera; play mode restarts objectives and the trace. */
  /** The room created in the Studio being edited and played (not one of the scenes). */
  let authored: { id: string; guide: string } | undefined;
  function rebuild(room: Room, editable: boolean) {
    const orbit = active ? session.orbit : undefined;
    if (active) session.dispose();
    active = false;
    if (roomModel && roomModel.roomId !== room.id) dropModel();
    // Entities added since the import have no GLB root: the view draws them with the kit.
    session = startSession(stage, room, roomModel?.model, undefined, undefined, { editable });
    active = true;
    if (editable) session.edit.lightingView(editLight);
    session.setDebug(debugLayers());
    const pack = activeKit();
    if (pack) session.applyKitPack(pack);
    session.setProfile(profile.value);
    session.setPaused(editable || paused);
    if (orbit) session.orbit = orbit;
    pause.disabled = step.disabled = editable;
    if (!editable) {
      step.disabled = !paused;
      trace.textContent = '';
      replayResult.textContent = '';
      // A room made in the Studio (model, floor plan) keeps its own title and guide when played.
      if (authored?.id === room.id) showToast(authored.guide);
      else {
        const selected = findLabScene(scene.value);
        if (selected) describe(selected);
      }
    }
  }
  const editor = mountSandboxEditor(host, stage, host.querySelector<HTMLButtonElement>('[data-edit-mode]')!, {
    session: () => session,
    rebuild,
  });
  const tools = mountStudioTools(stage, editor, () => session);
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  // Play: only the game view and the header (without « Plan » and « Réglages niveau », which edit
  // the room); edit: catalogue, view and inspector.
  const syncMode = () => {
    shell.dataset.mode = editor.editing ? 'edit' : 'play';
    if (editor.editing) toast.hidden = true;
    else {
      lightingPanel.close();
      levelDialog?.close();
    }
  };
  new MutationObserver(syncMode).observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });
  host.querySelector<HTMLButtonElement>('[data-tool-link]')!.onclick = () => tools.arm('link');
  // How the edit view is lit (tab « Ambiance » of the level settings), kept across rebuilds.
  const editView = {
    get: () => editLight,
    set: (mode: EditLight) => {
      editLight = mode;
      if (active && editor.editing) session.edit.lightingView(mode);
    },
  };
  // Every light of the room, editable at once (floating panel opened from « Ambiance »).
  const lightingPanel = mountLightingPanel(host, editor);
  // « Réglages niveau » (docs/33): one modal with tabs, loaded on its first opening.
  let levelDialog: import('./level-dialog').LevelDialog | undefined;
  let levelLoading: Promise<import('./level-dialog').LevelDialog> | undefined;
  async function openLevel(tab?: import('./level-dialog').LevelTab, part?: import('./lighting-panel').LightPart) {
    if (!editor.editing) await editor.edit();
    levelLoading ??= import('./level-dialog').then(({ mountLevelDialog }) => mountLevelDialog(host, editor, {
      openPlan: () => floorPlan.open(),
      openLights: () => void lightingPanel.open(),
      test: () => { if (editor.editing) host.querySelector<HTMLButtonElement>('[data-edit-mode]')!.click(); },
      export: () => host.querySelector<HTMLDialogElement>('[data-export]')!.showModal(),
      view: editView,
    }));
    levelDialog = await levelLoading;
    levelDialog.open(tab, part);
  }
  // Left panel, second tab: the scene as an assembly tree (links made with K or « Lier »).
  const sceneTreePanel = mountSceneTree(host.querySelector<HTMLElement>('[data-scene-tree]')!, editor, () => {
    const room = editor.document;
    if (!room) return;
    const linked = inferParents(room);
    const count = linked.entities.filter((entity, index) => entity.parent !== room.entities[index]!.parent).length;
    if (count && editor.commit(linked)) editor.report(`${count} objet(s) liés à ce qui les porte.`);
    else if (!count) editor.report('Tous les objets en contact sont déjà liés.');
  }, part => void openLevel('ambience', part), () => {
    // The robot row: the next click on the floor in the view places its start.
    editor.select(undefined);
    tools.arm('spawn');
  });
  host.querySelector<HTMLButtonElement>('[data-open-level]')!.onclick = () => void openLevel();
  // Right panel: settings of the selection adapted to its type, or a summary of the room.
  const settings = mountObjectPanel(host.querySelector<HTMLElement>('[data-object-settings]')!, editor, { openLevel: () => void openLevel(), arm: kind => tools.arm(kind) });
  // Catalogue: drag into the view (surface-aware preview), or click to drop at the view centre.
  let dragged: string | undefined;
  const catalog = mountCatalog(host, {
    dragStart: value => { dragged = value; },
    dragEnd: () => { dragged = undefined; tools.clear(); },
    add: value => {
      if (!editor.editing) {
        editor.report('Passez en « Éditer » pour ajouter des éléments.');
        return;
      }
      const rect = stage.getBoundingClientRect();
      tools.add(value, rect.left + rect.width / 2, rect.top + rect.height * 0.62);
    },
  });
  stage.addEventListener('dragover', event => {
    if (!dragged || !editor.editing) return;
    if (tools.preview(dragged, event.clientX, event.clientY)) event.preventDefault();
  });
  stage.addEventListener('dragleave', () => tools.clear());
  stage.addEventListener('drop', event => {
    if (!dragged || !editor.editing) return;
    event.preventDefault();
    tools.drop(dragged, event.clientX, event.clientY);
    dragged = undefined;
  });
  // Files: open a room (validated, then edited), export the current document, imported textures.
  const roomFile = host.querySelector<HTMLInputElement>('[data-room-file]')!;
  roomFile.onchange = async () => {
    host.querySelector<HTMLDialogElement>('[data-load]')!.close();
    const selected = roomFile.files?.[0];
    roomFile.value = '';
    if (!selected) return;
    try {
      const { MAX_BUNDLE_BYTES, isRoomBundle, unpackRoomBundle } = await import('../content/room-bundle');
      if (selected.size > MAX_BUNDLE_BYTES) throw new Error('Le fichier dépasse 48 Mio.');
      const parsed: unknown = JSON.parse(await selected.text());
      let room: Room;
      let note = '';
      if (isRoomBundle(parsed)) {
        // Room and images are all checked before anything is stored.
        const bundle = unpackRoomBundle(parsed);
        const [{ storeTexture, listTextures }, { MAX_TEXTURES }] = await Promise.all([import('../loading/texture-store'), import('../content/texture-import')]);
        const known = new Set((await listTextures()).map(texture => texture.id));
        if (known.size + bundle.images.filter(image => !known.has(image.id)).length > MAX_TEXTURES) {
          throw new Error(`Au plus ${MAX_TEXTURES} textures importées : retirez-en avant d’ouvrir cette salle.`);
        }
        for (const image of bundle.images) await storeTexture(new Blob([image.bytes]), image.label, image.id);
        await textures.refresh();
        room = bundle.room;
        note = ` · ${bundle.images.length} image(s) importée(s)${bundle.missing.length ? ` · ${bundle.missing.length} absente(s) : motif « texture absente »` : ''}`;
      } else {
        if (selected.size > 1024 * 1024) throw new Error('Le JSON dépasse 1 Mio.');
        room = roomSchema.parse(parsed);
      }
      title.textContent = room.title;
      await editor.edit(room);
      syncMode();
      editStatus.textContent = `Salle « ${room.title} » ouverte en édition${note}.`;
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };
  host.querySelector<HTMLButtonElement>('[data-room-export]')!.onclick = () => {
    if (!active) return;
    const room = editor.document ?? session.world.room;
    download(`${room.id}.json`, JSON.stringify(room, null, 2), 'application/json');
  };
  host.querySelector<HTMLButtonElement>('[data-room-bundle]')!.onclick = async () => {
    if (!active) return;
    const room = editor.document ?? session.world.room;
    try {
      const [{ packRoomBundle, textureIdsOf }, { readTexture }] = await Promise.all([import('../content/room-bundle'), import('../loading/texture-store')]);
      const images = [];
      for (const id of textureIdsOf(room)) {
        const stored = await readTexture(id);
        if (stored) images.push({ id, label: stored.label, bytes: new Uint8Array(await stored.bytes.arrayBuffer()) });
      }
      const { bundle, missing } = packRoomBundle(room, images);
      download(`${room.id}-avec-images.json`, JSON.stringify(bundle), 'application/json');
      editStatus.textContent = `Salle exportée avec ${bundle.images.length} image(s)${missing.length ? ` · ${missing.length} absente(s) de ce navigateur` : ''}.`;
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };
  // An imported texture joins the material choices of the inspector at once.
  const textures = mountTextures(host, () => void editor.refreshTextures());
  // Blender exchanges and the game-wide kit pack, applied to the room at once.
  mountStudioKit(host, {
    room: () => (active ? editor.document ?? session.world.room : undefined),
    pack: () => activeKit(),
    model: () => roomModel?.model,
    importModel: async bytes => {
      if (!active) return undefined;
      const room = editor.document ?? session.world.room;
      const { importRoomModel } = await import('../rendering/glb');
      const model = await importRoomModel(bytes, room);
      const previous = roomModel?.model;
      roomModel = { roomId: room.id, model };
      if (editor.document) rebuild(editor.document, true);
      else await reset();
      previous?.dispose();
      return model.nodes.size;
    },
    removeModel: async () => {
      if (!roomModel) return;
      const previous = roomModel.model;
      roomModel = undefined;
      if (editor.document) rebuild(editor.document, true);
      else await reset();
      previous.dispose();
    },
    activated: async () => {
      const previous = await activeKit.reload();
      if (editor.document) rebuild(editor.document, true);
      else await reset();
      previous?.dispose();
    },
  });
  // New room from a model: built, validated, then opened in edit mode.
  const newRoom = host.querySelector<HTMLFormElement>('[data-new-room-form]')!;
  // Room models are chosen by picture: a 3D thumbnail of each model, rendered when the form opens.
  const templatePicker = imagePicker(newRoom.querySelector<HTMLSelectElement>('select[name="template"]')!, () => undefined, undefined, true);
  templatePicker.refresh();
  const newRoomDialog = host.querySelector<HTMLDialogElement>('[data-new-room]')!;
  let templatePictures = false;
  host.querySelector<HTMLButtonElement>('[data-open-new]')!.addEventListener('click', () => {
    if (templatePictures) return;
    templatePictures = true;
    void import('../rendering/thumbnails').then(({ renderThumbnails }) => renderThumbnails(
      Object.keys(roomTemplates).map(id => `template:${id}`), (value, url) => templatePicker.setPicture(value.slice(9), url), new AbortController().signal));
  });
  newRoom.onsubmit = async event => {
    event.preventDefault();
    const values = new FormData(newRoom);
    try {
      const room = buildTemplate(String(values.get('template')) as TemplateId, {
        width: Number(values.get('width')), depth: Number(values.get('depth')), height: Number(values.get('height')),
      });
      newRoomDialog.close();
      title.textContent = room.title;
      guide.textContent = 'Nouvelle salle : glissez des éléments du catalogue dans la vue, réglez-les dans l’inspecteur, puis « Jouer ».';
      authored = { id: room.id, guide: `${room.title} : salle créée dans le Studio.` };
      await editor.edit(room);
      syncMode();
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };

  // « Plan d’étage… » : rooms, walls and doors on a 2D plan; a new room, or the structure of the
  // room being edited rebuilt (its content stays).
  const floorPlan = mountFloorPlan(host, {
    current: () => (editor.editing ? editor.document : undefined),
    build: floorPlanRoom,
    create: async room => {
      title.textContent = room.title;
      guide.textContent = 'Plan d’étage : glissez des éléments du catalogue dans la vue (lumières comprises), réglez-les dans l’inspecteur, puis « Jouer ».';
      authored = { id: room.id, guide: `${room.title} : salle construite depuis le plan d’étage.` };
      await editor.edit(room);
      syncMode();
    },
    apply: plan => {
      const room = editor.document;
      if (!room) return false;
      try {
        const done = editor.commitPlan(applyFloorPlan(room, plan));
        if (done) editor.report('Structure reconstruite depuis le plan d’étage (Ctrl+Z pour revenir).');
        return done;
      } catch (error) {
        editor.report(describeError(error));
        return false;
      }
    },
  });
  host.querySelector<HTMLButtonElement>('[data-open-floor-plan]')!.onclick = () => {
    newRoomDialog.close();
    floorPlan.open();
  };
  host.querySelector<HTMLButtonElement>('[data-new-room-close]')!.onclick = () => newRoomDialog.close();
  // Header « Plan » : edits the plan of the room being edited, or starts a new one.
  host.querySelector<HTMLButtonElement>('[data-open-plan]')!.onclick = () => floorPlan.open();
  // Header « Charger » and « Exporter »: the same file actions as the Files panel.
  host.querySelector<HTMLButtonElement>('[data-load-file]')!.onclick = () => host.querySelector<HTMLInputElement>('[data-room-file]')!.click();
  host.querySelector<HTMLButtonElement>('[data-export-json]')!.onclick = () => host.querySelector<HTMLButtonElement>('[data-room-export]')!.click();
  host.querySelector<HTMLButtonElement>('[data-export-bundle]')!.onclick = () => host.querySelector<HTMLButtonElement>('[data-room-bundle]')!.click();

  scene.onchange = async () => {
    currentStation = undefined;
    authored = undefined;
    fillStations(findLabScene(scene.value));
    if (await reset()) history.replaceState(history.state, '', link.href);
  };
  stationSelect.onchange = async () => {
    currentStation = stationSelect.value || undefined;
    if (await reset()) history.replaceState(history.state, '', link.href);
  };
  host.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = () => void reset();
  reportBoot(stage, { state: 'loading', text: 'Chargement de la scène…' });
  // Back from the 2D plan: the room edited there comes straight back into the 3D editor (same
  // world); the default scene is not loaded first.
  const fromPlan = new URLSearchParams(location.search).has('draft');
  async function openDraft() {
    const { readStudioDraft } = await import('./studio-draft');
    const draft = await readStudioDraft().catch(() => undefined);
    if (!draft || !mounted) return false;
    try {
      const room = roomSchema.parse(JSON.parse(draft.json));
      title.textContent = room.title;
      await editor.edit(room);
      syncMode();
      editor.report('Salle rapportée du plan 2D : vous éditez le même monde.');
      return true;
    } catch (error) {
      editStatus.textContent = describeError(error);
      return false;
    }
  }
  if (fromPlan) void openDraft().then(opened => { if (!opened && mounted) void reset(); });
  else void reset();
  stage.addEventListener('diagnostic', () => {
    if (!active) return;
    trace.textContent = session.trace.join('\n');
    checks.model(stage.querySelector('canvas')?.dataset.robotModel ?? '');
    const metrics = session.diagnostics;
    if (metrics?.firstPlayableMs !== undefined && loadDetails.closest('dialog')?.open) {
      loadDetails.textContent = `Premier rendu ${Math.round(metrics.firstPlayableMs)} ms · ${metrics.pending} en attente · ${metrics.active} en cours`;
    }
    updateSignals();
  });
  return () => {
    reasonWatch.disconnect();
    mounted = false;
    if (toastTimer) clearTimeout(toastTimer);
    kitLifetime.abort();
    roomModel?.model.dispose();
    tools.dispose();
    textures.dispose();
    lightingPanel.dispose();
    levelDialog?.dispose();
    settings.dispose();
    sceneTreePanel.dispose();
    catalog.dispose();
    editor.dispose();
    checks.dispose();
    if (active) session.dispose();
  };
}
