import { mountLoadList } from './load-list';
import { watchModalCrosses } from './modal-cross';
import { mountLabStatusBar } from './lab-status-bar';
import type { GraphicsProfile } from '../core/profile-advisor';
import { viewAids } from './view-aids-pref';
import { editPivotShown } from './edit-pivot-pref';
import { loadingMode, reportBoot, saveLoadingMode, type LoadingMode } from '../loading/browser';
import { beginLabLoad, expectLabLoad, labPart } from '../loading/lab-loader';
import { findLabScene, LAB_START, labCatalog, labShowcase, resolveLabScene, type LabScene } from '../content/lab-catalog';
import { download, ensureSceneOption, fillGroupedOptions, graphicsProfile, labRobotBoot } from './layout';
import { studioLayout } from './studio-shell';
import { mountTextures, texturesMarkup } from './studio-textures';
import { mountStudioKit, studioKitMarkup } from './studio-kit';
import { modelsMarkup, mountModels } from './studio-models';
import { readRoom, roomSchema } from '../content/room-migrations';
import { describeError } from '../content/validation-messages';
import { GAME_IMAGE_MAX } from '../content/texture-optimize';
import { labParam as params, takeSceneAhead } from './lab-ahead';
import { loadRoomLots } from './room-lots';
import { startSession } from './session';
import { mountPlayWarmup } from './play-warmup';
import { followActiveKit } from './active-kit';
import { modelCache } from './active-models';
import { mountRoomRecovery } from './room-recovery';
import { readAuthorModel } from './author-sources';
import { sandboxEditorMarkup } from './studio-markup';
import type { LabEditing } from './lab-editing';
import { controlKey } from '../core/keyboard';
import type { mountTestNote } from './test-note';
import type { OpenedLevel } from '../content/level-loader';
import { savedResources } from '../content/saved-level';
import type { ResourceMonitorHandle } from './resource-monitor';
import { KeptPrefs } from './kept-prefs';
import type { mountTestPanel } from './test-panel';
import type { World } from '../runtime/world';
import { roomAtPoint } from '../content/floor-plan';
import type { Room } from '../content/room';
import type { ModelManifest } from '../content/model-manifest';
import type { RoomModel } from '../rendering/glb';
import type { EditLight } from '../rendering/view';
import { surfacePreviewSuffix } from '../rendering/surfaces/surface-preview';
import { mountOutdatedNotice, tellMissingChunk } from './lab-outdated';

/** The ateliers a link can open (`atelier=<nom>`), by the button that opens each. */
const ATELIERS = {
  construire: '[data-atelier-build]',
  animer: '[data-animate-mode]',
  personnages: '[data-characters-mode]',
  orchestrer: '[data-automate-mode]',
  zia: '[data-terminals-mode]',
  meshs: '[data-meshes-mode]',
  sons: '[data-sounds-mode]',
} as const;
/** Names of before, still in links already sent. */
const OLD_ATELIERS: Readonly<Record<string, keyof typeof ATELIERS>> = { automatiser: 'orchestrer', terminaux: 'zia' };

/**
 * The room of a scene: the one already asked for with the page, else its own request. It says which
 * scene of which version it is: its file, once changed and sent back, is compared with that one (docs/200).
 */
const openScene = async (scene: LabScene, station?: string) => {
  const room = await takeSceneAhead(scene.key, station)?.catch(() => undefined) ?? await scene.load(station);
  return /^[0-9a-f]{7,40}$/.test(__AGI_R_COMMIT__) ? { ...room as Room, origin: { scene: scene.key, commit: __AGI_R_COMMIT__ } } : room;
};

/** Where a test starts when it is not the level's own start (« Tester ici »). */
type PlayStart = { readonly x: number; readonly z: number; readonly heading: number };

