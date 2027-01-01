import { ambienceTrigger, ambienceZone } from './ambience-trigger';
import { audibleZone, type AudibleZone } from './audible-zone';
import { announcementAddress } from './announcement-address';
import type { ActionSound } from '../../audio/action-sounds';
import { soundGainAt } from '../../audio/reach';
import { DEFAULT_SOUND_TRANSMISSION, soundBarriers, soundPath, spatialSoundGain } from '../../audio/occlusion';
import { soundBudgetLine } from './budget-line';
import { planCorner, storeyChip } from './plan-corner';
import { contactPanel, contactSlots } from './contact-panel';
import { pickOnPlan, planObjects } from './plan-objects';
import { reachLayer, type ReachItem } from './reach-layer';
import { soundBudget } from './sound-budget';
import { isZPet } from '../../content/z-pet';
import { Z_PET_SOUNDS } from '../../content/sound-cues';
import { ambienceReaction, ambienceRoute, cuesOf, isSoundSource, soundKindOf, soundKinds, soundTuned, originName, ownSoundName, usageOf, type SoundKind, SOUND_NAMES as labels } from './source-kind';
import type { LogicOpen } from '../../content/level-logic';
import { scriptedOpen, scriptedSounds, withScriptedCue } from './scripted-sounds';
import { animationCues, type AnimationCue } from '../../content/animation/cues';
import { loopKindOf, playsLoop } from '../../content/sound-loops';
import { roomOwners, sourceGroups } from './source-tree';
import { floorUnder, groundReach, storeyReach } from './storey-reach';
import { synthControls } from './synth-controls';
import { zzfxDesigner } from './zzfx-designer';
import { openMachineSounds } from './machine-sounds';
import { openTimeline } from './timeline-composer';
import { kib, optimizeSounds, soundReport } from './sound-diagnostic';
import { componentKind } from '../../content/sound-bank';
import { openSoundImport, soundFileInput } from './audio-import/import-dialog';
import { LICENSE_LABELS } from './audio-import/sources';
import { base64Bytes } from '../../content/sound-files';
import { tuneComposer } from './tune-composer';
import { musicBrowser, type Tune } from './music-browser';
import { progressOf, sameSteps, withTrackSwitch } from './music-layers';
import { musicPanel } from './music-panel';
import { RONDE_DE_NUIT } from '../../content/ronde-de-nuit';
import { audioProfileOf } from '../../content/audio-profiles';
import { designProfileOf } from '../../content/resources/budgets';
import { musicSeconds, type Music } from '../../content/music';
import { SOUND_LOOPS } from '../../content/sound-loops';
import { SOUND_LOOP_LABELS } from './tune-presets';
import { MAX_SOUND_REACH, MAX_SOUND_VARY, MIN_SOUND_REACH } from '../../content/sound-cues';
import { CUES, isVariant, resolveCue, type Cue, type CueAssignment, type SoundKey, type VariantId } from '../../audio/cues';
import { SoundPlayer, type CueSettings } from '../../audio/sound-player';
import { announcementSeconds } from '../../runtime/announcements';
import { isPlanDoorLeaf, planBounds, singleRoomPlan } from '../../content/floor-plan';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan } from '../../content/floor-plan-storeys';
import { createPiece } from '../../content/pieces';
import type { Entity, FloorPlan, Room } from '../../content/room';
import { routesOf } from '../../content/route-schema';
import { button, el, field, tabStep } from '../dom';
import { roomBounds } from '../editor-camera-bar';
import { KeptPrefs, SOUND_PREFS_KEY } from '../kept-prefs';
import { robotSoundsPane } from './material-sounds-pane';
import { slotPanel } from './slot-panel';
import { freshLabel } from '../../content/fresh-label';
import { loadBank, soundBrowser } from './sound-browser';
import { slotFamily, slotOrigin, slotSound, slotTakesCues, slotValue, withSlot, type SoundSlot } from './sound-slots';
import type { AvailableSound } from './catalogue/available';
import { planLayers } from '../plan/plan-layers';
import { drawGroundNoise, FAMILY_COLOURS, groundFamilies, groundObjects } from './ground-noise';
import { SCRAPE_FULL_SPEED } from '../../audio/scrape';
import { bumpSettings, knockSettings } from '../../audio/impacts';
import { entityFamily, floorFamily, SOUND_FAMILY_LABELS, type SoundFamily } from '../../content/material-sounds';
import { soundEnabled } from '../layout';
import { drawPlan, type PlanObject } from '../plan/render';
import { icon, type IconName } from '../icons';
import { fitView, panBy, toGround, toScreen, zoomAt, type PlanView } from '../plan/view';
import './sound-editor.css';

/** One notch of the wheel. */
const ZOOM_STEP = 1.15;
/** How far the pointer may slip during a press that chooses (px). */
const CLICK_SLACK = 5;

interface SoundEditorHost {
  /** The line of another atelier that plays or starts a sound (docs/140, LIENS-10). */
  openLogic?(target: LogicOpen): void;
  /** The objectives a music may follow, in the settings of the level (NOUVEL-AUTEUR). */
  openObjectives?(): void;
  readonly host: HTMLElement;
  readonly editor: {
    readonly document: Room | undefined;
    readonly selection: Entity | undefined;
    readonly editing: boolean;
    select(id: string): void;
    commit(room: Room, id?: string): boolean;
    onChange(listener: () => void): () => void;
  };
}

/** The place of a ready tune heard in the library: no speaker of the level. */
const LIBRARY_MUSIC = 'bibliotheque';

/** The library: every sound ready to use, whatever the types shown on the plan. */
const librarySections = [
  { label: 'Objets', glyph: 'mesh', cues: ['door-open', 'door-close', 'lift', 'detect', 'lamp', 'unlock'] },
  { label: 'Robot', glyph: 'robot', cues: ['click', 'thud', 'insert', 'hop', 'shutter', 'laser'] },
  { label: 'Annonces', glyph: 'terminal', cues: ['success', 'error', 'chime'] },
] as const satisfies readonly { label: string; glyph: IconName; cues: readonly Cue[] }[];

function glyphButton(label: string, glyph: IconName, action: () => void) {
  const control = button(label, action);
  control.insertAdjacentHTML('afterbegin', icon(glyph));
  control.classList.add('sound-icon-button');
  return control;
}

/** A button of the bar above the plan: its icon alone, its name kept for screen readers and as a tooltip. */
function barButton(label: string, glyph: IconName, action: () => void, title = label) {
  const control = el('button', { type: 'button', title, className: 'sound-bar-button' }, el('span', {}, label));
  control.insertAdjacentHTML('afterbegin', icon(glyph));
  control.onclick = action;
  return control;
}

const searchKey = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

const actionLabels: Record<ActionSound, string> = {
  'grip-ok': 'Prise ou dépose',
  'grip-error': 'Pince bloquée ou vide',
  jump: 'Saut réussi',
  photo: 'Photo prise',
  laser: 'Tir laser',
  push: 'Objet poussé d’un coup (E)',
  pickup: 'Objet ramassé',
  'console-error': 'Commande de console refusée',
  'console-disk': 'Disquette insérée ou éjectée',
  'console-ok': 'Commande de console acceptée',
  'control-error': 'Réglage refusé',
  'answer-error': 'Réponse incorrecte',
  'zia-message': 'Nouveau message de ZIA',
  'zia-network': 'Réseau de ZIA retrouvé',
  bump: 'Choc du robot contre un obstacle',
  landing: 'Atterrissage dur du robot',
  'capsule-open': 'Ouverture de la capsule de départ',
  'robot-unfold': 'R-01 se déplie au départ',
  'robot-ready': 'R-01 prêt (fin du démarrage)',
};

function assignmentField(room: Room, label: string, original: Cue, current: CueAssignment | undefined, change: (value: CueAssignment | undefined) => void, origin = labels[original]) {
  const select = el('select', { ariaLabel: label },
    el('option', { value: '' }, `Son d’origine · ${origin}`),
    el('option', { value: 'silent' }, 'Aucun son'),
    ...CUES.filter(cue => cue !== original).map(cue => el('option', { value: cue }, labels[cue])),
    ...Object.entries(room.settings?.soundLibrary ?? {}).flatMap(([value, variant]) => variant ? [el('option', { value }, variant.label)] : []));
  select.value = current === original ? '' : current ?? '';
  select.onchange = () => change(select.value ? select.value as CueAssignment : undefined);
  return field(label, select);
}

function floorOf(room: Room, entity: Entity) {
  const plan = room.floorPlan;
  if (!plan) return 0;
  for (let index = storeyCount(plan) - 1; index > 0; index--) {
    if (entity.position[1] >= storeyElevation(plan, index)) return index;
  }
  return 0;
}

