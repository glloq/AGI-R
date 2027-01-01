import { mountLevelTitle } from './level-title';
import { mountCatalog } from './studio-catalog';
import { mountToolsTab } from './tools-tab';
import { mountStudioTools } from './studio-tools';
import { mountArrangeBar } from './arrange-bar';
import { mountObjectPanel } from './object-panel';
import { mountMeshPanel } from './mesh-panel';
import { mountHandlingPanel } from './handling-panel';
import { mountFloorPlan } from './floor-plan-dialog';
import { floorPlanRoom } from '../content/floor-plan';
import { mountSceneTree } from './scene-tree';
import { inferParents } from '../content/hierarchy';
import { mountLightingPanel, type LightPart } from './lighting-panel';
import type { LevelDialog, LevelTab } from './level-dialog';
import type { AnimationEditor } from './animation-editor';
import type { AutomationEditor } from './automation-editor';
import type { TerminalEditor } from './terminal-editor';
import type { SoundEditor } from './sound-editor';
import type { MeshEditor } from './mesh-editor';
import type { CharacterEditor } from './character-editor';
import { asNewLevel } from '../content/new-level';
import { NEW_SCENE_STYLES } from '../content/new-scene-styles';
import { planPreviewSvg } from './plan-preview';
import { buildTemplate, roomTemplates, type TemplateId } from '../content/room-templates';
import { imagePicker } from './image-picker';
import { describeError } from '../content/validation-messages';
import { mountSandboxEditor } from './sandbox-editor';
import type { Entity, Room } from '../content/room';
import type { LogicOpen } from '../content/level-logic';
import type { CensusRoots } from '../rendering/resource-census';
import type { EditLight } from '../rendering/view';
import { keepPresses } from './kept-press';
import { mountViewAids } from './view-aids';
import { lazyPart } from './lab-outdated';
import { beginLabLoad } from '../loading/lab-loader';
import type { ModelManifest } from '../content/model-manifest';
import type { startSession } from './session';

/** What the Lab gives its editing tools: its session, its rebuild, its title and guide. */
export interface LabEditingHost {
  readonly host: HTMLElement;
  readonly stage: HTMLElement;
  session(): ReturnType<typeof startSession>;
  active(): boolean;
  /** Shows or hides debug layers of the view (merged with those other tools asked for). */
  debug(layers: { colliders?: boolean; zones?: boolean; physics?: boolean }): void;
  /** `start`: the Studio's test from elsewhere than the room's start (`startSession`). */
  rebuild(room: Room, editable: boolean, start?: { readonly x: number; readonly z: number; readonly heading: number }): void;
  readonly editLight: { get(): EditLight; set(mode: EditLight): void };
  /** A model published by the atelier Meshs: listed in the catalogue, loaded for the room. */
  modelPublished?(id: string): Promise<void>;
  /** The manifest of an imported model of the visit, once loaded (its parts and clips). */
  modelManifest?(id: string): ModelManifest | undefined;
  /** A room made here (model, floor plan) keeps its own title and guide when played. */
  authored(room: { id: string }): void;
  /** A level opened from a file or a draft: the guide of the scene shown before is not its own. */
  opened(id: string): void;
  /** Opens the Resource Monitor's modal (docs/51), from the level settings. */
  resources?(): void;
  /**
   * What adding these entities would cost, in one line (Resource Monitor, docs/51 § 13); their
   * objects are built by the view, never drawn. Undefined while the monitor has no report.
   */
  impact?(entities: readonly Entity[], roots: CensusRoots, label: string): string | undefined;
}

/**
 * The Lab's editing tools (docs/20): the 3D editor, inspector, catalogue, scene tree, lighting,
 * floor plan and room models. Their code loads when the editor is first needed, not to play
 * (docs/32 § 9, N2); their markup is in the page from the start (studio-markup.ts).
 */