export function mount(host: HTMLElement) {
  // A scene, or a station of a presentation room (the former scene keys keep working).
  const requested = resolveLabScene(params('scene')) ?? { scene: findLabScene(LAB_START)! };
  const initial = requested.scene;
  let currentStation = requested.station ?? (initial.stations?.some(item => item.key === params('station')) ? params('station')! : undefined);
  // File tools live in the header's « Charger » and « Exporter » dialogs, beside the file opened.
  const stage = studioLayout(host, initial.label, sandboxEditorMarkup, { assets: texturesMarkup + modelsMarkup, export: studioKitMarkup });
  // The thin bar along the bottom of the Lab: notices, help under the pointer, version (lot LAB-1).
  mountLabStatusBar(host);
  // A red cross in the corner of every Lab window, beside its « Fermer » (lot LAB-1).
  watchModalCrosses(document.body);
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  // The author's own profile choice is kept by the browser (docs/engine/21). The Lab never
  // chooses a profile for the author: it shows « Normal » until told otherwise.
  const keptProfile = graphicsProfile();
  if (keptProfile?.source === 'manual') profile.value = keptProfile.profile;
  const scene = host.querySelector<HTMLSelectElement>('[data-scene]')!;
  const nextLoading = host.querySelector<HTMLSelectElement>('[data-next-loading]')!;
  nextLoading.value = loadingMode();
  nextLoading.onchange = () => saveLoadingMode(nextLoading.value as LoadingMode);
  stage.addEventListener('agi-boot', () => { nextLoading.value = loadingMode(); });
  const loadDetails = host.querySelector<HTMLOutputElement>('[data-load-details]')!;
  const title = host.querySelector('h1')!;
  // Signal changes of the running room, never shown: a diagnostic for tests and tooling.
  const trace = host.querySelector<HTMLElement>('[data-trace]')!;
  const guide = host.querySelector<HTMLElement>('[data-guide]')!;
  /** Address of the scene or station shown (kept in the location bar). */
  let sceneUrl = location.href;
  // A short sorted choice (demonstration levels, technical demos); a scene opened by its link is added.
  fillGroupedOptions(scene, labShowcase());
  // « Charger » condensed (lot OUTILS-2): the levels as a list, one click opens one.
  mountLoadList(host.querySelector<HTMLDialogElement>('[data-load]')!, scene);
  const showScene = (key: string) => {
    ensureSceneOption(scene, findLabScene(key));
    scene.value = key;
  };
  showScene(initial.key);
  // Stations of a presentation room: choosing one places the robot in front of it.
  const stationSelect = host.querySelector<HTMLSelectElement>('[data-station]')!;
  const stationWrap = host.querySelector<HTMLElement>('[data-station-wrap]')!;
  function fillStations(selected: LabScene | undefined) {
    stationWrap.hidden = !selected?.stations;
    stationSelect.replaceChildren(new Option('Entrée du niveau', ''), ...(selected?.stations ?? []).map(item => new Option(item.label, item.key)));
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
  // Imported models (docs/37) of the room shown, applied once loaded (the kit draws them before).
  const models = modelCache(kitLifetime.signal, readAuthorModel);
  const dressModels = () => {
    const dressed = session;
    models.dress(dressed, editing?.editor.document ?? dressed.world.room, () => active && session === dressed);
  };
  const editStatus = host.querySelector<HTMLElement>('[data-edit-status]')!;
  // It stands over the tabs of the left panel: read, it goes (docs/200). The bar at the bottom keeps it.
  let statusTimer = 0;
  const statusSeen = () => { clearTimeout(statusTimer); editStatus.dataset.past = ''; };
  editStatus.onclick = statusSeen;
  new MutationObserver(() => {
    clearTimeout(statusTimer);
    delete editStatus.dataset.past;
    statusTimer = window.setTimeout(statusSeen, 8000);
  }).observe(editStatus, { childList: true, characterData: true, subtree: true });
  let active = false;
  let mounted = true;
  // A room edited and not exported survives a reload or a crash (docs/39 § 10.6): counted on the
  // « Charger » button, listed in its window (Ouvrir, Exporter, Supprimer).
  const recovery = mountRoomRecovery({
    region: host.querySelector<HTMLElement>('[data-room-drafts]')!,
    opener: host.querySelector<HTMLElement>('[data-open-load]')!,
    status: editStatus,
    document: () => editing?.editor.document,
    edit: async room => { await (await ensureEditing()).edit(room); },
    export: room => exportWorkingLevel(room, {}),
  });
  host.querySelector<HTMLElement>('[data-open-load]')!.addEventListener('click', () => void recovery.refresh());
  // A new version published while the Lab is open: its ateliers not loaded yet say so (lab-outdated.ts).
  const stopOutdated = mountOutdatedNotice(host.querySelector<HTMLElement>('[data-studio]') ?? host, () => recovery.flush());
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
  function describe(selected: LabScene, stationKey = currentStation) {
    const station = selected.stations?.find(item => item.key === stationKey);
    title.textContent = station?.label ?? selected.label;
    guide.textContent = station?.guide ?? selected.guide;
    showToast(station?.guide ?? selected.guide);
    sceneUrl = `./?page=sandbox&scene=${station?.key ?? selected.key}` + surfacePreviewSuffix(location.search);
  }

  // The first « Tester », prepared while the author does nothing (docs/154).
  const playWarmup = mountPlayWarmup(stage, () => (active && !session.edit.lent && stage.querySelector('canvas[data-robot-model]') && editing?.editor.editing
    ? editing.editor.document : undefined), () => profile.value as GraphicsProfile);
  profile.onchange = () => {
    graphicsProfile({ profile: profile.value as GraphicsProfile, source: 'manual' });
    if (active) session.setProfile(profile.value);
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
      room = await openScene(selected, station);
      await sceneResources(selected.key);
      models.prepare(room as Room);
      // Before the view, which would otherwise build parts of its picture twice (docs/162).
      await loadRoomLots([room as Room]);
    } catch (error) {
      if (token === generation && mounted) {
        // Keep the selector on the scene that is actually running.
        const running = active ? labCatalog.find(entry => entry.roomId === session.world.room.id) : undefined;
        showScene(running?.key ?? initial.key);
        reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      }
      return false;
    }
    if (token !== generation || !mounted) return false;
    // Time of a scene's load, kept for the next one (docs/154).
    const loadKey = `play:${String((room as { id?: unknown }).id)}`;
    if (active) {
      // The loading window is on screen before the running scene is freed and the next one built
      // (docs/32 § 6, C1): both steps block the page for a while.
      await beginLabLoad(loadKey, `Niveau « ${selected.label} »`);
      if (token !== generation || !mounted) return false;
    }
    const previous = active ? session.world.room.id : undefined;
    editing?.editor.cancel();
    try {
      playWarmup.stop();
      freeSession();
      playedFrom = undefined;
      // A GLB imported for this room keeps dressing it; another room drops it.
      const parsedId = (room as { id?: unknown }).id;
      if (roomModel && roomModel.roomId !== parsedId) dropModel();
      expectLabLoad(loadKey);
      session = startSession(stage, room, roomModel?.model, undefined, undefined, { models: models.current, profile: profile.value, robotBoot: labRobotBoot(), onRestart: () => (notedRoom && notedRoom === session.world.room.id ? rebuild(session.world.room, false) : void reset()) });
      active = true;
      if (debugLayers.physics || debugLayers.colliders || debugLayers.zones) setDebug({});
      const pack = activeKit();
      if (pack) session.applyKitPack(pack);
      dressModels();
      session.setProfile(profile.value);
      trace.textContent = '';
      describe(selected, station);
      recovery.loaded(session.world.room.id);
      void recovery.refresh();
      resources?.refresh();
      return true;
    } catch (error) {
      showScene(labCatalog.find(entry => entry.roomId === previous)?.key ?? initial.key);
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }
  /**
   * Debug layers asked by the tools (collision boxes by « Config Mesh », the movement by the
   * Resource Monitor): one state for the Lab, given again to each new view.
   */
  const debugLayers = { colliders: false, zones: false, physics: false };
  function setDebug(patch: Partial<typeof debugLayers>) {
    Object.assign(debugLayers, patch);
    if (active) session.setDebug({ ...debugLayers, lights: false, optics: false });
  }
  /** Editor rebuilds keep the camera; play mode restarts objectives and the trace. */
  /** The room created in the Studio being edited and played (not one of the scenes). */
  let authored: { id: string } | undefined;
  /** `ready`: the level already in some state (a mark of « Contrôles du test »), played on from there; freed with its view. */
  let lent: World | undefined;
  let playedFrom: PlayStart | undefined;
  /** The scene got a note while it was played: started again from itself, not read again from the site. */
  let notedRoom: string | undefined;
  function freeSession() {
    if (active) session.dispose();
    active = false;
    lent?.dispose();
    lent = undefined;
  }
  function rebuild(room: Room, editable: boolean, start?: PlayStart, ready?: World) {
    const orbit = active ? session.orbit : undefined;
    playWarmup.stop();
    freeSession();
    if (roomModel && roomModel.roomId !== room.id) dropModel();
    expectLabLoad(`${editable ? 'edit' : 'play'}:${room.id}`);
    // Ready for the test that follows the edit: a view built with it builds its decor once.
    if (editable) void loadRoomLots([room]);
    // Entities added since the import have no GLB root: the view draws them with the kit.
    lent = ready;
    playedFrom = editable ? undefined : start;
    session = startSession(stage, ready ?? room, roomModel?.model, undefined, undefined, {
      editable, models: models.current, profile: profile.value, robotBoot: !ready && labRobotBoot(), ...(start ? { start } : {}),
      // Game over in play: the same level again, from zero.
      ...(editable ? {} : { onRestart: () => rebuild(session.world.room, false, start) }),
    });
    active = true;
    if (debugLayers.physics || debugLayers.colliders || debugLayers.zones) setDebug({});
    if (editable) {
      session.edit.lightingView(editLight);
      session.edit.pivot(editPivotShown());
      // Lot C2: near walls cut away or not (kept in this browser).
      const aids = viewAids();
      session.edit.cutawayOn(aids.cutaway);
      session.edit.infoOn(aids.info);
      session.edit.linesOn(aids.lines);
      session.edit.glowsOn(aids.glows);
    }
    const pack = activeKit();
    if (pack) session.applyKitPack(pack);
    dressModels();
    session.setProfile(profile.value);
    session.setPaused(editable);
    if (orbit) session.orbit = orbit;
    resources?.refresh();
    if (!editable) {
      trace.textContent = '';
      // A level made in the Lab, or a scene the author changed, is their own: neither its first title
      // nor its guide (LIENS-40), and no word over what the level itself says (FINITION-6).
      if (!ready && authored?.id !== room.id && !editing?.editor.edited) {
        const selected = findLabScene(scene.value);
        if (selected) describe(selected);
      } else toast.hidden = true;
    }
  }
  /**
   * The editing tools (editor, inspector, catalogue, scene tree, lighting, floor plan, room
   * models) load when first needed: « Éditer », « Nouveau niveau », a room file, a draft from the
   * 2D plan (docs/32 § 9, N2). Their markup is in the page from the start.
   */
  let editing: LabEditing | undefined;
  let editingLoad: Promise<LabEditing> | undefined;
  function ensureEditing() {
    editingLoad ??= labPart('Outils d’édition', import('./lab-editing')).then(({ mountLabEditing }) => {
      const tools = editing = mountLabEditing({
        host, stage,
        session: () => session,
        active: () => active,
        debug: setDebug,
        rebuild,
        editLight: { get: () => editLight, set: mode => { editLight = mode; } },
        authored: room => { authored = room; },
        opened: id => { if (authored?.id !== id) authored = { id }; },
        modelManifest: id => models.current?.manifest(id),
        // A model published by « Meshs »: « Mes modèles » lists it, the room can place it at once.
        modelPublished: async id => {
          await modelPanel.refresh();
          const loaded = await models.ensure([id]);
          if (loaded && active) session.applyModels(loaded.library);
        },
        resources: () => resources?.open('summary'),
        impact: (entities, roots, label) => resources?.impact(entities, roots, label),
      });
      // An imported model dropped from the catalogue is loaded and drawn at once.
      tools.editor.onChange(() => { if (active) dressModels(); });
      tools.editor.onChange(() => recovery.changed());
      // Every document change is analysed again (identical documents are skipped at once).
      tools.editor.onChange(() => resources?.refresh());
      if (!mounted) tools.dispose();
      return tools;
    }).catch((error: unknown) => {
      // A failed load is not kept: the next « Éditer » tries again (lab-outdated.ts).
      editingLoad = undefined;
      tellMissingChunk(error);
      throw error;
    });
    return editingLoad;
  }
  /**
   * Resource Monitor (docs/51): the bar under the header, loaded on its own after the scene (it
   * reads the edited document, else the running room, and the running view on demand only).
   */
  let resources: ResourceMonitorHandle | undefined;
  void import('./resource-monitor').then(({ mountResourceMonitor }) => {
    if (!mounted) return;
    resources = mountResourceMonitor(host, stage, {
      sources: {
        room: () => editing?.editor.document ?? (active ? session.world.room : undefined),
        view: () => (active ? { key: session, content: session.edit.censusContent(), roots: () => session.edit.censusRoots() } : undefined),
        diagnostics: () => (active ? session.diagnostics : undefined),
        physics: {
          shown: () => debugLayers.physics,
          show: on => setDebug({ physics: on }),
          reading: () => (active && debugLayers.physics ? session.edit.canvas.dataset.physicsProbe ?? '' : ''),
        },
        playing: () => host.querySelector<HTMLElement>('[data-studio]')?.dataset.mode === 'play',
        robotRoom: () => {
          if (!active) return undefined;
          const plan = session.world.room.floorPlan;
          return plan ? roomAtPoint(plan, ...session.world.player)?.id : undefined;
        },
      },
      editor: () => editing?.editor,
      reveal: async id => (await ensureEditing()).reveal(id),
      test: () => { if (editing?.editor.editing) host.querySelector<HTMLButtonElement>('[data-edit-mode]')!.click(); },
    });
  });
  // The first click on a control of the editing tools loads them, then reaches the control.
  // The host outlives the Lab (the page element): both listeners leave with it.
  const intents = '[data-edit-mode], [data-open-new], [data-animate-mode]';
  host.addEventListener('click', event => {
    const control = (event.target as Element | null)?.closest<HTMLElement>(intents);
    if (editing || !control) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void ensureEditing().then(() => { if (mounted) control.click(); });
  }, { capture: true, signal: kitLifetime.signal });
  // Pointing at them already starts the download (no wait at the click).
  host.addEventListener('pointerover', event => {
    if (!editing && (event.target as Element | null)?.closest(intents)) void ensureEditing();
  }, { capture: true, signal: kitLifetime.signal });
  /** The imported images and models a level's file carries, stored in this browser once the whole file is known to be valid. */
  async function keepResources(bundle: Pick<OpenedLevel, 'images' | 'models'>) {
    const [{ storeTexture, listTextures }, { MAX_TEXTURES }] = await Promise.all([import('../loading/texture-store'), import('../content/texture-import')]);
    const known = new Set((await listTextures()).map(texture => texture.id));
    if (known.size + bundle.images.filter(image => !known.has(image.id)).length > MAX_TEXTURES) {
      throw new Error(`Au plus ${MAX_TEXTURES} textures importées : retirez-en avant d’ouvrir ce niveau.`);
    }
    for (const image of bundle.images) await storeTexture(new Blob([image.bytes as Uint8Array<ArrayBuffer>]), image.label, image.id);
    await textures.refresh();
    // Imported models travel with the room (bundle v2): stored under their ids, checked again when drawn.
    if (!bundle.models.length) return;
    const { storeModel } = await import('../loading/model-store');
    for (const model of bundle.models) {
      await storeModel({ id: model.id, label: model.label, manifest: model.manifest, bytes: new Blob([model.bytes as Uint8Array<ArrayBuffer>], { type: 'model/gltf-binary' }) });
    }
    models.reset()?.dispose();
    await modelPanel.refresh();
  }
  /** A level given back as a file may carry its own textures and models (docs/200): stored before it is drawn. */
  async function sceneResources(key: string) {
    const address = await savedResources(key)?.();
    if (!address) return;
    const { openLevel } = await import('../content/level-loader');
    await keepResources(openLevel(new Uint8Array(await (await fetch(address)).arrayBuffer()), readRoom));
  }
  // Files: open a room (validated, then edited), export the current document, imported textures.
  const roomFile = host.querySelector<HTMLInputElement>('[data-room-file]')!;
  roomFile.onchange = async () => {
    host.querySelector<HTMLDialogElement>('[data-load]')!.close();
    const selected = roomFile.files?.[0];
    roomFile.value = '';
    if (!selected) return;
    try {
      const { openLevel, MAX_LEVEL_FILE_BYTES } = await import('../content/level-loader');
      if (selected.size > MAX_LEVEL_FILE_BYTES) throw new Error('Le fichier dépasse 48 Mio.');
      // One loader for every level file (ADR 0102): `.agir`, JSON bundle or plain room, all checked.
      const bundle = openLevel(new Uint8Array(await selected.arrayBuffer()), readRoom);
      const room: Room = bundle.room;
      let note = '';
      if (bundle.format !== 'room') {
        await keepResources(bundle);
        // Models shipped with the game are never in the file: they are not missing.
        const { bundledModel } = await import('../content/bundled-models');
        const missingModels = bundle.missingModels.filter(id => bundledModel(id) === undefined);
        note = ` · ${bundle.images.length} image(s) importée(s)${bundle.missing.length ? ` · ${bundle.missing.length} absente(s) : motif « texture absente »` : ''}${bundle.models.length ? ` · ${bundle.models.length} modèle(s) importé(s)` : ''}${missingModels.length ? ` · ${missingModels.length} modèle(s) absent(s) : dessinés avec le kit` : ''}`;
      }
      recovery.loaded(room.id);
      await (await ensureEditing()).edit(room);
      const { versionText } = await import('../content/level-identity');
      const version = room.identity?.versions[0];
      editStatus.textContent = `Niveau « ${room.title} » ouvert en édition${version ? ` · ${versionText(version)}` : ''}${note}.`;
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };
  /**
   * One file per level (ADR 0096): the room, with the imported textures and models of this browser
   * it uses (models shipped with the game stay out: every AGI-R has them).
   */
  /** What an export answers, in its window: the line of the editor is behind it (docs/190). */
  function exportAnswer(text: string, failed = false) {
    const line = host.querySelector<HTMLElement>('[data-export-done]')!;
    line.hidden = !text;
    line.textContent = text;
    line.dataset.kind = failed ? 'error' : 'done';
  }
  /** Resolves to what went wrong (already told), or undefined once the file is written. */
  async function exportLevel(room: Room, name: string, done: string, game = false): Promise<unknown> {
    try {
      const [{ levelFile, LEVEL_EXTENSION, LEVEL_MIME }, { bundledModel }] = await Promise.all([
        import('../content/level-container'), import('../content/bundled-models'),
      ]);
      const { withAiNotice } = await import('../content/ai-notice');
      const shipped = (id: string) => bundledModel(id) !== undefined;
      const { images, models: stored } = await levelResources(room, shipped);
      const reduced: string[] = [];
      // The game file keeps no image larger than it needs (ADR 0099): reduced, proportions kept.
      if (game && images.length) {
        const { gameImage } = await import('../loading/game-images');
        for (const [index, image] of images.entries()) {
          const written = await gameImage(image);
          images[index] = written;
          if (written.reduced) reduced.push(`${written.label} ${written.reduced.from.join('×')} → ${written.reduced.to.join('×')}`);
        }
      }
      // Nor the editable sources of its models: only Meshs reads them (docs/225).
      if (game && stored.length) {
        const { withoutAuthorSource } = await import('../content/model-source');
        for (const [index, model] of stored.entries()) stored[index] = { ...model, bytes: withoutAuthorSource(model.bytes) };
      }
      // A level alone carries the notice to AIs at its head (q. 770): the game's ZIP has AI_README.md.
      const file = levelFile(withAiNotice(room), images, stored, shipped);
      // Resources travel in the binary `.agir` (ADR 0100); a room alone stays a readable `.json`.
      const written = file.content instanceof Uint8Array ? name.replace(/\.json$/, LEVEL_EXTENSION) : name;
      if (file.content instanceof Uint8Array) download(written, file.content, LEVEL_MIME);
      else download(written, game ? JSON.stringify(file.content) : JSON.stringify(file.content, null, 2), 'application/json');
      const carried = [file.images ? `${file.images} image(s)` : '', file.models ? `${file.models} modèle(s)` : ''].filter(Boolean).join(' et ');
      // A room alone downloads silently for the editor (as before); the game export always reports; a file that carries or misses resources says so.
      if (!(file.content instanceof Uint8Array) && !game) return void exportAnswer(`${done} : « ${written} » est dans vos téléchargements.`);
      const answer = `${done}${carried ? ` avec ${carried}` : ''}${file.missing.length ? ` · ${file.missing.length} image(s) absente(s) de ce navigateur` : ''}${file.missingModels.length ? ` · ${file.missingModels.length} modèle(s) absent(s)` : ''}${reduced.length ? ` · réduite(s) à ${GAME_IMAGE_MAX} px, lisibilité à vérifier : ${reduced.join(', ')}` : ''}.`;
      editStatus.textContent = answer;
      exportAnswer(`${answer} « ${written} » est dans vos téléchargements.`);
    } catch (error) {
      editStatus.textContent = describeError(error);
      exportAnswer(describeError(error), true);
      return error;
    }
    return undefined;
  }
  /**
   * « Exporter le niveau » : the working file, with its sheet (docs/235): version, date and what the
   * author typed. The level open keeps the sheet once the file is written, so the next one follows.
   */
  async function exportWorkingLevel(room: Room, words: { readonly by?: string; readonly changes?: string }) {
    const { exportedIdentity, withIdentity } = await import('../content/level-identity');
    const identity = exportedIdentity(room, words, new Date());
    const written = withIdentity(room, identity);
    const { version } = identity.versions[0]!;
    const failed = await exportLevel(written, `${room.id}-v${version}.json`, `Niveau « ${room.title} » exporté, version ${version}`);
    if (failed) throw failed;
    if ((editing?.editor.document ?? session.world.room).id === room.id) {
      if (editing) editing.editor.keepIdentity(identity);
      else (session.world.room as { identity?: typeof identity }).identity = identity;
    }
    return written;
  }
  const sheet = host.querySelector<HTMLElement>('[data-export-sheet]')!;
  /** The sheet shown in « Exporter », for the level as it is now. */
  async function showSheet() {
    if (!active) return;
    const { renderLevelSheet } = await import('./level-sheet');
    renderLevelSheet(sheet, editing?.editor.document ?? session.world.room);
  }
  host.querySelector<HTMLButtonElement>('[data-room-export]')!.onclick = async () => {
    if (!active) return;
    const room = editing?.editor.document ?? session.world.room;
    try {
      const { sheetWords } = await import('./level-sheet');
      const written = await exportWorkingLevel(room, sheetWords(sheet));
      recovery.exported(written);
      // Written: the words belong to that version, not to the next one.
      sheet.replaceChildren();
      await showSheet();
    } catch { /* already told in the window */ }
  };
  // What « Exporter pour le jeu » leaves out because nobody can reach it, and why (docs/157).
  const reachList = host.querySelector<HTMLElement>('[data-export-reach]')!;
  async function listReach() {
    reachList.replaceChildren();
    if (!active) return;
    try {
      const { renderExportReach, renderExportReview } = await import('./export-reach');
      const editor = editing?.editor;
      renderExportReview(host.querySelector<HTMLElement>('[data-export-review]')!, editor?.document ?? session.world.room, editing && (() => {
        host.querySelector<HTMLDialogElement>('[data-export]')!.close();
        void editing!.openChecks();
      }));
      renderExportReach(reachList, editor?.document ?? session.world.room, editor && (next => {
        const done = editor.commit(next);
        if (done) void listReach();
        return done;
      }));
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  }
  host.querySelector<HTMLButtonElement>('[data-open-export]')!.addEventListener('click', () => { exportAnswer(''); void showSheet(); void listReach(); });
  // For the game (docs/47 § 19): what only the editor reads stays out (terminal test scenarios,
  // positions of dialogue nodes). The answers stay readable in the file: nothing is hidden.
  // Only what the level uses (ADR 0097): no edit data, no unused memory, motion, clip or camera, no
  // value the schema fills by default; imported textures and models limited to those it shows.
  host.querySelector<HTMLButtonElement>('[data-room-game-export]')!.onclick = async () => {
    if (!active) return;
    try {
      const { gameLevel, describeGameLevel } = await import('../content/game-export');
      const level = gameLevel(editing?.editor.document ?? session.world.room);
      await exportLevel(level.room, `${level.room.id}-jeu.json`, `Niveau « ${level.room.title} » exporté pour le jeu (${describeGameLevel(level)})`, true);
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };
  // « Assembler le jeu » (ADR 0104): the game the players get, from levels of the Studio.
  let campaignDialog: { open(): void } | undefined;
  host.querySelector<HTMLButtonElement>('[data-open-campaign]')!.onclick = async () => {
    try {
      if (!campaignDialog) {
        const [{ mountCampaignDialog }, { bundledModel }] = await Promise.all([import('./campaign-dialog'), import('../content/bundled-models')]);
        const shipped = (id: string) => bundledModel(id) !== undefined;
        campaignDialog = mountCampaignDialog(host, {
          shipped,
          currentLevel: async () => {
            if (!active) return undefined;
            const room = editing?.editor.document ?? session.world.room;
            return { room, ...await levelResources(room, shipped) };
          },
        });
      }
      host.querySelector<HTMLDialogElement>('[data-export]')!.close();
      campaignDialog.open();
    } catch (error) {
      editStatus.textContent = describeError(error);
    }
  };
  /** The imported textures and models of this browser a room uses (models shipped with the game left out). */
  async function levelResources(room: Room, shipped: (id: string) => boolean) {
    const { textureIdsOf, modelIdsOf } = await import('../content/room-bundle');
    const images: { id: string; label: string; bytes: Uint8Array }[] = [];
    const models: { id: string; label: string; bytes: Uint8Array; manifest: ModelManifest }[] = [];
    const textureIds = textureIdsOf(room);
    if (textureIds.length) {
      const { readTexture } = await import('../loading/texture-store');
      for (const id of textureIds) {
        const texture = await readTexture(id);
        if (texture) images.push({ id, label: texture.label, bytes: new Uint8Array(await texture.bytes.arrayBuffer()) });
      }
    }
    const modelIds = modelIdsOf(room).filter(id => !shipped(id));
    if (modelIds.length) {
      const { readModel } = await import('../loading/model-store');
      for (const id of modelIds) {
        const model = await readModel(id);
        if (model) models.push({ id, label: model.label, manifest: model.manifest, bytes: new Uint8Array(await model.bytes.arrayBuffer()) });
      }
    }
    return { images, models };
  }
  // Imported models (« Mes modèles »): a new one is loaded for the room, a changed one redraws it.
  const modelPanel = mountModels(host, {
    added: async id => {
      const loaded = await models.ensure([id]);
      if (loaded && active) session.applyModels(loaded.library);
    },
    changed: async () => {
      const previous = models.reset();
      if (editing?.editor.document) rebuild(editing.editor.document, true);
      else await reset();
      // The views drawn with the previous library are gone: its templates can go too.
      previous?.dispose();
    },
    listed: () => editing?.refreshCatalog(),
  });
  // An imported texture joins the material choices of the inspector at once.
  const textures = mountTextures(host, () => void editing?.editor.refreshTextures());
  // Blender exchanges and the game-wide kit pack, applied to the room at once.
  mountStudioKit(host, {
    room: () => (active ? editing?.editor.document ?? session.world.room : undefined),
    pack: () => activeKit(),
    models: () => models.current,
    model: () => roomModel?.model,
    importModel: async bytes => {
      if (!active) return undefined;
      const room = editing?.editor.document ?? session.world.room;
      const { importRoomModel } = await import('../rendering/glb');
      const model = await importRoomModel(bytes, room);
      const previous = roomModel?.model;
      roomModel = { roomId: room.id, model };
      if (editing?.editor.document) rebuild(editing.editor.document, true);
      else await reset();
      previous?.dispose();
      return model.nodes.size;
    },
    removeModel: async () => {
      if (!roomModel) return;
      const previous = roomModel.model;
      roomModel = undefined;
      if (editing?.editor.document) rebuild(editing.editor.document, true);
      else await reset();
      previous.dispose();
    },
    activated: async () => {
      const previous = await activeKit.reload();
      if (editing?.editor.document) rebuild(editing.editor.document, true);
      else await reset();
      previous?.dispose();
    },
  });

  scene.onchange = async () => {
    currentStation = undefined;
    authored = undefined;
    fillStations(findLabScene(scene.value));
    if (await reset()) history.replaceState(history.state, '', sceneUrl);
  };
  stationSelect.onchange = async () => {
    currentStation = stationSelect.value || undefined;
    if (await reset()) history.replaceState(history.state, '', sceneUrl);
  };
  reportBoot(stage, { state: 'loading', text: `Niveau « ${initial.label} »` });
  // Back from the 2D plan: the room edited there comes straight back into the 3D editor (same
  // world); the default scene is not loaded first.
  const fromPlan = new URLSearchParams(location.search).has('draft');
  async function openDraft() {
    const { readStudioDraft } = await import('./studio-draft');
    const draft = await readStudioDraft().catch(() => undefined);
    if (!draft || !mounted) return false;
    try {
      const room = roomSchema.parse(JSON.parse(draft.json));
      const tools = await ensureEditing();
      // Changed before the trip to the plan, never exported: kept as a draft from the start.
      recovery.unsaved(room.id);
      await tools.edit(room);
      tools.editor.report('Niveau rapporté du plan 2D : vous éditez le même monde.');
      return true;
    } catch (error) {
      editStatus.textContent = describeError(error);
      return false;
    }
  }
  /**
   * `edit=1` (the README's Lab link) and `atelier=`: the scene goes straight into the editor, never
   * played first (the robot does not start, then stop, before the author can build). A scene that
   * cannot be opened that way falls back to the usual start.
   */
  /** The editor was opened by the address: left since for « Tester », it is not opened again. */
  let openedInEditor = false;
  async function openInEditor() {
    const selected = findLabScene(scene.value);
    if (!selected) return reset();
    const token = ++generation;
    let room: Room;
    // Fetched while the scene is read, not after; a failure is told by `ensureEditing` below.
    void import('./lab-editing').catch(() => undefined);
    try {
      room = readRoom(await openScene(selected, currentStation));
      await sceneResources(selected.key);
    } catch {
      return token === generation && mounted ? reset() : false;
    }
    if (token !== generation || !mounted) return false;
    try {
      describe(selected);
      recovery.loaded(room.id);
      const tools = await ensureEditing();
      openedInEditor = true;
      await tools.edit(room);
      if (!mounted) return false;
      void recovery.refresh();
      resources?.refresh();
      return true;
    } catch (error) {
      reportBoot(stage, { state: 'error', text: error instanceof Error ? error.message : String(error) });
      return false;
    }
  }
  if (fromPlan) void openDraft().then(opened => {
    if (!opened && mounted) void reset();
    else if (mounted) void recovery.refresh();
  });
  // `edit=1` (the README's Lab link): the scene opens straight in the editor, not in « Tester ».
  // `atelier=<nom>` (docs/39 § 10.4, voie B): the editor, then that atelier.
  else if (params('edit') === '1' || params('atelier')) void openInEditor().then(async started => {
    if (!started || !mounted) return;
    const edit = host.querySelector<HTMLButtonElement>('[data-edit-mode]')!;
    if (!openedInEditor && edit.getAttribute('aria-pressed') !== 'true') edit.click();
    const asked = params('atelier');
    if (!asked) return;
    const name = Object.hasOwn(OLD_ATELIERS, asked) ? OLD_ATELIERS[asked]! : asked;
    const control = Object.hasOwn(ATELIERS, name) ? ATELIERS[name as keyof typeof ATELIERS] : undefined;
    if (!control) {
      editStatus.textContent = `Atelier « ${name} » inconnu : ${Object.keys(ATELIERS).join(', ')}.`;
      return;
    }
    // The editing tools load on the first click: wait until the editor is open (10 s at most).
    for (let waited = 0; edit.getAttribute('aria-pressed') !== 'true' && waited < 10_000 && mounted; waited += 50) await new Promise(done => setTimeout(done, 50));
    if (mounted && edit.getAttribute('aria-pressed') === 'true') host.querySelector<HTMLButtonElement>(control)?.click();
  });
  else void reset();
  // « Contrôles du test » (docs/203): beside the view while a level is tested, loaded when first asked,
  // open again at the next visit when it was left open.
  const testButton = host.querySelector<HTMLButtonElement>('[data-open-test]')!;
  const testPrefs = new KeptPrefs('agi-r-test-panel');
  let testPanel: ReturnType<typeof mountTestPanel> | undefined;
  const showTest = async (on: boolean) => {
    testButton.setAttribute('aria-pressed', String(on));
    testPrefs.set('open', on);
    if (on && !testPanel) {
      const { mountTestPanel } = await labPart('Contrôles du test', import('./test-panel'));
      if (!mounted) return;
      const shell = host.querySelector<HTMLElement>('[data-studio]')!;
      const settings = host.querySelector<HTMLDialogElement>('[data-settings]')!;
      testPanel ??= mountTestPanel(host.querySelector<HTMLElement>('.studio-center')!, {
        session: () => (active && shell.dataset.mode === 'play' ? session : undefined),
        replay: (room, world) => rebuild(room, false, playedFrom, world),
        debug: setDebug,
        profile,
        why: async () => {
          const { openWhy } = await import('./why-dialog');
          if (mounted && active) openWhy(host.querySelector<HTMLDialogElement>('[data-why-dialog]')!, session.world);
        },
        settings: () => host.querySelector<HTMLButtonElement>('[data-open-settings]')!.click(),
        character: id => void ensureEditing().then(tools => tools.character(id)).catch(tellMissingChunk),
      });
      settings.addEventListener('close', testPanel.readSliders);
    }
    testPanel?.show(testButton.getAttribute('aria-pressed') === 'true');
  };
  testButton.onclick = () => void showTest(testButton.getAttribute('aria-pressed') !== 'true').catch(tellMissingChunk);
  // « Suivre pendant le test » of « Personnages » (docs/238 § 7).
  host.addEventListener('agi-follow-character', event => {
    const { detail } = event as CustomEvent<string>;
    if (editing?.editor.editing) host.querySelector<HTMLButtonElement>('[data-edit-mode]')!.click();
    void showTest(true).then(() => testPanel?.follow(detail)).catch(tellMissingChunk);
  }, { signal: kitLifetime.signal });
  if (testPrefs.flag('open', false)) void showTest(true).catch(tellMissingChunk);
  // A note of the author written without leaving the test (docs/234): J, or « Noter ».
  let testNote: ReturnType<typeof mountTestNote> | undefined;
  const noteButton = host.querySelector<HTMLButtonElement>('[data-note-here]')!;
  const testing = () => (active && host.querySelector<HTMLElement>('[data-studio]')!.dataset.mode === 'play' ? session : undefined);
  /** Where the mouse is on the page: J puts the note on what it points at. A finger leaves nothing there. */
  let pointer: readonly [number, number] | undefined;
  const pointed = (event: PointerEvent) => { pointer = event.pointerType === 'touch' ? undefined : [event.clientX, event.clientY]; };
  window.addEventListener('pointermove', pointed, { passive: true, capture: true });
  const overView = () => {
    const box = stage.querySelector('canvas')?.getBoundingClientRect();
    return pointer && box && pointer[0] >= box.left && pointer[0] < box.right && pointer[1] >= box.top && pointer[1] < box.bottom ? pointer : undefined;
  };
  const noteHere = async (at?: readonly [number, number]) => {
    const { mountTestNote } = await labPart('Notes d’auteur', import('./test-note'));
    if (!mounted) return;
    testNote ??= mountTestNote(stage, {
      session: testing,
      keep: note => {
        const { room } = session.world;
        if ((room.authorNotes?.length ?? 0) >= 200) {
          editStatus.textContent = 'Au plus 200 notes dans un niveau : supprimez dans Construire celles qui sont faites.';
          return;
        }
        const add = (level: Room): Room => ({ ...level, authorNotes: [...level.authorNotes ?? [], note] });
        // The game never reads the notes: the level being played takes this one without starting again.
        const write = () => { room.authorNotes = add(room).authorNotes; };
        if (editing) editing.editor.notedInTest(add, write);
        else write();
        notedRoom = room.id;
        recovery.noted({ ...room });
        editStatus.textContent = 'Note gardée à cet endroit : vous la retrouverez dans Construire.';
      },
    });
    testNote.open(at);
  };
  noteButton.onclick = () => void noteHere().catch(tellMissingChunk);
  const noteKey = (event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || controlKey(event) !== 'j' || !testing()) return;
    if (event.target !== document.body && event.target !== stage.querySelector('canvas')) return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    void noteHere(overView()).catch(tellMissingChunk);
  };
  window.addEventListener('keydown', noteKey);
  stage.addEventListener('diagnostic', () => {
    if (!active) return;
    trace.textContent = session.trace.join('\n');
    const metrics = session.diagnostics;
    if (metrics?.firstPlayableMs !== undefined && loadDetails.closest('dialog')?.open) {
      loadDetails.textContent = `Premier rendu ${Math.round(metrics.firstPlayableMs)} ms`;
    }
  });
  return () => {
    mounted = false;
    host.closest('main')?.classList.remove('is-studio');
    if (toastTimer) clearTimeout(toastTimer);
    kitLifetime.abort();
    roomModel?.model.dispose();
    textures.dispose();
    modelPanel.dispose();
    recovery.dispose();
    stopOutdated();
    playWarmup.dispose();
    resources?.dispose();
    editing?.dispose();
    testPanel?.dispose();
    window.removeEventListener('keydown', noteKey);
    window.removeEventListener('pointermove', pointed, { capture: true });
    testNote?.dispose();
    freeSession();
  };
}