export function mountSoundEditor({ host, editor, openLogic, openObjectives }: SoundEditorHost) {
  const dock = host.querySelector<HTMLElement>('[data-sound-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-sounds-mode]')!;
  // The Lab's own side panels hold the atelier's sides (lot SO-U1): their splitters, their edge
  // buttons and their kept widths serve as they are.
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const prefs = new KeptPrefs(SOUND_PREFS_KEY);
  const player = new SoundPlayer(() => soundEnabled());
  // The line « Sons » takes the place of the level's resource line while the atelier is open (lot SO-U5).
  const budgetLine = soundBudgetLine();
  host.querySelector('[data-resource-bar]')?.after(budgetLine.element);
  let budgetRoom: Room | undefined;
  const kindBar = el('div', { className: 'sound-workflows', role: 'group', ariaLabel: 'Types de points sonores affichés' });
  const coverage = el('dialog', { className: 'studio-modal sound-coverage', ariaLabel: 'Sources audibles au point d’écoute' });
  const recipe = el('dialog', { className: 'studio-modal sound-recipe', ariaLabel: 'Édition du son' });
  const placement = el('p', { className: 'sound-placement', role: 'status', hidden: true });
  /** The types of points shown on the plan and in the tree: all of them at each visit. */
  const shown = new Set<SoundKind>(soundKinds.map(kind => kind.id));
  /** Only the sources whose sound the author changed. */
  let tunedOnly = false;
  let kinds = new Map<string, SoundKind>();
  /** The speaker being put on the plan. */
  let placingKind: Exclude<SoundKind, 'interaction'> = 'zia';
  /** The point being put is a sound point (SO-U6): an invisible source with a background noise. */
  let placingNoise = false;
  /** The point being put is a speaker that plays this music. */
  let placingMusic: Music | undefined;
  /** The music being tried (MUSIQUE-1): the speaker it is of, and since when. */
  /** The player's progress the music of a speaker is heard at (MUSIQUE-5); absent: every track. */
  let musicStage: { readonly id: string; readonly at: number } | undefined;
  let musicTried: { readonly id: string; readonly since: number; /** Heard from the list of ready tunes, not chosen: its id. */ readonly tune?: string } | undefined;
  /** The last tune asked in the list: a slower answer to an earlier click does nothing. */
  let tuneAsked = 0;
  /** The node « Robot » of the tree is open: the inspector shows the sounds of its actions. */
  let robot = false;
  /** With `robot`: the node open is « Sons programmés » (animations, reactions, gestures), not the robot's. */
  let scripted = false;
  /** The place whose sound is being chosen in the inspector (SONS-8): one of R-01's, or an event of the source. */
  let slot: SoundSlot | undefined;
  const folded = new Set<string>();
  let owners: ReturnType<typeof roomOwners>;
  let placing = false;
  let moving: string | undefined;
  let measuring = false;
  let draftReach = 5;
  let placingListener = false;
  let listener: { roomId: string; storey: number; position: Room['spawn'] } | undefined;
  let allZones = false;
  const sources = el('div', { className: 'sound-list sound-source-list' });
  const eventActions = el('div', { className: 'sound-list sound-usages' });
  const inspector = el('div', { className: 'sound-list sound-source-fields' });
  const sourceTools = el('details', { className: 'sound-source-tools', hidden: true }, el('summary', {}, 'Outils de la source'));
  const map = el('div', { className: 'sound-map', tabIndex: 0, role: 'group', ariaLabel: 'Carte des sources sonores' });
  const canvas = el('canvas', { ariaHidden: 'true' });
  const speakerPreview = el('span', { className: 'sound-listener-pin sound-speaker-preview', ariaHidden: 'true', hidden: true });
  speakerPreview.innerHTML = icon('sound');
  let speakerPoint: [number, number] | undefined;
  const speakerZone = el('div', { className: 'sound-zone sound-zone-draft', ariaHidden: 'true', hidden: true });
  const speakerReadout = el('output', { className: 'sound-reach-readout', hidden: true, ariaLive: 'off' });
  const reachPreview = el('div', { className: 'sound-zone sound-zone-draft', ariaHidden: 'true', hidden: true });
  const reachReadout = el('output', { className: 'sound-reach-readout', hidden: true });
  const triggerArea = el('div', { className: 'sound-trigger-area', ariaHidden: 'true', hidden: true });
  // What is chosen on the plan, and what lies under the pointer (docs/237).
  const pickedArea = el('div', { className: 'sound-picked-area', ariaHidden: 'true', hidden: true });
  const PLAN_HELP = 'Clic : choisir · Glisser ou clic droit : déplacer · Molette : zoom';
  const under = el('output', { className: 'sound-plan-under', ariaLive: 'off' }, PLAN_HELP);
  // Where each source is heard (lot SO-U9): zones drawn from the game's own rule, not circles.
  const reach = reachLayer();
  const zones = el('div', { className: 'sound-zones', ariaHidden: 'true' });
  zones.append(reach.element);
  let draftKey = '';
  const listenerPin = el('span', { className: 'sound-listener-pin', title: 'Point d’écoute', ariaHidden: 'true', hidden: true });
  listenerPin.innerHTML = icon('robot');
  const listenerInfo = el('p', { className: 'sound-source-type', hidden: true, role: 'status' });
  const pins = el('div', { className: 'sound-pins' });
  // Where a source of another storey stands, when its sound comes through the floor of the one shown.
  const origins = el('div', { className: 'sound-origins' });
  let originControls: { entity: Entity; control: HTMLButtonElement }[] = [];
  // Storey and zoom over the plan, bottom right: the plan keeps the height of a title row.
  const corner = planCorner({
    storey: index => {
      if (index === storey) return;
      if (measuring) setPlacement(false);
      storey = index;
      view = undefined;
      draw();
    },
    zoom: factor => zoom(factor),
    fit: () => { view = undefined; draw(); },
  });
  let storeyTotal = 1;
  let shownStorey = -1;
  const level = el('input', { type: 'range', min: '0', max: '100', value: '100', ariaLabel: 'Volume de préécoute' });
  const status = el('output', { role: 'status' });
  const volumeValue = el('span', { className: 'sound-volume-value', textContent: '100 %', ariaHidden: 'true' });
  level.oninput = () => { volumeValue.textContent = `${level.value} %`; };
  const stop = button('Arrêter', () => { tuneAsked++; player.stop(); if (musicTried) { musicTried = undefined; draw(); } status.textContent = ''; stop.disabled = true; });
  stop.disabled = true;
  const search = el('input', { type: 'search', placeholder: 'Rechercher une source', ariaLabel: 'Rechercher une source' });
  const clearFilters = button('Effacer les filtres', () => {
    search.value = '';
    draw();
    search.focus();
  });
  const resultCount = el('p', { className: 'sound-result-count' });
  const sourceName = el('h2', { className: 'sound-selection' });
  const sourceType = el('p', { className: 'sound-source-type', hidden: true });
  let copiedSettings: {
    label: string;
    cues: readonly Cue[];
    gain: Entity['soundGain'];
    reach: Entity['soundReach'];
    transmission: Entity['soundTransmission'];
    sounds: Entity['soundCues'];
  } | undefined;
  const settingsStatus = el('p', { className: 'sound-source-type', role: 'status' });
  const copySettings = glyphButton('Copier les réglages', 'copy', () => {
    const source = editor.selection;
    if (!source) return;
    copiedSettings = {
      label: source.label ?? source.id,
      cues: cuesOf(source),
      gain: source.soundGain,
      reach: source.soundReach,
      transmission: source.soundTransmission,
      sounds: { ...source.soundCues },
    };
    pasteSettings.disabled = false;
    pasteSettings.title = `Depuis ${copiedSettings.label}`;
    settingsStatus.textContent = `Réglages copiés depuis « ${copiedSettings.label} ».`;
  });
  const pasteSettings = glyphButton('Coller les réglages', 'paste', () => {
    const room = editor.document;
    const target = room?.entities.find(entity => entity.id === editor.selection?.id);
    const copied = copiedSettings;
    if (!room || !target || !copied) return;
    const soundCues = { ...target.soundCues };
    for (const cue of cuesOf(target)) {
      if (!copied.cues.includes(cue)) continue;
      const replacement = copied.sounds?.[cue];
      if (replacement === undefined) delete soundCues[cue];
      else if (replacement === 'silent' || !isVariant(replacement) || room.settings?.soundLibrary?.[replacement]) soundCues[cue] = replacement;
    }
    const updated: Entity = { ...target, soundGain: copied.gain, soundReach: copied.reach, soundTransmission: copied.transmission,
      soundCues: Object.keys(soundCues).length ? soundCues : undefined };
    const entities = room.entities.map(entity => entity.id === updated.id ? updated : entity);
    settingsStatus.textContent = editor.commit({ ...room, entities }, updated.id)
      ? `Réglages appliqués à « ${updated.label ?? updated.id} ».`
      : 'Impossible d’appliquer les réglages. Consultez le message du niveau.';
  });
  pasteSettings.disabled = true;
  const settingsActions = el('div', { className: 'sound-settings-actions', hidden: true }, copySettings, pasteSettings, settingsStatus);
  const locate = button('Centrer sur le plan', () => {
    const source = editor.selection;
    const room = editor.document;
    if (!room || !source) return;
    if (!sources.querySelector('button[aria-pressed="true"]')) search.value = '';
    const nextStorey = floorOf(room, source);
    if (storey !== nextStorey) view = undefined;
    storey = nextStorey;
    draw();
    if (view) {
      view = { ...view, x: source.position[0], z: source.position[2] };
      draw(true);
    }
    map.focus({ preventScroll: true });
  });
  locate.hidden = true;
  const inspectCoverage = glyphButton('Sources audibles', 'sound', () => {
    const room = editor.document;
    if (!room || !listener) return;
    const audible = room.entities.flatMap(entity => {
      const cues = cuesOf(entity);
      if (!cues.length) return [];
      const spatialGain = gainFromListener(entity);
      const hasTune = entity.mechanism?.type === 'speaker' && entity.mechanism.tones.length > 0;
      const gain = Math.max(hasTune ? spatialGain : 0, ...cues.map(cue => {
        const effective = resolveCue(cue, entity.soundCues?.[cue]);
        return effective ? spatialGain * (recipeOf(effective)?.gain ?? 1) : 0;
      }));
      return gain > 0 ? [{ entity, gain }] : [];
    }).sort((a, b) => b.gain - a.gain || (a.entity.label ?? a.entity.id).localeCompare(b.entity.label ?? b.entity.id, 'fr'));
    const list = el('div', { className: 'sound-coverage-list' });
    for (const { entity, gain } of audible) {
      const kind = kindOf(entity);
      const row = glyphButton(entity.label ?? entity.id, soundKinds.find(part => part.id === kind)!.glyph, () => {
        coverage.close();
        setPlacement(false);
        reveal(kind);
        robot = false;
        search.value = '';
        storey = floorOf(room, entity);
        if (view) view = { ...view, x: entity.position[0], z: entity.position[2] };
        editor.select(entity.id);
        draw();
        map.focus({ preventScroll: true });
      });
      row.dataset.kind = kind;
      const percent = gain < 0.01 ? '< 1 %' : `${Math.round(gain * 100)} %`;
      row.append(el('small', {}, `${storeyLabel(room.floorPlan ?? {}, floorOf(room, entity))} · ${percent}`));
      list.append(row);
    }
    const close = button('Fermer', () => coverage.close());
    close.dataset.close = '';
    coverage.replaceChildren(
      el('header', {}, el('h2', {}, 'Sources audibles'), close),
      el('p', {}, `${storeyLabel(room.floorPlan ?? {}, listener.storey)} · Volume relatif maximal par source si elle se déclenche.`),
      audible.length ? list : el('p', {}, 'Aucune source audible à ce point.'),
    );
    coverage.showModal();
  });
  inspectCoverage.hidden = true;
  /** The size of the plan on screen: read from the layout once, then kept until the plan is resized. */
  let mapSize: { width: number; height: number } | undefined;
  const size = () => mapSize ??= { width: map.clientWidth, height: map.clientHeight };
  let view: PlanView | undefined;
  const geometryByStorey = new Map<number, FloorPlan>();
  const objectsByStorey = new Map<number, { room: Room; list: PlanObject[] }>();
  let filterKey = '';
  let entries: Entity[] = [];
  let shownTree = '';
  let shownPins = '';
  let drawnEntries: Entity[] | undefined;
  let pinStorey = -1;
  let markerControls: { entity: Entity; pin: HTMLButtonElement }[] = [];
  let ringAll = false;
  let ringSelection: Entity | undefined;
  let ringStorey = -1;
  let ringRoom: Room | undefined;
  let ringDoors = false;
  /**
   * Zones already worked out, by what shapes them (source, floor, place, reach, what walls let
   * through, doors): an edit that changes none of it (a volume, a sound, a name) reuses them.
   * Emptied when a wall, a door or a slab changes (`barrierKey`).
   */
  const zoneCache = new Map<string, AudibleZone | undefined>();
  let zonePasses = 0;
  let planPaints = 0;
  let barrierKey = '';
  let planKey = '';
  let libraryKey = '';
  let shownReach: ReachItem[] = [];
  let shownOrigins = '';
  let shownHeard = '';
  let paintedView: PlanView | undefined;
  let paintedPlan: FloorPlan | undefined;
  let paintedObjects: PlanObject[] | undefined;
  /** The routes of the level as last drawn: a change of anything else gives them again, equal. */
  let routesRoom: Room | undefined, routesKey = '', paintedRoutes = '';
  let painted = '';
  let storey = 0;
  let previous: Room | undefined;
  /** What the last full pass showed: the editor's notice of that same state draws nothing again. */
  let drawnRoom: Room | undefined;
  let drawnSelection: Entity | undefined;
  let acousticSelection: string | undefined;
  let barriers: Entity[] = [];
  /** The zones and the listening point count the doors as open (a preview, not a setting of the level). */
  let doorsOpen = false;
  const pathInfo = el('p', { className: 'sound-source-type', hidden: true });
  const listenerTools = el('div', { className: 'sound-listener-tools', hidden: true },
    el('h3', {}, 'Au point d’écoute'), listenerInfo, pathInfo, inspectCoverage);
  const isPreviewDoorOpen = () => doorsOpen;
  let on = false;
  let listedSelection: string | undefined;
  /** The plan held: `click` until the pointer leaves its place, what a short press chooses. */
  let drag: { pointer: number; x: number; y: number; click: boolean } | undefined;
  let redraw: number | undefined;
  function gainFromListener(source: Entity) {
    const gain = source.soundGain ?? 1;
    return listener ? spatialSoundGain(source, listener.position, barriers, isPreviewDoorOpen) : gain;
  }

  /** How many places of the level name this sound: objects, gestures, materials, phases, compositions. */
  function variantUses(room: Room, key: VariantId) {
    const matches = (assignments: Readonly<Record<string, unknown>> | undefined) =>
      Object.values(assignments ?? {}).filter(value => value === key).length;
    return matches(room.settings?.actionSounds) + room.entities.reduce((sum, entity) => sum + matches(entity.soundCues) + matches(entity.soundEvents), 0)
      + Object.values(room.settings?.materialSounds ?? {}).reduce((sum, sounds) => sum + matches(sounds), 0)
      + Object.values(room.settings?.soundLibrary ?? {}).reduce((sum, variant) => sum + (variant?.parts?.some(part => part.ref === key) ? 1 : 0), 0);
  }

  function variantOf(key: SoundKey) {
    return isVariant(key) ? editor.document?.settings?.soundLibrary?.[key] : undefined;
  }

  function recipeOf(key: SoundKey) {
    return isVariant(key) ? variantOf(key)?.recipe : editor.document?.settings?.audio?.[key];
  }

  function soundLabel(key: SoundKey) {
    return isVariant(key) ? variantOf(key)?.label ?? key : labels[key];
  }

  /** At the listening point, the source comes through a wall: its preview is muffled as in the game. */
  function muffledAtListener(source: Entity | undefined) {
    return !!source && !!listener && soundPath(source, listener.position, barriers, isPreviewDoorOpen).muffled;
  }

  /** « Préécoute · … » and « Arrêter » leave with the sound (read at least two seconds). */
  let previewEnd: ReturnType<typeof setInterval> | undefined;
  function previewing(text: string) {
    status.textContent = text;
    clearInterval(previewEnd);
    const since = performance.now();
    previewEnd = setInterval(() => {
      if (status.textContent === text && (performance.now() - since < 2000 || player.effectsPlaying)) return;
      clearInterval(previewEnd);
      if (status.textContent !== text) return;
      status.textContent = '';
      // A music tried meanwhile still plays: « Arrêter » is its.
      stop.disabled = !musicTried;
    }, 250);
  }

  function listen(key: SoundKey, settings: CueSettings | undefined = recipeOf(key), source?: Entity) {
    const cue = isVariant(key) ? variantOf(key)?.base : key;
    if (!cue) return;
    const gain = (source ? gainFromListener(source) : 1) * level.valueAsNumber / 100;
    const muffled = muffledAtListener(source);
    if (source && listener && gainFromListener(source) === 0) {
      status.textContent = 'Source inaudible au point d’écoute.';
      return;
    }
    if (!soundEnabled()) {
      status.textContent = 'Le son est coupé dans les réglages.';
    } else if (isVariant(key) && variantOf(key) && componentKind(variantOf(key)!) !== 'synth') {
      // A ZzFX, imported or composed sound (audio v2): played by the bank, as in the game.
      const room = editor.document;
      player.useBank(room?.settings?.soundLibrary as never, room?.settings?.soundFiles);
      void player.prepare().then(() => {
        if (player.play(key, performance.now(), gain, undefined, muffled)) {
          if (gain > 0) stop.disabled = false;
          previewing(`Préécoute · ${soundLabel(key)}${muffled ? ' · assourdi par un mur' : ''}`);
        }
      });
    } else if (player.play(cue, performance.now(), gain, settings, muffled)) {
      if (gain > 0) stop.disabled = false;
      previewing(`Préécoute · ${soundLabel(key)}${muffled ? ' · assourdi par un mur' : ''}`);
    }
  }

  function zoom(factor: number) {
    if (!view) return;
    const viewport = size();
    const selected = editor.selection;
    const [x, y] = selected
      ? toScreen(view, viewport, selected.position[0], selected.position[2])
      : [viewport.width / 2, viewport.height / 2];
    view = zoomAt(view, viewport, factor, x, y);
    draw(true);
  }

  /**
   * A ZzFX sound of the level (audio v2, A3): made with the designer, saved as a variant of the
   * bank. `key` absent: a new one, played instead of `base` where it is assigned.
   */
  function editZzfx(key: VariantId | undefined, base: Cue = 'click', from?: ReturnType<typeof variantOf>) {
    const variant = key ? variantOf(key) : from;
    const designer = zzfxDesigner(variant?.zzfx, variant?.seed ?? 1);
    const name = el('input', { type: 'text', maxLength: 60, required: true, value: variant?.label ?? 'Son ZzFX' });
    const replaces = el('select', {}, ...librarySections.flatMap(section => section.cues.map(cue => el('option', { value: cue, selected: cue === (variant?.base ?? base) }, labels[cue]))));
    const close = button('', () => recipe.close(), 'Fermer sans enregistrer');
    close.className = 'zzfx-close';
    close.dataset.modalCross = '';
    close.setAttribute('aria-label', 'Fermer');
    close.insertAdjacentHTML('afterbegin', icon('close'));
    const form = el('form', { className: 'zzfx-form' },
      el('header', {}, el('h2', {}, key ? 'Son ZzFX' : 'Nouveau son ZzFX'),
        field('Nom du son', name), field('Joue à la place de', replaces),
        el('button', { type: 'submit' }, 'Enregistrer dans le niveau'), close),
      designer.element);
    form.onsubmit = event => {
      event.preventDefault();
      const room = editor.document;
      const label = name.value.trim();
      if (!room || !label) return;
      const id: VariantId = key ?? `son-${crypto.randomUUID()}`;
      const own = room.settings?.soundLibrary?.[id];
      const soundLibrary = { ...room.settings?.soundLibrary, [id]: {
        ...own, label, base: replaces.value as Cue, recipe: own?.recipe ?? { pitch: 1, gain: 1 },
        zzfx: designer.params(), ...(designer.seed() !== 1 ? { seed: designer.seed() } : {}),
      } };
      if (editor.commit({ ...room, settings: { ...room.settings, soundLibrary } })) recipe.close();
    };
    recipe.onclose = () => { player.stop(); };
    recipe.replaceChildren(form);
    recipe.showModal();
  }

  /** A sound composed on the timeline (greg, 2026-12-13): tracks of sounds dragged in time. */
  function composeSound(key: VariantId | undefined, speech = false) {
    openTimeline({ dialog: recipe, room: () => editor.document, commit: next => editor.commit(next), level: () => level.valueAsNumber / 100, labels, sections: librarySections }, key, speech);
  }

  const importInput = soundFileInput(file => {
    void openSoundImport({
      dialog: recipe, room: () => editor.document, commit: next => editor.commit(next),
      cues: librarySections.flatMap(section => section.cues.map(cue => ({ value: cue, label: labels[cue] }))),
    }, file);
  });

  /** An imported sound of the level (audio v2, A4): its file, licence and weight, its volume and pitch. */
  function editSample(key: VariantId) {
    const room = editor.document;
    const variant = variantOf(key);
    const file = variant?.sample ? room?.settings?.soundFiles?.[variant.sample] : undefined;
    if (!room || !variant || !file) return;
    const name = el('input', { type: 'text', maxLength: 60, required: true, value: variant.label });
    const gain = el('input', { type: 'number', min: '0', max: '100', step: '1', value: String(Math.round(variant.recipe.gain * 100)) });
    const pitch = el('input', { type: 'number', min: '0.5', max: '2', step: '0.01', value: String(variant.recipe.pitch) });
    const bytes = base64Bytes(file.data);
    const credit = file.credit;
    const uses = variantUses(room, key);
    const remove = button('Supprimer ce son', () => {
      const current = editor.document;
      if (!current || variantUses(current, key)) return;
      const soundLibrary = { ...current.settings?.soundLibrary };
      delete soundLibrary[key];
      const soundFiles = { ...current.settings?.soundFiles };
      // The file goes with its last sound.
      if (!Object.values(soundLibrary).some(item => item?.sample === variant.sample)) delete soundFiles[variant.sample!];
      if (editor.commit({ ...current, settings: { ...current.settings, soundLibrary: Object.keys(soundLibrary).length ? soundLibrary : undefined, soundFiles: Object.keys(soundFiles).length ? soundFiles : undefined } })) recipe.close();
    });
    remove.disabled = uses > 0;
    if (uses) remove.title = 'Retirez les affectations avant de supprimer ce son.';
    const form = el('form', {},
      el('h2', {}, `Son importé · ${variant.label}`),
      el('p', { className: 'sound-result-count' }, `${file.mime.replace('audio/', '')} · ${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio · ${file.seconds.toLocaleString('fr-FR')} s · ${file.rate ? `${file.rate / 1000} kHz en jeu` : '48 kHz en jeu'}${file.loop ? ' · boucle' : ''} · ${uses} affectation${uses === 1 ? '' : 's'}`),
      el('p', { className: 'sound-result-count' }, credit ? `${LICENSE_LABELS[credit.license]}${credit.author ? ` · ${credit.author}` : ''}${credit.proof ? ` · preuve : ${credit.proof}` : ''}` : LICENSE_LABELS.unknown),
      field('Nom', name), field('Volume (%)', gain), field('Hauteur (multiplicateur)', pitch),
      el('div', { className: 'sound-recipe-actions' }, glyphButton('Écouter', 'sound', () => listen(key)), remove, button('Annuler', () => recipe.close()), el('button', { type: 'submit' }, 'Enregistrer')));
    form.onsubmit = event => {
      event.preventDefault();
      const current = editor.document;
      if (!current || !name.value.trim()) return;
      const soundLibrary = { ...current.settings?.soundLibrary, [key]: { ...variant, label: name.value.trim(), recipe: { ...variant.recipe, gain: (gain.valueAsNumber || 0) / 100, pitch: pitch.valueAsNumber || 1 } } };
      if (editor.commit({ ...current, settings: { ...current.settings, soundLibrary } })) recipe.close();
    };
    recipe.onclose = () => { player.stop(); };
    recipe.replaceChildren(form);
    recipe.showModal();
  }

  function editCue(key: SoundKey) {
    const variant = variantOf(key);
    if (variant?.zzfx && isVariant(key)) { editZzfx(key); return; }
    if (variant?.sample && isVariant(key)) { editSample(key); return; }
    if (variant?.parts && isVariant(key)) { composeSound(key); return; }
    const cue = isVariant(key) ? variant?.base : key;
    if (!cue) return;
    const current = recipeOf(key) ?? { pitch: 1, gain: 1 };
    const name = el('input', { type: 'text', maxLength: 60, value: variant?.label ?? '', required: !!variant });
    const nameField = field('Nom de la variante', name);
    nameField.hidden = !variant;
    const saveCopy = el('button', { type: 'submit', hidden: true }, 'Créer la variante');
    const save = el('button', { type: 'submit' }, 'Enregistrer pour ce niveau');
    const copy = button('Enregistrer comme variante…', () => {
      nameField.hidden = false;
      name.required = true;
      saveCopy.hidden = false;
      save.hidden = true;
      name.value = `${soundLabel(key)} · variante`.slice(0, 60);
      name.focus();
      name.select();
    });
    const variantStatus = el('p', { className: 'sound-result-count' });
    const roomAtOpen = editor.document;
    const uses = roomAtOpen && isVariant(key) ? variantUses(roomAtOpen, key) : 0;
    variantStatus.textContent = variant ? `${uses} affectation${uses === 1 ? '' : 's'} dans le niveau` : '';
    const remove = button('Supprimer la variante', () => {
      const room = editor.document;
      if (!room || !isVariant(key) || variantUses(room, key)) return;
      const soundLibrary = { ...room.settings?.soundLibrary };
      delete soundLibrary[key];
      if (editor.commit({ ...room, settings: { ...room.settings, soundLibrary: Object.keys(soundLibrary).length ? soundLibrary : undefined } })) recipe.close();
    });
    remove.hidden = !variant;
    remove.disabled = uses > 0;
    if (uses > 0) remove.title = 'Retirez les affectations avant de supprimer la variante.';
    const pitch = el('input', { type: 'number', required: true, min: '0.5', max: '2', step: 'any', value: String(current.pitch) });
    const speed = el('input', { type: 'number', required: true, min: '0.5', max: '2', step: 'any', value: String(current.speed ?? 1) });
    const speedSlider = el('input', { type: 'range', min: '50', max: '200', value: String((current.speed ?? 1) * 100), ariaLabel: 'Vitesse du son' });
    const speedValue = el('span', { className: 'sound-control-value' });
    const exactGain = el('input', { type: 'number', required: true, min: '0', max: '100', step: 'any', value: String(current.gain * 100) });
    // Random swing at each play (SO-V5): empty or 0 = the same sound every time.
    const varyPitch = el('input', { type: 'number', min: '0', max: String(MAX_SOUND_VARY.pitch), step: '0.1', placeholder: '0', value: current.vary?.pitch ? String(current.vary.pitch) : '' });
    const varyGain = el('input', { type: 'number', min: '0', max: String(MAX_SOUND_VARY.gain), step: '0.5', placeholder: '0', value: current.vary?.gain ? String(current.vary.gain) : '' });
    const vary = () => {
      const pitchSwing = varyPitch.value === '' ? 0 : varyPitch.valueAsNumber;
      const gainSwing = varyGain.value === '' ? 0 : varyGain.valueAsNumber;
      return pitchSwing || gainSwing ? { ...(pitchSwing ? { pitch: pitchSwing } : {}), ...(gainSwing ? { gain: gainSwing } : {}) } : undefined;
    };
    const pitchSlider = el('input', { type: 'range', min: '50', max: '200', value: String(current.pitch * 100) });
    const gainSlider = el('input', { type: 'range', min: '0', max: '100', value: String(current.gain * 100) });
    const pitchValue = el('span', { className: 'sound-control-value' });
    const gainValue = el('span', { className: 'sound-control-value' });
    const updateReadouts = () => {
      const percent = pitch.validity.valid ? Math.round(pitch.valueAsNumber * 100) : pitchSlider.valueAsNumber;
      pitchValue.textContent = percent === 100 ? 'D’origine' : `×${(percent / 100).toLocaleString('fr-FR')}`;
      gainValue.textContent = `${exactGain.validity.valid ? Math.round(exactGain.valueAsNumber) : gainSlider.valueAsNumber} %`;
      const speedPercent = speed.validity.valid ? Math.round(speed.valueAsNumber * 100) : speedSlider.valueAsNumber;
      speedValue.textContent = speedPercent === 100 ? 'D’origine' : `×${(speedPercent / 100).toLocaleString('fr-FR')}`;
      speedSlider.setAttribute('aria-valuetext', speedValue.textContent);
      pitchSlider.setAttribute('aria-valuetext', pitchValue.textContent);
      gainSlider.setAttribute('aria-valuetext', gainValue.textContent);
    };
    updateReadouts();
    const auditionStatus = el('p', { className: 'sound-result-count', role: 'status' });
    const preview = (settings: CueSettings, label: string) => {
      player.stop();
      status.textContent = '';
      listen(key, settings);
      const volume = level.valueAsNumber / 100;
      const silent = settings.gain * volume === 0 || settings.layers?.every(layer => layer.gain === 0);
      auditionStatus.textContent = !soundEnabled() ? 'Son coupé dans les réglages.'
        : silent ? `${label} · Niveau à zéro` : label;
    };
    const synth = synthControls(cue, current.layers, () => exactGain.valueAsNumber / 100 || 0, () => speed.validity.valid ? speed.valueAsNumber : 1, (layer, index) => {
      if (form.reportValidity()) preview({ ...tuning(), layers: [layer] }, `Couche ${index + 1} seule`);
    });
    function syncBasic() {
      if (!pitch.validity.valid || !exactGain.validity.valid || !speed.validity.valid) return;
      pitchSlider.value = String(pitch.valueAsNumber * 100);
      gainSlider.value = exactGain.value;
      speedSlider.value = String(speed.valueAsNumber * 100);
      updateReadouts();
      synth.curve();
    }
    pitch.oninput = exactGain.oninput = speed.oninput = syncBasic;
    speedSlider.oninput = () => { speed.value = String(speedSlider.valueAsNumber / 100); updateReadouts(); synth.curve(); };
    pitchSlider.oninput = () => { pitch.value = String(pitchSlider.valueAsNumber / 100); updateReadouts(); };
    gainSlider.oninput = () => { exactGain.value = gainSlider.value; updateReadouts(); synth.curve(); };
    const reset = button('Valeurs d’origine', () => {
      pitch.value = '1';
      speed.value = '1';
      exactGain.value = '100';
      varyPitch.value = varyGain.value = '';
      syncBasic();
      synth.reset();
    });
    const tuning = () => {
      const swing = vary();
      const layers = synth.layers();
      return { pitch: pitch.valueAsNumber, gain: exactGain.valueAsNumber / 100,
        ...(speed.valueAsNumber === 1 ? {} : { speed: speed.valueAsNumber }), ...(swing ? { vary: swing } : {}), ...(layers ? { layers } : {}) };
    };
    const basic = el('div', { className: 'sound-simple-controls' },
      el('label', {}, 'Hauteur', pitchValue, pitchSlider,
        el('span', { className: 'sound-range-ends', ariaHidden: 'true' }, el('span', {}, 'Plus grave'), el('span', {}, 'Plus aigu'))),
      el('label', {}, 'Volume', gainValue, gainSlider,
        el('span', { className: 'sound-range-ends', ariaHidden: 'true' }, el('span', {}, 'Muet'), el('span', {}, 'Volume d’origine'))),
      el('label', {}, 'Vitesse', speedValue, speedSlider,
        el('span', { className: 'sound-range-ends', ariaHidden: 'true' }, el('span', {}, 'Plus long'), el('span', {}, 'Plus court'))));
    pitchSlider.setAttribute('aria-label', 'Hauteur du son');
    gainSlider.setAttribute('aria-label', 'Volume du son');
    const advanced = el('details', { className: 'sound-synth-advanced' },
      el('summary', {}, 'Réglages avancés'),
      el('div', { className: 'sound-synth-precise' }, field('Multiplicateur de hauteur', pitch), field('Volume exact (%)', exactGain), field('Multiplicateur de vitesse', speed),
        field('Variation de hauteur à chaque lecture (± demi-tons)', varyPitch), field('Variation de volume à chaque lecture (± dB)', varyGain)),
      synth.controls);
    const form = el('form', {},
      el('h2', {}, soundLabel(key)), nameField, variantStatus,
      basic, synth.graph,
      el('div', { className: 'sound-recipe-actions' },
        glyphButton('Écouter', 'sound', () => { if (form.reportValidity()) preview(tuning(), 'Version en cours'); }),
        glyphButton('Écouter la version enregistrée', 'sound', () => preview(current, 'Version enregistrée')),
        button('Arrêter l’écoute', () => { player.stop(); stop.disabled = true; auditionStatus.textContent = ''; status.textContent = ''; })),
      auditionStatus, advanced,
      el('div', { className: 'sound-recipe-actions' },
        reset, copy, remove, button('Annuler', () => recipe.close()), save, saveCopy));
    form.addEventListener('invalid', event => {
      if (event.target instanceof Node && advanced.contains(event.target)) advanced.open = true;
    }, true);
    form.onsubmit = event => {
      event.preventDefault();
      const room = editor.document;
      if (!room) return;
      const next = tuning();
      if (isVariant(key) || !saveCopy.hidden) {
        const label = name.value.trim();
        if (!label) { name.focus(); return; }
        const id: VariantId = !saveCopy.hidden ? `son-${crypto.randomUUID()}` : key as VariantId;
        const soundLibrary = { ...room.settings?.soundLibrary, [id]: { label, base: cue, recipe: next } };
        if (editor.commit({ ...room, settings: { ...room.settings, soundLibrary } })) recipe.close();
        return;
      }
      const audio = { ...room.settings?.audio };
      if (next.pitch === 1 && next.gain === 1 && !next.speed && !next.vary && !next.layers) delete audio[cue];
      else audio[cue] = next;
      if (editor.commit({ ...room, settings: { ...room.settings, audio: Object.keys(audio).length ? audio : undefined } })) recipe.close();
    };
    recipe.onclose = () => {
      player.stop();
      stop.disabled = true;
      status.textContent = '';
    };
    recipe.replaceChildren(form);
    recipe.showModal();
  }

  /** Favourite sounds of the library (A8), kept in this browser for every level. */
  const FAVOURITES_KEY = 'agi-r.sons.favoris';
  const favourites = new Set<string>((() => {
    try { const kept = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? '[]') as unknown; return Array.isArray(kept) ? kept.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  })());
  const favouriteSounds = {
    has: (key: string) => favourites.has(key),
    toggle(key: string) {
      if (favourites.has(key)) favourites.delete(key); else favourites.add(key);
      try { localStorage.setItem(FAVOURITES_KEY, JSON.stringify([...favourites])); } catch { /* private mode: kept for the session */ }
    },
  };

  /** Plays a sound of the library, in the level or not (SONS-8): nothing is written to hear it. */
  function audition(sound: AvailableSound) {
    player.stop();
    if (!isVariant(sound.key) || !Object.keys(sound.variants).length) { listen(sound.key); return; }
    if (!soundEnabled()) { status.textContent = 'Le son est coupé dans les réglages.'; return; }
    const key = sound.key;
    const settings = editor.document?.settings;
    // Its own version, even when the level changed a copy that has the same name.
    player.useBank({ ...settings?.soundLibrary, ...sound.variants } as never, settings?.soundFiles);
    void player.prepare().then(() => {
      if (!player.play(key, performance.now(), level.valueAsNumber / 100)) return;
      stop.disabled = false;
      previewing(`Préécoute · ${sound.label}`);
    });
  }

  /** The editor of a sound of the library; a ready one is changed as a copy, in the level. */
  function editSound(sound: AvailableSound) {
    if (!isVariant(sound.key) || !Object.keys(sound.variants).length) { editCue(sound.key); return; }
    const key = sound.key;
    const own = sound.variants[key]!;
    if (own.zzfx) { editZzfx(undefined, own.base, own); return; }
    void loadBank().then(bank => {
      const room = editor.document;
      if (!room) return;
      const added = bank.addSounds(room, key, sound.variants);
      if (added.room.settings?.soundLibrary?.[added.key] === room.settings?.soundLibrary?.[added.key] || editor.commit(added.room)) editCue(added.key);
    });
  }

  /** The library (SONS-8): every sound there is, to try, sort and edit. */
  const library = soundBrowser({ room: () => editor.document, labels, listen: audition, favourites: favouriteSounds, edit: editSound });
  /** Its bank loads with its tab, not with the workshop. */
  const showLibrary = () => {
    if (libraryPane.hidden) return;
    if (libraryShelf === 'tunes') libraryTunes.refresh();
    else library.refresh();
  };
  /** The two shelves of the library: the sounds, and the ready tunes of the .mid catalogue. */
  let libraryShelf: 'sounds' | 'tunes' = prefs.number('shelf', 0, 0, 1) ? 'tunes' : 'sounds';
  const shelves = ([['sounds', 'Sons', 'Les sons du moteur et du niveau'], ['tunes', 'Musiques MIDI', 'Toutes les musiques prêtes, par ambiance']] as const).map(([id, label, title]) => {
    const control = button(label, () => { prefs.set('shelf', id === 'tunes' ? 1 : 0); chooseShelf(id); }, title);
    control.dataset.libraryShelf = id;
    return { id, control };
  });
  const libraryPane = el('div', { className: 'sound-tab-pane', hidden: true },
    el('div', { className: 'sound-library-shelves', role: 'group', ariaLabel: 'Sons ou musiques' }, ...shelves.map(item => item.control)));
  function chooseShelf(id: typeof libraryShelf) {
    libraryShelf = id;
    for (const shelf of shelves) shelf.control.setAttribute('aria-pressed', String(shelf.id === id));
    library.element.hidden = id !== 'sounds';
    libraryTunes.element.hidden = id !== 'tunes';
    showLibrary();
  }


  const slotName = (place: SoundSlot): string => place.at === 'action' ? actionLabels[place.key]
    : place.at === 'family' ? `${place.use === 'impact' ? 'Choc' : place.use === 'push' ? 'Objet poussé' : 'Roulement'} · ${SOUND_FAMILY_LABELS[place.family]}`
      : place.at === 'object' ? `Choc de ${editor.document?.entities.find(entity => entity.id === place.id)?.label ?? place.id}`
        : usageOf(editor.document!.entities.find(entity => entity.id === place.id)!, place.cue);
  /** What the level put there, in words; undefined for the sound of origin. */
  const slotText = (room: Room, place: SoundSlot) => {
    const value = slotValue(room, place);
    return value === undefined ? undefined : value === 'silent' ? 'Aucun son' : soundLabel(value);
  };
  /** The voice or the little motors of a Z-PET (docs/199), as it says hello at the listening point. */
  async function listenOwn(source: Entity, cue: Cue) {
    if (!isZPet(source)) return;
    if (!soundEnabled()) { status.textContent = 'Le son est coupé dans les réglages.'; return; }
    const { zPetSamples, Z_PET_RATE } = await import('../../audio/z-pet-voice');
    const { pitch, pace, grain } = source.mechanism, muffled = muffledAtListener(source);
    if (player.clip(source.id, zPetSamples('hello', { pitch, pace, grain }, { voice: cue === Z_PET_SOUNDS.voice, motors: cue === Z_PET_SOUNDS.motors }), Z_PET_RATE, gainFromListener(source) * level.valueAsNumber / 100, muffled)) {
      stop.disabled = false;
      previewing(`Préécoute · ${ownSoundName(source, cue)}${muffled ? ' · assourdi par un mur' : ''}`);
    } else status.textContent = 'Source inaudible au point d’écoute.';
  }
  let gagTurn = 0;
  function listenSlot(place: SoundSlot) {
    const room = editor.document;
    if (!room || slotValue(room, place) === 'silent') return;
    const source = place.at === 'cue' ? room.entities.find(entity => entity.id === place.id) : undefined;
    const sound = slotSound(room, place);
    if (place.at === 'action') {
      // A shock of its own (2026-12-17): heard as in the game, a metal knock; a landing as from a real fall, with the next gag.
      if ((place.key === 'bump' || place.key === 'landing') && sound === 'thud') listen('thud', bumpSettings('metal', place.key === 'landing' ? gagTurn++ : undefined));
      else if (sound) listen(sound);
    } else if (place.at === 'cue') { if (source && sound === place.cue && ownSoundName(source, place.cue)) void listenOwn(source, place.cue); else if (sound) listen(sound, undefined, source); }
    else {
      const family = slotFamily(room, place)!;
      if (place.at === 'family' && place.use !== 'impact') listenRoll(family, place.use, sound as VariantId | undefined);
      else {
        const own = sound ?? (place.at === 'object' ? room.settings?.materialSounds?.[family]?.impact : undefined);
        if (own) listen(own); else listen('thud', knockSettings(family, 1, { size: place.at === 'object' ? room.entities.find(entity => entity.id === place.id)?.size : undefined, strike: Math.random() }));
      }
    }
  }
  let rollStop: ReturnType<typeof setTimeout> | undefined;
  function listenRoll(family: SoundFamily, use: 'roll' | 'push', sound: VariantId | undefined) {
    if (!soundEnabled()) { status.textContent = 'Le son est coupé dans les réglages.'; return; }
    const room = editor.document;
    player.useBank(room?.settings?.soundLibrary as never, room?.settings?.soundFiles);
    clearTimeout(rollStop);
    void player.prepare().then(() => {
      if (use === 'push') player.scrape(family, SCRAPE_FULL_SPEED, 1, sound); else player.roll(family, 1, 0, sound);
      status.textContent = `${use === 'push' ? 'Objet poussé' : 'Roulement'} : ${SOUND_FAMILY_LABELS[family]}`;
      rollStop = setTimeout(() => { player.roll(undefined, 0); player.scrape(undefined); status.textContent = ''; }, 1200);
    });
  }

  /**
   * Gives a place a sound of the library: it enters the level with the sounds it is made of, and
   * the ready sound it replaces leaves when nothing else plays it. One change, undone at once.
   */
  function setSlot(place: SoundSlot, wanted: AvailableSound | 'silent' | undefined) {
    void loadBank().then(bank => {
      let room = editor.document;
      if (!room) return;
      const before = slotValue(room, place);
      let value: CueAssignment | undefined;
      if (wanted === undefined || wanted === 'silent') value = wanted;
      else if (isVariant(wanted.key)) {
        const added = Object.keys(wanted.variants).length ? bank.addSounds(room, wanted.key, wanted.variants) : { room, key: wanted.key };
        room = added.room;
        value = added.key;
      } else if (slotTakesCues(place)) value = wanted.key;
      else {
        const { id, own } = bank.engineAsVariant(room, wanted.key, wanted.label);
        const added = bank.addSounds(room, id, { [id]: own });
        room = added.room;
        value = added.key;
      }
      if (value === slotOrigin(place)) value = undefined;
      if (value === before) return;
      let next = withSlot(room, place, value);
      if (before && before !== 'silent' && isVariant(before)) next = bank.dropUnusedReady(next, before);
      const source = place.at === 'cue' ? place.id : undefined;
      if (!editor.commit(next, source)) status.textContent = 'Ce son ne tient pas dans le niveau : voir le message du niveau.';
    });
  }

  function selectSlot(place: SoundSlot) {
    slot = place;
    if (place.at !== 'cue') { robot = true; scripted = false; setPlacement(false); }
    draw();
    rightPane.querySelector('.sound-source-scroll')?.scrollTo({ top: 0 });
  }

  /** The speaker chosen, as the level has it now. */
  const speakerNow = () => {
    const room = editor.document;
    const entity = room?.entities.find(item => item.id === editor.selection?.id);
    return room && entity?.mechanism?.type === 'speaker' ? { room, entity, mechanism: entity.mechanism } : undefined;
  };
  /** Plays a music as the listening point hears this speaker, or as it is without one; tried again, it goes on from where it is. */
  function tryMusic(room: Room, entity: Entity | undefined, music: Music) {
    if (!musicTried) return;
    const elapsed = (performance.now() - musicTried.since) / 1000;
    player.music({ id: entity?.id ?? LIBRARY_MUSIC, music, gain: (entity ? gainFromListener(entity) : 1) * level.valueAsNumber / 100, muffled: !!entity && muffledAtListener(entity),
      light: !!audioProfileOf(designProfileOf(room.settings)).lightMusic, at: elapsed, stage: musicStage?.id === entity?.id ? musicStage?.at : undefined });
  }
  function startMusic(room: Room, entity: Entity | undefined, music: Music, tune?: string) {
    if (!soundEnabled()) { status.textContent = 'Le son est coupé dans les réglages.'; return; }
    const since = performance.now();
    musicTried = { id: entity?.id ?? LIBRARY_MUSIC, since, tune };
    tryMusic(room, entity, music);
    stop.disabled = false;
    status.textContent = `Préécoute · ${music.title ?? 'Musique'}`;
    // Played once, it stops by itself: its button goes back to « Écouter ».
    if (!music.loop) setTimeout(() => { if (musicTried?.since === since) stop.click(); }, musicSeconds(music) * 1000 + 1500);
  }
  function setMusic(id: string, music: Music | undefined) {
    const latest = editor.document;
    const entity = latest?.entities.find(item => item.id === id);
    if (!latest || entity?.mechanism?.type !== 'speaker') return;
    const mechanism = { ...entity.mechanism, ...(music ? { music } : {}) };
    if (!music) delete mechanism.music;
    // In a loop, it is on by itself: the start that « Déclenchement de l’ambiance » wrote goes.
    const route = music?.loop ? ambienceRoute(latest, id) : undefined;
    editor.commit({ ...latest, entities: latest.entities.map(item => item.id === id ? { ...entity, mechanism } : item),
      ...(route ? { reactions: (latest.reactions ?? []).filter(reaction => reaction !== route) } : {}) });
  }
  /** Loads a ready tune for the speaker chosen now, if any; forgotten when another click or another source comes first. */
  async function withTune(tune: Tune, load: () => Promise<Music>, use: (now: ReturnType<typeof speakerNow>, music: Music) => void) {
    const asked = ++tuneAsked;
    const id = speakerNow()?.entity.id;
    try {
      const music = await load();
      const now = speakerNow();
      if (asked === tuneAsked && now?.entity.id === id) use(now, music);
    } catch {
      if (asked === tuneAsked) status.textContent = `« ${tune.titre} » n’a pas pu être chargée : réessayez.`;
    }
  }
  function chooseTune(tune: Tune, { room, entity, mechanism }: NonNullable<ReturnType<typeof speakerNow>>, ready: Music) {
    const music = sameSteps(ready, mechanism.music);
    // Already heard from its own list, it goes on without a break.
    if (musicTried?.tune === tune.id && musicTried.id === entity.id) musicTried = { id: musicTried.id, since: musicTried.since };
    else startMusic(room, entity, music);
    setMusic(entity.id, music);
    draw();
  }
  const tunes = musicBrowser({
    listen: (tune, load) => {
      if (musicTried?.tune === tune.id) { stop.click(); return; }
      void withTune(tune, load, (now, music) => { if (now) { startMusic(now.room, now.entity, music, tune.id); draw(); } });
    },
    choose: (tune, load) => void withTune(tune, load, (now, music) => { if (now) chooseTune(tune, now, music); }),
    playing: () => musicTried?.tune,
    current: () => speakerNow()?.mechanism.music?.title,
  });
  /** The speaker whose settings are shown: a tune of the library goes there. */
  const speakerShown = () => robot ? undefined : speakerNow();
  /**
   * The same tunes in « Bibliothèque » (MUSIQUE-4): heard as they are, with no speaker chosen, and
   * put in the speaker shown or in a new one to lay on the plan.
   */
  const libraryTunes = musicBrowser({
    listen: (tune, load) => {
      if (musicTried?.tune === tune.id) { stop.click(); return; }
      void withTune(tune, load, (_, music) => {
        const room = editor.document;
        if (room) { startMusic(room, undefined, music, tune.id); draw(); }
      });
    },
    choose: (tune, load) => {
      const chosen = speakerShown()?.entity.id;
      void withTune(tune, load, (now, music) => {
        if (chosen && now) {
          chooseTune(tune, now, music);
          status.textContent = `« ${tune.titre} » est dans « ${now.entity.label ?? now.entity.id} ».`;
          return;
        }
        placingKind = music.loop ? 'continuous' : 'ambience';
        placingNoise = false;
        placingMusic = music;
        robot = false;
        reveal(placingKind);
        draw();
        setPlacement(true);
        placement.textContent = `« ${tune.titre} » : cliquez sur le plan pour poser son haut-parleur, ou déplacez le repère avec les flèches puis Entrée. Échap annule.`;
      });
    },
    playing: () => musicTried?.tune,
    current: () => speakerShown()?.mechanism.music?.title,
    target: () => {
      const now = speakerShown();
      return now ? `Un clic sur un titre met la musique dans « ${now.entity.label ?? now.entity.id} », le haut-parleur choisi.`
        : 'Un clic sur un titre, puis un clic sur le plan : un haut-parleur qui joue la musique y est posé.';
    },
  });
  /** The inspector of the place chosen, on the right: its sound, and the whole library for another. */
  const chooser = slotPanel({
    room: () => editor.document, labels, listen: audition, favourites: favouriteSounds,
    slot: () => robot && scripted ? undefined : slot, value: slotText, play: listenSlot, set: setSlot, select: selectSlot,
    edit: place => { const room = editor.document; const sound = room && slotSound(room, place); if (sound) editCue(sound); },
    // SONS-2: the object on the plan (its storey, centred).
    locate: id => { editor.select(id); locate.click(); },
    close: () => { slot = undefined; draw(); },
  });

  /** « Robot » : the sounds of R-01, of what it knocks into and rolls on, and of the machines. */
  const materials = robotSoundsPane({
    room: () => editor.document, label: slotName, value: slotText,
    selected: () => robot && !scripted ? slot : undefined, select: selectSlot, listen: listenSlot,
  });

  /** « Création » (A8): the ways to make a sound of the level. */
  function creationPane() {
    const action = (label: string, glyph: IconName, run: () => void, help: string, data: string) => {
      const control = glyphButton(label, glyph, run);
      control.dataset[data] = '';
      control.title = help;
      return el('div', { className: 'sound-create-row' }, control, el('p', { className: 'sound-source-type' }, help));
    };
    return el('div', { className: 'sound-tab-pane sound-create' },
      action('Composer un son', 'sound', () => composeSound(undefined), 'Des sons du moteur, ZzFX ou importés, glissés sur une ligne de temps : un son unique ou une répétition.', 'newComposite'),
      action('Nouveau son ZzFX', 'sliders', () => editZzfx(undefined), 'Un son généré : familles, mutations, variantes à comparer, favoris.', 'newZzfx'),
      action('Parlé · expérimental', 'sound', () => composeSound(undefined, true), 'Des phonèmes du français placés sur une ligne de temps.', 'newSpeech'),
      action('Importer un son', 'sound', () => importInput.click(), 'Un fichier WAV, MP3, FLAC, OGG ou Opus : découpe, normalisation, fondus, encodage Opus, licence.', 'importSound'),
      el('p', { className: 'sound-result-count' }, 'Son de machine : sélectionnez un objet à mécanisme sur le plan, puis « Créer un son de machine » dans ses réglages.'),
      importInput);
  }

  /** The sound budget of the level, one line per measure: the right column with nothing chosen. */
  function budgetSummary(room: Room) {
    const budget = soundBudget(room);
    const box = el('div', { className: 'sound-budget-summary' },
      el('p', { className: 'sound-source-type' }, 'Sons du niveau'),
      ...budget.lines.map(line => {
        const row = el('div', { className: 'sound-budget-row', title: line.detail }, el('span', {}, line.label), el('strong', {}, line.text));
        row.dataset.soundBudgetRow = line.id;
        if (line.state === 'near' || line.state === 'over') row.dataset.state = line.state;
        return row;
      }));
    box.dataset.soundBudgetSummary = '';
    return box;
  }

  /** « Diagnostic » (A8): what the sounds cost, what to look at, and « Optimiser le niveau ». */
  const diagnostic = el('div', { className: 'sound-diagnostic' });
  // SONS-2 (greg's note 67): not a workspace, a panel opened from the bar above the plan.
  const diagnosticPop = el('div', { className: 'sound-pop sound-diagnostic-pop', hidden: true, role: 'dialog', ariaLabel: 'Diagnostic des sons' }, diagnostic);
  function showDiagnostic() {
    const room = editor.document;
    if (!room || diagnosticPop.hidden) return;
    const report = soundReport(room);
    const kinds = report.kinds;
    const line = (label: string, value: string, over = false) => {
      const item = el('li', {}, el('span', {}, label), el('strong', {}, value));
      if (over) item.classList.add('sound-over');
      return item;
    };
    const optimize = glyphButton('Optimiser le niveau', 'sliders', () => openOptimize());
    optimize.dataset.optimizeSounds = '';
    optimize.disabled = !report.unused.length && !report.unusedFiles.length && !report.duplicates.length;
    diagnostic.replaceChildren(
      el('h3', {}, 'Sons du niveau'),
      el('ul', { className: 'sound-diagnostic-list' },
        line('Sons de la bibliothèque', `${kinds.synth + kinds.zzfx + kinds.sample + kinds.composite} (${kinds.zzfx} ZzFX, ${kinds.sample} importés, ${kinds.composite} composés)`),
        line('Fichiers importés', `${report.files} · ${kib(report.fileBytes)}`),
        line('Mémoire des échantillons', `${kib(report.pcmBytes)} / ${kib(report.profile.pcmBytes)}`, report.pcmBytes > report.profile.pcmBytes),
        line('Sons continus', `${report.loops} (${report.profile.loops} à la fois)`, report.loops > report.profile.loops),
        line('Effets à la fois', String(report.profile.effects)),
        line('Niveau dans le Lab', kib(report.documentBytes)),
        line('Exporté pour le jeu', kib(report.playedBytes))),
      el('h3', {}, 'À regarder'),
      el('ul', { className: 'sound-advice' }, ...report.advice.map(text => el('li', {}, text))),
      el('div', { className: 'sound-library-row' }, optimize),
      el('p', { className: 'sound-result-count' }, 'Les plafonds sont ceux du profil du niveau (Réglages du niveau, Ressources).'));
    diagnostic.dataset.diagnostic = `${report.unused.length}:${report.duplicates.length}`;
  }

  /** The chosen changes, seen before and after, then made through the editor (Ctrl+Z takes them back). */
  function openOptimize() {
    const room = editor.document;
    if (!room) return;
    const before = soundReport(room);
    const duplicates = el('input', { type: 'checkbox', checked: before.duplicates.length > 0, disabled: !before.duplicates.length });
    const unused = el('input', { type: 'checkbox', checked: before.unused.length + before.unusedFiles.length > 0, disabled: !before.unused.length && !before.unusedFiles.length });
    duplicates.dataset.optimizeChoice = 'duplicates';
    unused.dataset.optimizeChoice = 'unused';
    const table = el('table', { className: 'sound-optimize-table' });
    const compare = () => {
      const after = soundReport(optimizeSounds(room, { duplicates: duplicates.checked, unused: unused.checked }).room);
      const row = (label: string, from: string, to: string) => el('tr', {}, el('th', {}, label), el('td', {}, from), el('td', {}, to));
      table.replaceChildren(el('tr', {}, el('th', {}, ''), el('th', {}, 'Avant'), el('th', {}, 'Après')),
        row('Sons de la bibliothèque', String(Object.values(before.kinds).reduce((a, b) => a + b, 0)), String(Object.values(after.kinds).reduce((a, b) => a + b, 0))),
        row('Fichiers importés', `${before.files} · ${kib(before.fileBytes)}`, `${after.files} · ${kib(after.fileBytes)}`),
        row('Mémoire des échantillons', kib(before.pcmBytes), kib(after.pcmBytes)),
        row('Niveau dans le Lab', kib(before.documentBytes), kib(after.documentBytes)),
        row('Exporté pour le jeu', kib(before.playedBytes), kib(after.playedBytes)));
    };
    duplicates.onchange = compare;
    unused.onchange = compare;
    compare();
    const form = el('form', { className: 'sound-optimize' },
      el('h2', {}, 'Optimiser le niveau'),
      el('label', {}, duplicates, `Réunir les sons en double (${before.duplicates.reduce((sum, group) => sum + group.length - 1, 0)}) : chaque usage passe au premier`),
      el('label', {}, unused, `Retirer les sons jamais joués (${before.unused.length}) et les fichiers sans son (${before.unusedFiles.length})`),
      table,
      el('p', { className: 'sound-source-type' }, 'Ce qui sonne en jeu ne change pas. Le bouton « Annuler » du Lab défait l’optimisation.'),
      el('div', { className: 'sound-recipe-actions' }, button('Annuler', () => recipe.close()), el('button', { type: 'submit' }, 'Appliquer')));
    form.dataset.optimizeDialog = '';
    form.onsubmit = event => {
      event.preventDefault();
      const latest = editor.document;
      if (!latest) return;
      if (editor.commit(optimizeSounds(latest, { duplicates: duplicates.checked, unused: unused.checked }).room)) recipe.close();
    };
    recipe.replaceChildren(form);
    recipe.showModal();
  }

  const moveSpeaker = barButton('Déplacer', 'pivot', () => {
    const source = editor.selection;
    if (source?.mechanism?.type === 'speaker') setPlacement(!placing || moving !== source.id || measuring, source.id);
  });
  const editSource = barButton('Éditer le son', 'sliders', () => {
    const source = editor.selection;
    const cue = source && cuesOf(source)[0];
    // A conveyor or a machine without a sound on its signal: its machine sound (SONS-CACHES).
    if (source && !cue) inspector.querySelector<HTMLButtonElement>('[data-sound-field="machine"]')?.focus();
    if (!cue || !source) return;
    if (cuesOf(source).length === 1) {
      const effective = resolveCue(cue, source.soundCues?.[cue]);
      if (effective) editCue(effective);
      else inspector.querySelector('select')?.focus();
    }
    else eventActions.querySelector<HTMLButtonElement>('[data-edit-event]')?.focus();
  });
  const setReach = barButton('Régler la portée', 'ratio', () => {
    const source = editor.selection;
    if (!source || !view) return;
    if (placing && measuring) { setPlacement(false); return; }
    view = { ...view, x: source.position[0], z: source.position[2] };
    draw(true);
    setPlacement(true, source.id, true);
  });
  const showZones = barButton('Toutes les zones', 'eye', () => {
    allZones = !allZones;
    showZones.setAttribute('aria-pressed', String(allZones));
    draw(true);
  });
  showZones.setAttribute('aria-pressed', 'false');
  // « Bruit au sol » (A9): rooms, belts, ramps and objects in the colour of their material family.
  let groundNoise = false;
  const groundLegend = el('div', { className: 'ground-legend', hidden: true, ariaLabel: 'Familles de matières du plan' });
  const groundLayer = planLayers([{ id: 'ground', label: 'Bruit au sol', glyph: 'level',
    title: 'Bruit au sol : chaque pièce et chaque objet dans la couleur de sa matière (roulement et chocs) ; rayures : tapis, hachures : rampes, point : objet qui cogne' }], {
    shown: [],
    label: 'Couches du plan sonore',
    onChange: next => {
      groundNoise = next.has('ground');
      groundLegend.hidden = !groundNoise;
      painted = '';
      draw(true);
    },
  });
  const showGround = groundLayer.button('ground')!;
  showGround.dataset.groundNoise = '';
  const openDoors = barButton('Simuler les portes ouvertes', 'door', () => {
    doorsOpen = !doorsOpen;
    openDoors.setAttribute('aria-pressed', String(doorsOpen));
    draw();
  }, 'Simuler les portes ouvertes : les zones d’écoute et le point d’écoute comptent les portes comme ouvertes');
  openDoors.setAttribute('aria-pressed', 'false');

  const setListener = barButton('Point d’écoute', 'robot', () => setPlacement(!placingListener, undefined, false, true));
  const clearListener = barButton('Retirer le point', 'close', () => {
    listener = undefined;
    if (placingListener) setPlacement(false);
    status.textContent = '';
    draw();
    setListener.focus();
  });
  clearListener.hidden = true;

  function placeListener(room: Room, x: number, z: number) {
    const altitude = room.floorPlan ? floorUnder(room.floorPlan, storey, x, z) : room.spawn[1];
    listener = { roomId: room.id, storey, position: [x, altitude, z] };
    setPlacement(false);
    status.textContent = '';
    draw();
  }

  function setPlacement(value: boolean, source?: string, reach = false, listening = false) {
    placing = value;
    moving = source;
    measuring = value && reach;
    if (measuring) draftReach = editor.selection?.soundReach ?? 5;
    updateReachPreview();
    placingListener = value && listening;
    const origin = source ? editor.selection?.position : undefined;
    speakerPoint = value && !reach && !listening && view
      ? [origin?.[0] ?? view.x, origin?.[2] ?? view.z]
      : undefined;
    drawSpeakerPreview();
    placement.hidden = !value;
    placement.textContent = !value ? '' : reach
      ? 'Cliquez pour fixer la portée, ou réglez-la avec les flèches puis Entrée. Échap annule.'
      : placingListener
        ? 'Cliquez pour écouter depuis un point, ou appuyez sur Entrée pour le placer au centre.'
        : 'Cliquez pour placer, ou déplacez le repère avec les flèches puis Entrée. Échap annule.';
    moveSpeaker.setAttribute('aria-pressed', String(value && !!source && !reach));
    setReach.setAttribute('aria-pressed', String(value && reach));
    setListener.setAttribute('aria-pressed', String(placingListener));
    map.toggleAttribute('data-placement', value);
    map.toggleAttribute('data-reach-edit', measuring);
    if (value) map.focus({ preventScroll: true });
  }

  // The types of points above the plan: each button shows or hides its type, and is its legend.
  const kindOf = (entity: Entity) => kinds.get(entity.id) ?? 'interaction';
  // The common « show / hide » buttons of every plan (apps/plan/plan-layers.ts): a click shows or
  // hides a type, a double click keeps it alone; each keeps its colour and its count.
  const kindLayers = planLayers(soundKinds.map(kind => ({ id: kind.id, label: kind.label, glyph: kind.glyph, title: kind.title })), {
    shown,
    label: 'Types de points sonores affichés',
    onChange: next => {
      shown.clear();
      for (const id of next) shown.add(id as SoundKind);
      updateKinds();
      draw();
    },
  });
  const kindButtons = soundKinds.map(kind => {
    const control = kindLayers.button(kind.id)!;
    control.classList.add('sound-bar-button');
    control.dataset.kind = kind.id;
    return { kind: kind.id, control };
  });
  const tunedFilter = barButton('Sources réglées seulement', 'filter', () => {
    tunedOnly = !tunedOnly;
    updateKinds();
    draw();
  }, 'Seulement les sources dont le son, le volume, la portée ou la transmission ont été réglés');
  function updateKinds() {
    for (const { kind } of kindButtons) kindLayers.set(kind, shown.has(kind));
    tunedFilter.setAttribute('aria-pressed', String(tunedOnly));
    filterKey = '';
  }
  /** Shows a type again: a source one is sent to is never hidden by a filter. */
  function reveal(kind: SoundKind) {
    shown.add(kind);
    tunedOnly = false;
    updateKinds();
  }
  kindBar.append(...kindLayers.element.children, tunedFilter);
  updateKinds();
  showLibrary();
  // « Robot » : the sounds of its actions belong to the level, not to a place of the plan.
  const robotNode = glyphButton('Robot · actions, chocs, roulement', 'robot', () => {
    chooseTab(tabs.find(tab => tab.id === 'materials')!, true);
    selectSlot(slot && slot.at !== 'cue' ? slot : { at: 'action', key: 'bump' });
  });
  robotNode.classList.add('sound-robot-node');
  // « Sons programmés » (SONS-CACHES): the sounds written in clips, reactions, terminals and gestures.
  function openScripted() {
    robot = true;
    scripted = true;
    setPlacement(false);
    draw();
  }
  const scriptedNode = glyphButton('Sons programmés · animations, réactions', 'loop', openScripted);
  scriptedNode.classList.add('sound-robot-node');
  scriptedNode.dataset.scriptedSounds = '';
  // « Ajouter » : the points one can put on the plan, by their full names.
  const addPoint = (label: string, kind: typeof placingKind, title: string, noise = false, music = false) => {
    const control = glyphButton(label, soundKinds.find(part => part.id === kind)!.glyph, () => {
      closePops();
      placingKind = kind;
      placingNoise = noise;
      placingMusic = music ? RONDE_DE_NUIT : undefined;
      robot = false;
      reveal(kind);
      draw();
      setPlacement(true);
    });
    control.title = title;
    control.dataset.kind = kind;
    return control;
  };
  const addPane = el('div', { className: 'sound-pop sound-add', hidden: true, role: 'group', ariaLabel: 'Ajouter un point sonore' },
    el('p', { className: 'sound-result-count' }, 'Choisissez un point, puis cliquez sur le plan pour le poser sur l’étage affiché.'),
    addPoint('Haut-parleur de ZIA (annonce)', 'zia', 'Un haut-parleur qui lit une annonce et sa mélodie, sur son entrée ou à l’interaction'),
    addPoint('Son continu (boucle)', 'continuous', 'Un son de décor répété dès le démarrage du niveau ; la cadence se règle ensuite dans ses réglages'),
    addPoint('Point sonore (bruit de fond)', 'continuous', 'Un point invisible qui souffle ou ronronne sans arrêt (ventilation, machine, eau, vent, bourdon), entendu dans sa portée', true),
    addPoint('Musique de fond', 'continuous', 'Un haut-parleur qui joue une musique à quatre pistes en boucle : une musique prête, à changer pour une autre de la liste ou pour un fichier MIDI', false, true),
    addPoint('Haut-parleur d’ambiance', 'ambience', 'Un son de décor joué une fois : au démarrage, à l’entrée d’une zone ou sur commande'),
    glyphButton('Point d’écoute', 'robot', () => { closePops(); setPlacement(true, undefined, false, true); }));
  // SONS-2 (notes 67 and 68): « Ajouter » and « Diagnostic » are tools of the bar, as in Construire.
  const pops: { button: HTMLButtonElement; pop: HTMLElement }[] = [];
  function closePops(except?: HTMLElement) {
    for (const { button: opener, pop } of pops) {
      if (pop === except) continue;
      pop.hidden = true;
      opener.setAttribute('aria-expanded', 'false');
    }
  }
  const popTool = (label: string, glyph: IconName, pop: HTMLElement, data: string, opened?: () => void) => {
    const opener = barButton(label, glyph, () => {
      closePops(pop);
      pop.hidden = !pop.hidden;
      opener.setAttribute('aria-expanded', String(!pop.hidden));
      if (pop.hidden) return;
      opened?.();
      // Its button far to the left (the bar on two lines): the panel stays over the plan.
      pop.style.right = '';
      const hidden = dock.getBoundingClientRect().left + 4 - pop.getBoundingClientRect().left;
      if (hidden > 0) pop.style.right = `${-hidden}px`;
    });
    opener.classList.add('sound-pop-tool');
    opener.dataset[data] = '';
    opener.setAttribute('aria-expanded', 'false');
    pops.push({ button: opener, pop });
    return el('span', { className: 'sound-pop-anchor' }, opener, pop);
  };
  const addTool = popTool('Ajouter un point sonore', 'plus', addPane, 'soundAdd');
  const diagnosticTool = popTool('Diagnostic', 'sliders', diagnosticPop, 'soundDiagnostic', () => { budgetLine.close(); showDiagnostic(); });
  // The diagnostic says what the sounds cost: its button sits on the line « Sons » of the budget.
  diagnosticTool.classList.add('sound-diagnostic-anchor');
  budgetLine.element.append(diagnosticTool);
  host.ownerDocument.addEventListener('pointerdown', event => {
    if (!(event.target instanceof Node) || pops.some(({ button: opener, pop }) => opener.contains(event.target as Node) || pop.contains(event.target as Node))) return;
    // A dialog opened from a panel (« Optimiser le niveau ») keeps it open.
    if ((event.target as Element).closest?.('dialog')) return;
    closePops();
  });
  host.ownerDocument.addEventListener('keydown', event => { if (event.key === 'Escape' && pops.some(({ pop }) => !pop.hidden)) closePops(); });
  map.append(canvas, pickedArea, triggerArea, zones, reachPreview, speakerZone, listenerPin, origins, pins, speakerPreview, reachReadout, speakerReadout, el('div', { className: 'ground-layer' }, groundLayer.element, groundLegend), under, corner.element);
  // Centre: one row above the plan (types of points on the left, tools on the right), then the plan.
  dock.replaceChildren(
    el('div', { className: 'sound-bar' }, kindBar,
      el('div', { className: 'sound-plan-actions', role: 'group', ariaLabel: 'Outils du plan sonore' },
        addTool, moveSpeaker, editSource, setReach, showZones, openDoors, setListener, clearListener)),
    placement, map, recipe, coverage);
  // Left panel of the Lab: the sources shown, the library and the points to add, one tab each.
  const tabs = [
    { id: 'sources', label: 'Sources', pane: el('div', { className: 'sound-tab-pane sound-sources' },
      search, el('div', { className: 'sound-filter-status' }, resultCount, clearFilters), robotNode, scriptedNode, sources) },
    { id: 'library', label: 'Bibliothèque', pane: libraryPane },
    { id: 'create', label: 'Création', pane: creationPane() },
    { id: 'materials', label: 'Robot', pane: materials.pane },
  ].map(tab => {
    const button = el('button', { type: 'button', role: 'tab' }, tab.label);
    // Stable hook of the tab for the e2e suite (docs/114): the label may change.
    button.dataset.soundTab = tab.id;
    return { ...tab, button };
  });
  const chooseTab = (chosen: typeof tabs[number], keep = false) => {
    for (const tab of tabs) {
      tab.button.setAttribute('aria-selected', String(tab === chosen));
      tab.button.tabIndex = tab === chosen ? 0 : -1;
      tab.pane.hidden = tab !== chosen;
    }
    if (chosen.id === 'materials') materials.refresh();
    if (chosen.id === 'library') showLibrary();
    if (keep) prefs.set('tab', tabs.indexOf(chosen));
  };
  tabs.forEach((tab, index) => {
    tab.pane.setAttribute('role', 'tabpanel');
    tab.pane.setAttribute('aria-label', tab.label);
    tab.button.onclick = () => chooseTab(tab, true);
    tab.button.onkeydown = event => {
      const next = tabs[tabStep(event.key, index, tabs.length) ?? -1];
      if (!next) return;
      event.preventDefault();
      // The plan's own arrow keys must not also answer.
      event.stopPropagation();
      chooseTab(next, true);
      next.button.focus();
    };
  });
  libraryPane.append(library.element, libraryTunes.element);
  chooseShelf(libraryShelf);
  chooseTab(tabs[prefs.number('tab', 0, 0, tabs.length - 1)] ?? tabs[0]!);
  const leftPane = el('div', { className: 'sound-left', hidden: true },
    el('div', { className: 'studio-left-tabs', role: 'tablist', ariaLabel: 'Sources, bibliothèque, création et sons du robot' }, ...tabs.map(tab => tab.button)),
    ...tabs.map(tab => tab.pane));
  // Right panel of the Lab: the inspector of the selected source, over the whole height.
  const contact = contactPanel({ value: slotText, play: listenSlot, select: selectSlot });
  const rightPane = el('section', { className: 'sound-right sound-inspector', ariaLabel: 'Réglages de la source', hidden: true },
    el('header', {}, sourceName, sourceType),
    // One column, top to bottom: the sounds of the source by usage, what the listening point hears
    // of it, its volume and reach, what it is as a speaker, then its tools (lot SO-U3).
    el('div', { className: 'sound-source-scroll' }, eventActions, listenerTools, chooser.element, inspector, contact.element, sourceTools),
    el('footer', { className: 'sound-playback' }, field('Volume d’écoute', level), volumeValue, stop, status));
  /** Edits the reach on the plan, on the storey of the source. */
  function reachOnPlan(source: Entity) {
    const room = editor.document;
    if (!room) return;
    if (storey !== floorOf(room, source)) {
      storey = floorOf(room, source);
      view = undefined;
      draw();
    }
    setReach.click();
  }
  const sides = [
    { pane: leftPane, panel: host.querySelector<HTMLElement>('[data-panel="left"]')!, edge: host.querySelector<HTMLButtonElement>('[data-toggle-panel="left"]')!, name: 'Sources et bibliothèque' },
    { pane: rightPane, panel: host.querySelector<HTMLElement>('[data-panel="right"]')!, edge: host.querySelector<HTMLButtonElement>('[data-toggle-panel="right"]')!, name: 'Réglages de la source' },
  ].map(side => ({ ...side, label: side.edge.getAttribute('aria-label') ?? '', title: side.edge.title }));
  for (const side of sides) side.panel.append(side.pane);

  sourceTools.append(locate, settingsActions);

  function draw(mapOnly = false) {
    const room = editor.document;
    if (!on || !room) return;
    if (previous !== room) {
      const nextStorey = Math.min(storey, room.floorPlan ? storeyCount(room.floorPlan) - 1 : 0);
      if (previous?.id !== room.id || nextStorey !== storey) view = undefined;
      // Every change gives a whole new document: what is kept is told apart by value, not by object.
      // Without a floor plan, the plan shown is the box of the level round its objects.
      const nextPlan = JSON.stringify(room.floorPlan ?? [roomBounds(room), room.spawn, room.title]);
      const planChanged = previous?.id !== room.id || planKey !== nextPlan;
      planKey = nextPlan;
      if (planChanged) geometryByStorey.clear();
      filterKey = '';
      storey = nextStorey;
      const nextLibrary = JSON.stringify(room.settings?.soundLibrary ?? null);
      const refreshLibrary = !previous || libraryKey !== nextLibrary;
      libraryKey = nextLibrary;
      previous = room;
      if (refreshLibrary) showLibrary();
      showDiagnostic();
      barriers = soundBarriers(room.entities);
      const nextBarriers = barriers.map(barrier => `${barrier.id}:${barrier.position.join()}:${barrier.size.join()}:${barrier.angle ?? ''}:${barrier.structure ?? ''}:${barrier.mechanism?.type ?? ''}:${barrier.colliders ? JSON.stringify(barrier.colliders) : ''}`).join(';');
      if (barrierKey !== nextBarriers || zoneCache.size > 400) zoneCache.clear();
      barrierKey = nextBarriers;
      owners = roomOwners(room);
      // The second leaf of a double door sounds with the first: one source per door.
      kinds = new Map(room.entities.filter(entity => isSoundSource(entity) && !(isPlanDoorLeaf(entity) && entity.id.startsWith('plan-leaf-'))).map(entity => [entity.id, soundKindOf(room, entity)]));
      for (const { kind } of kindButtons) {
        let total = 0;
        for (const value of kinds.values()) if (value === kind) total++;
        kindLayers.count(kind, total);
      }
      if (listener?.roomId !== room.id) listener = undefined;
      if (planChanged) {
        storeyTotal = room.floorPlan ? storeyCount(room.floorPlan) : 1;
        corner.setStoreys(Array.from({ length: storeyTotal }, (_, index) => storeyLabel(room.floorPlan ?? {}, index)));
        shownStorey = -1;
        shownHeard = 'none yet';
      }
    }
    if (shownStorey !== storey) {
      shownStorey = storey;
      corner.show(storey);
    }
    if (!mapOnly) {
      drawnRoom = room;
      drawnSelection = editor.selection;
    }
    let restoreField: string | null | undefined;
    const focused = document.activeElement;
    const focusedList = focused?.closest<HTMLElement>('.sound-pins, .sound-source-list');
    const focusedId = focused instanceof HTMLElement ? focused.dataset.soundSource : undefined;
    const selected = editor.selection;
    const query = searchKey(search.value.trim());
    const nextFilter = `${[...shown].join()}|${tunedOnly}|${query}`;
    if (filterKey !== nextFilter) {
      filterKey = nextFilter;
      entries = room.entities.filter(entity => {
        const kind = kinds.get(entity.id);
        return kind !== undefined && shown.has(kind) && (!tunedOnly || soundTuned(entity)) &&
          (!query || searchKey(`${entity.label ?? ''} ${entity.id}`).includes(query));
      });
    }
    if (!mapOnly) {
      if (budgetRoom !== room) {
        budgetRoom = room;
        budgetLine.render(soundBudget(room));
      }
      clearFilters.hidden = !search.value;
      resultCount.textContent = entries.length === 0 ? '' : `${entries.length} source${entries.length === 1 ? '' : 's'}`;
      const row = (entity: Entity) => {
        const control = button(entity.label ?? entity.id, () => {
          if (storey !== floorOf(room, entity)) view = undefined;
          storey = floorOf(room, entity);
          const same = !robot && editor.selection?.id === entity.id;
          robot = false;
          editor.select(entity.id);
          // Leaving « Robot » for the source already selected: no change of selection to redraw on.
          if (!same) draw();
        });
        control.dataset.soundSource = entity.id;
        control.dataset.kind = kindOf(entity);
        control.insertAdjacentHTML('afterbegin', icon(soundKinds.find(kind => kind.id === control.dataset.kind)!.glyph));
        control.setAttribute('aria-pressed', String(!robot && entity.id === selected?.id));
        return control;
      };
      // Storey, room, source: the rooms of the floor plan as in the tree of « Construire ».
      const groups = sourceGroups(room, owners, entries, entity => floorOf(room, entity));
      if (listedSelection !== selected?.id && selected) {
        const holder = groups.find(group => group.sources.some(entity => entity.id === selected.id));
        if (holder) folded.delete(holder.key);
      }
      // The tree is built again only when what it lists changed; a selection just moves its mark.
      const nextTree = JSON.stringify([!!query, groups.map(group => [group.key, group.label, folded.has(group.key),
        storeyTotal > 1 ? storeyLabel(room.floorPlan ?? {}, group.storey) : '',
        group.sources.map(entity => [entity.id, entity.label ?? '', kindOf(entity), floorOf(room, entity)])])]);
      if (nextTree === shownTree) {
        for (const control of sources.querySelectorAll<HTMLButtonElement>('button[data-sound-source]')) {
          const pressed = String(!robot && control.dataset.soundSource === selected?.id);
          if (control.getAttribute('aria-pressed') !== pressed) control.setAttribute('aria-pressed', pressed);
        }
      } else {
        shownTree = nextTree;
        const listScroll = sources.scrollTop;
        let headed = -1;
        sources.replaceChildren(...groups.flatMap(group => {
          const node = el('details', { className: 'sound-source-group', open: !!query || !folded.has(group.key) },
            el('summary', {}, group.label, el('small', {}, String(group.sources.length))), ...group.sources.map(row));
          node.ontoggle = () => {
            if (query) return;
            if (node.open) folded.delete(group.key);
            else folded.add(group.key);
          };
          const heading = storeyTotal > 1 && headed !== group.storey ? [el('h3', {}, storeyLabel(room.floorPlan ?? {}, group.storey))] : [];
          headed = group.storey;
          return [...heading, node];
        }));
        sources.scrollTop = listScroll;
        if (!entries.length) sources.textContent = query ? 'Aucune source correspondante.' : 'Aucun objet sonore dans ce niveau. « + », au-dessus du plan, en pose un ; portes, boutons et machines de Construire arrivent ici avec leur son.';
      }
      // Leaving the source closes the choice of its sound; so does an object taken out of the level.
      if (slot && ((slot.at === 'cue' && (robot || selected?.id !== slot.id)) || (slot.at === 'object' && !room.entities.some(entity => slot?.at === 'object' && entity.id === slot.id)))) slot = undefined;
      if (robot && !scripted && !slot) slot = { at: 'action', key: 'bump' };
      if (!robot && slot && slot.at !== 'cue') slot = undefined;
      if (!materials.pane.hidden) materials.refresh();
      robotNode.setAttribute('aria-pressed', String(robot && !scripted));
      scriptedNode.setAttribute('aria-pressed', String(robot && scripted));
      if (listedSelection !== selected?.id) {
        listedSelection = selected?.id;
        const row = sources.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
        if (row && row.offsetTop < sources.scrollTop) sources.scrollTop = row.offsetTop;
        if (row && row.offsetTop + row.offsetHeight > sources.scrollTop + sources.clientHeight) {
          sources.scrollTop = row.offsetTop + row.offsetHeight - sources.clientHeight;
        }
      }
      // A background music (MUSIQUE-1) announces nothing: no chime to set.
      const cues = selected && !(selected.mechanism?.type === 'speaker' && selected.mechanism.music?.loop) ? cuesOf(selected) : [];
      const active = !robot && !!selected && isSoundSource(selected) && entries.some(entity => entity.id === selected?.id) ? selected : undefined;
      const place = scripted && robot ? undefined : slot;
      sourceName.textContent = robot ? (scripted ? 'Sons programmés' : slotName(slot!)) : active ? active.label ?? active.id : '';
      const activeKind = active && soundKinds.find(kind => kind.id === kindOf(active));
      if (activeKind) sourceType.dataset.kind = activeKind.id;
      else delete sourceType.dataset.kind;
      sourceType.hidden = !active && !robot;
      sourceType.textContent = robot ? (scripted ? 'Sons joués par les animations, les réactions, le terminal et les gestes de R-01, là où est le robot' : slot!.at === 'object' ? 'Robot · choc de cet objet seulement' : 'Robot · pour tout le niveau') : active
        ? `${activeKind?.label ?? ''} · ${active.mechanism?.type === 'speaker' ? 'Haut-parleur' : 'Mécanisme'}${storeyTotal < 2 ? '' : ` · ${storeyLabel(room.floorPlan ?? {}, floorOf(room, active))}`}`
        : '';
      // Anything else chosen on the plan: what R-01 makes heard with it (docs/237).
      const other = !robot && !active ? selected : undefined;
      if (other) {
        sourceName.textContent = other.label ?? other.id;
        sourceType.hidden = false;
        sourceType.textContent = `${other.structure ? 'Bâtiment' : 'Objet'}${storeyTotal < 2 ? '' : ` · ${storeyLabel(room.floorPlan ?? {}, floorOf(room, other))}`}`;
      }
      contact.refresh(room, robot || place ? undefined : active ?? other, !!active);
      locate.hidden = !active;
      sourceTools.hidden = !active;
      settingsActions.hidden = !active;
      pasteSettings.disabled = !active || !copiedSettings;
      clearListener.hidden = !listener;
      listenerTools.hidden = !listener;
      openDoors.hidden = !barriers.some(entity => entity.mechanism?.type === 'door');
      inspectCoverage.hidden = !listener;
      pathInfo.hidden = !listener || !active;
      if (listener && active) {
        const obstacles: string[] = [];
        const gain = spatialSoundGain(active, listener.position, barriers, isPreviewDoorOpen, active.position,
          (obstacle, transmission, open) => {
            const label = obstacle.label ?? obstacle.id;
            obstacles.push(`${label}${open ? ' (ouverte)' : ''} · ${Math.round(transmission * 100)} % transmis`);
          });
        const distance = Math.hypot(active.position[0] - listener.position[0],
          active.position[1] - listener.position[1], active.position[2] - listener.position[2]);
        listenerInfo.textContent = `${distance.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m · ${Math.round(gain * 100)} % au point d’écoute`;
        const reachGain = soundGainAt(active.position, listener.position, 1, active.soundReach);
        pathInfo.textContent = active.soundGain === 0 ? 'Volume de la source à zéro.'
          : reachGain === 0 ? 'Point d’écoute hors de portée.'
          : obstacles.length ? obstacles.join(' / ') : 'Trajet direct dégagé.';
      } else {
        pathInfo.textContent = '';
        listenerInfo.textContent = listener ? `Point d’écoute · ${storeyLabel(room.floorPlan ?? {}, listener.storey)}` : '';
      }
      moveSpeaker.disabled = active?.mechanism?.type !== 'speaker';
      editSource.disabled = !active;
      setReach.disabled = !active || floorOf(room, active) !== storey;
      const acousticsOpen = acousticSelection === active?.id
        ? inspector.querySelector<HTMLDetailsElement>('[data-sound-transmission]')?.open : undefined;
      acousticSelection = active?.id;
      // The control that had the focus keeps it through the redraw an edit causes.
      const focusKey = document.activeElement instanceof HTMLElement && rightPane.contains(document.activeElement)
        ? document.activeElement.dataset.soundField : undefined;
      const keyed = <T extends HTMLElement>(control: T, key: string) => {
        control.dataset.soundField = key;
        return control;
      };
      const update = (entity: Entity) => {
        const latest = editor.document;
        if (latest) editor.commit({ ...latest, entities: latest.entities.map(item => item.id === entity.id ? entity : item) });
      };
      // One block per usage: when the sound plays, which sound it is, hear it, edit it.
      eventActions.replaceChildren(...(active && cues.length ? [el('h3', {}, cues.length > 1 ? 'Sons de la source' : 'Son de la source')] : []),
        ...(active ? cues : []).map(cue => {
          const source = active!;
          const effective = resolveCue(cue, source.soundCues?.[cue]);
          const choice = assignmentField(room, usageOf(source, cue), cue, source.soundCues?.[cue], replacement => {
            const soundCues = { ...source.soundCues };
            if (replacement === undefined) delete soundCues[cue];
            else soundCues[cue] = replacement;
            update({ ...source, soundCues: Object.keys(soundCues).length ? soundCues : undefined });
          }, originName(source, cue));
          // A voice of its own (docs/199): heard as in the game, set in the sheet of the object.
          const own = effective === cue ? ownSoundName(source, cue) : undefined;
          keyed(choice.querySelector('select')!, `sound:${cue}`);
          const play = keyed(glyphButton('', 'sound', () => { if (own) void listenOwn(source, cue); else if (effective) listen(effective, undefined, source); }), `play:${cue}`);
          play.disabled = !effective;
          play.setAttribute('aria-label', effective ? `Écouter ${own ?? soundLabel(effective)}` : 'Aucun son à écouter');
          play.title = effective ? `Écouter ${own ?? soundLabel(effective)}` : 'Usage sans son';
          const edit = keyed(glyphButton('', 'sliders', () => { if (effective) editCue(effective); }), `edit:${cue}`);
          edit.disabled = !effective || own !== undefined;
          edit.dataset.editEvent = cue;
          edit.setAttribute('aria-label', effective ? `Modifier le son ${soundLabel(effective)}` : 'Aucun son à modifier');
          edit.title = own ? 'Sa hauteur, son débit et son grain se règlent dans la fiche de l’objet (Construire)' : effective ? `Modifier ${soundLabel(effective)} pour ce niveau (tous les objets qui le jouent)` : 'Usage sans son';
          const choose = keyed(glyphButton('Toute la bibliothèque', 'folder', () => selectSlot({ at: 'cue', id: source.id, cue })), `choose:${cue}`);
          choose.dataset.chooseSound = cue;
          choose.className = 'sound-usage-choose';
          choose.setAttribute('aria-pressed', String(place?.at === 'cue' && place.cue === cue));
          return el('div', { className: 'sound-usage' }, choice, play, edit, choose);
        }));
      if (activeKind) eventActions.dataset.kind = activeKind.id;
      else delete eventActions.dataset.kind;
      eventActions.hidden = robot || !!other;
      if (!active) eventActions.textContent = 'Choisissez une source sur le plan ou dans l’arbre, ou un objet sur le plan, pour régler ses sons.';
      // A conveyor or a machine with no sound on its signal (SONS-CACHES): it only hums while it runs.
      else if (!cues.length && !(active.mechanism?.type === 'speaker' && active.mechanism.music)) eventActions.append(el('h3', {}, 'Son de la source'), el('p', { className: 'sound-source-type' },
        active.mechanism?.type === 'conveyor' ? 'Aucun son de manœuvre : le tapis fait son bruit tant qu’il défile (bruit de fond ci-dessous, son de machine pour le remplacer).'
          : 'Aucun son de manœuvre : seulement son bruit en marche, réglé ci-dessous.'));
      inspector.replaceChildren();
      chooser.refresh();
      inspector.hidden = !!place;
      sourceTools.hidden = !active || !!place;
      // Nothing chosen: the column says what the level's sounds cost (SONS-5, docs/103).
      if (!active && !robot && !other) inspector.append(budgetSummary(room));
      if (robot && scripted) {
        const found = scriptedSounds(room);
        if (!found.length) inspector.append(el('p', { className: 'sound-source-type' }, 'Aucune animation, réaction ou geste ne joue de son dans ce niveau.'));
        else inspector.append(el('p', { className: 'sound-source-type' }, 'Chaque son écrit dans une séquence. Le choix ici change la séquence ; « Modifier » change ce son pour tout le niveau.'));
        let atelier = '';
        found.forEach((sound, index) => {
          if (sound.atelier !== atelier) { atelier = sound.atelier; inspector.append(el('h3', {}, atelier)); }
          const select = keyed(el('select', { ariaLabel: `Son de ${sound.owner}` }, ...animationCues.map(cue => el('option', { value: cue, selected: cue === sound.cue }, labels[cue]))), `scripted:${index}`);
          select.dataset.scriptedSound = sound.path.join('.');
          select.onchange = () => {
            const latest = editor.document;
            if (latest) editor.commit(withScriptedCue(latest, sound, select.value as AnimationCue));
          };
          const play = keyed(glyphButton('', 'sound', () => listen(sound.cue)), `scripted-play:${index}`);
          play.setAttribute('aria-label', `Écouter ${labels[sound.cue]}`);
          play.title = `Écouter ${labels[sound.cue]}`;
          const edit = keyed(glyphButton('', 'sliders', () => editCue(sound.cue)), `scripted-edit:${index}`);
          edit.setAttribute('aria-label', `Modifier le son ${labels[sound.cue]}`);
          edit.title = `Modifier ${labels[sound.cue]} pour ce niveau (tous les objets qui le jouent)`;
          const row = el('div', { className: 'sound-usage' }, field(sound.owner, select), play, edit);
          const target = openLogic && scriptedOpen(room, sound);
          if (target) {
            const go = keyed(button('↗', () => openLogic(target)), `scripted-open:${index}`);
            go.dataset.scriptedOpen = target.at;
            go.setAttribute('aria-label', `Ouvrir « ${sound.owner} » dans « ${sound.atelier} »`);
            go.title = `Ouvrir « ${sound.owner} » dans « ${sound.atelier} »`;
            row.classList.add('is-linked');
            row.append(go);
          }
          inspector.append(row);
        });
      }
      if (active) {
        const volume = keyed(el('input', { type: 'range', min: '0', max: '100', value: String(Math.round((active.soundGain ?? 1) * 100)) }), 'gain');
        const volumeReadout = el('span', { className: 'sound-volume-value', ariaHidden: 'true' }, `${volume.value} %`);
        volume.oninput = () => { volumeReadout.textContent = `${volume.value} %`; };
        volume.onchange = () => update({ ...active, soundGain: volume.valueAsNumber / 100 });
        const reach = el('input', { type: 'number', min: String(MIN_SOUND_REACH), max: String(MAX_SOUND_REACH), step: '0.1',
          value: active.soundReach === undefined ? '' : String(active.soundReach), placeholder: 'Illimitée' });
        reach.onchange = () => {
          if (reach.reportValidity()) update({ ...active, soundReach: reach.value === '' ? undefined : reach.valueAsNumber });
        };
        keyed(reach, 'reach');
        // One reach for the object, whatever the usage (greg, 2026-12-12): typed here or drawn on the plan.
        const onPlan = keyed(glyphButton('', 'ratio', () => reachOnPlan(active)), 'reach-plan');
        onPlan.setAttribute('aria-label', 'Régler la portée sur le plan');
        onPlan.title = 'Régler la portée sur le plan : un cercle à tirer autour de la source';
        // A continuous sound of the object (SO-U6): heard within its reach while the level runs.
        // A conveyor rubs by itself (SONS-1): its « none » is that rub, said as such.
        const usual = active.mechanism?.type === 'conveyor' && !active.soundEvents?.run ? `D’office · ${SOUND_LOOP_LABELS.tapis}` : 'Aucun';
        const loop = keyed(el('select', {}, el('option', { value: '' }, usual),
          ...SOUND_LOOPS.map(kind => el('option', { value: kind }, SOUND_LOOP_LABELS[kind]))), 'loop');
        loop.value = active.soundLoop?.kind ?? '';
        loop.onchange = () => {
          const kind = SOUND_LOOPS.find(item => item === loop.value);
          const changed = { ...active, soundLoop: kind ? { ...active.soundLoop, kind } : undefined };
          // Without its noise, a sound point comes out of the wings: an ordinary visible speaker.
          if (!kind) { delete changed.soundLoop; delete changed.backstage; }
          update(changed);
        };
        const tryLoop = keyed(glyphButton('Écouter 3 s', 'sound', () => {
          const kind = playsLoop(active) ? loopKindOf(active) : undefined;
          if (!kind) return;
          player.loops([{ id: 'preview', kind, gain: (active.soundLoop?.gain ?? 1) * level.valueAsNumber / 100, muffled: false }]);
          stop.disabled = false;
          const told = `Préécoute · ${SOUND_LOOP_LABELS[kind]}`;
          status.textContent = told;
          window.setTimeout(() => {
            player.loops([]);
            if (status.textContent !== told) return;
            status.textContent = '';
            stop.disabled = !musicTried;
          }, 3000);
        }), 'loop-play');
        tryLoop.disabled = !playsLoop(active) || (!active.soundLoop && !!active.soundEvents?.run);
        const background = [el('h3', {}, 'Bruit de fond'), el('div', { className: 'sound-field-row' }, field('En boucle', loop), tryLoop)];
        // A sound point is there for its background noise: first, over the sounds it may also play.
        if (active.mechanism?.type === 'speaker' && active.soundLoop) eventActions.prepend(...background);
        else inspector.append(...background);
        // The three phases of a machine (audio v2, A5): made from an industrial component.
        if (active.mechanism && active.mechanism.type !== 'speaker') {
          const phases = Object.keys(active.soundEvents ?? {}).length;
          const machine = keyed(glyphButton(phases ? 'Modifier le son de machine' : 'Créer un son de machine', 'sliders', () => {
            openMachineSounds({ dialog: recipe, room: () => editor.document, commit: next => editor.commit(next), level: () => level.valueAsNumber / 100 },
              active, id => editZzfx(id));
          }), 'machine');
          inspector.append(el('h3', {}, 'Son de machine'), el('div', { className: 'sound-field-row' }, machine),
            el('p', { className: 'sound-source-type' }, phases
              ? `${phases} phase${phases > 1 ? 's' : ''} : le démarrage et l’arrêt jouent à la place des sons de mise en marche et d’arrêt ci-dessus, la marche en boucle tant que l’objet tourne.`
              : 'Démarrage, marche en boucle et arrêt, faits à partir d’un moteur, d’un vérin, d’un convoyeur…'));
        }
        inspector.append(el('h3', {}, 'Volume et portée'),
          el('div', { className: 'sound-field-row' }, field('Volume en jeu', volume), volumeReadout),
          el('div', { className: 'sound-field-row' }, field('Portée (m)', reach), onPlan),
          el('p', { className: 'sound-source-type' }, active.soundReach === undefined
            ? 'Portée illimitée : entendu partout, selon les murs.'
            : `Inaudible au-delà de ${active.soundReach.toLocaleString('fr-FR')} m, pour tous les sons de cette source.`));
        const transmission = active.soundTransmission ?? DEFAULT_SOUND_TRANSMISSION;
        // The other storeys its sound gets to: the floor setting shows only when one is close enough,
        // and the settings open by themselves then, until the author folds them.
        const touched = storeyReach(room.floorPlan, active).filter(item => item.touches);
        const acoustics = el('details', { open: acousticsOpen ?? touched.length > 0 }, el('summary', {}, 'Transmission acoustique'));
        acoustics.dataset.soundTransmission = '';
        const floorShare = active.soundTransmission?.floor ?? DEFAULT_SOUND_TRANSMISSION.floor;
        const saveTransmission = (next: { wall: number; openDoor: number; floor?: number | undefined }) => {
          const floor = next.floor ?? DEFAULT_SOUND_TRANSMISSION.floor;
          const usualFloor = floor === DEFAULT_SOUND_TRANSMISSION.floor;
          const usual = next.wall === DEFAULT_SOUND_TRANSMISSION.wall && next.openDoor === DEFAULT_SOUND_TRANSMISSION.openDoor && usualFloor;
          update({ ...active, soundTransmission: usual ? undefined
            : { wall: next.wall, openDoor: next.openDoor, ...(usualFloor ? {} : { floor }) } });
        };

        // 20 % through a wall unless the author says otherwise (greg, answer 151); 0 cuts it.
        for (const [key, label] of [['wall', 'Volume transmis par un mur ou une porte fermée (%)'], ['openDoor', 'Volume transmis par une porte ouverte (%)']] as const) {
          const input = el('input', { type: 'number', required: true, min: '0', max: '100', step: '1',
            value: String(Math.round(transmission[key] * 100)) });
          input.onchange = () => {
            if (input.reportValidity()) saveTransmission({ ...transmission, [key]: input.valueAsNumber / 100 });
          };
          acoustics.append(field(label, input));
        }
        if (touched.length) {
          const input = keyed(el('input', { type: 'number', required: true, min: '0', max: '100', step: '1',
            value: String(Math.round(floorShare * 100)) }), 'floor');
          input.onchange = () => {
            if (input.reportValidity()) saveTransmission({ ...transmission, floor: input.valueAsNumber / 100 });
          };
          acoustics.append(field('Volume transmis par un plancher ou un plafond (%)', input));
        }
        // What the walls do to it, in words: the same thing the zones of the plan show.
        inspector.append(el('p', { className: 'sound-source-type' }, transmission.wall <= 0
          ? 'Les murs et les portes fermées l’arrêtent : il faut être dans la pièce pour l’entendre.'
          : transmission.wall >= 1
            ? 'Les murs le laissent passer en entier, sans l’assourdir.'
            : `À travers un mur ou une porte fermée : ${Math.round(transmission.wall * 100)} % du volume, assourdi${active.soundReach === undefined ? '.' : ' (zone en pointillés sur le plan).'}`));
        // Height (lot SO-U10): how far it carries on its own floor, then what it does to the storeys above and below.
        const metres = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
        const height = active.position[1] - (room.floorPlan ? floorUnder(room.floorPlan, floorOf(room, active), active.position[0], active.position[2]) : room.spawn[1]);
        if (active.soundReach !== undefined && height > 0.05) {
          const ground = groundReach(active.soundReach, height);
          inspector.append(el('p', { className: 'sound-source-type sound-height' }, ground > 0
            ? `À ${metres(height)} m du sol : au sol, le son porte à ${metres(ground)} m.`
            : `À ${metres(height)} m du sol : trop haut pour être entendu au sol avec cette portée.`));
        }
        for (const item of touched) {
          const where = Math.abs(item.storey - floorOf(room, active)) > 1 ? `« ${item.label} »` : item.side === 'above' ? `l’étage du dessus (${item.label})` : `l’étage du dessous (${item.label})`;
          const slab = item.side === 'above' ? 'plafond' : 'plancher';
          const share = floorShare <= 0 ? `Le ${slab} l’arrête : rien ne passe à ${where}.`
            : item.ground <= 0 ? `Atteint le ${slab}, sans porter jusqu’au sol de ${where}.`
            : floorShare >= 1 ? `Passe le ${slab} en entier, sans être assourdi : entendu à ${where}.`
            : `Passe le ${slab} : ${Math.round(floorShare * 100)} % du volume, assourdi, à ${where}.`;
          const line = el('p', { className: 'sound-source-type sound-storey-reach' }, share);
          line.dataset.soundStorey = String(item.storey);
          inspector.append(line);
        }
        inspector.append(acoustics);
        // Another source is chosen: the music tried on the one before stops.
        if (musicTried && musicTried.id !== active.id && musicTried.id !== LIBRARY_MUSIC) { musicTried = undefined; player.music(undefined); }
        if (active.mechanism?.type === 'speaker') {
          const mechanism = active.mechanism;
          const purpose = keyed(el('select', {},
            el('option', { value: 'system' }, 'ZIA (annonce)'),
            el('option', { value: 'ambience' }, 'Ambiance')), 'purpose');
          purpose.value = active.soundPurpose ?? 'system';
          purpose.onchange = () => {
            update({ ...active, soundPurpose: purpose.value === 'ambience' ? 'ambience' : undefined,
              soundDecor: purpose.value === 'ambience' ? active.soundDecor : undefined });
          };
          const message = keyed(el('textarea', { value: mechanism.message, maxLength: 240, rows: 2 }), 'message');
          message.onchange = () => {
            if (message.value.trim()) update({ ...active, mechanism: { ...mechanism, message: message.value } });
            else message.value = mechanism.message;
          };
          const composer = tuneComposer({ tones: mechanism.tones, tune: mechanism.tune },
            next => {
              const changed = { ...mechanism, tones: next.tones, tune: next.tune };
              if (!next.tune) delete changed.tune;
              update({ ...active, mechanism: changed });
            },
            (notes, tune, immediate) => {
              if (player.tune(notes, gainFromListener(active) * level.valueAsNumber / 100, muffledAtListener(active), tune, immediate ? 0.02 : undefined)) {
                stop.disabled = false;
                status.textContent = 'Préécoute · Mélodie';
              }
            }, keyed);
          const height = keyed(el('input', { type: 'number', step: '0.1', min: '-100', max: '100', value: String(active.position[1]) }), 'height');
          height.onchange = () => {
            if (height.checkValidity() && Number.isFinite(height.valueAsNumber)) {
              update({ ...active, position: [active.position[0], height.valueAsNumber, active.position[2]] });
            }
          };
          inspector.append(el('h3', {}, 'Haut-parleur'), field('Usage', purpose));
          if (active.soundPurpose === 'ambience') {
            const decor = keyed(el('input', { type: 'checkbox', checked: !!active.soundDecor }), 'decor');
            decor.onchange = () => update({ ...active, soundDecor: decor.checked ? true : undefined });
            inspector.append(field('Son seul, sans sous-titre', decor));
          }
          if (!active.soundDecor) inspector.append(field('Annonce', message));
          // MUSIQUE-1 (docs/136): a music of four tracks takes the place of the tune of digits.
          const light = !!audioProfileOf(designProfileOf(room.settings)).lightMusic;
          const trying = musicTried?.id === active.id && !musicTried.tune;
          tunes.refresh();
          const tunePanel = musicPanel(mechanism.music, light, music => setMusic(active.id, music), {
            playing: trying,
            toggle: music => {
              if (trying) { stop.click(); return; }
              tuneAsked++;
              startMusic(room, active, music);
              draw();
            },
            stage: musicStage?.id === active.id ? musicStage.at : undefined,
            hearAt: stage => {
              musicStage = stage === undefined ? undefined : { id: active.id, at: stage };
              const music = mechanism.music!;
              if (trying) tryMusic(room, active, music); else { tuneAsked++; startMusic(room, active, music); }
              draw();
            },
            ...(openObjectives ? { openObjectives } : {}),
            follow: music => { if (musicTried?.id === active.id && !musicTried.tune) tryMusic(room, active, music); },
          }, keyed, tunes.element, progressOf(room), (index, source) => { if (editor.document) editor.commit(withTrackSwitch(editor.document, active.id, index, source), active.id); });
          // A speaker that has a music is there for it: first, as the noise of a sound point (NOUVEL-AUTEUR).
          if (mechanism.music) eventActions.prepend(el('h3', {}, 'Musique'), tunePanel);
          else inspector.append(el('h4', {}, 'Musique'), tunePanel);
          if (!mechanism.music) inspector.append(el('h4', {}, 'Mélodie'), composer);
          inspector.append(field('Altitude (m)', height));
          if (active.soundPurpose !== 'ambience') {
            inspector.append(announcementAddress(room, active, candidate => editor.commit(candidate, active.id)));
          } else if (!mechanism.music?.loop) {
            inspector.append(ambienceTrigger(room, active, floorOf(room, active), candidate => editor.commit(candidate, active.id), openLogic));
          }
          if (mechanism.tones && !mechanism.music) {
            inspector.append(glyphButton('Écouter la mélodie', 'sound', () => {
              const cue = resolveCue('chime', active.soundCues?.chime);
              if (cue) listen(cue, undefined, active);
              if (player.tune(mechanism.tones, gainFromListener(active) * level.valueAsNumber / 100, muffledAtListener(active), mechanism.tune)) {
                stop.disabled = false;
                status.textContent = 'Préécoute · Mélodie';
              }
            }));
          }
        }
      }
      restoreField = focusKey;
    }
    // The tune heard, and where the next one goes.
    if (!mapOnly && libraryShelf === 'tunes') showLibrary();
    drawMap(room, selected);
    // The focus goes back where it was once everything is in place: one layout for the whole pass.
    if (restoreField && document.activeElement?.getAttribute('data-sound-field') !== restoreField) {
      rightPane.querySelector<HTMLElement>(`[data-sound-field="${restoreField}"]`)?.focus({ preventScroll: true });
    }
    if (focusedId && document.activeElement !== focused && (focusedList === pins || focusedList === sources)) {
      [...focusedList.querySelectorAll<HTMLButtonElement>('button')]
        .find(control => control.dataset.soundSource === focusedId)?.focus({ preventScroll: true });
    }
  }

  /** The plan and what lies on it: its picture, the zones, the pins, the marks of the tools. */
  function drawMap(room: Room, selected: Entity | undefined) {
    const viewport = size();
    if (!viewport.width || !viewport.height) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const frame = `${storey}:${viewport.width}:${viewport.height}:${ratio}`;
    let geometry = geometryByStorey.get(storey);
    if (!geometry) {
      const plan = room.floorPlan ? storeyPlan(room.floorPlan, storey) : undefined;
      geometry = plan;
      if (!geometry?.rooms.length) {
        const bounds = roomBounds(room);
        const [x, , z] = Number.isFinite(bounds.width) ? bounds.centre : room.spawn;
        const width = Number.isFinite(bounds.width) ? Math.max(1, bounds.width) : 6;
        const depth = Number.isFinite(bounds.depth) ? Math.max(1, bounds.depth) : 5;
        const fallback = singleRoomPlan();
        geometry = { ...fallback, rooms: [{ ...fallback.rooms[0]!, x: x - width / 2, z: z - depth / 2, width, depth, label: room.title }] };
      }
      geometryByStorey.set(storey, geometry);
    }
    // The furniture of the storey: the same list is kept while no rectangle of it changed.
    let objects = objectsByStorey.get(storey);
    if (objects?.room !== room) {
      const list = planObjects(room, floorLevel(room), ceilingLevel(room));
      const kept = objects && objects.list.length === list.length && objects.list.every((shown, index) => {
        const next = list[index]!;
        return shown.x === next.x && shown.z === next.z && shown.width === next.width && shown.depth === next.depth && shown.angle === next.angle && shown.color === next.color && shown.tall === next.tall && shown.flat === next.flat;
      });
      objects = { room, list: kept ? objects!.list : list };
      objectsByStorey.set(storey, objects);
    }
    if (routesRoom !== room) { routesRoom = room; routesKey = JSON.stringify(room.routes ?? []); }
    view ??= fitView(viewport, planBounds(geometry));
    // The plan is painted again only when what it shows changed: not for a volume, a sound or a selection.
    if (painted !== frame || view !== paintedView || geometry !== paintedPlan || objects.list !== paintedObjects || routesKey !== paintedRoutes) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const pixelWidth = Math.round(viewport.width * ratio);
      const pixelHeight = Math.round(viewport.height * ratio);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.save();
      drawPlan(ctx, viewport, view, geometry, { step: 1, objects: objects.list, routes: storeyRoutes(room) });
      ctx.restore();
      if (groundNoise) {
        const ground = groundObjects(room, floorLevel(room), ceilingLevel(room));
        drawGroundNoise(ctx, viewport, view, room.floorPlan ? geometry : undefined, ground);
        groundLegend.replaceChildren(...groundFamilies(room.floorPlan ? geometry : undefined, ground).map(family => {
          const chip = el('span', { className: 'ground-chip' }, SOUND_FAMILY_LABELS[family]);
          chip.style.setProperty('--family', FAMILY_COLOURS[family]);
          chip.dataset.family = family;
          return chip;
        }));
      }
      painted = frame;
      paintedView = view;
      paintedPlan = geometry;
      paintedObjects = objects.list;
      paintedRoutes = routesKey;
      // Read by the tests: how many times the plan was painted.
      map.dataset.planPaints = String(++planPaints);
    }
    const projection = view;
    if (!projection) return;
    updateReachPreview();
    drawSpeakerPreview();
    listenerPin.hidden = !listener || listener.storey !== storey;
    if (listener && !listenerPin.hidden) {
      const [x, y] = toScreen(projection, viewport, listener.position[0], listener.position[2]);
      Object.assign(listenerPin.style, { left: `${x}px`, top: `${y}px` });
    }
    pickedArea.hidden = !selected || robot || floorOf(room, selected) !== storey;
    if (selected && !pickedArea.hidden) {
      const [x, y] = toScreen(projection, viewport, selected.position[0], selected.position[2]);
      Object.assign(pickedArea.style, {
        left: `${x}px`, top: `${y}px`, width: `${selected.size[0] * projection.scale}px`, height: `${selected.size[2] * projection.scale}px`,
        rotate: `${-(selected.angle ?? 0)}deg`,
      });
    }
    const trigger = selected && !robot && entries.includes(selected) ? ambienceZone(room, selected.id) : undefined;
    triggerArea.hidden = !trigger || floorOf(room, trigger) !== storey;
    if (trigger && !triggerArea.hidden) {
      const [x, y] = toScreen(projection, viewport, trigger.position[0], trigger.position[2]);
      Object.assign(triggerArea.style, {
        left: `${x}px`, top: `${y}px`, width: `${trigger.size[0] * projection.scale}px`, height: `${trigger.size[2] * projection.scale}px`,
      });
      triggerArea.textContent = 'Zone de déclenchement';
    }
    if (ringAll !== allZones || ringSelection !== selected || ringStorey !== storey || ringRoom !== room || ringDoors !== doorsOpen) {
      ringAll = allZones;
      ringSelection = selected;
      ringStorey = storey;
      ringRoom = room;
      ringDoors = doorsOpen;
      const floor = floorLevel(room);
      // A source of another storey shows here too when its sound comes through the floor (lot SO-U10).
      const items = (allZones ? room.entities : selected ? [selected] : []).flatMap(entity => {
        if (entity.soundReach === undefined) return [];
        const zone = zoneOf(entity, floor);
        const from = floorOf(room, entity);
        return zone ? [{ entity, id: entity.id, kind: kindOf(entity), selected: entity.id === selected?.id, zone,
          ...(from === storey ? {} : { from: from > storey ? 'above' as const : 'below' as const }) }] : [];
      });
      // Each layer is rebuilt only when what it shows changed.
      if (items.length !== shownReach.length || items.some((item, index) => {
        const shown = shownReach[index]!;
        return item.id !== shown.id || item.kind !== shown.kind || item.selected !== shown.selected || item.zone !== shown.zone || item.from !== shown.from;
      })) reach.set(items);
      shownReach = items;
      const through = items.flatMap(({ entity, kind, from }) => {
        if (!from) return [];
        const home = floorOf(room, entity);
        return [{ entity, kind, from, home, name: `${entity.label ?? entity.id} · ${storeyLabel(room.floorPlan ?? {}, home)}` }];
      });
      const nextOrigins = through.map(({ entity, kind, from, home, name }) => `${entity.id}|${kind}|${from}|${home}|${name}`).join('\n');
      if (nextOrigins === shownOrigins) originControls.forEach((item, index) => { item.entity = through[index]!.entity; });
      else {
        shownOrigins = nextOrigins;
        originControls = through.map(({ entity, kind, from, home, name }) => {
          const control = button(`${from === 'above' ? '↑' : '↓'} ${storeyChip(home)}`, () => {
            storey = home;
            view = undefined;
            robot = false;
            if (editor.selection?.id === entity.id) draw();
            else editor.select(entity.id);
          }, `${name} : entendu ici à travers le ${from === 'above' ? 'plafond' : 'plancher'}`);
          control.dataset.kind = kind;
          control.dataset.soundOrigin = entity.id;
          return { entity, control };
        });
        origins.replaceChildren(...originControls.map(item => item.control));
      }
      // The chips of the other storeys where the chosen source is heard.
      const heard = new Set<number>();
      if (selected && !robot && room.floorPlan && selected.soundReach !== undefined) {
        const home = floorOf(room, selected);
        for (let index = 0; index < storeyTotal; index++) {
          if (index !== home && zoneOf(selected, storeyElevation(room.floorPlan, index))) heard.add(index);
        }
      }
      const heardKind = selected ? kindOf(selected) : undefined;
      const nextHeard = `${[...heard].join()}|${heardKind ?? ''}`;
      if (nextHeard !== shownHeard) {
        shownHeard = nextHeard;
        corner.heard(heard, heardKind);
      }
    }
    reach.place(projection, viewport);
    for (const { entity, control } of originControls) {
      const [x, y] = toScreen(projection, viewport, entity.position[0], entity.position[2]);
      Object.assign(control.style, { left: `${x}px`, top: `${y}px` });
    }
    // The pins are made again only when the sources of the storey changed; each follows its source.
    if (drawnEntries !== entries || pinStorey !== storey) {
      drawnEntries = entries;
      pinStorey = storey;
      const pinned = entries.filter(entity => floorOf(room, entity) === storey);
      const nextPins = `${storey}\n${pinned.map(entity => `${entity.id}|${entity.label ?? ''}|${kindOf(entity)}|${soundTuned(entity)}`).join('\n')}`;
      if (nextPins === shownPins) markerControls.forEach((item, index) => { item.entity = pinned[index]!; });
      else {
        shownPins = nextPins;
        markerControls = pinned.map(entity => {
          const name = entity.label ?? entity.id;
          const pin = button('', () => {
            const same = !robot && editor.selection?.id === entity.id;
            robot = false;
            editor.select(entity.id);
            if (!same) draw();
          }, name);
          pin.dataset.soundSource = entity.id;
          pin.dataset.kind = kindOf(entity);
          pin.toggleAttribute('data-tuned', soundTuned(entity));
          pin.innerHTML = icon(soundKinds.find(kind => kind.id === pin.dataset.kind)!.glyph);
          pin.setAttribute('aria-label', name);
          return { entity, pin };
        });
        pins.replaceChildren(...markerControls.map(({ pin }) => pin));
      }
    }
    for (const { entity, pin } of markerControls) {
      const [x, y] = toScreen(projection, viewport, entity.position[0], entity.position[2]);
      const pressed = String(!robot && entity.id === selected?.id);
      if (pin.getAttribute('aria-pressed') !== pressed) pin.setAttribute('aria-pressed', pressed);
      pin.style.left = `${x}px`;
      pin.style.top = `${y}px`;
    }
  }

  /** The zone of a source on a floor: worked out once for what shapes it (see `zoneCache`). */
  function zoneOf(entity: Entity, floor: number) {
    const through = entity.soundTransmission;
    const key = `${entity.id}|${floor}|${entity.position.join()}|${entity.soundReach}|${entity.soundGain === 0}|${through?.wall}|${through?.openDoor}|${through?.floor}|${doorsOpen}`;
    if (!zoneCache.has(key)) {
      zoneCache.set(key, audibleZone(entity, floor, barriers, isPreviewDoorOpen));
      // Read by the tests: how many zones were worked out.
      map.dataset.zonePasses = String(++zonePasses);
    }
    return zoneCache.get(key);
  }

  /** The floor the robot stands on, on the storey shown (its starting height in a level without a plan). */
  /** The top of what the storey shown holds: the floor of the next one. */
  function ceilingLevel(room: Room) {
    return room.floorPlan && storey + 1 < storeyTotal ? storeyElevation(room.floorPlan, storey + 1) : undefined;
  }
  /** The lines painted on the floor, the pipes and the cables of the storey shown (a floor line lies on the ground floor). */
  function storeyRoutes(room: Room) {
    const floor = floorLevel(room), ceiling = ceilingLevel(room) ?? Infinity;
    return routesOf(room.routes).filter(route => {
      if (route.profile === 'floor-line') return storey === 0;
      const points = route.points as readonly (readonly number[])[];
      const y = points.reduce((sum, point) => sum + (point[1] ?? 0), 0) / points.length;
      return y >= floor - 0.3 && y < ceiling - 0.3;
    });
  }
  /** What a click at this point of the ground chooses. */
  const pickAt = (room: Room, x: number, z: number) => pickOnPlan(room, x, z, floorLevel(room), ceilingLevel(room));
  function floorLevel(room: Room) {
    return room.floorPlan ? storeyElevation(room.floorPlan, storey) : room.spawn[1];
  }

  /** The zone of the reach being drawn, or of the speaker being moved: redone only when it changes. */
  function drawDraftZone() {
    const room = editor.document;
    const source = room && moving ? room.entities.find(entity => entity.id === moving) : undefined;
    const point = measuring ? undefined : speakerPoint;
    const range = measuring ? draftReach : source?.soundReach;
    if (!room || !source || range === undefined || (!measuring && !point)) {
      if (draftKey) reach.draft(undefined);
      draftKey = '';
      return;
    }
    const position = point ? speakerPosition(room, source, point[0], point[1], true) : source.position;
    const key = `${source.id}|${range}|${position.join()}|${doorsOpen}|${storey}`;
    if (key === draftKey) return;
    draftKey = key;
    reach.draft(audibleZone(source, floorLevel(room), barriers, isPreviewDoorOpen, range, position), kindOf(source));
  }

  function measuredSource() {
    return measuring ? editor.document?.entities.find(entity => entity.id === moving) : undefined;
  }

  function updateReachPreview() {
    drawDraftZone();
    const source = measuredSource();
    reachPreview.hidden = !source || !view;
    reachReadout.hidden = reachPreview.hidden;
    if (!source || !view) return;
    const [x, y] = toScreen(view, size(), source.position[0], source.position[2]);
    const diameter = 2 * draftReach * view.scale;
    Object.assign(reachPreview.style, { left: `${x}px`, top: `${y}px`, width: `${diameter}px`, height: `${diameter}px` });
    const label = `Portée proposée · ${draftReach.toLocaleString('fr-FR')} m`;
    if (reachReadout.textContent !== label) reachReadout.textContent = label;
  }

  function proposeReach(distance: number) {
    const next = Math.min(MAX_SOUND_REACH, Math.max(MIN_SOUND_REACH, Math.round(distance * 10) / 10));
    if (next === draftReach) return;
    draftReach = next;
    updateReachPreview();
  }

  function commitReach() {
    const room = editor.document;
    const source = measuredSource();
    if (!room || !source) { setPlacement(false); return; }
    const entities = room.entities.map(entity => entity.id === source.id ? { ...entity, soundReach: draftReach } : entity);
    if (editor.commit({ ...room, entities }, source.id)) setPlacement(false);
  }

  function groundAtPointer(event: PointerEvent, projection: PlanView) {
    const rect = map.getBoundingClientRect();
    return toGround(projection, size(), event.clientX - rect.left - map.clientLeft, event.clientY - rect.top - map.clientTop);
  }

  function speakerPosition(room: Room, entity: Entity, x: number, z: number, existing: boolean): Entity['position'] {
    const plan = room.floorPlan;
    const base = plan ? floorUnder(plan, storey, x, z) : 0;
    const origin = existing && plan ? floorUnder(plan, floorOf(room, entity), entity.position[0], entity.position[2]) : 0;
    return [x, base + entity.position[1] - origin, z];
  }

  function drawSpeakerPreview() {
    drawDraftZone();
    const room = editor.document;
    const selected = editor.selection;
    const source = moving ? (selected?.id === moving ? selected : room?.entities.find(entity => entity.id === moving)) : undefined;
    speakerPreview.hidden = !speakerPoint || !view;
    speakerZone.hidden = speakerPreview.hidden || source?.soundReach === undefined;
    speakerReadout.hidden = speakerPreview.hidden || !source;
    if (!speakerPoint || !view) return;
    const [x, y] = toScreen(view, size(), ...speakerPoint);
    const center = { left: `${x}px`, top: `${y}px` };
    Object.assign(speakerPreview.style, center);
    if (!source || !room) return;
    const reach = source.soundReach;
    if (reach !== undefined) {
      const diameter = 2 * reach * view.scale;
      Object.assign(speakerZone.style, center, { width: `${diameter}px`, height: `${diameter}px` });
    }
    const distance = reach === undefined ? 'Portée illimitée' : `Portée · ${reach.toLocaleString('fr-FR')} m`;
    const position = speakerPosition(room, source, ...speakerPoint, true);
    const gain = listener && spatialSoundGain(source, listener.position, barriers, isPreviewDoorOpen, position);
    const level = gain === undefined ? '' : ` · Au point d’écoute : ${Math.round(gain * 100)} %`;
    const label = distance + level;
    if (speakerReadout.textContent !== label) speakerReadout.textContent = label;
  }

  function placeSpeaker(x: number, z: number) {
    const room = editor.document;
    if (!room) return;
    const existing = moving ? room.entities.find(item => item.id === moving) : undefined;
    if (moving && !existing) { setPlacement(false); return; }
    const entity = existing ?? createPiece(room, 'speaker', x, z);
    if (entity.mechanism?.type !== 'speaker') return;
    const speaker: Entity = { ...entity, position: speakerPosition(room, entity, x, z, !!existing),
      ...(!existing && placingKind !== 'zia' ? { soundPurpose: 'ambience', soundDecor: true } : {}),
      // Each use its own name: the plan and the list tell them apart (docs/190).
      ...(existing ? {} : { label: freshLabel(new Set(room.entities.map(item => item.label)), placingKind === 'continuous' ? 'Son continu' : placingKind === 'ambience' ? 'Haut-parleur d’ambiance' : 'Annonce') }),
      // A sound point: nothing to see nor to bump into, only its background noise (SO-U6).
      ...(!existing && placingNoise ? { label: freshLabel(new Set(room.entities.map(item => item.label)), 'Point sonore'), solid: false, backstage: true, soundLoop: { kind: 'ventilation' as const }, soundReach: 6 } : {}),
      // A background music (MUSIQUE-1): the ready-made piece, to hear it at once.
      ...(!existing && placingMusic ? { label: freshLabel(new Set(room.entities.map(item => item.label)), 'Musique'), soundReach: 8, mechanism: { ...entity.mechanism, message: 'Musique.', music: placingMusic } } : {}) };
    const entities = existing ? room.entities.map(item => item.id === existing.id ? speaker : item) : [...room.entities, speaker];
    // « Son continu » : the speaker and the reaction that repeats it from the start of the level.
    const loop = !existing && placingKind === 'continuous' && !placingNoise && !placingMusic && entity.mechanism.type === 'speaker'
      ? [ambienceReaction(`ambiance-${crypto.randomUUID()}`, speaker, { on: 'level-starts' },
        Math.max(10, Math.ceil(announcementSeconds(entity.mechanism) + 0.1)))]
      : [];
    const next = loop.length ? { ...room, entities, reactions: [...room.reactions ?? [], ...loop] } : { ...room, entities };
    if (editor.commit(next, speaker.id)) setPlacement(false);
  }

  map.onkeydown = event => {
    if (event.key === 'Escape' && placing) { event.preventDefault(); setPlacement(false); return; }
    if (event.target !== map || !view) return;
    if (speakerPoint && event.key === 'Enter') {
      event.preventDefault();
      placeSpeaker(...speakerPoint);
      return;
    }
    if (measuring && event.key === 'Enter') {
      event.preventDefault();
      commitReach();
      return;
    }
    if (event.key === 'Enter' && placingListener && editor.document) {
      event.preventDefault();
      placeListener(editor.document, view.x, view.z);
      return;
    }
    const direction = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] } as const;
    const offset = direction[event.key as keyof typeof direction];
    if (!offset) return;
    event.preventDefault();
    if (measuring) {
      const increase = event.key === 'ArrowRight' || event.key === 'ArrowUp';
      proposeReach(draftReach + (increase ? 1 : -1) * (event.shiftKey ? 1 : 0.1));
      return;
    }
    if (speakerPoint) {
      const step = event.shiftKey ? 1 : 0.1;
      speakerPoint = [speakerPoint[0] - Math.sign(offset[0]) * step, speakerPoint[1] - Math.sign(offset[1]) * step];
      const sizeOnScreen = size();
      const [x, y] = toScreen(view, sizeOnScreen, ...speakerPoint);
      if (x < 15 || x > sizeOnScreen.width - 15 || y < 15 || y > sizeOnScreen.height - 15) {
        view = { ...view, x: speakerPoint[0], z: speakerPoint[1] };
        draw(true);
      } else drawSpeakerPreview();
      return;
    }
    view = panBy(view, offset[0], offset[1]);
    draw(true);
  };
  map.onpointerdown = event => {
    if (!view || drag || event.button > 2 || (event.target instanceof Element && event.target.closest(event.button ? '.sound-map-corner' : 'button, .sound-map-corner'))) return;
    // The right button (or the wheel's) moves the plan from anywhere, even from a source or while placing one.
    if (event.button) event.preventDefault();
    else if (placing) {
      const room = editor.document;
      if (!room) return;
      const [x, z] = groundAtPointer(event, view);
      if (placingListener) { placeListener(room, x, z); return; }
      const existing = moving ? room.entities.find(item => item.id === moving) : undefined;
      if (measuring) {
        if (existing) proposeReach(Math.hypot(x - existing.position[0], z - existing.position[2]));
        commitReach();
        return;
      }
      placeSpeaker(x, z);
      return;
    }
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, click: event.button === 0 };
    map.setPointerCapture(event.pointerId);
    map.focus({ preventScroll: true });
  };
  map.onpointermove = event => {
    if (view && drag?.pointer === event.pointerId) { movePlan(event, view, drag); return; }
    if (view && speakerPoint) {
      speakerPoint = groundAtPointer(event, view);
      redraw ??= requestAnimationFrame(() => { redraw = undefined; drawSpeakerPreview(); });
      return;
    }
    const source = measuredSource();
    if (view && source) {
      const [x, z] = groundAtPointer(event, view);
      proposeReach(Math.hypot(x - source.position[0], z - source.position[2]));
      return;
    }
    const room = editor.document;
    if (!view || !room || placing) return;
    const found = event.target instanceof Element && event.target.closest('button, .sound-map-corner') ? undefined : pickAt(room, ...groundAtPointer(event, view));
    const text = found ? `${found.label ?? found.id} · ${contactText(found)}` : PLAN_HELP;
    if (under.textContent !== text) under.textContent = text;
  };
  /** What R-01 makes heard there, in a word: the noise of its tracks on it, else its knock. */
  function contactText(entity: Entity) {
    const uses = contactSlots(entity), roll = uses.some(item => item.use === 'roll');
    if (!uses.length) return 'bruit du sol dessous';
    return `${roll ? 'roulement' : 'choc'} ${SOUND_FAMILY_LABELS[roll ? floorFamily(entity) : entityFamily(entity)].toLowerCase()}`;
  }
  map.onpointerleave = () => { under.textContent = PLAN_HELP; };
  function movePlan(event: PointerEvent, from: PlanView, held: NonNullable<typeof drag>) {
    // A hand that shakes a little still chooses the object it pressed.
    if (held.click && Math.hypot(event.clientX - held.x, event.clientY - held.y) < CLICK_SLACK) return;
    held.click = false;
    map.dataset.dragging = '';
    view = panBy(from, event.clientX - held.x, event.clientY - held.y);
    held.x = event.clientX;
    held.y = event.clientY;
    redraw ??= requestAnimationFrame(() => { redraw = undefined; draw(true); });
  }
  map.oncontextmenu = event => event.preventDefault();
  map.onwheel = event => {
    if (!view || (event.target instanceof Element && event.target.closest('.sound-map-corner'))) return;
    event.preventDefault();
    const rect = map.getBoundingClientRect();
    view = zoomAt(view, size(), event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, event.clientX - rect.left - map.clientLeft, event.clientY - rect.top - map.clientTop);
    redraw ??= requestAnimationFrame(() => { redraw = undefined; draw(true); });
  };
  /** A short press on the plan chooses what is drawn there: the inspector shows it. */
  function choose(event: PointerEvent) {
    const room = editor.document;
    const found = room && view && pickAt(room, ...groundAtPointer(event, view));
    if (!found) return;
    const kind = kinds.get(found.id);
    if (kind) reveal(kind);
    const same = !kind && !robot && editor.selection?.id === found.id;
    robot = false;
    if (editor.selection?.id !== found.id) editor.select(found.id);
    if (!same) draw();
  }
  const endDrag = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    drag = undefined;
    delete map.dataset.dragging;
  };
  map.onpointerup = event => {
    const chosen = drag?.pointer === event.pointerId && drag.click;
    endDrag(event);
    if (chosen) choose(event);
  };
  map.onpointercancel = endDrag;
  map.onlostpointercapture = endDrag;
  search.oninput = () => draw();
  const observer = new ResizeObserver(() => { mapSize = undefined; draw(true); });
  function setOn(value: boolean) {
    if (value === on) return;
    on = value;
    dock.hidden = !on;
    toggle.setAttribute('aria-pressed', String(on));
    // The Lab's panels show the atelier's sides while it is open; their edge buttons say so.
    if (on) shell.dataset.sounds = 'on';
    else delete shell.dataset.sounds;
    for (const side of sides) {
      side.pane.hidden = !on;
      side.edge.setAttribute('aria-label', on ? side.name : side.label);
      side.edge.title = on ? side.name : side.title;
    }
    if (on) {
      mapSize = undefined;
      observer.observe(map);
      draw();
    } else {
      observer.disconnect();
      setPlacement(false);
      if (recipe.open) recipe.close();
      if (coverage.open) coverage.close();
      budgetLine.close();
      if (drag && map.hasPointerCapture(drag.pointer)) map.releasePointerCapture(drag.pointer);
      drag = undefined;
      delete map.dataset.dragging;
      if (redraw !== undefined) cancelAnimationFrame(redraw);
      redraw = undefined;
      player.dispose();
      stop.disabled = true;
      status.textContent = '';
    }
  }
  const unsubscribe = editor.onChange(() => {
    if (!editor.editing) setOn(false);
    // A click here has already drawn the selection it made: nothing to draw twice.
    else if (editor.document !== drawnRoom || editor.selection !== drawnSelection) draw();
  });
  return { setOn, openScripted() { setOn(true); openScripted(); }, toggle: () => setOn(!on), dispose() { setOn(false); unsubscribe(); for (const side of sides) side.pane.remove(); budgetLine.dispose(); } };
}

export type SoundEditor = ReturnType<typeof mountSoundEditor>;