export function mountLabEditing(lab: LabEditingHost) {
  const { host, stage } = lab;
  const title = host.querySelector('h1')!;
  const guide = host.querySelector<HTMLElement>('[data-guide]')!;
  const toast = host.querySelector<HTMLElement>('[data-toast]')!;
  const editor = mountSandboxEditor(host, stage, host.querySelector<HTMLButtonElement>('[data-edit-mode]')!, {
    session: lab.session,
    rebuild: lab.rebuild,
    beforeSwitch: (room, editable) => beginLabLoad(`${editable ? 'edit' : 'play'}:${room.id}`, `${editable ? 'Vue d’édition de' : 'Essai de'} « ${room.title} »`),
    // From the inspector: « Orchestrer », on a reaction of the selection or a new one.
    reactions: request => void (async () => { await (await automationMode())?.reactions(request); })(),
    openLogic: target => openLogic(target),
    pickPoint: done => tools.pickPoint(done),
    // From the inspector: « Sons », which shares the selection (LIENS-26).
    openSounds: () => void (async () => { (await soundsMode())?.setOn(true); })(),
    // From the inspector: « Meshs », on the model that draws the selection (lot C1).
    openMeshes: entity => void (async () => { await (await meshesMode())?.openEntity(entity); })(),
    // From the assembly panel: the whole assembly as one mechanism asset (lot MA-1).
    openMeshesAssembly: (instance, members) => void (async () => { await (await meshesMode())?.openAssembly(instance, members); })(),
    // The route tool on (key T or a model): the « Outils » tab shows its panel (lots TR-5, OU-1).
    routesOpened: () => {
      host.querySelector<HTMLButtonElement>('[data-left-tab="tools"]')?.click();
      toolsTab.showPanel();
    },
    addItem: value => catalogAdd(value, true),
    pickItem: (value, label) => catalogPick(value, label, true),
    openTool: key => openTool(key),
    // Lot PF-3: the models of « Outils » glide into the view like the catalogue's.
    dragItem: { start: value => { tools.stopPlacing(); dragged = value; fromTile = true; }, end: () => { dragged = undefined; tools.clear(); } },
  });
  const tools = mountStudioTools(stage, editor, lab.session);
  const arrangeBar = mountArrangeBar(stage, host.querySelector<HTMLElement>('[data-open-meshes]')!, editor, lab.session);
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  // Play: only the game view and the header (without « Plan » and « Réglages niveau », which edit
  // the room); edit: catalogue, view and inspector.
  const syncMode = () => {
    shell.dataset.mode = editor.editing ? 'edit' : 'play';
    if (editor.editing) toast.hidden = true;
    else {
      tools.stopPlacing();
      lightingPanel.close();
      levelDialog?.close();
    }
  };
  const modeWatch = new MutationObserver(syncMode);
  modeWatch.observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });
  host.querySelector<HTMLButtonElement>('[data-tool-link]')!.onclick = () => tools.arm('link');
  // How the edit view is lit (tab « Ambiance » of the level settings), kept across rebuilds.
  const editView = {
    get: lab.editLight.get,
    set: (mode: EditLight) => {
      lab.editLight.set(mode);
      if (lab.active() && editor.editing) lab.session().edit.lightingView(mode);
      aids.sync();
    },
  };
  // View aids at the right of the bar over the view (lot C2): ceilings, near walls, one room, camera, light.
  // The collision view (greg, 2026-12-09): one state for the button of the view aids and the one of
  // « Config Mesh »; the debug layer loads on its first showing, nothing is drawn while it is off.
  let collisionsShown = false;
  const collisions = {
    shown: () => collisionsShown,
    apply: (on: boolean) => lab.debug({ colliders: on, zones: on }),
    set(on: boolean) {
      collisionsShown = on;
      collisions.apply(on);
      meshPanel.render();
      aids.sync();
    },
  };
  const aids = mountViewAids(stage, editor, lab.session, {
    get: () => lab.editLight.get(),
    set: mode => {
      lab.editLight.set(mode);
      if (lab.active() && editor.editing) lab.session().edit.lightingView(mode);
    },
  }, collisions);
  // Lot PV-3b (docs/91): with the plan shown, the catalogue aims at the plan, not the paused 3D view.
  tools.aimFrom((x, y) => aids.planRay(x, y), (box, valid) => aids.planGhost(box, valid));
  // Every light of the room, editable at once (floating panel opened from « Ambiance »).
  const lightingPanel = mountLightingPanel(host, editor);
  // « Réglages niveau » (docs/33): one modal with tabs, loaded on its first opening.
  let levelDialog: LevelDialog | undefined;
  const levelLoading = lazyPart('Réglages du niveau', () => import('./level-dialog').then(({ mountLevelDialog }) => mountLevelDialog(host, editor, {
    openPlan: () => openTool('rooms'),
    openLights: () => void lightingPanel.open(),
    test: () => { if (editor.editing) host.querySelector<HTMLButtonElement>('[data-edit-mode]')!.click(); },
    // By its button: the window reads the level again (sheet, what the game leaves out).
    export: () => host.querySelector<HTMLButtonElement>('[data-open-export]')!.click(),
    view: editView,
    ...(lab.resources ? { resources: lab.resources } : {}),
    openRobot: () => editor.selectRobot(),
    openLogic,
    addPiece,
  })));
  let disposed = false;
  const releasePresses = keepPresses(document);
  const stopTitle = mountLevelTitle(title, editor);
  /** `dock`: in the inspector's place, beside the view (from the scene tree, lot CONSTRUIRE-3). */
  async function openLevel(tab?: LevelTab, part?: LightPart, dock = false) {
    if (!editor.editing) await editor.edit();
    const loaded = await levelLoading();
    if (!loaded) return;
    levelDialog = loaded;
    if (disposed) {
      levelDialog.dispose();
      return;
    }
    levelDialog.open(tab, part, dock);
  }
  /** A guided tool of the « Outils » tab, opened by its tile. */
  const openTool = (key: string) => {
    host.querySelector<HTMLButtonElement>('[data-left-tab="tools"]')?.click();
    const tile = host.querySelector<HTMLButtonElement>(`[data-tool-tile="${key}"]`);
    if (tile) host.querySelector<HTMLButtonElement>(`[data-tool-family="${tile.dataset.toolOf}"]`)?.click();
    if (tile?.getAttribute('aria-pressed') !== 'true') tile?.click();
  };
  // Left panel, second tab: the scene as an assembly tree (links made with K or « Lier »).
  const sceneTreePanel = mountSceneTree(host.querySelector<HTMLElement>('[data-scene-tree]')!, editor, () => {
    const room = editor.document;
    if (!room) return;
    const linked = inferParents(room);
    const count = linked.entities.filter((entity, index) => entity.parent !== room.entities[index]!.parent).length;
    if (count && editor.commit(linked)) editor.report(`${count} objet(s) liés à ce qui les porte.`);
    else if (!count) editor.report('Tous les objets en contact sont déjà liés.');
  }, part => void openLevel('ambience', part, true), () => {
    // The robot row: its settings for the level in the inspector (greg 2026-12-11).
    editor.selectRobot();
  }, {
    robotShown: () => editor.robotSelected,
    // The light of the level and of each room, in the inspector (lot LUMIERE-PIECE).
    showLight: target => {
      // The inspector itself shows the light: the level's settings docked in its place step aside.
      levelDialog?.close();
      editor.releaseTool();
      settings.showLight(target);
    },
    lightShown: () => settings.lightShown,
    // « Niveau », the root of the tree (lot C5): settings by tab, the rooms' tool, the routes.
    openTab: tab => void openLevel(tab, undefined, true),
    openPlan: () => {
      editor.releaseTool();
      openTool('rooms');
    },
    selectRoute: id => editor.selectRoute(id),
    chooseNote: id => {
      levelDialog?.close();
      editor.chooseNote(id, true);
    },
    // An arch: nothing to choose in the view, the « Portes » tool changes or removes it (INSPECTEUR-8).
    openOpening: id => {
      openTool('doors');
      editor.openOpening(id);
    },
  });
  host.querySelector<HTMLButtonElement>('[data-open-level]')!.onclick = () => void openLevel();
  let sounds: SoundEditor | undefined;
  const soundsLoading = lazyPart('Atelier Sons', () => import('./sound-editor').then(({ mountSoundEditor }) => mountSoundEditor({ host, editor, openLogic, openObjectives: () => void openLevel('objectives') })));
  // Mode « Animer » (docs/39): dock, library and inspector of the animations, loaded on first use.
  let animation: AnimationEditor | undefined;
  // Each atelier loads on first use; a failed load is forgotten and told (lab-outdated.ts).
  const animationLoading = lazyPart('Atelier Animer', () => import('./animation-editor').then(({ mountAnimationEditor }) => mountAnimationEditor({
    host, editor, session: lab.session,
    ...(lab.modelManifest ? { modelManifest: lab.modelManifest } : {}),
    restart: start => lab.rebuild(lab.session().world.room, false, start),
    editLight: editView,
    // From an animation to its wiring: « Orchestrer », on the block that commands it.
    automate: select => void (async () => {
      const mode = await automationMode();
      if (!mode) return;
      await mode.setOn(true);
      if (select !== undefined) editor.select(select);
    })(),
    openLogic,
  })));
  let asked = 0;
  /**
   * One atelier at a time: closes the others. Each loads on first use, so the author may ask for
   * another one meanwhile: `latest` tells whether this request is still the last one.
   */
  async function leaveAteliers(keep?: 'animation' | 'automation' | 'terminals' | 'meshes' | 'sounds' | 'characters') {
    const request = ++asked;
    if (keep !== 'sounds') sounds?.setOn(false);
    const open = { animation, automation, terminals, meshes, characters };
    for (const [name, atelier] of Object.entries(open)) if (name !== keep && atelier?.on && !(keep === 'characters' && name === 'animation' && animation?.visiting)) await atelier.setOn(false);
    return () => request === asked;
  }
  /** « Animer », loaded; one atelier at a time: asking for this one closes « Orchestrer ». */
  async function animationMode() {
    const latest = await leaveAteliers('animation');
    const loaded = await animationLoading();
    if (!loaded) return undefined;
    animation = loaded;
    if (disposed) {
      animation.dispose();
      return undefined;
    }
    return latest() ? animation : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-animate-mode]')!.onclick = async () => { await (await animationMode())?.toggle(); };
  // Atelier « Orchestrer » (docs/41 § 5): the wiring as a graph, loaded on first use.
  let automation: AutomationEditor | undefined;
  const automationLoading = lazyPart('Atelier Orchestrer', () => import('./automation-editor').then(({ mountAutomationEditor }) => mountAutomationEditor({
    host, editor, session: lab.session,
    // From the wiring to what is written in time: « Animer », on the animation a block commands.
    animate: clip => void (async () => {
      const mode = await animationMode();
      if (!mode) return;
      await mode.setOn(true);
      if (clip !== undefined) mode.open(clip);
    })(),
    // « Logique du niveau » (docs/62): a terminal opens in « ZIA », the objectives in the level's settings.
    terminal: entity => void terminalsMode().then(page => page?.open(entity)),
    // A dialogue node of the graph (DG-1): « ZIA », section « Dialogues », on that dialogue (DG-2 adds `openDialogue`).
    dialogue: id => void terminalsMode().then(page => {
      if (page && 'openDialogue' in page && typeof page.openDialogue === 'function') (page.openDialogue as (id: string) => void)(id);
      else void page?.setOn(true);
    }),
    keywords: () => openLogic({ at: 'keywords' }),
    scriptedSounds: () => void soundsMode().then(page => page?.openScripted()),
    objectives: () => void openLevel('objectives'),
  })));
  /**
   * LIENS-1 (docs/140): one way from any atelier to the line that settles a problem or answers a
   * question — a reaction, a memory, an animation, a dialogue, an object — where it is edited.
   */
  function openLogic(target: LogicOpen) {
    void (async () => {
      if (target.at === 'object') {
        editor.select(target.entity);
        // The view takes its own place back first.
        await leaveAteliers();
        host.querySelector<HTMLButtonElement>('[data-atelier-build]')!.click();
        editor.select(target.entity);
        editor.frame();
        // A character's sheet is long: straight to the lines asked for, once they are drawn.
        for (let tries = 0; target.part && tries < 60; tries++) {
          await new Promise(requestAnimationFrame);
          const lines = host.querySelector(`[data-object-settings] [data-character-${target.part}="${CSS.escape(target.entity)}"]`);
          if (!lines) continue;
          // Folded at first (docs/246): what the author came for is open.
          for (const fold of lines.querySelectorAll<HTMLDetailsElement>('details[data-section-fold], details[data-choice-fold]')) fold.open = true;
          lines.scrollIntoView({ block: 'start' });
          break;
        }
      } else if (target.at === 'character') {
        await (await charactersMode())?.open(target.entity, target.clip);
        if (target.part) host.querySelector<HTMLButtonElement>(`[data-character-behaviour="@${target.part}"]`)?.click();
      } else if (target.at === 'animation') {
        const mode = await animationMode();
        if (!mode) return;
        await mode.setOn(true);
        mode.open(target.clip);
      } else if (target.at === 'dialogue') await (await terminalsMode())?.openDialogue(target.id, target.node);
      else if (target.at === 'keywords') await (await terminalsMode())?.openKeywords(target.who);
      else if (target.at === 'reply') await (await terminalsMode())?.openReply(target.id);
      else if (target.at === 'terminal') await (await terminalsMode())?.open(target.entity);
      else if (target.at === 'objectives') await openLevel('objectives');
      else await (await automationMode())?.showLine(target);
    })();
  }
  async function automationMode() {
    const latest = await leaveAteliers('automation');
    const loaded = await automationLoading();
    if (!loaded) return undefined;
    automation = loaded;
    if (disposed) {
      automation.dispose();
      return undefined;
    }
    return latest() ? automation : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-automate-mode]')!.onclick = async () => { await (await automationMode())?.toggle(); };
  // Page « ZIA » (docs/47 § 12): the programs of the room's consoles, loaded on first use.
  let terminals: TerminalEditor | undefined;
  const terminalsLoading = lazyPart('Atelier ZIA', () => import('./terminal-editor').then(({ mountTerminalEditor }) => mountTerminalEditor({ host, editor, session: lab.session, openLogic,
    openTexts: who => void (async () => { await openLevel('texts'); levelDialog?.openTexts(who); })() })));
  async function terminalsMode() {
    const latest = await leaveAteliers('terminals');
    const loaded = await terminalsLoading();
    if (!loaded) return undefined;
    terminals = loaded;
    if (disposed) {
      terminals.dispose();
      return undefined;
    }
    return latest() ? terminals : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-terminals-mode]')!.onclick = async () => { await (await terminalsMode())?.toggle(); };
  // Atelier « Meshs » (docs/53): the room's assets made, modelled and published, loaded on first use.
  let meshes: MeshEditor | undefined;
  const meshesLoading = lazyPart('Atelier Meshs', () => import('./mesh-editor').then(({ mountMeshEditor }) => mountMeshEditor({
    host, editor, session: lab.session,
    published: async id => { await lab.modelPublished?.(id); catalog.showModels(); },
    place: id => {
      host.querySelector<HTMLButtonElement>('[data-atelier-build]')!.click();
      // The view takes back its place first: the object goes at its centre.
      requestAnimationFrame(() => requestAnimationFrame(() => catalogAdd(`model:${id}`)));
    },
  })));
  async function meshesMode() {
    const latest = await leaveAteliers('meshes');
    const loaded = await meshesLoading();
    if (!loaded) return undefined;
    meshes = loaded;
    if (disposed) {
      meshes.dispose();
      return undefined;
    }
    return latest() ? meshes : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-meshes-mode]')!.onclick = async () => { await (await meshesMode())?.toggle(); };
  // Atelier « Sons » : préécoute et plan, chargés à la demande.
  async function soundsMode() {
    const latest = await leaveAteliers('sounds');
    const loaded = await soundsLoading();
    if (!loaded) return undefined;
    sounds = loaded;
    if (disposed) {
      sounds.dispose();
      return undefined;
    }
    return latest() && editor.editing ? sounds : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-sounds-mode]')!.onclick = async () => { (await soundsMode())?.toggle(); };
  // Atelier « Personnages » (docs/238): the characters of the level, their settings beside the view.
  let characters: CharacterEditor | undefined;
  const animateFrom = (clip?: string) => void (async () => {
    const mode = await animationMode();
    if (!mode) return;
    await mode.setOn(true);
    if (clip !== undefined) mode.open(clip);
    else host.querySelector<HTMLButtonElement>('[data-anim-tab="robot"]')?.click();
  })();
  const charactersLoading = lazyPart('Atelier Personnages', () => import('./character-editor').then(({ mountCharacterEditor }) => mountCharacterEditor({
    host, editor, openLogic, animate: animateFrom,
    // The very editor of « Animer », lent; « Personnages » stays the open atelier.
    animation: async () => {
      const loaded = await animationLoading();
      if (loaded) animation = loaded;
      return disposed ? undefined : loaded;
    },
    // Nothing is put in the room from « Personnages »: « Construire » opens, with the station placed and chosen.
    addStation: () => void leaveAteliers().then(() => {
      host.querySelector<HTMLButtonElement>('[data-atelier-build]')!.click();
      catalogAdd('capsule-station');
    }),
  })));
  async function charactersMode() {
    const latest = await leaveAteliers('characters');
    const loaded = await charactersLoading();
    if (!loaded) return undefined;
    characters = loaded;
    if (disposed) {
      characters.dispose();
      return undefined;
    }
    return latest() ? characters : undefined;
  }
  host.querySelector<HTMLButtonElement>('[data-characters-mode]')!.onclick = async () => { await (await charactersMode())?.toggle(); };
  // « Config Mesh » (ADR 0079), just above « Apparence »: collisions, light, shadows, visibility.
  const meshPanel = mountMeshPanel(host.querySelector<HTMLDetailsElement>('[data-mesh-config]')!, editor, collisions);
  const handlingPanel = mountHandlingPanel(host.querySelector<HTMLDetailsElement>('[data-handling-group]')!, editor);
  // Right panel: settings of the selection adapted to its type, or a summary of the room.
  const settings = mountObjectPanel(host.querySelector<HTMLElement>('[data-object-settings]')!, editor, {
    openPlan: (focus, y) => {
      if (!editor.editing) return;
      // PIECES-24 (greg 2026-12-28): what the plan built is changed in the 3D view, never in a 2D window.
      if (focus.kind === 'duct') {
        openTool('ducts');
        editor.openDuct(focus.id);
      } else {
        openTool(focus.kind === 'stairs' || focus.kind === 'lift' ? 'stairs' : 'rooms');
        editor.showInRooms(focus, y);
      }
    }, planSlot: host.querySelector<HTMLElement>('[data-plan-element-slot]')!, handlingSlot: host.querySelector<HTMLElement>('[data-handling-more]')!, openLevel: tab => void openLevel(tab), arm: kind => tools.arm(kind), reading: host.querySelector<HTMLElement>('[data-reading-slot]')!,
    // The robot's settings (greg 2026-12-11): a recharge station put in the view; its animations in « Animer ».
    addStation: () => catalogAdd('capsule-station'),
    addPiece,
    // « Modifier les points » of a belt drawn by points (TAPIS-3): Outils › Plateformes › Tapis, that belt chosen.
    openBelt: line => {
      if (!editor.editing) return;
      host.querySelector<HTMLButtonElement>('[data-left-tab="tools"]')?.click();
      toolsTab.showPanel();
      editor.openBelt(line);
    },
    editLight: editView,
    openLights: () => void lightingPanel.open(),
    openLogic,
    animate: animateFrom,
  });
  const stopLight = settings.onLight(() => sceneTreePanel.render());
  // Catalogue: drag into the view (surface-aware preview), or a click then a click; Entrée drops at the view centre.
  function catalogAdd(value: string, tile = false) {
    if (!editor.editing) {
      editor.report('Passez en « Éditer » pour ajouter des éléments.');
      return;
    }
    tools.add(value, ...tools.centre(value), tile);
  }
  /** A tile clicked with the pointer (POSE-1, docs/250): its object follows it, a click in the view places it. */
  function catalogPick(value: string, label: string, tile = false) {
    if (!editor.editing) return catalogAdd(value, tile);
    hoverImpact(undefined);
    tools.pick(value, label, tile);
  }
  /** A piece the review asks for: the end of the level goes to its last room, anything else to the centre of the view. */
  function addPiece(value: string) {
    if (value !== 'exit' || !editor.editing || !tools.addEnd()) catalogAdd(value);
  }
  let dragged: string | undefined;
  /** The dragged element comes from a tile of « Outils », whose name it takes. */
  let fromTile = false;
  // « Outils » (lot OU-1): the route tool's panel, its rail and the equipment families.
  const toolsTab = mountToolsTab(host.querySelector<HTMLElement>('[data-left-tools]')!, () => editor.routePanel, tool => editor.aboutTool(tool));
  const catalog = mountCatalog(host, {
    dragStart: value => { tools.stopPlacing(); dragged = value; fromTile = false; },
    dragEnd: () => { dragged = undefined; tools.clear(); },
    add: value => catalogAdd(value),
    pick: (value, label) => catalogPick(value, label),
    openTool,
    ...(lab.impact ? { hover: (value: string | undefined, label?: string, anchor?: HTMLElement) => hoverImpact(value, label, anchor) } : {}),
  });
  // On a catalogue entry (pointer or keyboard), what adding it at the view centre would cost: a
  // floating line beside the tile (it moves nothing, so the pointer stays on the tile), computed
  // once the pointer rests (150 ms), never per frame.
  const impactLine = host.querySelector<HTMLElement>('[data-catalog-impact]');
  let impactTimer: ReturnType<typeof setTimeout> | undefined;
  function hoverImpact(value: string | undefined, label?: string, anchor?: HTMLElement) {
    if (impactTimer !== undefined) clearTimeout(impactTimer);
    impactTimer = undefined;
    if (!impactLine) return;
    if (!value || !editor.editing || !lab.impact) {
      impactLine.hidden = true;
      return;
    }
    impactTimer = setTimeout(() => {
      impactTimer = undefined;
      const entities = tools.candidate(value, ...tools.centre(value));
      const text = entities?.length && lab.active() ? lab.impact?.(entities, lab.session().edit.censusOf(entities), label ?? value) : undefined;
      impactLine.textContent = text ?? '';
      impactLine.hidden = !text;
      if (text && anchor) {
        const tile = anchor.getBoundingClientRect();
        impactLine.style.left = `${Math.round(tile.right + 8)}px`;
        impactLine.style.top = `${Math.round(Math.min(tile.top, window.innerHeight - impactLine.offsetHeight - 8))}px`;
      }
    }, 150);
  }
  const drag = new AbortController();
  stage.addEventListener('dragover', event => {
    if (!dragged || !editor.editing) return;
    if (tools.preview(dragged, event.clientX, event.clientY)) event.preventDefault();
  }, { signal: drag.signal });
  stage.addEventListener('dragleave', () => tools.clear(), { signal: drag.signal });
  stage.addEventListener('drop', event => {
    if (!dragged || !editor.editing) return;
    event.preventDefault();
    tools.drop(dragged, event.clientX, event.clientY, fromTile);
    dragged = undefined;
  }, { signal: drag.signal });

  /** Opens a room in the editor (a file, a draft from the 2D plan, a model, a floor plan). */
  async function edit(room: Room) {
    title.textContent = room.title;
    lab.opened(room.id);
    await editor.edit(room);
    syncMode();
  }

  // New room from a model: built, validated, then opened in edit mode.
  const newRoom = host.querySelector<HTMLFormElement>('[data-new-room-form]')!;
  // Room models are chosen by picture: a 3D thumbnail of each model, rendered when the form opens.
  const templatePicker = imagePicker(newRoom.querySelector<HTMLSelectElement>('select[name="template"]')!, () => undefined, undefined, true);
  templatePicker.refresh();
  const newRoomDialog = host.querySelector<HTMLDialogElement>('[data-new-room]')!;
  let templatePictures = false;
  const openNew = host.querySelector<HTMLButtonElement>('[data-open-new]')!;
  const renderTemplates = () => {
    if (templatePictures) return;
    templatePictures = true;
    void import('../rendering/thumbnails').then(({ renderThumbnails }) => renderThumbnails(
      Object.keys(roomTemplates).map(id => `template:${id}`), (value, url) => templatePicker.setPicture(value.slice(9), url), new AbortController().signal));
  };
  openNew.addEventListener('click', renderTemplates, { signal: drag.signal });
  /** A level that begins now (MAINS-7): a hand that holds something works no control. */
  const newHands = (room: Room): Room => ({ ...room, settings: { ...room.settings, hands: { busy: true } } });
  newRoom.onsubmit = async event => {
    event.preventDefault();
    const values = new FormData(newRoom);
    try {
      const room = asNewLevel(buildTemplate(String(values.get('template')) as TemplateId, {
        width: Number(values.get('width')), depth: Number(values.get('depth')), height: Number(values.get('height')),
      }));
      newRoomDialog.close();
      guide.textContent = 'Nouveau niveau : cliquez un élément du catalogue puis sa place dans la vue (ou glissez-le), réglez-le dans l’inspecteur, puis « Tester ».';
      lab.authored({ id: room.id });
      await edit(newHands(room));
    } catch (error) {
      host.querySelector('[data-edit-status]')!.textContent = describeError(error);
    }
  };

  // « Plan d’étage… » : rooms, walls and doors on a 2D plan; a new room, or the structure of the
  // room being edited rebuilt (its content stays).
  function openRoomsTool() {
    if (!editor.editing) return;
    host.querySelector<HTMLButtonElement>('[data-left-tab="tools"]')?.click();
    host.querySelector<HTMLButtonElement>('[data-left-tools] [data-tool-family="architecture"]')?.click();
    host.querySelector<HTMLButtonElement>('[data-left-tools] [data-tool-tile="rooms"]')?.click();
  }
  const floorPlan = mountFloorPlan(host, {
    current: () => (editor.editing ? editor.document : undefined),
    build: floorPlanRoom,
    create: async made => {
      const room = asNewLevel(made);
      guide.textContent = 'Plan d’étage : cliquez un élément du catalogue puis sa place dans la vue (ou glissez-le) (lumières comprises), réglez-le dans l’inspecteur, puis « Tester ».';
      lab.authored({ id: room.id });
      await edit(newHands(room));
    },
    // The ambient light of the level, as the tree's « Lumière du niveau » opens it (réponse 178).
    openAmbience: () => { if (editor.editing) void openLevel('ambience', 'ambient'); },
    // « Éditer en 3D » on a duct's card (lot CD-2, réponse 387): Outils › Conduits, the duct chosen.
    editDuct3d: id => {
      if (!editor.editing) return;
      host.querySelector<HTMLButtonElement>('[data-left-tab="tools"]')?.click();
      toolsTab.showPanel();
      editor.openDuct(id);
    },
    // Note 20: the plan of a level is changed in the 3D view, in Outils › Architecture › Pièces.
    openRoomsTool,
  });
  // « Nouveau niveau » compacte (lot CONSTRUIRE-2, notes 77-78) : un style de départ en un clic,
  // son plan dessiné dessous ; « Créer ce niveau » le construit, « Créer et modifier les pièces » ouvre
  // en plus l'outil Pièces dans la vue 3D.
  const styles = host.querySelector<HTMLElement>('[data-new-styles]')!;
  const preview = host.querySelector<HTMLElement>('[data-new-preview]')!;
  const summary = host.querySelector<HTMLElement>('[data-new-summary]')!;
  let style = NEW_SCENE_STYLES[0]!;
  let stylePlan = style.make();
  const showStyle = () => {
    stylePlan = style.make();
    preview.innerHTML = planPreviewSvg(stylePlan);
    summary.textContent = style.summary;
    for (const button of styles.querySelectorAll<HTMLButtonElement>('[data-new-style]')) button.setAttribute('aria-pressed', String(button.dataset.newStyle === style.id));
    newRoomDialog.dataset.newStyle = style.id;
  };
  styles.replaceChildren(...NEW_SCENE_STYLES.map(item => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.newStyle = item.id;
    button.textContent = item.label;
    button.title = item.summary;
    button.onclick = () => { style = item; showStyle(); };
    return button;
  }));
  showStyle();
  /** Builds the chosen style and opens it in the editor; false when it is refused. */
  const createStyle = async () => {
    try {
      const room = asNewLevel(floorPlanRoom(stylePlan, `salle-${style.id}`, style.label));
      newRoomDialog.close();
      guide.textContent = 'Nouveau niveau : cliquez un élément du catalogue puis sa place dans la vue (ou glissez-le), réglez-le dans l’inspecteur, puis « Tester ».';
      lab.authored({ id: room.id });
      await edit(room);
      return true;
    } catch (error) {
      summary.textContent = describeError(error);
      return false;
    }
  };
  host.querySelector<HTMLButtonElement>('[data-new-create]')!.onclick = () => void createStyle();
  host.querySelector<HTMLButtonElement>('[data-new-rooms]')!.onclick = async () => { if (await createStyle()) openRoomsTool(); };
  host.querySelector<HTMLButtonElement>('[data-new-room-close]')!.onclick = () => newRoomDialog.close();
  // Header « Plan » : shows the plan of the room being edited (changed in the 3D view).
  host.querySelector<HTMLButtonElement>('[data-open-plan]')!.onclick = () => floorPlan.open();

  /**
   * From the Resource Monitor (docs/51 § 9): the element in the editor, selected in the view and
   * the scene tree, framed, its inspector shown; a terminal opens its page. Nothing is changed.
   */
  async function reveal(id: string) {
    if (!editor.editing) await editor.edit();
    const entity = editor.document?.entities.find(item => item.id === id);
    if (!entity) return false;
    if (entity.mechanism?.type === 'terminal') {
      await (await terminalsMode())?.open(id);
      return true;
    }
    await leaveAteliers();
    editor.select(id);
    editor.frame();
    host.querySelector<HTMLButtonElement>('[data-left-tab="tree"]')?.click();
    for (const side of ['left', 'right'] as const) {
      if (shell.hasAttribute(`data-hide-${side}`)) host.querySelector<HTMLButtonElement>(`[data-toggle-panel="${side}"]`)?.click();
    }
    return true;
  }

  return {
    editor,
    edit,
    syncMode,
    reveal,
    /** A character opened in « Personnages ». */
    async character(id: string) {
      if (!editor.editing) await editor.edit();
      openLogic({ at: 'character', entity: id });
    },
    /** The level's settings on what is still to check. */
    openChecks: () => openLevel('checks'),
    /** The catalogue lists the imported models again (« Mes modèles »). */
    refreshCatalog: () => catalog.refresh(),
    dispose() {
      if (impactTimer !== undefined) clearTimeout(impactTimer);
      modeWatch.disconnect();
      drag.abort();
      arrangeBar.dispose();
      tools.dispose();
      disposed = true;
      releasePresses();
      stopTitle();
      lightingPanel.dispose();
      levelDialog?.dispose();
      animation?.dispose();
      automation?.dispose();
      terminals?.dispose();
      meshes?.dispose();
      characters?.dispose();
      sounds?.dispose();
      stopLight();
      settings.dispose();
      meshPanel.dispose();
      handlingPanel.dispose();
      sceneTreePanel.dispose();
      catalog.dispose();
      editor.dispose();
    },
  };
}

export type LabEditing = ReturnType<typeof mountLabEditing>;
