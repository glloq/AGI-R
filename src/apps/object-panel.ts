import './inspector-sheets.css';
import { clueUpdates } from '../content/puzzles';
import { storeyCount, storeyLabel, storeyPlan, tallRoomOf, withStorey } from '../content/floor-plan-storeys';
import { roomOntoStoreys, roomTopStorey, setRoomCeiling, setRoomElevation } from '../content/room-levels';
import { roomFloorY } from '../content/room-rects';
import { placeRoom, removeWall, resizeRoom } from '../content/rooms-in-view';
import { beltCard, wireBeltCard } from './duct-belt-card';
import { levelLightSettings, patched, roomAmbiencePicker, roomAmbienceText, roomLightSettings, type LightInspectorHost } from './light-inspector';
import type { EditLight } from '../rendering/view';
import { logicTableSheet } from './logic-table-sheet';
import { tableSheet } from './table-sheet';
import { miniGameSheet } from './mini-game-sheet';
import { consoleFaces, faceIds, type FaceId } from '../content/console-faces';
import { surfacePresetPicker } from './surface-preset-picker';
import { skirtingFields, skirtingText } from './skirting-fields';
import { floorZoneFields, floorZoneText } from './floor-zone-fields';
import { wallBaseFields, wallBaseText } from './wall-base-fields';
import { ownWallsNote, wallCard, type WallScope } from './wall-card';
import { panAt, panRooms } from '../content/wall-pans';
import { movePileWall } from '../content/room-pile';
import type { Face } from '../content/surface-materials';
import { ceilingLightsPanel } from './ceiling-lights-panel';
import { isProjector } from '../content/projectors';
import { clipIds, clipNames } from '../content/screen-clips';
import { projectorSection } from './projector-panel';
import { isZiaScreenModel, ziaColours, ziaTints, ziaTintWords } from '../content/zia-screens';
import { aiCast, aiCastIds, castOf } from '../content/ai-cast';
import { DEFAULT_SCORE_LINES, SCORE_ROWS, SCORE_WHEN_WORDS, scoreLineIds, scoreLineLabel, scoreWhen, type ScoreLineId, type ScoreSettings } from '../content/score-board';
import { DEFAULT_SCORE_TITLE } from '../content/score-board';
import { GREET_REACH, screenGreets, withScreenGreeting } from '../content/screen-greet';
import { MAX_STOREY, type Entity, type FloorPlan, type Mechanism, type Room } from '../content/room';
import { roomSize } from '../content/room-edit';
import { artworkIds, artworkNames, type artworkIds as ArtworkIds } from '../content/surface-materials';
import { inspectorProfile, landingLift, mechanismNames } from '../content/inspector-profile';
import { logicMechanisms } from '../content/asset-kit';
import { mechanismTraits } from '../content/mechanism-traits';
import { normalizeAnswer } from '../content/answers';
import { defaultPositions, positionAt, positionsOfDetents, positionsText, type Positions } from '../content/positions';
import type { Comparison } from '../content/signal-compare';
import { lineOfPiece } from '../content/conveyor-line';
import { EXIT_ANSWER, EXIT_NOTE } from '../content/exit-words';
import { asLevelEnd } from '../content/level-end';
import { isLevelEnd } from '../content/unseen-volumes';
import { addDetent, facingChoices, makeTravel, mechanismFields, mechanismHints, moveDetent, removeDetent, readTravel, resizePattern, shownNumber, storedNumber, travelDirections, type Field } from '../content/mechanism-fields';
import type { mountSandboxEditor } from './sandbox-editor';
import { offeredCapabilityIds, capabilityLabels, type CapabilityId } from '../content/level-settings';
import { clerkExitsSection, puppetGesturesSection } from './clerk-panel';
import { companionLine } from './companion-panel';
import { el, field } from './dom';
import { AMBIENCE_LABELS, isAmbiencePoint } from '../content/pieces';
import { MAX_SOUND_REACH, MIN_SOUND_REACH } from '../content/sound-cues';
import { SOUND_LOOPS, type SoundLoopKind } from '../content/sound-loops';
import { levelReview, reviewCount, withHold, withLowered } from '../content/level-review';
import { characterOf } from '../content/characters';
import { modesSection, pickedMode, playsSection } from './character-modes';
import { behaviourMomentsSection, routeMomentsSection } from './character-moments';
import type { LogicOpen } from '../content/level-logic';
import type { LevelTab } from './level-dialog';
import { GIVEN, robotSettings, withCapability } from './robot-settings';

/** « À vérifier » of the room overview: this many issues, then « Tout voir ». */
const ROOM_CHECKS = 4;
/** Below this many objects of its own, a level still shows « Pour commencer ». */
const STARTING_OBJECTS = 6;
/** « Mécanismes de la salle » starts open up to this many. */
const ROOM_MECHANISMS_OPEN = 24;
import { cameraDiagrams } from './camera-panel';
import { PUSH_SPEED, PUSH_STEP, PUSH_STEP_RANGE, PushBlocks } from '../runtime/push-blocks';
import { FRAME_STYLES } from '../content/opening-frame';
import { commandedInputs } from '../content/reactions';
import { rebuiltByPlan, applyRoomTheme, doorBase, doorLook, doorMotion, doorClimbs, doorDrops, MAX_ELEVATION, MAX_ROOM_HEIGHT, planSegments, editLamp, isPlanLamp, LAMP_LOOK_SPECS, leadsNowhere, OPENING_DEFAULTS, doorRooms, planLamps, restyleDoor, robotLeaf, type DoorFrame, roomHeight, roomRaise, ROOM_RAISES, withRoomRaise, type LampLook } from '../content/floor-plan';
import { DOOR_LOOK_SPECS, doorMotionsFor, PILLAR_LOOKS, ROOM_THEMES, type DoorLook, type PillarShape, type RoomTheme } from '../content/floor-plan-data';
import { levelOptions } from '../content/duct-floors';
import { clampDuctHeight, DUCT_ELEVATIONS, DUCT_FIT_TEXT, DUCT_HEIGHTS, DUCT_LOOKS, ductClimbs, ductElevation, ductFit, ductLevels, ductHeight, ductLook, type DuctLook } from '../content/floor-plan-ducts';
import { DEFAULT_VIEW, hidesBehind, isWindow, SILL, sillOf, windowLook } from '../content/windows';
import { windowPicker, type WindowChoice } from './plan/window-picker';
import { leafless, OPENING_NEEDS_LEAF, openingCommanded, openingPart, planDoorOf, withoutOpening } from '../content/plan-openings';
import { isDuctBelt } from '../content/duct-belt';
import { coreTops, planCores, setCoreTop } from '../content/stair-cores';
import { planElementLabel, planElementOf, type PlanElement } from '../content/floor-plan-element';
import { restyleDuct, setDuctLayout } from '../content/floor-plan-ops';
import { lampPicker } from './plan/lamp-picker';
import { choiceFold } from './choice-fold';
import { doorTabs } from './plan/door-tabs';
import { hasPartsSection, placeNumbers } from './parts-panel';
import { formSection } from './form-panel';

type Editor = ReturnType<typeof mountSandboxEditor>;
type FloorPlanRoom = NonNullable<Room['floorPlan']>['rooms'][number];
type SurfaceSide = 'floor' | 'walls' | 'ceiling';

/** Outward direction of a face of a box on the ground plane (x, z); top and bottom: none. */
const FACE_GROUND: Partial<Record<Face, readonly [number, number]>> = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] };

/**
 * The room a clicked face of the plan looks into (greg, q. 891): for a wall between two rooms, the
 * one on the side of the face (the other one as `other`). A face
 * clicked on top or none: the first room of the wall.
 */

/** Kit door models that move one way only, beyond the looks of the plan (PORTES-1, docs/129). */
const MODEL_ONLY_SWINGS = new Set(['vault-door', 'porthole-door', 'low-gate']);
const MODEL_ONLY_SLIDES = new Set(['elevator-leaf']);
/**
 * Whether a door drawn with this kit model may slide (or rise) and may swing: as the look of the
 * plan that uses it allows; every motion for a model the plan does not know (or none).
 */
type PlanDoor = FloorPlan['doors'][number];
export function doorModelMotions(model: string | undefined): { readonly slide: boolean; readonly swing: boolean } {
  if (!model) return { slide: true, swing: true };
  if (MODEL_ONLY_SWINGS.has(model)) return { slide: false, swing: true };
  if (MODEL_ONLY_SLIDES.has(model)) return { slide: true, swing: false };
  const look = (Object.keys(DOOR_LOOK_SPECS) as DoorLook[]).find(id => DOOR_LOOK_SPECS[id].model === model && DOOR_LOOK_SPECS[id].motions);
  if (!look) return { slide: true, swing: true };
  const motions = doorMotionsFor(look);
  return { slide: motions.some(item => !item.startsWith('swing')), swing: motions.some(item => item.startsWith('swing')) };
}

export function aimedRoom(plan: NonNullable<Room['floorPlan']>, ids: readonly string[], entity: Pick<Entity, 'position'>, face: Face | undefined) {
  const found = ids.map(id => plan.rooms.find(room => room.id === id)).filter((room): room is FloorPlanRoom => room !== undefined);
  if (!found.length) return undefined;
  const ground = face ? FACE_GROUND[face] : undefined;
  const facing = (room: FloorPlanRoom) => ground ? (room.x + room.width / 2 - entity.position[0]) * ground[0] + (room.z + room.depth / 2 - entity.position[2]) * ground[1] : 0;
  const ordered = [...found].sort((a, b) => facing(b) - facing(a));
  return { room: ordered[0]!, other: ordered[1] };
}
/** The piece of a wall that stands where another one stood, once rebuilt (an opening cuts it in two): the nearest on its line. */
function wallPieceOf(room: Room, wall: Extract<PlanElement, { kind: 'wall' }>, line: number) {
  const [across, along] = wall.run.axis === 'x' ? [2, 0] as const : [0, 2] as const;
  let best: { entity: Entity; away: number } | undefined;
  for (const entity of room.entities) {
    if (entity.structure !== 'wall' || Math.abs(entity.position[across] - line) > 0.02) continue;
    const away = Math.max(0, Math.abs(entity.position[along] - wall.along) - entity.size[along] / 2);
    if (best && best.away <= away) continue;
    const other = room.floorPlan && planElementOf(room.floorPlan, entity);
    if (other?.kind === 'wall' && other.storey === wall.storey && other.run.axis === wall.run.axis) best = { entity, away };
  }
  return best?.entity;
}
type Artwork = (typeof ArtworkIds)[number];

/**
 * « Fonctionnement » of the right panel (docs/34): the game settings of the selected object,
 * adapted to its type — lights (live preview), AGI-R consoles (face pictures), floppies,
 * terminals, doors, actuators and sensors (typed fields) — and, with nothing selected, a summary
 * of the room. Its reading view (E) goes to `reading`. A display's content is an appearance
 * (entity-fields.ts). Every change applies at once through the editor: schema validation and one
 * undo step; there is no « Apply » button.
 * `openLevel`: opens « Réglages niveau » (every setting of the level, docs/33).
 */
/** The long sections of a character left open by the author, kept from one character to the next: its gestures at first. */
const openSections = new Set<string>(['gestures']);
/**
 * A section of a character as a fold (docs/246): its title says how many choices are made in it.
 * The moods' own chips stay out of it, since they rule the sections below.
 */
function sectionFold(key: string, section: HTMLElement): HTMLElement {
  const title = section.querySelector(':scope > h3');
  if (!title) return section;
  const cards = section.querySelectorAll('.char-passage').length;
  const made = cards || [...section.querySelectorAll('select')].filter(select => select.value).length;
  const chips = section.querySelector<HTMLElement>(':scope > .char-sub');
  const outside = chips ? [...section.children].slice([...section.children].indexOf(chips)) : [];
  const inside = [...section.children].filter(node => node !== title && !outside.includes(node));
  const fold = el('details', { className: 'settings-advanced section-fold', open: openSections.has(key) }, el('summary', {}, title.textContent!, ...(made ? [el('span', { className: 'summary-detail' }, ` · ${made}`)] : [])), ...inside as HTMLElement[]);
  fold.dataset.sectionFold = key;
  fold.ontoggle = () => { if (fold.open) openSections.add(key); else openSections.delete(key); };
  section.replaceChildren(fold, ...outside);
  return section;
}

export function mountObjectPanel(container: HTMLElement, editor: Editor, actions: { openPlan?: (focus: PlanElement, y: number) => void; planSlot?: HTMLElement; handlingSlot?: HTMLElement; openLevel?: (tab?: LevelTab) => void; arm?: (tool: 'aim' | 'spawn') => void; reading?: HTMLElement; addStation?: () => void; addPiece?: (piece: string) => void; animate?: (clip?: string) => void; editLight?: { get(): EditLight; set(mode: EditLight): void }; openLights?: () => void; openLogic?: (target: LogicOpen) => void; openBelt?: (line: string) => void } = {}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown = '';
  let editingMiniGame = false;
  /** The tab over a wall, floor or ceiling (q. 891), kept from one choice to the next. */
  let surfaceTab: 'face' | 'room' = 'face';
  /** « Lumière » of « Toute la pièce », open once the author opened it. */
  let roomLightOpen = false;
  /** « Plinthes » unfolded in a room's panel, from one render to the next. */
  let skirtingOpen = false;
  let wallBaseOpen = false;
  let floorZoneOpen = false;
  /** The room whose side of the wall is set, kept after a change even when the wall is cut in other pieces. */
  let wallSide: string | undefined;
  /** Whether a wall placed in figures takes its whole line along. */
  let wallScope: WallScope = 'pan';


  /** A slider's change waiting to be recorded (one undo step per gesture, not per pixel). */
  let pending: (() => void) | undefined;
  function flush() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const run = pending;
    pending = undefined;
    run?.();
  }

  /**
   * Replaces the selected entity (validated); `live` debounces so sliders preview smoothly. Any
   * other change first records the waiting slider value, so a quick second edit never loses it.
   */
  function update(id: string, change: (entity: Entity) => Entity, live = false) {
    const apply = () => {
      const room = editor.document;
      const target = room?.entities.find(entity => entity.id === id);
      if (!room || !target) return;
      editor.commit({ ...room, entities: room.entities.map(entity => entity.id === id ? change(entity) : entity) }, id);
    };
    if (live) {
      if (timer) clearTimeout(timer);
      pending = apply;
      timer = setTimeout(flush, 250);
      return;
    }
    flush();
    apply();
  }

  function tiles<T extends string>(values: readonly T[], selected: T | undefined, paint: (value: T) => HTMLElement, label: (value: T) => string, choose: (value: T) => void) {
    const grid = el('div', { className: 'settings-tiles' });
    for (const value of values) {
      const button = el('button', { type: 'button', title: label(value) }, paint(value), el('span', {}, label(value)));
      button.setAttribute('aria-pressed', String(value === selected));
      button.dataset.tile = value;
      button.onclick = () => {
        for (const other of grid.querySelectorAll('button')) other.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        choose(value);
      };
      grid.append(button);
    }
    return grid;
  }

  const lightStyles = { bulb: 'Ampoule', ceiling: 'Plafonnier', wall: 'Applique', floor: 'Lampadaire', spot: 'Projecteur', strip: 'Réglette' } as const;
  /**
   * The model of a ceiling lamp in pictures (ADR 0085). A lamp of the floor plan changes in the
   * plan (its room's generated lamps become placed ones) and the structure is rebuilt; another
   * ceiling light takes the kit lamp's model, size and style, its top where it was.
   */
  function lampLookPicker(entity: Entity, mechanism: Extract<Mechanism, { type: 'light' }>) {
    const room = editor.document;
    if (!room || mechanism.kind !== 'point' || !['ceiling', 'bulb', 'strip'].includes(mechanism.style)) return undefined;
    const plan = room.floorPlan;
    const planned = plan && entity.structure === 'light' ? planLamps(plan).find(item => item.entity === entity.id) : undefined;
    const own = planned?.own ? plan!.lamps.find(item => item.id === planned.own) : undefined;
    const picker = lampPicker(look => {
      const current = editor.document;
      if (!current) return;
      if (planned && current.floorPlan) {
        try {
          const edited = editLamp(current.floorPlan, entity.id, item => {
            const next: typeof item = { ...item, look };
            if (!look) delete next.look;
            return next;
          });
          if (editor.commitPlan(rebuiltByPlan(current, edited.plan), edited.entity)) editor.report('Lampe du plan changée (Ctrl+Z pour revenir).');
        } catch (error) {
          editor.refuse(error instanceof Error ? error.message : String(error));
        }
        return;
      }
      if (!look) return;
      const spec = LAMP_LOOK_SPECS[look];
      update(entity.id, item => {
        const top = item.position[1] + item.size[1] / 2;
        const next = { ...item, size: [...spec.size], position: [item.position[0], Math.round((top - spec.size[1] / 2) * 1000) / 1000, item.position[2]],
          mechanism: { ...(item.mechanism as typeof mechanism), style: spec.style } } as Entity;
        if (spec.model) next.model = spec.model as Entity['model'];
        else delete next.model;
        return next;
      });
    }, { theme: Boolean(planned), large: true });
    // The look shown: the plan's (the room's style when none), else the one whose model it wears.
    const worn = (Object.keys(LAMP_LOOK_SPECS) as LampLook[]).find(look => {
      const spec = LAMP_LOOK_SPECS[look];
      return entity.model ? spec.model === entity.model : !spec.model && spec.style === mechanism.style;
    });
    picker.set(planned ? own?.look : worn);
    picker.element.dataset.inspectorLampPicker = '';
    const look = planned ? own?.look : worn;
    return choiceFold('lamp', 'Modèle de lampe', look ? LAMP_LOOK_SPECS[look].label : planned ? 'du style de la pièce' : '', picker.element);
  }

  function lightSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'light' }>) {
    const section = el('section', {}, el('h3', { title: 'Aperçu immédiat dans la vue. Un spot à ombre est fonctionnel (un par niveau, actif dans tous les profils) ; une lampe ponctuelle à ombre dépend du budget du profil. Toutes les lampes : Outils › Architecture › Lampes.' }, 'Éclairage'));
    const looks = lampLookPicker(entity, mechanism);
    if (looks) section.append(looks);
    const slider = (label: string, min: number, max: number, step: number, value: number, unit: (v: number) => string, change: (v: number) => Entity) => {
      const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
      const output = el('output', {}, unit(value));
      input.oninput = () => {
        output.textContent = unit(input.valueAsNumber);
        update(entity.id, () => change(input.valueAsNumber), true);
      };
      return el('label', { className: 'settings-slider' }, label, input, output);
    };
    const with_ = (patch: Partial<typeof mechanism>, extra: Partial<Entity> = {}) => (item: Entity) =>
      ({ ...item, ...extra, mechanism: { ...(item.mechanism as typeof mechanism), ...patch } }) as Entity;
    section.append(slider('Intensité', 0, 20, 0.5, mechanism.intensity, v => `${Math.round(v / 20 * 100)} %`, v => with_({ intensity: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    section.append(slider('Portée (m)', 1, 20, 0.5, mechanism.range, v => `${v} m`, v => with_({ range: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    if (mechanism.kind === 'spot') {
      section.append(slider('Angle du faisceau', 0.05, 1.5, 0.05, mechanism.angle, v => `${Math.round(v * 2 * 180 / Math.PI)}°`, v => with_({ angle: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    }
    const temperatures = { warm: '#ffc98a', neutral: '#fff4e0', cool: '#cfe4ff' } as const;
    section.append(el('h4', {}, 'Température'));
    section.append(tiles(Object.keys(temperatures) as (keyof typeof temperatures)[], undefined, value => {
      const swatch = el('div', { className: 'settings-swatch' });
      swatch.style.background = temperatures[value];
      return swatch;
    }, value => ({ warm: 'Chaud', neutral: 'Neutre', cool: 'Froid' })[value], value => update(entity.id, item => ({ ...item, color: temperatures[value] }))));
    const on = el('input', { type: 'checkbox', checked: mechanism.on });
    on.onchange = () => update(entity.id, with_({ on: on.checked }));
    section.append(el('label', { className: 'inline' }, on, ' Allumée au départ'));
    const shadows = el('input', { type: 'checkbox', checked: mechanism.shadows });
    shadows.onchange = () => update(entity.id, with_({ shadows: shadows.checked }));
    if (mechanism.kind === 'spot') {
      // The shadow spot carries the room's shadow clue: one per room, kept in every profile.
      const other = editor.document?.entities.find(item => item.id !== entity.id && item.mechanism?.type === 'light' && item.mechanism.kind === 'spot' && item.mechanism.shadows);
      shadows.disabled = Boolean(other) && !mechanism.shadows;
      section.append(el('label', { className: 'inline' }, shadows, ` Ombres portées (spot fonctionnel, garanti dans tous les profils)${shadows.disabled ? ` — déjà utilisées par « ${other!.label} »` : ''}`));
    } else {
      section.append(el('label', { className: 'inline' }, shadows, ' Ombres portées (selon le budget du profil ; recalculées quand un objet bouge)'));
    }
    // A lamp of the plan (PIECES-22): its model says its kind; it is removed with Suppr like any lamp.
    if (isPlanLamp(entity)) return section;
    // Kind and look of the fixture; the direction of a spot (also set by « Viser une cible »).
    const kind = el('select');
    kind.add(new Option('Lumière ponctuelle', 'point'));
    kind.add(new Option('Spot (faisceau orienté)', 'spot'));
    kind.value = mechanism.kind;
    kind.dataset.field = 'kind';
    kind.onchange = () => update(entity.id, with_({ kind: kind.value as typeof mechanism.kind }));
    const style = el('select');
    for (const [value, label] of Object.entries(lightStyles)) style.add(new Option(label, value));
    style.value = mechanism.style;
    style.dataset.field = 'style';
    style.onchange = () => update(entity.id, with_({ style: style.value as typeof mechanism.style }));
    // The models above already draw the usual lamps: its kind and the other fixtures are fine settings.
    const fine = el('details', { className: 'settings-advanced' }, el('summary', {}, 'Réglages fins'));
    (looks ? fine : section).append(field('Type', kind), field('Luminaire', style));
    if (looks) section.append(fine);
    if (mechanism.kind === 'spot') {
      for (const [key, spec] of [
        ['yaw', { kind: 'number', label: 'Direction', unit: '°', scale: 'degrees', min: -401, max: 401, step: 1 }],
        ['pitch', { kind: 'number', label: 'Inclinaison', unit: '°', scale: 'degrees', min: -90, max: 90, step: 1 }],
      ] as const) {
        const control = mechanismField(entity, mechanism, key, spec);
        if (control) fine.append(control);
      }
      section.append(fine);
    }
    return section;
  }


  /** ZIA on a screen of the kit (lot Z-2, docs/72): shown or not, her tint, her eyes, her reaction. */
  /**
   * A flat screen of the kit (lot EC-1, greg 2026-12-12): what it shows by itself — ZIA's face, a
   * still image, a few images in turn (a short video), nothing — chosen in pictures; then whether
   * ZIA may show on it, in which tint. Any flat screen may serve ZIA.
   */
  async function screenSection(entity: Entity) {
    const { paintArtwork } = await import('../rendering/surfaces/artworks');
    const section = el('section', { className: 'screen-section' }, el('h3', {}, isProjector(entity.model) ? 'Image projetée' : 'Écran'));
    const projector = isProjector(entity.model);
    section.dataset.screenSection = '';
    const shown = entity.screen;
    const mode = shown ? shown.show : entity.zia ? 'zia' : 'kit';
    const refresh = () => {
      const fresh = editor.document?.entities.find(item => item.id === entity.id);
      if (fresh) void screenSection(fresh).then(next => section.replaceWith(next));
    };
    const save = (next: NonNullable<Entity['screen']> | undefined, zia?: boolean) => {
      update(entity.id, item => {
        const { screen: _screen, zia: _zia, ...rest } = item;
        void _screen;
        void _zia;
        const keepZia = zia ?? Boolean(item.zia);
        return { ...rest, ...(next ? { screen: next } : {}), ...(keepZia ? { zia: { tint: 'green', gaze: true, react: true, ...item.zia } } : {}) } as Entity;
      });
      refresh();
    };
    const choose = el('select', {});
    choose.dataset.screenShow = '';
    for (const [value, label] of [['zia', 'Le visage d’une IA'], ['image', 'Une image fixe'], ['slides', 'Une petite vidéo (images qui défilent)'], ['clip', 'Une animation en boucle'], ['scores', 'Le tableau des scores de la partie'], ['off', projector ? 'Rien : projecteur éteint' : 'Rien : écran éteint'], ['kit', 'Le dessin du kit (décor)']] as const) if (!projector || value !== 'kit' || value === mode) choose.add(new Option(label, value));
    choose.value = mode;
    const images = shown?.images ?? [];
    choose.onchange = () => {
      const value = choose.value;
      if (value === 'zia') return save(undefined, true);
      if (value === 'kit') return save(undefined, false);
      if (value === 'off') return save({ ...shown, show: 'off' });
      if (value === 'clip') return save({ ...shown, show: 'clip', clip: shown?.clip ?? 'countdown' });
      if (value === 'scores') return save({ show: 'scores', ...(shown?.scores ? { scores: shown.scores } : {}) });
      save({ ...shown, show: value as 'image' | 'slides', images: images.length ? (value === 'image' ? images.slice(0, 1) : images) : ['landscape'] });
    };
    section.append(field(projector ? 'Ce qu’il projette' : 'Ce que montre l’écran', choose));
    if (shown?.show === 'scores') section.append(scoreSection(shown, save));
    else if (shown?.show === 'clip') {
      // Lot PROJ-1: an animation drawn by the engine, for a flat screen as for a projector.
      const clips = el('select', {});
      clips.dataset.screenClip = '';
      for (const id of clipIds) clips.add(new Option(clipNames[id], id));
      clips.value = shown.clip ?? 'countdown';
      clips.onchange = () => save({ ...shown, clip: clips.value as typeof clipIds[number] });
      section.append(field('Animation', clips));
    }
    else if (shown && shown.show !== 'off') {
      // The images: one for a still image; for a video, each click adds or removes one, in that order.
      const grid = el('div', { className: 'settings-tiles screen-images' });
      for (const value of artworkIds) {
        const at = images.indexOf(value);
        const button = el('button', { type: 'button', title: artworkNames[value] }, paintArtwork(value, [1.6, 1], 'none', 72), el('span', {}, shown.show === 'slides' && at >= 0 ? `${at + 1}. ${artworkNames[value]}` : artworkNames[value]));
        button.dataset.screenImage = value;
        button.setAttribute('aria-pressed', String(at >= 0));
        button.onclick = () => {
          if (shown.show === 'image') return save({ ...shown, images: [value] });
          const next = at >= 0 ? images.filter(item => item !== value) : [...images, value].slice(0, 8);
          if (next.length) save({ ...shown, images: next });
        };
        grid.append(button);
      }
      section.append(el('h4', {}, shown.show === 'slides' ? 'Images, dans l’ordre (8 au plus)' : 'Image'), grid);
      if (shown.show === 'slides') {
        section.append(rangeField('Chaque image reste', 0.5, 10, 0.5, shown.seconds ?? 3, value => `${String(value).replace('.', ',')} s`, seconds => save({ ...shown, seconds })));
      }
      section.append(checkbox('Couleurs d’origine (sinon dans la teinte de l’écran)', shown.colour !== false, on => {
        const { colour: _colour, ...rest } = shown;
        void _colour;
        save(on ? rest : { ...rest, colour: false });
      }));
    }
    if (!projector || mode === 'zia') section.append(ziaSection(entity, mode === 'zia'));
    return section;
  }

  /**
   * Lot Z-13 (greg 2026-12-13): the score board — what lights it, its title, its lines (greg's by
   * default: time, time in each room, messages to ZIA for nothing, shocks, battery left) and
   * whether counters drawn at random fill the rest of the screen.
   */
  function scoreSection(shown: NonNullable<Entity['screen']>, save: (next: NonNullable<Entity['screen']>) => void) {
    const scores = shown.scores ?? {};
    const put = (next: ScoreSettings) => {
      const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as ScoreSettings;
      const { scores: _old, ...rest } = shown;
      void _old;
      save({ ...rest, ...(Object.keys(clean).length ? { scores: clean } : {}) });
    };
    const part = el('div', { className: 'score-settings' });
    part.dataset.scoreSettings = '';
    part.append(el('p', { className: 'hint' }, 'L’écran reste noir, puis montre les statistiques de la partie et les suit tant que R-01 est devant. Réglez dans « Réglages du niveau › Statistiques » les compteurs enregistrés.'));
    const when = el('select', {});
    when.dataset.scoreWhen = '';
    for (const value of scoreWhen) when.add(new Option(SCORE_WHEN_WORDS[value], value));
    when.value = scores.when ?? 'near';
    when.onchange = () => put({ ...scores, when: when.value === 'near' ? undefined : when.value as 'logic' });
    part.append(field('Il s’allume', when));
    const title = el('input', { maxLength: 32, value: scores.title ?? DEFAULT_SCORE_TITLE });
    title.dataset.scoreTitle = '';
    title.onchange = () => {
      const text = title.value.trim();
      put({ ...scores, title: text && text !== DEFAULT_SCORE_TITLE ? text : undefined });
    };
    part.append(field('Titre', title));
    // The lines in their order: a click adds one at the end, or takes it away.
    const lines = scores.lines ?? DEFAULT_SCORE_LINES;
    const sameAsDefault = (next: readonly ScoreLineId[]) => next.length === DEFAULT_SCORE_LINES.length && next.every((line, index) => line === DEFAULT_SCORE_LINES[index]);
    const list = el('div', { className: 'settings-tiles score-lines' });
    for (const line of scoreLineIds) {
      const at = lines.indexOf(line);
      const chip = el('button', { type: 'button', className: 'chip' }, at >= 0 ? `${at + 1}. ${scoreLineLabel(line)}` : scoreLineLabel(line));
      chip.dataset.scoreLine = line;
      chip.setAttribute('aria-pressed', String(at >= 0));
      chip.onclick = () => {
        const next = at >= 0 ? lines.filter(item => item !== line) : [...lines, line].slice(0, SCORE_ROWS);
        put({ ...scores, lines: sameAsDefault(next) ? undefined : next });
      };
      list.append(chip);
    }
    // The lines shown are read in one sentence; the counters to choose from are under it (docs/246).
    const said = el('p', { className: 'score-lines-now' }, lines.map((line, index) => `${index + 1}. ${scoreLineLabel(line)}`).join(' · ') || 'Aucune ligne choisie');
    said.dataset.scoreLinesNow = '';
    const basic = el('button', { type: 'button', onclick: () => put({}) }, 'Revenir aux lignes de base');
    part.append(el('h4', {}, 'Lignes, dans l’ordre'), said, choiceFold('score-lines', 'Choisir les lignes', `${lines.length} sur ${SCORE_ROWS}`, list, basic));
    part.append(checkbox('Compléter l’écran par des compteurs pris au hasard', scores.random !== false, on => put({ ...scores, random: on ? undefined : false })));
    return part;
  }

  function ziaSection(entity: Entity, forced = false) {
    const section = el('section', { className: 'zia-section' }, el('h3', {}, 'ZIA'));
    section.dataset.ziaSection = '';
    const zia = entity.zia;
    const set = (patch: Partial<NonNullable<Entity['zia']>> | undefined) => {
      update(entity.id, item => {
        const { zia: _old, ...rest } = item;
        void _old;
        return (patch === undefined ? rest : { ...rest, zia: { tint: 'green', gaze: true, react: true, ...item.zia, ...patch } }) as Entity;
      });
      // Shown or hidden: the section follows at once.
      const fresh = editor.document?.entities.find(item => item.id === entity.id);
      if (fresh && (patch === undefined || !entity.zia)) section.replaceWith(ziaSection(fresh));
    };
    // Lot EC-1: showing her face, the screen is hers; otherwise she may still come on it.
    if (!forced) section.append(checkbox('ZIA peut s’afficher sur cet écran', zia !== undefined, on => set(on ? {} : undefined)));
    if (zia) {
      // Lot IA-1 (docs/96): which AI of the cast this screen shows.
      const who = castOf(zia);
      const cast = el('div', { className: 'zia-tints zia-cast', role: 'group' });
      cast.setAttribute('aria-label', 'Qui s’affiche sur cet écran');
      for (const id of aiCastIds) {
        const member = aiCast[id];
        const button = el('button', { type: 'button', title: `${member.name} (${member.colour}) · ${member.role}` }, el('span', { className: 'zia-tint' }), member.name);
        button.dataset.ziaWho = id;
        (button.firstElementChild as HTMLElement).style.cssText = `background:${member.background};border:2px solid ${member.ink}`;
        button.setAttribute('aria-pressed', String(who === id));
        button.onclick = () => {
          if (id === who) return;
          update(entity.id, item => {
            const { who: _who, ...kept } = { tint: 'green' as const, gaze: true, react: true, ...item.zia };
            void _who;
            return { ...item, zia: id === 'zia' ? kept : { ...kept, who: id } } as Entity;
          });
          const fresh = editor.document?.entities.find(item => item.id === entity.id);
          if (fresh) section.replaceWith(ziaSection(fresh, forced));
        };
        cast.append(button);
      }
      section.append(el('h4', {}, 'Qui s’affiche'), cast);
    }
    if (zia && castOf(zia) === 'zia') {
      const tints = el('div', { className: 'zia-tints', role: 'group' });
      tints.setAttribute('aria-label', 'Teinte de l’écran');
      for (const tint of ziaTints) {
        const button = el('button', { type: 'button', title: ziaTintWords[tint] }, el('span', { className: 'zia-tint' }), ziaTintWords[tint]);
        button.dataset.ziaTint = tint;
        (button.firstElementChild as HTMLElement).style.cssText = `background:${ziaColours[tint].background};border:2px solid ${ziaColours[tint].ink}`;
        button.setAttribute('aria-pressed', String(zia.tint === tint));
        button.onclick = () => {
          for (const other of tints.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
          set({ tint });
        };
        tints.append(button);
      }
      section.append(tints);
      // Lot IA-4 (greg's answer 903): her digital eyes, glyphs that play by emotion.
      const digital = checkbox('Yeux numériques (✓ ? ! barres de calcul…)', zia.eyes === 'digital', on => {
        update(entity.id, item => {
          const { eyes: _eyes, ...kept } = { tint: 'green' as const, gaze: true, react: true, ...item.zia };
          void _eyes;
          return { ...item, zia: on ? { ...kept, eyes: 'digital' } : kept } as Entity;
        });
      });
      digital.dataset.ziaDigital = '';
      section.append(digital);
    }
    if (zia) {
      section.append(
        checkbox('Suit le robot des yeux', zia.gaze, on => set({ gaze: on })),
        checkbox('Réagit quand le robot s’approche (3 m)', zia.react, on => set({ react: on })),
        greetSwitch(entity),
        el('p', { className: 'hint' }, 'Son visage reste figé hors de portée : au plus 3 écrans de ZIA bougent à la fois, les plus proches du robot.'));
    }
    return section;
  }

  /**
   * ZIA-NOEUDS-8: « Saluer R-01 à l'approche » lays a presence zone and a reaction of the « ZIA »
   * group (shown in Orchestrer, no hidden logic); off, both go.
   */
  function greetSwitch(entity: Entity) {
    const room = editor.document;
    const box = checkbox(`Salue R-01 à l’approche (${GREET_REACH} m, une fois ; réglable dans Orchestrer)`, room ? screenGreets(room, entity) : false, on => {
      const current = editor.document;
      const next = current && withScreenGreeting(current, entity.id, on);
      if (next) editor.commit(next, entity.id);
    });
    box.dataset.ziaGreet = '';
    return box;
  }

  async function consoleSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'ai-console' }>) {
    const { paintFace } = await import('../rendering/console/face-painter');
    const section = el('section', {}, el('h3', {}, 'Terminal de ZIA'));
    const power = checkbox('Allumée au départ', mechanism.power, on => withMechanism<typeof mechanism>(entity, { power: on }));
    const chosen = new Set<FaceId>(mechanism.faces);
    const count = el('h4', {}, '');
    const showCount = () => { count.textContent = `Visages possibles (${chosen.size} / 16)`; };
    showCount();
    const grid = el('div', { className: 'settings-tiles' });
    const idle = el('select');
    for (const id of faceIds) idle.add(new Option(consoleFaces[id].label, id));
    idle.value = mechanism.idle;
    // The faces, the idle face (always drawable) and what the console accepts apply at once.
    const save = () => update(entity.id, item => ({ ...item, mechanism: {
      ...(item.mechanism as typeof mechanism), faces: [...new Set([...chosen, idle.value as FaceId])].slice(0, 16), idle: idle.value as FaceId,
    } }));
    for (const id of faceIds) {
      const canvas = el('canvas', { width: 72, height: 54 });
      const g = canvas.getContext('2d');
      if (g) {
        g.fillStyle = '#041a0b';
        g.fillRect(0, 0, 72, 54);
        paintFace(g, consoleFaces[id], 36, 27, 21, '#a6ff3a');
      }
      const button = el('button', { type: 'button', title: consoleFaces[id].label }, canvas, el('span', {}, consoleFaces[id].label));
      button.dataset.tile = id;
      button.setAttribute('aria-pressed', String(chosen.has(id)));
      button.onclick = () => {
        if (chosen.has(id)) {
          if (id === idle.value) {
            editor.refuse('Le visage de repos reste toujours possible : choisissez-en un autre d’abord.');
            return;
          }
          chosen.delete(id);
        } else if (chosen.size < 16) chosen.add(id);
        else {
          editor.refuse('16 visages au plus par console.');
          return;
        }
        button.setAttribute('aria-pressed', String(chosen.has(id)));
        showCount();
        save();
      };
      grid.append(button);
    }
    idle.onchange = () => {
      chosen.add(idle.value as FaceId);
      for (const button of grid.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(chosen.has(button.dataset.tile as FaceId)));
      showCount();
      save();
    };
    const greeting = el('input', { maxLength: 120, value: mechanism.greeting ?? '' });
    greeting.onchange = () => withMechanism<typeof mechanism>(entity, { greeting: greeting.value.trim() || undefined });
    const disks = (editor.document?.entities ?? []).filter(item => item.mechanism?.type === 'item' && item.mechanism.disk);
    const accepts = disks.map(disk => checkbox(disk.label, mechanism.accepts.includes(disk.id), on => update(entity.id, item => {
      const current = (item.mechanism as typeof mechanism).accepts.filter(id => id !== disk.id);
      return { ...item, mechanism: { ...(item.mechanism as typeof mechanism), accepts: on ? [...current, disk.id] : current } };
    })));
    section.append(power, field('Visage de repos', idle), field('Message d’accueil', greeting), count, grid);
    if (accepts.length) section.append(el('h4', {}, 'Disquettes acceptées'), ...accepts);
    return section;
  }

  async function diskSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'item' }>) {
    const { paintArtwork } = await import('../rendering/surfaces/artworks');
    const disk = mechanism.disk!;
    const section = el('section', {}, el('h3', {}, 'Disquette'), el('p', { className: 'hint' }, 'Lue par un terminal de ZIA ; son image s’affiche à l’écran (sauf disquette corrompue).'));
    /** Applies the floppy fields at once; the rest of the item (a travelling key) is kept. */
    const save = () => update(entity.id, item => {
      const current = (item.mechanism as typeof mechanism).disk!;
      const photo = kind.value === 'photo';
      const code = photoCode.value.trim().toLowerCase();
      const { photo: _photo, writeProtected: _protected, ...rest } = current;
      void _photo;
      void _protected;
      return { ...item, mechanism: { ...(item.mechanism as typeof mechanism), disk: {
        ...rest, label: label.value.trim() || current.label, kind: kind.value as typeof disk.kind, text: text.value.trim() || undefined,
        face: (reaction.value || undefined) as FaceId | undefined,
        image, colour: image && colour.checked ? true : undefined,
        ...(photo && photoImage.value ? { photo: { image: photoImage.value, ...(code ? { code } : {}) } } : {}),
        ...(photo && protect.checked ? { writeProtected: true } : {}),
        grants: kind.value === 'capability' && grants.value ? grants.value as CapabilityId : undefined,
      } } };
    });
    const label = el('input', { maxLength: 24, value: disk.label });
    const kind = el('select');
    for (const [value, name] of Object.entries({ memory: 'Mémoire (image, texte)', capability: 'Capacité', system: 'Système', access: 'Accès', blank: 'Vierge', corrupt: 'Corrompue', photo: 'Photo (garde une photo, projetable)' })) kind.add(new Option(name, value));
    kind.value = disk.kind;
    const text = el('input', { maxLength: 240, value: disk.text ?? '' });
    // The console's face when it reads the floppy (otherwise its idle face).
    const reaction = el('select');
    reaction.add(new Option('Aucune (visage de repos)', ''));
    for (const id of faceIds) reaction.add(new Option(consoleFaces[id].label, id));
    reaction.value = disk.face ?? '';
    reaction.dataset.field = 'face';
    // Capability floppies (docs/30): the capability installed by a console that accepts the floppy.
    const grants = el('select', {});
    grants.add(new Option('Aucune (décorative)', ''));
    for (const id of offeredCapabilityIds) grants.add(new Option(capabilityLabels[id], id));
    grants.value = disk.grants ?? '';
    const grantsField = field('Capacité accordée', grants);
    let image: Artwork | undefined = disk.image;
    const colour = el('input', { type: 'checkbox', checked: disk.colour ?? false });
    const none = el('button', { type: 'button' }, 'Sans image');
    const grid = tiles(artworkIds, disk.image, value => paintArtwork(value, [1.4, 1], 'none', 72), value => artworkNames[value], value => {
      image = value as Artwork;
      save();
    });
    none.onclick = () => {
      image = undefined;
      for (const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed', 'false');
      save();
    };
    // Photo floppy (lot O1): a photo recorded by the author, its clue code, write protection.
    const photoImage = el('select');
    photoImage.add(new Option('Aucune (vierge)', ''));
    const { bundledImages } = await import('../content/image-library');
    for (const picture of bundledImages) photoImage.add(new Option(picture.id, picture.id));
    if (disk.photo && !bundledImages.some(picture => picture.id === disk.photo!.image)) photoImage.add(new Option(disk.photo.image, disk.photo.image));
    photoImage.value = disk.photo?.image ?? '';
    const photoCode = el('input', { maxLength: 64, value: disk.photo?.code ?? '', placeholder: 'code d’un indice photo (facultatif)' });
    const protect = el('input', { type: 'checkbox', checked: disk.writeProtected ?? false });
    const photoFields = el('div', {}, el('h4', {}, 'Photo de la disquette'),
      el('p', { className: 'hint' }, 'Une seule photo. Le robot la projette tant qu’il la porte ; « Garder » la remplace, sauf si elle est protégée.'),
      field('Photo enregistrée', photoImage), field('Code lu par un lecteur photo', photoCode),
      el('label', { className: 'inline' }, protect, ' Protégée en écriture'));
    const imageFields = el('div', {}, el('h4', {}, 'Image'), grid, none, el('label', { className: 'inline' }, colour, ' Couleurs d’origine (quand une couleur est un indice)'));
    // Only the fields of the chosen kind are shown.
    const sync = () => {
      grantsField.hidden = kind.value !== 'capability';
      photoFields.hidden = kind.value !== 'photo';
      imageFields.hidden = kind.value === 'photo' || kind.value === 'blank';
    };
    sync();
    kind.onchange = () => {
      sync();
      save();
    };
    for (const control of [label, text, reaction, grants, colour, photoImage, photoCode, protect]) control.addEventListener('change', save);
    section.append(field('Étiquette', label), field('Type', kind), grantsField, photoFields, field('Texte affiché', text), field('Réaction de la console', reaction), imageFields, ...carryFields(entity, mechanism));
    return section;
  }

  function terminalSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'terminal' }>) {
    const prompt = el('textarea', { rows: 2, value: mechanism.prompt });
    const hint = el('input', { maxLength: 240, value: mechanism.hint ?? '' });
    // Ghost Protocol (docs/31): decoy codes of a former installation, active when the level enables it.
    const decoys = el('textarea', { rows: 2, value: mechanism.ghost?.answers.join('\n') ?? '' });
    const decoyMessage = el('input', { maxLength: 240, value: mechanism.ghost?.message ?? '' });
    const lines = (area: HTMLTextAreaElement) => area.value.split('\n').map(line => line.trim()).filter(Boolean);
    // Each field applies when it is left (one undo step); an empty question or answer list is refused by the schema.
    prompt.onchange = () => withMechanism<typeof mechanism>(entity, { prompt: prompt.value.trim() });
    hint.onchange = () => withMechanism<typeof mechanism>(entity, { hint: hint.value.trim() || undefined });
    decoys.onchange = decoyMessage.onchange = () => {
      const ghostAnswers = lines(decoys);
      if (!ghostAnswers.length && decoyMessage.value.trim()) editor.report('Message Ghost Protocol ignoré : aucun ancien code saisi.');
      withMechanism<typeof mechanism>(entity, { ghost: ghostAnswers.length ? { answers: ghostAnswers, message: decoyMessage.value.trim() || undefined } : undefined });
    };
    // Accepted answers: one line each, removable; a new line is saved once it is filled.
    const answers = el('div', { className: 'answer-list' });
    answers.dataset.field = 'answers';
    const saveAnswers = () => {
      const values = [...answers.querySelectorAll<HTMLInputElement>('input')].map(input => input.value.trim()).filter(Boolean);
      if (!values.length) {
        editor.refuse('Le terminal garde au moins une réponse acceptée.');
        return;
      }
      withMechanism<typeof mechanism>(entity, { answers: values });
      // E-1 (greg answer 136): the note by the keypad shows the new code.
      const room = editor.document;
      if (room) for (const clue of clueUpdates(room, entity, mechanism.answers[0] ?? '', values[0]!)) {
        update(clue.id, item => item.mechanism?.type === 'decal' ? { ...item, mechanism: { ...item.mechanism, text: clue.text } } as Entity : item);
      }
    };
    const answerRow = (value: string, index: number) => {
      const input = el('input', { value, maxLength: 80 });
      input.setAttribute('aria-label', `Réponse acceptée ${index + 1}`);
      input.onchange = saveAnswers;
      const remove = el('button', { type: 'button', title: 'Retirer cette réponse' }, '×');
      remove.setAttribute('aria-label', `Retirer la réponse ${index + 1}`);
      remove.onclick = () => {
        row.remove();
        saveAnswers();
      };
      const row = el('div', { className: 'answer-row' }, input, remove);
      return row;
    };
    mechanism.answers.forEach((answer, index) => answers.append(answerRow(answer, index)));
    const add = el('button', { type: 'button', disabled: mechanism.answers.length >= 12 }, '+ Ajouter une réponse');
    add.onclick = () => {
      const row = answerRow('', answers.childElementCount);
      answers.append(row);
      row.querySelector('input')!.focus();
      add.disabled = answers.childElementCount >= 12;
    };
    // Try an answer with the game's own rule (case, spaces and accents composition ignored).
    const trial = el('input', { maxLength: 80, placeholder: 'tapez une réponse' });
    const verdict = el('p', { className: 'answer-verdict' });
    verdict.setAttribute('role', 'status');
    verdict.dataset.answerVerdict = '';
    trial.oninput = () => {
      const current = editor.document?.entities.find(item => item.id === entity.id)?.mechanism;
      const given = normalizeAnswer(trial.value);
      if (!given || current?.type !== 'terminal') {
        verdict.textContent = '';
        return;
      }
      const ghostOn = editor.document?.settings?.ghostProtocol?.enabled === true;
      verdict.textContent = current.answers.some(answer => normalizeAnswer(answer) === given) ? '✓ Acceptée : le terminal s’active.'
        : ghostOn && current.ghost?.answers.some(answer => normalizeAnswer(answer) === given) ? '◐ Ancien code (Ghost Protocol) : message, rien ne s’ouvre.'
          : '✗ Refusée.';
    };
    const enabled = editor.document?.settings?.ghostProtocol?.enabled === true;
    const ghost = el('details', { className: 'settings-advanced', open: Boolean(mechanism.ghost) },
      el('summary', {}, 'Ghost Protocol : anciens codes'),
      el('p', { className: 'hint' }, `Codes d’une ancienne installation fictive : le terminal répond par un message sans rien ouvrir. ${enabled ? 'Activé pour ce niveau.' : 'Inactif tant que le niveau ne l’active pas (« Réglages du niveau », onglet Ghost Protocol).'}`),
      field('Anciens codes (un par ligne, 4 au plus)', decoys), field('Message (sinon celui du niveau)', decoyMessage));
    // A programmed terminal plays its program: its question and answers stay in the file but do
    // nothing, so they are not shown (docs/48, U1). Ghost Protocol is left as it is.
    if (editor.document?.terminals?.some(item => item.entity === entity.id)) {
      const note = el('p', { className: 'hint' }, 'La question et les réponses simples sont remplacées par le programme du terminal du niveau (elles restent dans le fichier).');
      note.dataset.terminalProgrammed = '';
      return el('section', {}, el('h3', {}, 'Terminal'), note, ghost);
    }
    // The mini-game sheet (docs/86, JEUX-1/2 docs/115) lives in its own module.
    if (mechanism.grid ?? mechanism.circuit ?? mechanism.table) return (mechanism.grid ? miniGameSheet : mechanism.circuit ? logicTableSheet : tableSheet)({
      document: () => editor.document,
      update(id, change) {
        // The sheet redraws itself in place. Remember the resulting entity, otherwise
        // undo returns to the old cached key and leaves the new game on screen.
        editingMiniGame = true;
        try { update(id, change); }
        finally { editingMiniGame = false; }
        if (editor.selection?.id === id) shown = currentKey();
      },
    }, entity, mechanism, prompt);
    return el('section', {}, el('h3', {}, 'Terminal'), field('Question', prompt),
      el('div', { className: 'answers-field' }, el('span', {}, 'Réponses acceptées'), answers, add),
      field('Indice facultatif', hint), field('Tester une réponse', trial), verdict, ghost);
  }

  /** The lever detent being edited, by lever (kept while the panel is drawn again). */
  const chosenDetent = new Map<string, number>();
  async function stepSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'crank' | 'lever' }>) {
    // Same widgets as the game panels, loaded only when a crank or lever is selected.
    const { degrees, detentsWidget, dialWidget } = await import('./focus-widgets');
    const section = el('section', { className: 'step-preview' }, el('h3', {}, 'Panneau du joueur'),
      el('p', { className: 'hint' }, 'Aperçu du panneau ouvert avec E : le joueur choisit directement un cran.'));
    section.dataset.stepPreview = mechanism.type;
    if (mechanism.type === 'crank') {
      section.append(dialWidget({ label: entity.label, stops: mechanism.stops, index: 0 }).element);
      return section;
    }
    // The detent being edited: chosen in the preview (click, drag or arrows), then set with the slider.
    const detents = mechanism.detents;
    const chosen = Math.min(chosenDetent.get(entity.id) ?? 0, detents.length - 1);
    const save = (next: readonly number[], index: number, focus: string) => {
      chosenDetent.set(entity.id, index);
      redraw(() => update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), detents: [...next] } })), focus);
    };
    const preview = detentsWidget({ label: `Cran à régler de ${entity.label}`, angles: detents, index: chosen, choose: index => {
      chosenDetent.set(entity.id, index);
      void render(true).then(() => container.querySelector<HTMLElement>('[data-detent-angle]')?.focus());
    } });
    const angle = el('input', { type: 'range', min: '-180', max: '180', step: '1', value: String(degrees(detents[chosen]!)) });
    angle.dataset.detentAngle = '';
    const shown = el('output', {}, `${degrees(detents[chosen]!)}°`);
    angle.oninput = () => { shown.textContent = `${angle.value}°`; };
    angle.onchange = () => save(moveDetent(detents, chosen, angle.valueAsNumber * Math.PI / 180), chosen, '[data-detent-angle]');
    const add = el('button', { type: 'button', disabled: detents.length >= 12 }, '+ Cran après celui-ci');
    add.dataset.detentAdd = '';
    add.onclick = () => {
      const next = addDetent(detents, chosen);
      save(next.detents, next.index, '[data-detent-add]');
    };
    const remove = el('button', { type: 'button', disabled: detents.length <= 2 }, 'Retirer ce cran');
    remove.dataset.detentRemove = '';
    remove.onclick = () => {
      const next = removeDetent(detents, chosen);
      save(next.detents, next.index, '[data-detent-remove]');
    };
    section.append(preview.element,
      el('label', { className: 'range-field' }, el('span', {}, `Cran ${chosen + 1} sur ${detents.length} : `, shown), angle),
      el('div', { className: 'actions' }, add, remove));
    // Every detent at once, typed (fast for a known setting).
    const list = el('input', { value: mechanism.detents.map(degrees).join(' ; ') });
    list.dataset.field = 'detents';
    list.onchange = () => {
      const values = list.value.split(/[;\s]+/).filter(Boolean).map(value => Number(value.replace(',', '.')) * Math.PI / 180);
      if (values.some(value => !Number.isFinite(value))) {
        editor.refuse('Crans : des angles en degrés, séparés par des points-virgules.');
        return;
      }
      update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), detents: values.map(value => Number(value.toFixed(4))) } }));
      // The field keeps the focus, which normally keeps the panel: redraw the preview anyway.
      void render(true);
    };
    section.append(choiceFold('detents', 'Tous les crans d’un coup', '', field('Crans (degrés, croissants, 2 à 12)', list)));
    section.querySelector('.hint')!.textContent = 'Aperçu du panneau ouvert avec E. Choisissez un cran (clic, glisser ou flèches), puis réglez-le au curseur.';
    return section;
  }

  /**
   * Reading view of an entity (schema v6 `inspect`): a sharp text and/or picture the player opens
   * with E within 2.5 m, in every graphics profile. Folded unless the entity has one (docs/34
   * § 5.6); each field applies when it is left. Clue displays are read already.
   */
  function readingFields(entity: Entity) {
    const section = el('div', { className: 'reading-fields' });
    section.dataset.readingFields = '';
    const clue = entity.mechanism?.type === 'decal' && entity.mechanism.clue;
    section.append(el('p', { className: 'hint' }, clue
      ? 'Affichage indice : le joueur le lit déjà en gros plan (E). Un texte ajouté ici le complète.'
      : 'Texte ou image que le joueur lit en gros plan avec E, net dans tous les profils graphiques.'));
    const title = el('input', { maxLength: 40, value: entity.inspect?.title ?? '', placeholder: entity.label });
    const text = el('textarea', { rows: 3, maxLength: 600, value: entity.inspect?.text ?? '' });
    text.dataset.field = 'inspect-text';
    const artwork = el('select');
    artwork.add(new Option('Sans image', ''));
    for (const id of artworkIds) artwork.add(new Option(artworkNames[id], id));
    artwork.value = entity.inspect?.artwork ?? '';
    // Without a text or a picture, the entity has no reading view (the schema requires one of them).
    title.onchange = text.onchange = artwork.onchange = () => {
      const inspect = {
        ...(title.value.trim() ? { title: title.value.trim() } : {}),
        ...(text.value.trim() ? { text: text.value.trim() } : {}),
        ...(artwork.value ? { artwork: artwork.value as Artwork } : {}),
      };
      update(entity.id, item => {
        const { inspect: _previous, ...rest } = item;
        void _previous;
        return (inspect.text || inspect.artwork ? { ...rest, inspect } : rest) as Entity;
      });
    };
    section.append(field('Titre', title), field('Texte', text), field('Image', artwork));
    return section;
  }

  /**
   * Nothing selected: what the author needs before choosing anything (docs/41 § 3) — the room in
   * one line, what to check, its mechanisms one click away, how to start. Settings stay in
   * « Réglages niveau » (docs/33).
   */
  function roomSection(room: Room) {
    const section = el('section', { className: 'room-overview' });
    section.dataset.roomSummary = '';
    const size = roomSize(room);
    const mechanisms = room.entities.filter(entity => entity.mechanism).length;
    section.append(el('p', { className: 'hint' }, [
      size ? `Pièce de ${size.width} × ${size.depth} m, ${size.height} m de haut.` : room.floorPlan ? `Plan d’étage : ${room.floorPlan.rooms.length} pièce(s).` : '',
      `${room.entities.length} objet(s), dont ${mechanisms} mécanisme(s), lampes comprises.`,
    ].filter(Boolean).join(' ')));
    if (actions.openLevel) {
      const open = el('button', { type: 'button', title: 'Général, ambiance, Ghost Protocol, Browser Protocol, chargement, vérification' }, 'Réglages du niveau…');
      open.onclick = () => actions.openLevel!();
      section.append(open);
    }
    section.append(checksPart(room), mechanismsPart(room));
    // The first steps are for a level just started: once it is furnished, they only take the place.
    if (room.entities.filter(entity => !entity.structure && !entity.id.startsWith('plan-')).length < STARTING_OBJECTS) section.append(
      el('h4', {}, 'Pour commencer'),
      el('ul', { className: 'room-start hint' },
        el('li', {}, 'Ajouter : un outil ou un objet du catalogue (à gauche), cliqué puis posé d’un clic dans la vue, ou glissé.'),
        el('li', {}, 'Choisir : un clic dans la vue ou l’arborescence ; glisser tourne la vue.'),
        el('li', {}, 'Le robot (départ, capsule, capacités) : « Robot R‑01 » dans l’arborescence.'),
        el('li', {}, 'Pièces, étages, murs et portes : l’outil « Pièces » (Outils › Architecture).'),
        el('li', {}, 'Finir : une « Fin du niveau » (Outils › Interactions › Départ et sortie), puis « Tester » et « Exporter », en haut.')));
    return section;
  }

  /** What the level's « Vérification » finds, the first ones with the way to fix them. */
  function checksPart(room: Room) {
    const part = el('div', { className: 'room-checks' });
    part.dataset.roomChecks = '';
    const review = levelReview(room);
    const { errors } = reviewCount(review);
    // What is only unfinished (no end yet) is said, never counted as a problem.
    const issues = review.filter(item => item.severity !== 'todo');
    const todo = review.filter(item => item.severity === 'todo').map(item => {
      const line = el('p', { className: 'hint' }, item.text);
      line.dataset.reviewTodo = '';
      if (item.add && actions.addPiece) {
        const { piece, label } = item.add;
        const add = el('button', { type: 'button', className: 'link-button', title: 'Posée dans la dernière pièce où R-01 arrive, et choisie : glissez-la où vous voulez' }, label);
        add.dataset.reviewAdd = piece;
        add.onclick = () => actions.addPiece!(piece);
        line.append(' ', add);
      }
      if (item.tab === 'objectives' && actions.openLevel) {
        const go = el('button', { type: 'button', className: 'link-button', title: 'Réglages du niveau, onglet Objectifs' }, 'Objectifs…');
        go.onclick = () => actions.openLevel!('objectives');
        line.append(' ', go);
      }
      return line;
    });
    if (!issues.length) {
      part.append(el('p', { className: 'hint' }, '✓ Aucun problème détecté.'), ...todo);
      return part;
    }
    part.append(el('h4', {}, 'À vérifier ', el('span', {}, `(${issues.length}${errors ? `, dont ${errors} erreur${errors > 1 ? 's' : ''}` : ''})`)));
    const list = el('ul', { className: 'room-list' });
    for (const issue of issues.slice(0, ROOM_CHECKS)) {
      const item = el('li', { className: issue.severity === 'error' ? 'is-error' : '' }, el('span', {}, issue.text));
      if (issue.logic) item.dataset.reviewLogic = '';
      if (issue.entity && room.entities.some(entity => entity.id === issue.entity)) {
        const go = el('button', { type: 'button', className: 'link-button', title: 'Choisir l’objet concerné' }, 'Choisir');
        go.onclick = () => editor.select(issue.entity);
        item.append(' ', go);
      } else if (issue.open && actions.openLogic) {
        const target = issue.open;
        const go = el('button', { type: 'button', className: 'link-button', title: 'Ouvrir la ligne concernée, dans l’onglet qui la règle' }, 'Ouvrir');
        go.dataset.reviewOpen = target.at;
        go.onclick = () => actions.openLogic!(target);
        item.append(' ', go);
      } else if (issue.tab === 'robot') {
        // R-01's settings are in this inspector (greg 2026-12-11).
        const go = el('button', { type: 'button', className: 'link-button', title: 'Ouvrir les réglages du robot' }, 'Régler…');
        go.onclick = () => editor.selectRobot();
        item.append(' ', go);
      } else if (issue.tab && actions.openLevel) {
        const go = el('button', { type: 'button', className: 'link-button', title: 'Ouvrir le réglage concerné' }, 'Régler…');
        const tab = issue.tab;
        go.onclick = () => actions.openLevel!(tab);
        item.append(' ', go);
      }
      if (issue.hold) {
        const { hold } = issue;
        const give = el('button', { type: 'button', className: 'link-button', title: 'Durée pendant laquelle le bouton reste enfoncé' }, `Laisser ${hold.seconds} s`);
        give.dataset.levelFix = 'hold';
        give.onclick = () => { if (editor.commit(withHold(room, hold))) void render(true); };
        item.append(' ', give);
      }
      if (issue.lower) {
        const { lower } = issue;
        const give = el('button', { type: 'button', className: 'link-button', title: 'À la hauteur des mains de R-01' }, 'Baisser');
        give.dataset.levelFix = 'lower';
        give.onclick = () => { if (editor.commit(withLowered(room, lower))) void render(true); };
        item.append(' ', give);
      }
      if (issue.fix && issue.fix !== 'palette') {
        const { fix } = issue;
        const give = el('button', { type: 'button', className: 'link-button', title: `Capacité « ${capabilityLabels[fix]} » au départ (réglages du robot)` }, GIVEN[fix].label);
        give.dataset.levelFix = fix;
        give.onclick = () => {
          if (!editor.commit(withCapability(room, fix))) return;
          editor.report(GIVEN[fix].done);
          // The pressed button would hold its panel: the line it has just settled goes now.
          void render(true);
        };
        item.append(' ', give);
      }
      list.append(item);
    }
    part.append(list);
    if (issues.length > ROOM_CHECKS && actions.openLevel) {
      const all = el('button', { type: 'button', className: 'link-button' }, `Tout voir (${issues.length})…`);
      all.onclick = () => actions.openLevel!('checks');
      part.append(all);
    }
    part.append(...todo);
    return part;
  }

  /** The room's mechanisms (backstage blocks left out) by kind: one click chooses one. */
  function mechanismsPart(room: Room) {
    const shown = room.entities.filter(entity => entity.mechanism && !entity.backstage);
    const part = el('details', { className: 'room-mechanisms' });
    part.dataset.roomMechanisms = '';
    part.open = shown.length > 0 && shown.length <= ROOM_MECHANISMS_OPEN;
    part.append(el('summary', {}, `Mécanismes du niveau (${shown.length})`));
    if (!shown.length) {
      part.append(el('p', { className: 'hint' }, 'Aucun encore : portes, commandes et capteurs sont dans le catalogue.'));
      return part;
    }
    const kinds = new Map<string, Entity[]>();
    for (const entity of shown) {
      const kind = mechanismNames[entity.mechanism!.type];
      kinds.set(kind, [...kinds.get(kind) ?? [], entity]);
    }
    for (const [kind, entities] of [...kinds].sort(([a], [b]) => a.localeCompare(b, 'fr'))) {
      const row = el('div', { className: 'room-kind' }, el('span', { className: 'hint' }, kind));
      for (const entity of entities) {
        const pick = el('button', { type: 'button', className: 'chip', title: `Choisir « ${entity.label} »` }, entity.label);
        pick.dataset.roomPick = entity.id;
        pick.onclick = () => editor.select(entity.id);
        row.append(pick);
      }
      part.append(row);
    }
    return part;
  }

  // ---- Specialised sections (IA-6, docs/25 § 6): plain words, no raw fields. ----

  const checkbox = (label: string, checked: boolean, change: (checked: boolean) => void) => {
    const box = el('input', { type: 'checkbox', checked });
    box.onchange = () => change(box.checked);
    return el('label', { className: 'inline' }, box, ` ${label}`);
  };
  const rangeField = (label: string, min: number, max: number, step: number, value: number, unit: (value: number) => string, change: (value: number) => void) => {
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    const output = el('output', {}, unit(value));
    input.oninput = () => { output.textContent = unit(input.valueAsNumber); };
    input.onchange = () => change(input.valueAsNumber);
    return el('label', { className: 'range-field' }, el('span', {}, label, ' ', output), input);
  };
  const withMechanism = <T extends Mechanism>(entity: Entity, patch: Partial<T>) =>
    update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as T), ...patch } }) as Entity);
  /** What drives an entity's input, in words (links of the room). */
  /** A landing door is opened by its lift, not by a link: said in its place. */
  const liftLine = (entity: Entity) => {
    const lift = landingLift(editor.document?.entities ?? [], entity.id);
    return lift ? [el('p', { className: 'hint' }, `« ${lift.label} » l’ouvre à l’arrêt de la cabine.`)] : [];
  };
  /** Direction and distance of a travel vector (door, slider): applies at once. */
  function travelField(label: string, travel: readonly number[], fallback: number, change: (travel: [number, number, number]) => void) {
    const current = readTravel(travel);
    const direction = el('select', {});
    for (const [value, item] of Object.entries(travelDirections)) direction.add(new Option(item.label, value));
    direction.value = current.direction;
    direction.dataset.field = 'travel-direction';
    const length = el('input', { type: 'number', min: '0.05', max: '10', step: '0.05', value: String(Number((current.distance || fallback).toFixed(3))) });
    length.dataset.field = 'travel-distance';
    direction.onchange = length.onchange = () => change(makeTravel(direction.value, Math.max(0.05, length.valueAsNumber || current.distance || fallback)));
    return [field(label, direction), field('Distance d’ouverture (m)', length)];
  }
  /**
   * A door slides (travel) or turns on hinges (swing, docs/engine/28): the second one is what most
   * kit doors do once added from the catalogue (docs/engine/31), so both are set here.
   */
  /**
   * A door of the floor plan (ADR 0084): its kind and look in pictures, as its wall allows (with a
   * room behind: what opens; on an outside wall: what stays shut). The structure is rebuilt from
   * the plan, as « Plan » does; the rest of the door (signals) stays in « Porte ».
   */
  /**
   * What the floor plan built (PL-12, docs/57 § 2.4): the element's settings, the same as the
   * tools' (a room's name and style, a pillar's shape and side, a duct's height and
   * hatches, a teleport's arrival and way back), « Modifier dans l'outil » that opens its tool of the 3D view on
   * it (PIECES-24), and the lock of walls, floors and ceilings, open until the author closes it again.
   */
  function planElementSection(room: Room, entity: Entity) {
    const plan = room.floorPlan;
    const element = plan ? planElementOf(plan, entity) : undefined;
    if (!plan || !element) return undefined;
    const section = el('section', { className: 'plan-element' });
    section.dataset.planElement = element.kind === 'wall' ? `wall:${element.rooms.join('|')}` : `${element.kind}:${element.id}`;
    const commitPlan = (make: (current: NonNullable<Room['floorPlan']>) => unknown, done: string, line?: number) => {
      const current = editor.document;
      if (!current?.floorPlan) return false;
      try {
        const next = make(current.floorPlan);
        const built = next ? rebuiltByPlan(current, next as never) : undefined;
        // The piece chosen may go with the change (a belt taken away): another piece of the same element stays chosen.
        const kept = element.kind === 'wall' ? built && wallPieceOf(built, element, line ?? element.run.line) : built?.entities.some(item => item.id === entity.id) ? entity : built?.entities.find(item => {
          const other = built.floorPlan && planElementOf(built.floorPlan, item);
          return other?.kind === element.kind && 'id' in other && 'id' in element && other.id === element.id;
        });
        if (element.kind === 'wall') wallSide = aimed?.room.id;
        if (built && editor.commitPlan(built, (kept ?? entity).id)) {
          editor.report(`${done} (Ctrl+Z pour revenir).`);
          // The same piece of wall stays chosen: its card says what changed all the same (PIECES-27).
          if (element.kind === 'wall') void render(true);
          return true;
        }
        void render(true);
      } catch (error) {
        editor.refuse(error instanceof Error ? error.message : String(error));
        // Refused: the fields show the plan as it stays (a box ticked for nothing misled greg, 2026-12-10).
        void render(true);
      }
      return false;
    };
    /** A plan operation's result, or its reason said. */
    const madePlan = (made: { plan: unknown } | { reason: string }) => {
      if ('reason' in made) throw new Error(made.reason);
      return made.plan;
    };
    const climb = element.kind === 'stairs' || element.kind === 'lift';
    const open = el('button', { type: 'button', className: 'inspector-open-meshes', title: climb ? 'Outils › Architecture › Escaliers et ascenseurs, celui-ci choisi : tous ses réglages' : element.kind === 'duct' ? 'Outils › Architecture › Conduits, ce conduit choisi : ses points dans la vue' : 'Outils › Architecture › Pièces, cet élément choisi : le déplacer, le redimensionner, régler ses étages dans la vue' },
      el('span', { className: 'open-meshes-kind' }, planElementLabel(plan, element)), el('span', { className: 'open-meshes-action' }, climb ? 'Modifier dans l’outil Escaliers ›' : element.kind === 'duct' ? 'Modifier dans l’outil Conduits ›' : 'Modifier dans l’outil Pièces ›'));
    open.dataset.openPlanElement = '';
    // A teleport is set by the duct it leaves from; a lamp and an opening have all their settings here.
    const owner = element.kind === 'portal' ? plan.portals.find(item => item.id === element.id)?.from : undefined;
    const target: PlanElement | undefined = owner ? { kind: 'duct', id: owner } : element.kind === 'lamp' || element.kind === 'door' || element.kind === 'portal' ? undefined : element;
    open.hidden = !actions.openPlan || !target;
    open.onclick = () => { if (target) actions.openPlan?.(target, entity.position[1]); };
    // An opening and a lamp have all their settings in their own sheet: no empty « Pièce » frame above it.
    if (!open.hidden || (element.kind !== 'lamp' && element.kind !== 'door')) section.append(el('h3', {}, climb ? 'Entre les étages' : element.kind === 'duct' || element.kind === 'portal' ? 'Conduit' : 'Pièce'));
    section.append(open);
    // A stairwell in its shaft: how high it climbs, from its flight, its floor or any of its walls (docs/252).
    const coreOf = element.kind === 'stairs' ? plan.stairs.find(item => item.id === element.id)?.core
      : plan.rooms.find(item => item.core && (element.kind === 'room' ? item.id === element.id : element.kind === 'wall' && element.rooms.includes(item.id)))?.core;
    const shaft = coreOf !== undefined && plan.stairs.some(item => item.shaft && item.core === coreOf) ? planCores(plan).find(item => item.id === coreOf) : undefined;
    if (shaft) {
      const top = el('select', { title: 'Les étages qui manquent sont ajoutés ; un étage retiré garde ses autres pièces' });
      top.dataset.planCoreTop = shaft.id;
      for (const [value, label] of coreTops(plan, shaft.from)) top.add(new Option(label, String(value), false, value === shaft.to));
      top.onchange = () => commitPlan(current => madePlan(setCoreTop(current, shaft.id, Number(top.value))), 'Étages de la cage changés');
      section.append(el('label', {}, 'La cage monte jusqu’à ', top));
    }
    // Walls, floors, ceilings: their place belongs to the plan; the lock opens it by hand.
    if (!climb && element.kind !== 'hatch' && (entity.structure === 'wall' || entity.structure === 'floor' || entity.structure === 'ceiling')) {
      const locked = editor.isLocked(entity.id);
      const lock = el('button', { type: 'button', title: locked ? 'Suit sa pièce : cliquer pour le déplacer ou le redimensionner à la main' : 'Ouvert : modifiable dans la vue jusqu’à ce que vous le refermiez' },
        locked ? '🔒 Suit sa pièce' : '🔓 Position libre (cliquer pour refermer)');
      lock.dataset.planLock = String(locked);
      lock.onclick = () => {
        editor.setLocked([entity.id], !locked);
        void render(true);
      };
      section.append(lock);
    }
    const rooms = element.kind === 'room' ? [element.id] : element.kind === 'wall' ? element.rooms : [];
    const side = element.kind === 'wall' ? 'walls' as const : entity.structure === 'floor' ? 'floor' as const : entity.structure === 'ceiling' ? 'ceiling' as const : undefined;
    /** The presets of one side of a room (library first, its finish folded under it). */
    const surfaceOf = (target: FloorPlanRoom, at: SurfaceSide, named: boolean) => {
      const title = { floor: 'Revêtement du sol', walls: named ? `Murs côté « ${target.label} »` : 'Revêtement des murs', ceiling: 'Revêtement du plafond' }[at];
      const done = { floor: 'Sol de la pièce changé', walls: 'Murs de la pièce changés', ceiling: 'Plafond de la pièce changé' }[at];
      return [el('b', { className: 'surface-preset-title' }, title), surfacePresetPicker(at, target[at], next => commitPlan(current => ({ ...current, rooms: current.rooms.map(item => {
        if (item.id !== target.id) return item;
        const custom = { ...item, [at]: next };
        delete custom.theme;
        return custom;
      }) }), done), { room: () => editor.document }), ...(at === 'walls' ? ownWallsNote(target, (make, said) => {
        commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === target.id ? make(item) : item) }), said);
        void render(true);
      }) : [])];
    };
    /** The skirting boards of a room (PLINTHES-1), one line until opened; open when they are what was clicked. */
    const skirtingOf = (target: FloorPlanRoom) => {
      const chosen = element.kind === 'room' && element.part === 'skirting';
      const box = el('details', { className: 'plan-room-light', open: chosen || skirtingOpen }, el('summary', {}, 'Plinthes ', el('small', {}, skirtingText(target))));
      box.dataset.planRoomSkirtings = target.id;
      box.ontoggle = () => { if (box.isConnected && !chosen) skirtingOpen = box.open; };
      box.append(skirtingFields(target, (make, done) => {
        // Changed, so open: « toggle » comes later than a quick change and is lost with the old panel.
        if (!chosen) skirtingOpen = true;
        commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === target.id ? make(item) : item) }), done.replace(/\.$/, ''));
        void render(true);
      }, { room: () => editor.document }));
      return box;
    };
    /** The coverings of the foot of its walls (question 3191), folded the same way. */
    const wallBaseOf = (target: FloorPlanRoom) => {
      const chosen = element.kind === 'room' && element.part === 'wall-base';
      const box = el('details', { className: 'plan-room-light', open: chosen || wallBaseOpen }, el('summary', {}, 'Bas de mur ', el('small', {}, wallBaseText(target))));
      box.dataset.planRoomWallBases = target.id;
      box.ontoggle = () => { if (box.isConnected && !chosen) wallBaseOpen = box.open; };
      box.append(wallBaseFields(target, (make, done) => {
        if (!chosen) wallBaseOpen = true;
        commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === target.id ? make(item) : item) }), done.replace(/\.$/, ''));
        void render(true);
      }, { room: () => editor.document }));
      return box;
    };
    /** The zones of its floor (question 3193), folded the same way. */
    const floorZonesOf = (target: FloorPlanRoom) => {
      const chosen = element.kind === 'room' && element.part === 'floor-zone';
      const box = el('details', { className: 'plan-room-light', open: chosen || floorZoneOpen }, el('summary', {}, 'Zones de sol ', el('small', {}, floorZoneText(target))));
      box.dataset.planRoomFloorZones = target.id;
      box.ontoggle = () => { if (box.isConnected && !chosen) floorZoneOpen = box.open; };
      box.append(floorZoneFields(target, (make, done) => {
        if (!chosen) floorZoneOpen = true;
        commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === target.id ? make(item) : item) }), done.replace(/\.$/, ''));
        void render(true);
      }, { room: () => editor.document }));
      return box;
    };
    /** The card of the wall, the same as in the « Pièces » tool (PIECES-27). */
    const wallSheet = (wall: Extract<PlanElement, { kind: 'wall' }>, facing: string) => {
      const level = storeyPlan(plan, wall.storey);
      const pan = panAt(level, wall.run, wall.along);
      if (!pan) return undefined;
      const base = (id: string) => tallRoomOf(plan, id)?.id ?? id;
      const sides = panRooms(pan);
      return wallCard({
        level: () => editor.document,
        edit: (make, done) => commitPlan(current => withStorey(current, wall.storey, madePlan(make(storeyPlan(current, wall.storey))) as FloorPlan), done),
        editRoom: (id, make, done) => commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === base(id) ? make(item) : item) }), done.replace(/\.$/, '')),
        place: (moved, line) => { commitPlan(current => madePlan(movePileWall(current, wall.storey, moved, line)), 'Mur déplacé : les deux côtés suivent', line); },
        remove: gone => { commitPlan(current => withStorey(current, wall.storey, madePlan(removeWall(storeyPlan(current, wall.storey), gone)) as FloorPlan), 'Mur supprimé : ses deux pièces n’en font plus qu’une'); },
        choose: door => {
          const part = openingPart(editor.document?.entities ?? [], door);
          if (part) editor.select(part);
          else actions.openPlan?.({ kind: 'door', id: door }, entity.position[1]);
        },
        refuse: reason => editor.refuse(reason),
        setScope: scope => { wallScope = scope; void render(true); },
        setSide: id => {
          wallSide = base(id);
          void render(true);
        },
      }, { run: wall.run, pan, scope: wallScope, along: wall.along, side: sides.find(item => base(item.id) === facing)?.id });
    };
    // Two tabs over the selection (greg, q. 891): « Face visée », the side of the room the clicked
    // face looks into, its textures first; « Toute la pièce », the room's settings as before.
    let box: HTMLElement = section;
    const clicked = side ? aimedRoom(plan, rooms, entity, editor.aimedFace) : undefined;
    const aimed = clicked?.other && clicked.other.id === wallSide ? { room: clicked.other, other: clicked.room } : clicked;
    if (side && aimed) {
      const tabs = el('div', { className: 'surface-tabs', role: 'tablist', 'aria-label': 'Ce que l’on règle' });
      const facePane = el('div', { className: 'surface-pane' });
      const roomPane = el('div', { className: 'surface-pane' });
      facePane.dataset.surfacePane = 'face';
      roomPane.dataset.surfacePane = 'room';
      const tab = (id: 'face' | 'room', label: string, title: string) => {
        const button = el('button', { type: 'button', role: 'tab', title }, label);
        button.dataset.surfaceTab = id;
        button.setAttribute('aria-selected', String(surfaceTab === id));
        button.onclick = () => {
          surfaceTab = id;
          for (const other of tabs.querySelectorAll<HTMLButtonElement>('[data-surface-tab]')) other.setAttribute('aria-selected', String(other === button));
          facePane.hidden = id !== 'face';
          roomPane.hidden = id !== 'room';
        };
        return button;
      };
      tabs.append(side === 'walls' ? tab('face', 'Ce mur', 'Ouverture, revêtement de chaque côté, plinthes, bas de mur, position') : tab('face', 'Face visée', 'La face cliquée dans la vue : ses textures et sa finition'), tab('room', 'Toute la pièce', 'Nom, style, hauteur et revêtements de la pièce'));
      facePane.hidden = surfaceTab !== 'face';
      roomPane.hidden = surfaceTab !== 'room';
      const wall = element.kind === 'wall' ? wallSheet(element, aimed.room.id) : undefined;
      if (wall) facePane.append(wall);
      else {
        facePane.append(el('p', { className: 'hint' }, `Pièce « ${aimed.room.label} ».`), ...surfaceOf(aimed.room, side, false));
        if (side !== 'ceiling') facePane.append(skirtingOf(aimed.room));
        if (side === 'floor') facePane.append(floorZonesOf(aimed.room));
      }
      section.append(tabs, facePane, roomPane);
      box = roomPane;
    }
    for (const roomId of rooms) {
      const target = plan.rooms.find(item => item.id === roomId);
      if (!target) continue;
      if (element.kind === 'room' && element.part === 'skirting') box.append(skirtingOf(target));
      if (element.kind === 'room' && element.part === 'wall-base') box.append(wallBaseOf(target));
      if (element.kind === 'room' && element.part === 'floor-zone') box.append(floorZonesOf(target));
      const name = el('input', { value: target.label, maxLength: 40 });
      name.dataset.planRoomName = roomId;
      name.onchange = () => {
        const label = name.value.trim();
        if (label && label !== target.label) commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === roomId ? { ...item, label } : item) }), 'Pièce renommée');
      };
      const style = el('select', {});
      style.dataset.planRoomStyle = roomId;
      for (const [id, info] of Object.entries(ROOM_THEMES)) style.add(new Option(info.label, id, false, target.theme === id));
      if (!target.theme) style.add(new Option('Personnalisé', '', true, true));
      style.onchange = () => { if (style.value) commitPlan(current => applyRoomTheme(current, roomId, style.value as RoomTheme), 'Style de la pièce changé'); };
      const raise = el('select', {});
      raise.dataset.planRoomRaise = roomId;
      for (const value of ROOM_RAISES) raise.add(new Option(value ? `${Math.round(value * 100)} cm` : 'au niveau 0', String(value), false, Math.abs(roomRaise(target) - value) < 1e-6));
      raise.onchange = () => commitPlan(current => ({ ...current, rooms: current.rooms.map(item => {
        if (item.id !== roomId) return item;
        return withRoomRaise(current, item, Number(raise.value));
      }) }), 'Sol de la pièce changé');
      // A ceiling of its own (PL-15).
      const ceiling = el('input', { type: 'number', min: '2', max: String(MAX_ROOM_HEIGHT), step: '0.1', value: String(roomHeight(plan, target)) });
      ceiling.dataset.planRoomHeight = roomId;
      ceiling.onchange = () => commitPlan(current => madePlan(setRoomCeiling(current, roomId, ceiling.valueAsNumber)), 'Plafond de la pièce changé');
      // One volume up to a storey, the storeys beside opening onto it (PIECES-24), as in the « Pièces » tool.
      const rise = el('select', { title: 'La pièce monte d’un seul volume jusqu’au plafond de cet étage : les étages d’à côté donnent dessus par leurs ouvertures' });
      rise.dataset.planRoomTop = roomId;
      const own = target.storey ?? 0;
      const count = storeyCount(plan);
      for (let index = own; index <= MAX_STOREY; index++) rise.add(new Option(index === own ? 'son étage' : index < count ? storeyLabel(plan, index) : `Étage ${index} (ajouté)`, String(index), false, index === roomTopStorey(plan, target)));
      rise.disabled = Boolean(target.core);
      rise.onchange = () => commitPlan(current => madePlan(roomOntoStoreys(current, roomId, Number(rise.value))), 'Hauteur de la pièce changée');
      // Set in the air over its storey (PIECES-23), as in the « Pièces » tool.
      const place = el('input', { type: 'number', min: '0', max: String(MAX_ELEVATION), step: '0.1', value: String(target.elevation ?? 0), title: 'Toute la pièce posée à cette hauteur au-dessus du sol de l’étage : ses passages donnent en haut du mur des pièces voisines' });
      place.dataset.planRoomElevation = roomId;
      place.onchange = () => commitPlan(current => madePlan(setRoomElevation(current, roomId, place.valueAsNumber || 0)), 'Hauteur de pose changée');
      box.append(field(rooms.length > 1 ? `Pièce « ${target.label} »` : 'Nom de la pièce', name), field('Style', style), field('Sol', raise), field('Plafond (m)', ceiling), field('Monte jusqu’à', rise), field('Posée à (m)', place));
      // Its size and place in figures (FINITION-4), the same operations as the « Pièces » tool's.
      const figure = (key: 'width' | 'depth' | 'x' | 'z', name: string, title: string, done: string) => {
        const input = el('input', { type: 'number', step: '0.05', value: String(target[key]), title, ariaLabel: name, ...(key === 'width' || key === 'depth' ? { min: '1', max: '60' } : {}) });
        input.dataset.planRoomFigure = key;
        input.onchange = () => {
          const value = Math.round(input.valueAsNumber * 1000) / 1000;
          if (!Number.isFinite(value)) return void render(true);
          commitPlan(current => {
            const storey = target.storey ?? 0;
            const made = (key === 'width' || key === 'depth' ? resizeRoom : placeRoom)(storeyPlan(current, storey), roomId, { [key]: value });
            if ('reason' in made) throw new Error(made.reason);
            return withStorey(current, storey, made.plan);
          }, done);
        };
        return input;
      };
      const pair = (...inputs: HTMLElement[]) => el('span', { className: 'plan-room-pair' }, ...inputs);
      box.append(
        field('Taille (m)', pair(figure('width', 'Largeur (m)', 'Largeur, d’ouest en est : le mur est avance ou recule', 'Largeur changée'), figure('depth', 'Profondeur (m)', 'Profondeur, du nord au sud : le mur sud avance ou recule', 'Profondeur changée'))),
        field('Position (m)', pair(figure('x', 'Position x (m)', 'Coin nord-ouest, x : la pièce se déplace avec ses portes, piliers et lampes', 'Pièce déplacée'), figure('z', 'Position z (m)', 'Coin nord-ouest, z', 'Pièce déplacée'))),
      );
      // The finish of the chosen side in pictures, among its presets (MS-1, MS-2, docs/78): the
      // floor or the ceiling of the room, or the walls of each room the wall stands between.
      if (side) {
        box.append(...surfaceOf(target, side, rooms.length > 1));
        // The ceiling's lamps by preset (MS-3, docs/78), as in the plan.
        if (side === 'ceiling') {
          box.append(el('b', { className: 'surface-preset-title' }, 'Lampes du plafond'), ceilingLightsPanel(plan, target, patch => commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === roomId ? { ...item, ...patch } : item) }), 'Lampes du plafond changées')));
        }
      }
      if (side && side !== 'ceiling') box.append(skirtingOf(target));
      if (side === 'walls') box.append(wallBaseOf(target));
      if (side === 'floor') box.append(floorZonesOf(target));
      // Its light, the same picker as the « Pièces » tool's; one line until opened.
      const light = el('details', { className: 'plan-room-light', open: roomLightOpen }, el('summary', {}, 'Lumière ', el('small', {}, roomAmbienceText(target).toLowerCase())));
      light.dataset.planRoomLight = roomId;
      light.ontoggle = () => { if (light.isConnected) roomLightOpen = light.open; };
      light.append(roomAmbiencePicker(target, room.lighting.ambientColor ?? '#e8f8ff', (patch, done) => {
        roomLightOpen = true;
        commitPlan(current => ({ ...current, rooms: current.rooms.map(item => item.id === roomId ? patched(item, patch) : item) }), done.replace(/\.$/, ''));
        // The focus stays on the chip pressed: without this the panel kept the former choice.
        void render(true);
      }));
      const lamps = el('button', { type: 'button', className: 'link-button', title: 'Couleur, force, lampes du plafond et lampes posées de cette pièce' }, 'Lampes de la pièce ›');
      lamps.dataset.planRoomLamps = roomId;
      lamps.onclick = () => showLight(roomId);
      light.append(lamps);
      box.append(light);
    }
    if (element.kind === 'pillar') {
      const post = plan.pillars.find(item => item.id === element.id)!;
      const shape = el('select', {});
      shape.dataset.planPillarShape = '';
      for (const [id, info] of Object.entries(PILLAR_LOOKS)) shape.add(new Option(info.label, id, false, (post.shape ?? 'square') === id));
      shape.onchange = () => commitPlan(current => ({ ...current, pillars: current.pillars.map(item => {
        if (item.id !== post.id) return item;
        const next = { ...item, shape: shape.value as PillarShape };
        if (next.shape === 'square') delete (next as { shape?: PillarShape }).shape;
        return next;
      }) }), 'Pilier changé');
      const side = el('input', { type: 'number', min: '0.1', max: '2', step: '0.05', value: String(post.size) });
      side.dataset.planPillarSize = '';
      side.onchange = () => { if (Number.isFinite(side.valueAsNumber)) commitPlan(current => ({ ...current, pillars: current.pillars.map(item => item.id === post.id ? { ...item, size: side.valueAsNumber } : item) }), 'Pilier changé'); };
      section.append(field('Forme', shape), field('Côté (m)', side));
    }
    if (element.kind === 'duct') {
      const duct = plan.ducts.find(item => item.id === element.id)!;
      // Free inside height in cm (PL-10c), with the usual values offered.
      const height = el('input', { type: 'number', min: '23', max: '150', step: '1', value: String(Math.round(ductHeight(duct) * 100)) });
      height.dataset.planDuctHeight = '';
      const heights = el('datalist', {});
      heights.id = `inspector-duct-heights-${duct.id}`;
      for (const value of DUCT_HEIGHTS) heights.append(new Option(String(Math.round(value * 100))));
      height.setAttribute('list', heights.id);
      height.onchange = () => commitPlan(current => {
        const next = setDuctLayout(current, duct.id, { height: clampDuctHeight(height.valueAsNumber) });
        if ('reason' in next) throw new Error(next.reason);
        return next.plan;
      }, 'Hauteur du conduit changée');
      const laid = el('select', {});
      laid.dataset.planDuctElevation = '';
      // The floors of the building by their name (lot CONDUITS-15), and its own height whatever it is.
      const own = ductElevation(duct);
      const places = levelOptions(plan, duct.storey ?? 0, [...DUCT_ELEVATIONS, own]).filter(item => item.level >= 0);
      for (const { level, name } of places) laid.add(new Option(level ? `${Math.round(level * 100)} cm${name ? ` · ${name}` : ''}` : 'au sol', String(level), false, !ductClimbs(duct) && Math.abs(own - level) < 1e-6));
      // A duct that climbs (PL-14a): its heights at the points are set in the plan; one height here sets it everywhere.
      if (ductClimbs(duct)) {
        const slope = new Option(`en pente (${ductLevels(duct).map(level => Math.round(level * 100)).join(' → ')} cm)`, '', true, true);
        slope.disabled = true;
        laid.add(slope, 0);
      }
      laid.onchange = () => commitPlan(current => {
        const next = setDuctLayout(current, duct.id, { elevation: Number(laid.value) });
        if ('reason' in next) throw new Error(next.reason);
        return next.plan;
      }, 'Hauteur de pose du conduit changée');
      const hatch = (end: 0 | 1, label: string) => {
        const box = el('input', { type: 'checkbox', checked: duct.hatch?.[end] === true });
        box.dataset.planDuctHatch = String(end);
        box.onchange = () => commitPlan(current => ({ ...current, ducts: current.ducts.map(item => {
          if (item.id !== duct.id) return item;
          const ends: [boolean, boolean] = [item.hatch?.[0] === true, item.hatch?.[1] === true];
          ends[end] = box.checked;
          const { hatch: _old, ...rest } = item;
          void _old;
          return ends.some(Boolean) ? { ...rest, hatch: ends } : rest;
        }) }), 'Trappe du conduit changée');
        return el('label', { className: 'inline' }, box, ` ${label}`);
      };
      const dress = el('select', {});
      dress.dataset.planDuctLook = '';
      for (const [id, info] of Object.entries(DUCT_LOOKS)) dress.add(new Option(info.label, id, false, ductLook(duct) === id));
      // Its twins (joined by a teleport) take the same look (greg 2026-12-10).
      const restyle = (patch: { look?: DuctLook; light?: boolean }, what: string) => commitPlan(current => restyleDuct(current, duct.id, patch), what);
      dress.onchange = () => restyle({ look: dress.value as DuctLook }, 'Habillage du conduit changé');
      const glow = el('input', { type: 'checkbox', checked: Boolean(duct.light) });
      glow.dataset.planDuctLight = '';
      glow.onchange = () => restyle({ light: glow.checked }, 'Lumière du conduit changée');
      section.append(field('Hauteur intérieure (cm)', height), heights, el('p', { className: 'hint' }, DUCT_FIT_TEXT[ductFit(ductHeight(duct))]), field('Posé à', laid), field('Habillage', dress), el('label', { className: 'inline' }, glow, ' Lumière'), hatch(0, 'Trappe au départ'), hatch(1, 'Trappe à l’arrivée'));
      // Its belt (lot CONDUITS-27), first: any part of the duct chosen in the view leads to it.
      const belt = el('div', { className: 'duct-side' });
      belt.innerHTML = beltCard(duct);
      wireBeltCard(belt, duct, make => {
        commitPlan(current => ({ ...current, ducts: current.ducts.map(item => {
          if (item.id !== duct.id) return item;
          return Object.fromEntries(Object.entries(make(item)).filter(([, value]) => value !== undefined)) as typeof item;
        }) }), 'Tapis roulant du conduit changé');
        // The focus stays on the button pressed: the sheet shows the belt as it is now.
        void render(true);
      });
      open.after(belt);
    }
    if (element.kind === 'portal') {
      const jump = plan.portals.find(item => item.id === element.id)!;
      const arrival = el('select', {});
      arrival.dataset.planPortalArrival = '';
      for (const item of plan.ducts.filter(duct => duct.id !== jump.from)) arrival.add(new Option(item.id, item.id, false, item.id === jump.to));
      arrival.onchange = () => commitPlan(current => ({ ...current, portals: current.portals.map(item => item.id === jump.id ? { ...item, to: arrival.value } : item) }), 'Arrivée de la téléportation changée');
      const both = el('input', { type: 'checkbox', checked: jump.both });
      both.dataset.planPortalBoth = '';
      both.onchange = () => commitPlan(current => ({ ...current, portals: current.portals.map(item => item.id === jump.id ? { ...item, both: both.checked } : item) }), 'Sens de la téléportation changé');
      section.append(el('p', { className: 'hint' }, `De ${jump.from}, invisible au passage.`), field('Arrivée', arrival), el('label', { className: 'inline' }, both, ' Dans les deux sens'));
    }
    return section;
  }

  /**
   * An opening of the floor plan clicked in the 3D view of « Construire » (greg 2026-12-17): all its
   * settings in the inspector — type and look, size, frame, opening at the approach, a trial of the
   * opening, delete — whatever part was clicked (leaf, frame, lintel, sill, step, its zone).
   */
  function planDoorSection(room: Room, entity: Entity) {
    const plan = room.floorPlan;
    const door = plan ? planDoorOf(plan, entity.id) : undefined;
    if (!plan || !door) return undefined;
    // Its own storey's plan: rooms of the other storeys share the same ground, the upper part of a tall room is there.
    const level = storeyPlan(plan, door.storey ?? 0);
    const here = level.doors.find(item => item.id === door.id) ?? door;
    const nowhere = leadsNowhere(level, here);
    const commit = (change: (current: FloorPlan) => FloorPlan, said: string) => {
      const current = editor.document;
      if (!current?.floorPlan) return false;
      try {
        if (!editor.commitPlan(rebuiltByPlan(current, change(current.floorPlan)))) { void render(true); return false; }
        // INSPECTEUR-8: an arch leaves nothing to choose in the view; say where it is found again.
        const bare = editor.document && !openingPart(editor.document.entities, door.id) && editor.document.floorPlan?.doors.some(item => item.id === door.id);
        editor.report(bare ? `${said} : à retrouver dans l’arborescence, « Ouvertures sans cadre » (Ctrl+Z pour revenir).` : `${said} (Ctrl+Z pour revenir).`);
        return true;
      } catch (error) {
        editor.refuse(error instanceof Error ? error.message : String(error));
        // Refused: the boxes and sizes show the opening as it stays (docs/219).
        void render(true);
        return false;
      }
    };
    const withDoor = (patch: (item: FloorPlan['doors'][number]) => FloorPlan['doors'][number], said: string) =>
      commit(current => ({ ...current, doors: current.doors.map(item => (item.id === door.id ? patch(item) : item)) }), said);
    if (isWindow(door)) return windowSection(door, here, level, nowhere, withDoor, commit);
    const picker = doorTabs(pick => {
      const held = editor.document && leafless(pick) && openingCommanded(editor.document, door.id);
      if (held) editor.refuse(OPENING_NEEDS_LEAF);
      // A refused choice does not stay pressed: the pictures show the door as it is.
      if (held || !commit(current => restyleDoor(current, door.id, pick), 'Porte du plan changée')) showDoor();
    });
    const showDoor = () => picker.set({ kind: door.kind, look: door.look, motion: door.motion, flip: door.flip, tint: door.tint }, nowhere);
    showDoor();
    picker.element.dataset.inspectorDoorPicker = '';
    // Ten pictures of leaves behind the one worn; the few passages and robot flaps stay in sight. Another tab opens them.
    const grid = picker.element.querySelector<HTMLElement>('.door-tabs-grid')!;
    if (door.kind === 'door' || door.kind === 'sliding') {
      const models = choiceFold('door', 'Modèle', door.look ? DOOR_LOOK_SPECS[door.look].label : 'Panneau lisse');
      grid.replaceWith(models);
      models.append(grid);
      picker.element.addEventListener('click', event => { if ((event.target as Element).closest('[data-door-family]') && !models.open) models.querySelector('summary')!.click(); });
    }
    const size = (key: 'width' | 'height', label: string) => {
      const input = el('input', { type: 'number', min: '0.4', max: key === 'width' ? '8' : '7.5', step: '0.05', value: String(door[key]) });
      input.dataset.inspectorDoorField = key;
      input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) withDoor(item => ({ ...item, [key]: input.valueAsNumber }), `${label} de l’ouverture changée`); };
      return field(label, input);
    };
    const frame = el('select', {});
    frame.dataset.inspectorDoorFrame = '';
    frame.append(new Option('Sans encadrement', 'none'), ...Object.entries(FRAME_STYLES).map(([value, spec]) => new Option(`Encadrement ${spec.label.toLowerCase()}`, value)));
    frame.value = door.frame ?? 'none';
    frame.onchange = () => withDoor(item => {
      const next = { ...item, frame: frame.value as DoorFrame } as Partial<typeof item> & Omit<typeof item, 'frame'>;
      if (next.frame === 'none') delete next.frame;
      return next as typeof item;
    }, 'Encadrement changé');
    // AC-5: a low passage shut by a robot flap or a grille opens like a door.
    const leaf = door.kind === 'door' || door.kind === 'sliding' || robotLeaf(level, here);
    const auto = leaf && !nowhere ? checkbox('S’ouvre à l’approche', door.auto ?? false, value => {
      // The line under it says what opens the door: written again with the box still in hand.
      if (withDoor(item => ({ ...item, auto: value }), value ? 'La porte s’ouvre à l’approche' : 'La porte attend un signal')) void render(true);
    }) : undefined;
    auto?.querySelector('input')?.setAttribute('data-inspector-door-auto', '');
    if (auto) auto.title = 'Décochée : la porte attend un signal, à relier dans « Liens »';
    // What opens it, said on its leaf: the plan rewrites the leaf's motion, so the generic « Porte »
    // sheet (whose changes the next edit of the plan would undo) is not shown for it.
    const driven = entity.mechanism?.type === 'door' && entity.id === `plan-door-${door.id}` ? liftLine(entity) : [];
    // AC-3b (docs/93): the door drawn part-way open in the view, both leaves, the document unchanged.
    const leaves = room.entities.filter(item => item.id === `plan-door-${door.id}` || item.id === `plan-leaf-${door.id}`).map(item => item.id);
    const trial = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: '0' });
    trial.dataset.doorTrial = '';
    trial.setAttribute('aria-label', 'Essayer l’ouverture');
    trial.oninput = () => editor.trial(leaves, Number(trial.value));
    const tryRow = leaves.length && !nowhere && leaf ? el('label', { className: 'assembly-slider assembly-trial' }, 'Essayer l’ouverture', trial) : undefined;
    const remove = el('button', { type: 'button', className: 'danger' }, '🗑 Supprimer l’ouverture');
    remove.dataset.inspectorDoorRemove = '';
    remove.onclick = () => {
      commit(plan => withoutOpening(plan, door.id), 'Ouverture supprimée');
    };
    // PIECES-23: a floor lower on one side: the way up to it, or a drop with its guard rail.
    const flip = (key: 'climb' | 'rail', value: boolean, said: string) => withDoor(item => {
      const { [key]: _old, ...rest } = item;
      void _old;
      return (key === 'rail' && !value ? rest : { ...rest, [key]: value }) as typeof item;
    }, said);
    const segments = planSegments(level);
    const sides = segments.filter(item => item.door === here).flatMap(item => [item.before, item.after]).filter(room => room !== undefined && !room.open);
    const floors = sides.map(room => roomFloorY(room));
    // Out of a stairwell, the opening is at the lower floor and its steps are sunk into the higher one.
    const rise = (door.kind === 'crawl' ? doorBase(here, segments) : Math.max(doorBase(here, segments), ...floors)) - Math.min(...floors);
    const climbs = doorClimbs(level, segments).some(item => item.door === here && item.steps.length > 0);
    const heights: HTMLElement[] = [];
    if (sides.length > 1 && rise > 0.05 && rise <= 4) {
      const climb = checkbox('Marches jusqu’à l’ouverture', climbs, value => { flip('climb', value, value ? 'Des marches montent à l’ouverture' : 'Marches retirées : l’ouverture donne sur le vide'); });
      climb.querySelector('input')!.dataset.inspectorDoorClimb = '';
      heights.push(climb);
    }
    if (door.rail || doorDrops(level, here, segments).length) {
      const rail = checkbox('Garde-corps côté vide', door.rail ?? false, value => { flip('rail', value, value ? 'Garde-corps posé' : 'Garde-corps retiré : R-01 peut tomber'); });
      rail.querySelector('input')!.dataset.inspectorDoorRail = '';
      heights.push(rail);
    }
    // docs/219: chosen to rise, it opens another way when a passage or a room is right over it.
    const opens = room.entities.find(item => item.id === `plan-door-${door.id}`)?.mechanism;
    const lifts = opens?.type === 'door' && doorMotion(door, doorLook(door, false)) === 'up' ? opens.travel : undefined;
    const turnedAside = !lifts || lifts[1] > 0 ? '' : `Monter la ferait sortir à l’étage du dessus : elle ${lifts[1] < 0 ? 'descend dans le sol' : 'coulisse dans son mur'}.`;
    const section = el('section', {}, el('h3', { title: `${OPENING_DEFAULTS[door.kind].label} · ${doorRooms(level, here)}` }, 'Portes et ouvertures'),
      ...(nowhere ? [el('p', { className: 'hint' }, 'Aucune pièce derrière : la porte reste fermée. Ajoutez-en une dans « Pièces » pour l’ouvrir.')] : []),
      // Its settings first, in sight; the models that replace it take the room below (docs/190).
      el('div', { className: 'inspector-pair' }, size('width', 'Largeur (m)'), size('height', 'Hauteur (m)')), field('Encadrement', frame), ...heights,
      ...(auto ? [auto] : []), ...driven, ...(tryRow ? [tryRow] : []), el('h4', {}, 'Ouverture et modèle'),
      ...(turnedAside ? [el('p', { className: 'hint' }, turnedAside)] : []), picker.element, remove);
    section.dataset.inspectorDoor = door.id;
    return section;
  }

  /** A window of the plan (docs/259): its size and the height of its foot first, then the pictures. */
  function windowSection(door: PlanDoor, here: PlanDoor, level: FloorPlan, nowhere: boolean, withDoor: (patch: (item: PlanDoor) => PlanDoor, said: string) => boolean, commit: (change: (current: FloorPlan) => FloorPlan, said: string) => boolean) {
    const size = (key: 'width' | 'height' | 'sill', label: string, min: number, max: number) => {
      const input = el('input', { type: 'number', min: String(min), max: String(max), step: '0.05', value: String(key === 'sill' ? sillOf(door) : door[key]) });
      input.dataset.inspectorDoorField = key;
      input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) withDoor(item => ({ ...item, [key]: input.valueAsNumber }), `${label} de la fenêtre changée`); };
      return field(`${label} (m)`, input);
    };
    const frame = el('select', {});
    frame.dataset.inspectorDoorFrame = '';
    frame.append(...Object.entries(FRAME_STYLES).map(([value, spec]) => new Option(spec.label, value)));
    frame.value = door.frame && door.frame !== 'none' ? door.frame : 'dark';
    frame.onchange = () => withDoor(item => ({ ...item, frame: frame.value as DoorFrame }), 'Cadre de la fenêtre changé');
    const styled = (item: PlanDoor, choice: WindowChoice): PlanDoor => {
      const { view: _view, tint: _tint, ...rest } = item;
      void _view; void _tint;
      return { ...rest, pane: choice.pane, ...(choice.view !== DEFAULT_VIEW ? { view: choice.view } : {}), ...(choice.tint ? { tint: choice.tint } : {}) };
    };
    const choice = (): WindowChoice => ({ pane: windowLook(door), view: door.view ?? DEFAULT_VIEW, tint: door.tint ?? '' });
    const picker = windowPicker((next, changed) => {
      if (!withDoor(item => styled(item, next), changed === 'pane' ? 'Modèle de la fenêtre changé' : changed === 'view' ? 'Vue de la fenêtre changée' : 'Vitre changée')) picker.set(choice(), !nowhere);
    });
    picker.set(choice(), !nowhere);
    const others = (editor.document?.floorPlan?.doors ?? []).filter(item => isWindow(item) && item.id !== door.id).length;
    const all = el('button', { type: 'button', title: 'Le même modèle, le même cadre, la même vitre et la même vue pour toutes les fenêtres du niveau ; leurs tailles et leurs places ne changent pas' }, `Appliquer ce style aux ${others + 1} fenêtres`);
    all.dataset.inspectorWindowAll = '';
    all.onclick = () => commit(current => ({ ...current, doors: current.doors.map(item => (isWindow(item) ? { ...styled(item, choice()), ...(door.frame ? { frame: door.frame } : {}) } : item)) }), 'Style donné à toutes les fenêtres');
    const remove = el('button', { type: 'button', className: 'danger' }, '🗑 Supprimer la fenêtre');
    remove.dataset.inspectorDoorRemove = '';
    remove.onclick = () => { commit(plan => withoutOpening(plan, door.id), 'Fenêtre supprimée'); };
    const section = el('section', {}, el('h3', { title: `Fenêtre · ${doorRooms(level, here)}` }, 'Fenêtre'),
      el('p', { className: 'hint' }, nowhere ? 'Aucune pièce derrière : elle montre la vue choisie. Ajoutez une pièce derrière, et on la verra.'
        : hidesBehind(door) ? 'Une pièce est derrière : sa lumière passe, mais on ne la voit pas.' : 'Une pièce est derrière : on la voit, et sa lumière passe. R-01 ne passe pas.'),
      el('div', { className: 'inspector-pair' }, size('width', 'Largeur', 0.4, 8), size('height', 'Hauteur', 0.3, 7.5)),
      el('div', { className: 'inspector-pair' }, size('sill', 'Hauteur du bas', SILL.min, SILL.max), field('Cadre', frame)),
      el('h4', {}, 'Modèle'), picker.element, ...(others ? [all] : []), remove);
    section.dataset.inspectorDoor = door.id;
    section.dataset.inspectorWindow = '';
    return section;
  }

  function doorSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'door' }>) {
    type Swing = NonNullable<typeof mechanism.swing>;
    const motion = el('select', {});
    // PORTES-1 (docs/129): a kit door only moves as its model does (an airlock never swings on hinges).
    const fits = doorModelMotions(entity.model);
    const now = mechanism.swing ? 'swing' : 'slide';
    for (const [value, label] of [['slide', 'Coulisse ou monte'], ['swing', 'Pivote sur des gonds']] as const) {
      if (fits[value] || value === now) motion.add(new Option(fits[value] ? label : `${label} (ne va pas avec ce modèle)`, value));
    }
    motion.value = now;
    motion.disabled = motion.options.length < 2;
    motion.dataset.field = 'door-motion';
    motion.onchange = () => withMechanism<typeof mechanism>(entity, motion.value === 'swing'
      ? { swing: { hinge: '-x', toward: '-z' } }
      : { swing: undefined, travel: readTravel(mechanism.travel).distance ? mechanism.travel : [0, entity.size[1], 0] });
    const sides: [Swing['hinge'], string][] = [['-x', 'Gauche (−X)'], ['+x', 'Droite (+X)'], ['+y', 'Haut'], ['-y', 'Bas'], ['-z', 'Arrière (−Z)'], ['+z', 'Avant (+Z)']];
    const side = (label: string, key: keyof Swing) => {
      const select = el('select', {});
      for (const [value, name] of sides) select.add(new Option(name, value));
      select.value = mechanism.swing![key];
      select.dataset.field = `swing-${key}`;
      select.onchange = () => withMechanism<typeof mechanism>(entity, { swing: { ...mechanism.swing!, [key]: select.value } });
      return field(label, select);
    };
    return el('section', {}, el('h3', {}, 'Porte'), field('Mouvement', motion),
      ...(mechanism.swing ? [side('Gonds', 'hinge'), side('S’ouvre vers', 'toward')]
        : travelField('Ouverture', mechanism.travel, entity.size[1], travel => withMechanism<typeof mechanism>(entity, { travel }))),
      ...liftLine(entity));
  }
  function exitSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'exit' }>) {
    const toPoint = el('button', { type: 'button', title: 'Son objet 3D disparaît ; R-01 finit le niveau en passant dessus, sans E' }, 'En faire un point invisible');
    toPoint.dataset.exitPoint = '';
    toPoint.onclick = () => { update(entity.id, asLevelEnd); void render(true); };
    const words = (key: 'note' | 'answer', label: string, maxLength: number) => {
      const input = el('input', { type: 'text', value: mechanism[key] ?? '', maxLength, placeholder: 'Rien' });
      input.dataset.field = `exit-${key}`;
      input.onchange = () => withMechanism<typeof mechanism>(entity, { [key]: input.value.trim() || undefined });
      return field(label, input);
    };
    const mark = checkbox('Visible en jeu (une cible verte au sol)', mechanism.mark === true, on => { withMechanism<typeof mechanism>(entity, { mark: on || undefined }); void render(true); });
    mark.dataset.exitMark = '';
    return el('section', {}, el('h3', {}, 'Fin du niveau'),
      checkbox('Verrouillée au départ (un signal la déverrouille)', mechanism.locked, locked => withMechanism<typeof mechanism>(entity, { locked })),
      ...(isLevelEnd(entity) ? [mark] : []),
      words('note', 'Phrase à la fin du niveau', EXIT_NOTE), words('answer', 'Mot en grand (la solution pour la suite)', EXIT_ANSWER),
      el('p', { className: 'hint' }, isLevelEnd(entity) ? `${mechanism.mark ? 'Une cible verte se voit au sol' : 'Point invisible en jeu'} : l’écran de fin s’affiche quand R-01 passe dessus. Agrandissez-le pour barrer tout un passage.`
        : `Sortie d’un ancien niveau, visible en jeu : ${mechanism.walk ? 'R-01 qui roule dessus' : 'à côté d’elle, E (« Sortir »)'} termine le niveau.`),
      ...(isLevelEnd(entity) ? [] : [toPoint]));
  }
  /** An ambience point (lot AMBIANCES-1): its continuous sound, volume and reach, as in the atelier Sons. */
  function ambienceSection(entity: Entity) {
    const loop = entity.soundLoop!;
    const kind = el('select', { ariaLabel: 'Son continu' }, ...SOUND_LOOPS.map(value => el('option', { value, selected: value === loop.kind }, AMBIENCE_LABELS[value])));
    kind.dataset.ambienceKind = '';
    kind.onchange = () => update(entity.id, item => ({ ...item, soundLoop: { ...item.soundLoop!, kind: kind.value as SoundLoopKind } }));
    const volume = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round((loop.gain ?? 1) * 100)) });
    volume.dataset.ambienceGain = '';
    const shown = el('span', {}, `${volume.value} %`);
    volume.oninput = () => { shown.textContent = `${volume.value} %`; };
    volume.onchange = () => update(entity.id, item => ({ ...item, soundLoop: { ...item.soundLoop!, gain: volume.valueAsNumber / 100 } }));
    const reach = el('input', { type: 'number', min: String(MIN_SOUND_REACH), max: String(MAX_SOUND_REACH), step: '0.5', value: String(entity.soundReach ?? '') });
    reach.dataset.ambienceReach = '';
    reach.onchange = () => { if (reach.reportValidity() && reach.value !== '') update(entity.id, item => ({ ...item, soundReach: reach.valueAsNumber })); };
    return el('section', {}, el('h3', {}, 'Ambiance sonore'),
      el('label', {}, 'Son ', kind),
      el('label', {}, 'Volume ', volume, shown),
      el('label', {}, 'Portée (m) ', reach),
      el('p', { className: 'hint' }, 'Un son continu, entendu dans sa portée et assourdi derrière les murs ; invisible en jeu. Le réglage fin (passage des murs, son à soi) est dans l’atelier Sons.'));
  }
  function switchSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'switch' }>) {
    return el('section', {}, el('h3', {}, 'Interrupteur'),
      checkbox('Allumé au départ', mechanism.initial, initial => withMechanism<typeof mechanism>(entity, { initial })),
      el('p', { className: 'hint' }, 'E le bascule.'));
  }
  function timedSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'timed-button' }>) {
    return el('section', {}, el('h3', {}, 'Bouton temporisé'),
      rangeField('Reste actif', 0.5, 60, 0.5, mechanism.seconds, value => `${value} s`, seconds => withMechanism<typeof mechanism>(entity, { seconds })),
      el('p', { className: 'hint' }, 'E l’active pour cette durée, puis il se relâche.'));
  }
  /** Travelling object (`carry`), shared by objects to collect and floppies. */
  function carryFields(entity: Entity, mechanism: Extract<Mechanism, { type: 'item' }>) {
    const fields: HTMLElement[] = [checkbox('Emporté d’un niveau à l’autre (campagne)', Boolean(mechanism.carry),
      on => withMechanism<typeof mechanism>(entity, { carry: on ? { key: entity.id, home: true } : undefined }))];
    if (mechanism.carry) {
      const key = el('input', { value: mechanism.carry.key, maxLength: 64 });
      key.onchange = () => { if (/^[a-z][a-z0-9-]{0,63}$/.test(key.value)) withMechanism<typeof mechanism>(entity, { carry: { ...mechanism.carry!, key: key.value } }); else editor.refuse('Identifiant : minuscules, chiffres et tirets, en commençant par une lettre.'); };
      fields.push(field('Identifiant partagé entre les niveaux', key),
        checkbox('Présent dans ce niveau au départ', mechanism.carry.home, home => withMechanism<typeof mechanism>(entity, { carry: { ...mechanism.carry!, home } })));
    }
    return fields;
  }
  function itemSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'item' }>) {
    const section = el('section', {}, el('h3', {}, 'Objet à collecter'),
      el('p', { className: 'hint' }, 'G le saisit, le robot l’emporte. Il se dépose dans un socle qui l’attend.'), ...carryFields(entity, mechanism));
    const sockets = editor.document?.entities.filter(item => item.mechanism?.type === 'socket' && item.mechanism.item === entity.id).map(item => item.label) ?? [];
    section.append(el('p', { className: 'hint' }, sockets.length ? `S’utilise dans : ${sockets.join(', ')}.` : 'Aucun socle ne l’attend dans ce niveau.'));
    return section;
  }
  function socketSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'socket' }>) {
    const items = editor.document?.entities.filter(item => item.mechanism?.type === 'item') ?? [];
    const select = el('select', {});
    for (const item of items) select.add(new Option(item.label, item.id));
    if (!items.some(item => item.id === mechanism.item)) select.add(new Option(`Absent du niveau · ${mechanism.item}`, mechanism.item));
    select.value = mechanism.item;
    select.onchange = () => withMechanism<typeof mechanism>(entity, { item: select.value });
    return el('section', {}, el('h3', {}, 'Socle'), field('Objet attendu', select),
      el('p', { className: 'hint' }, 'Actif tant que l’objet attendu y est posé (E avec l’objet en main).'));
  }
  /** « Réglages de la poussée », unfolded or not, kept from one block to the next. */
  let pushOpen = false;
  function pushBlockSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'push-block' }>) {
    // Under « Porter, traîner, pousser », which already says that R-01 moves it: only the fine settings, folded.
    const fold = el('details', { className: 'push-more settings-advanced' }, el('summary', {}, 'Réglages de la poussée'),
      rangeField('Poids sur une plaque', 1, 100, 1, mechanism.weight, value => `${value}`, weight => withMechanism<typeof mechanism>(entity, { weight })),
      // v39 (ADR 0086): one press of E, 2 to 10 cm; 5 cm (the default) is not written.
      rangeField('Pas de la touche E', PUSH_STEP_RANGE[0] * 100, PUSH_STEP_RANGE[1] * 100, 1, Math.round(PushBlocks.step(entity) * 100), value => `${value} cm`,
        centimetres => withMechanism<typeof mechanism>(entity, { step: centimetres / 100 === PUSH_STEP ? undefined : centimetres / 100 })),
      el('p', { className: 'hint' }, `R-01 le pousse à ${String(PUSH_SPEED).replace('.', ',')} m/s au plus, E d’un pas. Il tombe des rebords et emporte ce qui est posé dessus.`),
      pushPhysicsLink());
    fold.open = pushOpen;
    fold.ontoggle = () => { pushOpen = fold.open; };
    fold.dataset.pushMore = '';
    return fold;
  }
  /**
   * The rest of how the block moves (mass, resistance, inertia, slide on ramps) is set in
   * « Physique et collisions » (folded by default): one button unfolds it and brings it into view,
   * so the block is set from one place (finalisation, docs/103).
   */
  function pushPhysicsLink() {
    const link = el('button', { type: 'button', className: 'push-physics-link', title: 'Ouvre « Physique et collisions › Propriétés physiques » : masse, résistance, inertie, glissade sur les rampes' }, 'Inertie et glissade ›');
    link.onclick = () => {
      const form = link.closest('form') ?? document;
      const config = form.querySelector<HTMLDetailsElement>('[data-mesh-config]');
      const physics = form.querySelector<HTMLDetailsElement>('[data-physics]');
      if (config) config.open = true;
      if (physics) { physics.open = true; physics.scrollIntoView({ block: 'nearest' }); }
    };
    link.dataset.pushPhysics = '';
    return link;
  }
  function weightPlateSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'weight-plate' }>) {
    return el('section', {}, el('h3', {}, 'Plaque de poids'),
      rangeField('Seuil', 1, 200, 1, mechanism.threshold, value => `${value}`, threshold => withMechanism<typeof mechanism>(entity, { threshold })),
      el('p', { className: 'hint' }, 'Active quand le poids posé dessus (blocs, robot) atteint le seuil.'));
  }
  /**
   * Surveillance camera (lot CM-1, greg 2026-12-12): two drawings to aim it (from above: range and
   * sweep; from the side: pitch and tilt), then its other settings as fields, the exact values folded.
   */
  function cameraSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'security-camera' }>) {
    const section = el('section', {}, el('h3', {}, 'Caméra de surveillance'));
    section.dataset.cameraSection = '';
    section.append(cameraDiagrams(mechanism, entity.position[1], patch => update(entity.id, item => {
      const next = { ...(item.mechanism as typeof mechanism), ...patch } as Record<string, unknown>;
      for (const [key, value] of Object.entries(patch)) if (value === undefined) delete next[key];
      return { ...item, mechanism: next } as Entity;
    })));
    const fields = mechanismFields['security-camera'] as Record<string, Field>;
    for (const key of ['halfAngle', 'period', 'track', 'cone', 'coneColor']) {
      const control = mechanismField(entity, mechanism, key, fields[key]!);
      if (control) section.append(control);
    }
    const exact = el('details', { className: 'settings-advanced' }, el('summary', {}, 'Valeurs exactes'));
    for (const key of ['range', 'yaw', 'pitch', 'sweep']) {
      const control = mechanismField(entity, mechanism, key, fields[key]!);
      if (control) exact.append(control);
    }
    section.append(exact);
    return section;
  }
  /** A logic block may leave the picture: computed as before, never drawn nor aimed at in play. */
  function backstageSection(entity: Entity) {
    const section = el('section', {}, el('h3', {}, 'Présence en jeu'),
      // Drawn again at once: the hint below says what the block now is.
      checkbox('En coulisses (calculé, jamais dessiné en jeu)', Boolean(entity.backstage), on => redraw(() => update(entity.id, item => {
        const next = { ...item };
        if (on) {
          next.backstage = true;
          next.solid = false;
          delete next.colliders;
        } else delete next.backstage;
        return next;
      }), 'section[data-backstage] input')),
      el('p', { className: 'hint' }, entity.backstage
        ? 'Ce bloc n’existe que pour la logique : le joueur ne le voit pas. L’éditeur le cache à l’ouverture du niveau ; l’œil de l’arborescence le montre.'
        : mechanismTraits[entity.mechanism!.type].showsState
          ? 'Ce bloc est un module visible du niveau : son voyant s’allume quand sa sortie est vraie, le joueur peut le lire. Cochez pour le retirer de l’image.'
          : 'Ce bloc est un module visible du niveau, sans voyant d’état (reliez-lui un « Voyant » pour montrer sa sortie). Cochez pour le retirer de l’image.'));
    section.dataset.backstage = String(Boolean(entity.backstage));
    return section;
  }

  /**
   * A change made with a button of the panel: the panel keeps itself while one of its controls
   * has the focus, so it is drawn again at once, and the same button gets the focus back.
   */
  function redraw(change: () => void, focus: string) {
    change();
    void render(true).then(() => container.querySelector<HTMLElement>(focus)?.focus());
  }

  /** One field of a mechanism, from its descriptor (content/mechanism-fields.ts); applies at once. */
  function mechanismField(entity: Entity, mechanism: Mechanism, key: string, spec: Field): HTMLElement | undefined {
    const value = (mechanism as unknown as Record<string, unknown>)[key];
    const apply = (next: unknown) => update(entity.id, item => {
      const patched = { ...(item.mechanism as Mechanism) } as Record<string, unknown>;
      if (next === undefined) delete patched[key];
      else patched[key] = next;
      return { ...item, mechanism: patched } as Entity;
    });
    const withHelp = <T extends HTMLElement>(node: T) => {
      if ('help' in spec && spec.help) node.title = spec.help;
      return node;
    };
    switch (spec.kind) {
      case 'toggle': {
        const box = el('input', { type: 'checkbox', checked: typeof value === 'boolean' ? value : spec.fallback ?? false });
        box.dataset.field = key;
        box.onchange = () => apply(box.checked);
        return withHelp(el('label', { className: 'inline' }, box, ` ${spec.label}`));
      }
      case 'number': {
        const stored = typeof value === 'number' ? value : spec.fallback;
        const input = el('input', { type: 'number', min: String(spec.min), max: String(spec.max), step: String(spec.step), value: stored === undefined ? '' : String(shownNumber(spec, stored)) });
        input.dataset.field = key;
        if (spec.optional) input.placeholder = spec.fallback === undefined ? '' : String(shownNumber(spec, spec.fallback));
        input.onchange = () => {
          if (input.value === '' && spec.optional) {
            apply(undefined);
            return;
          }
          if (!Number.isFinite(input.valueAsNumber) || input.valueAsNumber < spec.min || input.valueAsNumber > spec.max) {
            editor.refuse(`${spec.label} : entre ${spec.min} et ${spec.max}${spec.unit ? ` ${spec.unit}` : ''}.`);
            input.value = stored === undefined ? '' : String(shownNumber(spec, stored));
            return;
          }
          apply(storedNumber(spec, input.valueAsNumber));
          // A crank's step count changes its dial preview.
          if (mechanism.type === 'crank') void render(true);
        };
        return withHelp(field(`${spec.label}${spec.unit ? ` (${spec.unit})` : ''}`, input));
      }
      case 'choice': {
        const select = el('select');
        if (spec.none) select.add(new Option(spec.none, ''));
        for (const [option, label] of spec.options) select.add(new Option(label, option));
        select.value = typeof value === 'string' ? value : spec.fallback ?? '';
        select.dataset.field = key;
        select.onchange = () => {
          apply(select.value || undefined);
          // A choice may show or hide other fields (a cylindrical lens' power axis).
          void render(true);
        };
        return withHelp(field(spec.label, select));
      }
      case 'text': {
        const input = el('input', { value: typeof value === 'string' ? value : '', maxLength: spec.maxLength });
        input.dataset.field = key;
        if (spec.suggest === 'photo-clue-codes') {
          const list = el('datalist', { id: `codes-${entity.id}` });
          for (const item of editor.document?.entities ?? []) if (item.mechanism?.type === 'photo-clue') list.append(new Option(item.label, item.mechanism.code));
          input.setAttribute('list', list.id);
          input.after(list);
          const label = withHelp(field(spec.label, input));
          label.append(list);
          input.onchange = () => apply(input.value.trim());
          return label;
        }
        if (spec.suggest === 'clips') {
          const list = el('datalist', { id: `clips-${entity.id}-${key}` });
          for (const clip of editor.document?.animations?.clips ?? []) list.append(new Option(clip.label, clip.id));
          input.setAttribute('list', list.id);
          queueMicrotask(() => input.after(list));
        }
        if (spec.suggest === 'objective-steps') {
          // The steps of the level's objectives, by the name of what each one waits for.
          const list = el('datalist', { id: `steps-${entity.id}-${key}` });
          const room = editor.document;
          for (const step of room?.objectives?.steps ?? []) list.append(new Option(step.label ?? room?.entities.find(item => item.id === step.signal)?.label ?? step.id, step.id));
          input.setAttribute('list', list.id);
          queueMicrotask(() => input.after(list));
        }
        input.onchange = () => {
          const text = input.value.trim();
          if (spec.identifier && !/^[a-z][a-z0-9-]{0,63}$/.test(text)) {
            editor.refuse(`${spec.label} : minuscules, chiffres et tirets, en commençant par une lettre.`);
            return;
          }
          apply(text);
        };
        return withHelp(field(spec.label, input));
      }
      case 'sequence': {
        const steps = Array.isArray(value) ? value as string[] : [];
        const name = (step: string) => spec.options.find(([option]) => option === step)?.[1] ?? step;
        const shown = el('p', { className: 'sequence-steps' }, steps.map(name).join(' → ') || '—');
        shown.dataset.field = key;
        const buttons = spec.options.map(([option, label]) => {
          const add = el('button', { type: 'button', disabled: steps.length >= spec.max }, `+ ${label}`);
          add.dataset.step = option;
          add.onclick = () => redraw(() => apply([...steps, option]), `[data-step="${option}"]`);
          return add;
        });
        const remove = el('button', { type: 'button', disabled: steps.length <= spec.min }, 'Retirer la dernière');
        remove.dataset.step = 'remove';
        remove.onclick = () => redraw(() => apply(steps.slice(0, -1)), '[data-step="remove"]');
        return withHelp(el('div', { className: 'sequence-field' }, el('span', {}, spec.label), shown, el('div', { className: 'actions' }, ...buttons, remove)));
      }
      case 'travel':
        return el('div', {}, ...travelField(spec.label, value as number[], 0.5, travel => apply(travel)));
      case 'rgb': {
        const rgb = Array.isArray(value) ? value as [number, number, number] : undefined;
        const on = el('input', { type: 'checkbox', checked: Boolean(rgb) });
        const sliders = (['Rouge', 'Vert', 'Bleu'] as const).map((name, channel) => {
          const input = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round((rgb?.[channel] ?? 1) * 100)) });
          const output = el('output', {}, `${input.value} %`);
          input.oninput = () => { output.textContent = `${input.value} %`; };
          return { input, label: el('label', { className: 'range-field' }, el('span', {}, `${name} `, output), input) };
        });
        const save = () => apply(on.checked ? sliders.map(slider => slider.input.valueAsNumber / 100) : undefined);
        on.onchange = save;
        for (const slider of sliders) slider.input.onchange = save;
        const box = el('div', {}, withHelp(el('label', { className: 'inline' }, on, ` ${spec.label}`)), ...sliders.map(slider => slider.label));
        box.dataset.field = key;
        return box;
      }
      default:
        return undefined;
    }
  }

  /**
   * Every field of a mechanism that has no dedicated section, from its descriptor: French labels,
   * units, degrees; fine settings folded under « Réglages fins ». Each change is validated by the
   * room schema. Nothing to set (logic gates, presence plate, indicator): no section.
   */
  function genericSection(entity: Entity, mechanism: Mechanism, said: readonly string[] = []): HTMLElement | undefined {
    const section = el('section', {}, el('h3', {}, mechanism.type === 'speaker' && entity.soundPurpose === 'ambience' ? 'Ambiance sonore' : mechanismNames[mechanism.type]));
    const fine = el('details', { className: 'settings-advanced' }, el('summary', {}, 'Réglages fins'));
    // Way and speed of a drawn line belong to the line (« Tapis tracé »), a duct's belt to its duct: set on one piece, they
    // would be lost at the next change of the line or the plan.
    const line = mechanism.type === 'conveyor' && (isDuctBelt(entity) || (editor.document && lineOfPiece(editor.document, entity)));
    for (const [key, spec] of Object.entries(mechanismFields[mechanism.type]) as [string, Field][]) {
      if (said.includes(key) || (line && (key === 'axis' || key === 'speed'))) continue;
      if (spec.kind === 'custom' || spec.kind === 'elsewhere' || (spec.when && !spec.when(mechanism))) continue;
      const control = mechanismField(entity, mechanism, key, spec);
      if (!control) continue;
      if (spec.advanced) fine.append(control);
      else section.append(control);
    }
    if (fine.childElementCount > 1) section.append(fine);
    // Nothing to set: one line says what it does (its connections set the rest).
    // A pit says it in its own section; a checkpoint is seen in play, unlike a plain zone.
    const hint = mechanism.type !== 'zone' ? mechanismHints[mechanism.type] : mechanism.pit ? undefined
      : mechanism.checkpoint ? 'R-01 qui passe ici y repart s’il tombe dans un trou noir. Seul son marquage au sol se voit en jeu.' : mechanismHints.zone;
    // A light already wired, or a picture projector, says it in its own line.
    const told = mechanism.type === 'lamp' && (isProjector(entity.model) || editor.document?.links.some(link => link.to === entity.id && link.input === 'in'));
    if (section.childElementCount === 1 && hint && !told) section.append(el('p', { className: 'hint' }, hint));
    return section.childElementCount > 1 ? section : undefined;
  }

  /** A counter that counts, or shows a number the level keeps: the time left of a race (docs/206). */
  function countSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'count' }>) {
    const counters = (editor.document?.memories ?? []).filter(memory => memory.kind === 'counter');
    const shown = el('select', {}, el('option', { value: '', selected: !mechanism.memory }, 'Ce qu’il compte lui-même'),
      ...counters.map(memory => el('option', { value: memory.id, selected: memory.id === mechanism.memory }, memory.label)));
    if (mechanism.memory && !counters.some(memory => memory.id === mechanism.memory)) shown.append(el('option', { value: mechanism.memory, selected: true }, 'Mémoire supprimée'));
    shown.dataset.field = 'memory';
    shown.onchange = () => { withMechanism<typeof mechanism>(entity, { memory: shown.value || undefined }); void render(true); };
    const section = (mechanism.memory ? undefined : genericSection(entity, mechanism)) ?? el('section', {}, el('h3', {}, mechanismNames.count));
    section.querySelector('h3')!.after(field('Nombre montré', shown));
    if (!counters.length) section.append(el('p', { className: 'hint' }, 'Un compteur créé dans « Orchestrer », comme le temps restant d’une course, peut s’afficher ici.'));
    return section;
  }

  /** Photosensitive matrix (lot O4): its sensitive face and its cells, clicked 1 → 0 → ? in turn. */
  function matrixSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'photo-matrix' }>) {
    const facing = el('select');
    for (const [value, label] of facingChoices) facing.add(new Option(label, value));
    facing.value = mechanism.facing;
    facing.onchange = () => withMechanism<typeof mechanism>(entity, { facing: facing.value as typeof mechanism.facing });
    const size = (label: string, value: number, change: (next: number) => void) => {
      const input = el('input', { type: 'number', min: '2', max: '5', step: '1', value: String(value) });
      input.onchange = () => {
        const next = Math.round(input.valueAsNumber);
        if (next >= 2 && next <= 5) change(next);
        else editor.refuse(`${label} : de 2 à 5.`);
      };
      return field(label, input);
    };
    const resize = (columns: number, rows: number) => withMechanism<typeof mechanism>(entity, {
      columns, rows, pattern: resizePattern(mechanism.pattern, mechanism.columns, mechanism.rows, columns, rows),
    });
    const grid = el('div', { className: 'matrix-grid' });
    grid.style.gridTemplateColumns = `repeat(${mechanism.columns}, 2rem)`;
    grid.dataset.field = 'pattern';
    const names = { 1: 'allumée', 0: 'sombre', '?': 'libre' } as Record<string, string>;
    [...mechanism.pattern].forEach((cell, index) => {
      const button = el('button', { type: 'button', title: `Case ${index + 1} : ${names[cell]}` }, cell === '?' ? '?' : cell === '1' ? '●' : '○');
      button.dataset.cell = cell;
      button.dataset.cellIndex = String(index);
      button.onclick = () => {
        const next = cell === '1' ? '0' : cell === '0' ? '?' : '1';
        const pattern = mechanism.pattern.slice(0, index) + next + mechanism.pattern.slice(index + 1);
        if (!pattern.includes('1')) editor.refuse('Au moins une case allumée.');
        else redraw(() => withMechanism<typeof mechanism>(entity, { pattern }), `[data-cell-index="${index}"]`);
      };
      grid.append(button);
    });
    return el('section', {}, el('h3', {}, 'Matrice photosensible'), field('Face sensible', facing),
      el('div', { className: 'studio-dimensions' }, size('Colonnes', mechanism.columns, columns => resize(columns, mechanism.rows)), size('Lignes', mechanism.rows, rows => resize(mechanism.columns, rows))),
      el('p', { className: 'hint' }, 'Clic sur une case : ● allumée, ○ sombre, ? libre.'), grid);
  }

  /**
   * Superimposition screen (visual secrets): a photo of picture `image` projected on this display
   * is the second transparency; with snap, a close enough projection is held exactly over it.
   */
  async function superpositionSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'decal' }>) {
    const { listPictures } = await import('../loading/author-pictures');
    const pictures = await listPictures().catch(() => []);
    const match = mechanism.match;
    const section = el('details', { className: 'settings-advanced', open: Boolean(match) }, el('summary', {}, 'Écran de superposition'));
    section.dataset.superposition = '';
    section.append(el('p', { className: 'hint' }, 'La photo de l’image attendue, projetée ici, révèle le secret visuel.'));
    const image = el('select');
    image.add(new Option('Aucune (pas un écran de superposition)', ''));
    for (const picture of pictures) image.add(new Option(picture.label, picture.id));
    if (match && !pictures.some(picture => picture.id === match.image)) image.add(new Option(`Image absente · ${match.image}`, match.image));
    image.value = match?.image ?? '';
    const snap = el('input', { type: 'checkbox', checked: match?.snap ?? true });
    const through = el('input', { type: 'checkbox', checked: match?.through ?? false });
    const save = () => withMechanism<typeof mechanism>(entity, {
      match: image.value ? { image: image.value, snap: snap.checked, ...(through.checked ? { through: true } : {}) } : undefined,
    });
    image.onchange = snap.onchange = through.onchange = save;
    section.append(field('Image attendue', image),
      el('label', { className: 'inline' }, snap, ' Calage automatique d’une projection proche'),
      el('label', { className: 'inline' }, through, ' Calage aussi à travers des miroirs'));
    return section;
  }

  /**
   * Positions of a moved part (docs/35): where it is for each step it receives, regular (start,
   * then so much per step) or one value per step; degrees for a turning part, percent for a
   * slider or a diaphragm. Without a control, it rests at its first position.
   */
  function positionsSection(entity: Entity, mechanism: Mechanism, key: 'positions' | 'tiltPositions') {
    const type = mechanism.type;
    const unit = type === 'slider' || type === 'aperture' ? '%' : '°';
    const fallback: Positions = type === 'slider' ? defaultPositions.slide : type === 'aperture' ? defaultPositions.open : defaultPositions.turn;
    const declared = (mechanism as unknown as Record<string, Positions | undefined>)[key];
    const current = declared ?? fallback;
    const room = editor.document;
    const link = room?.links.find(item => item.to === entity.id && item.input === (key === 'tiltPositions' ? 'tilt' : 'in'));
    const source = link ? room?.entities.find(item => item.id === link.from) : undefined;
    const steps = source?.mechanism?.type === 'lever' ? source.mechanism.detents.length : source?.mechanism?.type === 'crank' ? source.mechanism.stops : undefined;
    const save = (next: Positions) => withMechanism(entity, { [key]: next } as Partial<Mechanism>);
    const section = el('section', { className: 'positions-section' }, el('h3', {}, key === 'tiltPositions' ? 'Positions d’inclinaison' : 'Positions'));
    section.dataset.positions = key;
    section.append(el('p', { className: 'hint' }, source
      ? `Selon le cran de « ${source.label} »${steps ? ` (${steps} crans)` : ''} : ${positionsText(current, unit)}.`
      : declared ? `Sans commande : au repos sur sa première position (${positionsText(current, unit)}).` : `Selon le nombre reçu : ${positionsText(current, unit)}.`));
    const table = 'table' in current;
    const modes = el('div', { className: 'placement-mode' });
    for (const [value, label] of [['regular', 'Régulières'], ['table', 'Une valeur par cran']] as const) {
      const radio = el('input', { type: 'radio', name: `positions-${entity.id}-${key}`, value, checked: (value === 'table') === table });
      radio.onchange = () => {
        if (!radio.checked) return;
        const count = steps ?? ('table' in current ? current.table.length : 3);
        save(value === 'table' ? { table: Array.from({ length: Math.min(32, count) }, (_, index) => Number(positionAt(current, index + 1).toFixed(3))) }
          : { start: positionAt(current, 1), step: Number((positionAt(current, 2) - positionAt(current, 1)).toFixed(3)) });
        void render(true);
      };
      modes.append(el('label', { className: 'inline' }, radio, ` ${label}`));
    }
    section.append(modes);
    const number = (label: string, value: number, change: (value: number) => void) => {
      const input = el('input', { type: 'number', step: 'any', value: String(Number(value.toFixed(3))) });
      input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) change(input.valueAsNumber); };
      return field(`${label} (${unit})`, input);
    };
    if ('table' in current) {
      const rows = el('div', { className: 'studio-dimensions' });
      current.table.forEach((value, index) => rows.append(number(`Cran ${index + 1}`, value, next => save({ table: current.table.map((item, i) => i === index ? next : item) }))));
      const add = el('button', { type: 'button', disabled: current.table.length >= 32 }, '+ Cran');
      add.dataset.positionAdd = '';
      add.onclick = () => redraw(() => save({ table: [...current.table, current.table.at(-1)!] }), '[data-position-add]');
      const remove = el('button', { type: 'button', disabled: current.table.length <= 1 }, '− Cran');
      remove.dataset.positionRemove = '';
      remove.onclick = () => redraw(() => save({ table: current.table.slice(0, -1) }), '[data-position-remove]');
      section.append(rows, el('div', { className: 'actions' }, add, remove));
    } else {
      section.append(el('div', { className: 'studio-dimensions' },
        number('Au cran 1', current.start, start => save({ start, step: current.step })),
        number('Puis par cran', current.step, step => save({ start: current.start, step }))));
    }
    // A turning part can take exactly the angles of the lever's detents (as before v16).
    if (unit === '°' && source?.mechanism?.type === 'lever') {
      const detents = source.mechanism.detents;
      const copy = el('button', { type: 'button', title: 'La pièce prend l’angle de chaque cran du levier' }, 'Suivre les crans du levier');
      copy.onclick = () => save(positionsOfDetents(detents));
      section.append(copy);
    }
    return section;
  }

  /** Comparator (docs/35): yes while the number received is equal to, at least, at most, between, or one of. */
  function compareSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'compare' }>) {
    const mode = el('select');
    for (const [value, label] of [['equal', 'Égal à'], ['at-least', 'Au moins'], ['at-most', 'Au plus'], ['between', 'Entre'], ['one-of', 'L’un de']] as const) mode.add(new Option(label, value));
    mode.value = mechanism.mode;
    mode.dataset.field = 'mode';
    const value = el('input', { type: 'number', step: '1', value: String(mechanism.value ?? mechanism.values?.[0] ?? 1) });
    value.dataset.field = 'value';
    const max = el('input', { type: 'number', step: '1', value: String(mechanism.max ?? (mechanism.value ?? 1) + 1) });
    max.dataset.field = 'max';
    const values = el('input', { value: (mechanism.values ?? [mechanism.value ?? 1]).join(', ') });
    values.dataset.field = 'values';
    const tolerance = el('input', { type: 'number', step: 'any', min: '0', value: String(mechanism.tolerance ?? 0), title: '0 : exactement égal. Utile pour un nombre qui n’est pas un cran : une somme, une transmission.' });
    tolerance.dataset.field = 'tolerance';
    const toleranceField = field('Tolérance (±)', tolerance);
    toleranceField.hidden = mechanism.mode !== 'equal';
    const valueField = field(mechanism.mode === 'between' ? 'De' : 'Nombre', value);
    const maxField = field('À', max);
    const valuesField = field('Nombres (séparés par des virgules)', values);
    valueField.hidden = mechanism.mode === 'one-of';
    maxField.hidden = mechanism.mode !== 'between';
    valuesField.hidden = mechanism.mode !== 'one-of';
    const save = () => {
      const chosen = mode.value as Comparison['mode'];
      const list = values.value.split(/[,;\s]+/).map(Number).filter(Number.isFinite);
      const next = chosen === 'one-of' ? { mode: chosen, values: list.length ? list : [value.valueAsNumber || 1] }
        : chosen === 'between' ? { mode: chosen, value: value.valueAsNumber, max: Math.max(value.valueAsNumber, max.valueAsNumber) }
          : chosen === 'equal' && tolerance.valueAsNumber > 0 ? { mode: chosen, value: value.valueAsNumber, tolerance: tolerance.valueAsNumber }
            : { mode: chosen, value: value.valueAsNumber };
      update(entity.id, item => ({ ...item, mechanism: { type: 'compare', ...next } }) as Entity);
      void render(true);
    };
    mode.onchange = value.onchange = max.onchange = values.onchange = tolerance.onchange = save;
    return el('section', {}, el('h3', {}, 'Comparateur'), field('Actif quand le nombre reçu est', mode), valueField, toleranceField, maxField, valuesField);
  }

  /** Names of steps (selector, step button): one field each, removable, applied when left. */
  function namesField(entity: Entity, names: readonly string[], save: (names: string[]) => void, min: number) {
    const box = el('div', { className: 'answer-list' });
    box.dataset.field = 'labels';
    names.forEach((name, index) => {
      const input = el('input', { value: name, maxLength: 16 });
      input.setAttribute('aria-label', `Nom du cran ${index + 1}`);
      input.onchange = () => save(names.map((item, i) => i === index ? input.value.trim() || item : item));
      const remove = el('button', { type: 'button', disabled: names.length <= min, title: 'Retirer ce cran' }, '×');
      remove.setAttribute('aria-label', `Retirer le cran ${index + 1}`);
      remove.dataset.removeName = String(index);
      remove.onclick = () => redraw(() => save(names.filter((_, i) => i !== index)), '[data-add-name]');
      box.append(el('div', { className: 'answer-row' }, input, remove));
    });
    const add = el('button', { type: 'button', disabled: names.length >= 12 }, '+ Ajouter un cran');
    add.dataset.addName = '';
    add.onclick = () => redraw(() => save([...names, `Cran ${names.length + 1}`]), '[data-add-name]');
    return el('div', { className: 'answers-field' }, box, add);
  }
  /** Rotary selector (v18): named positions; it sends the position's number (1, 2…). */
  function selectorSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'selector' }>) {
    const axisField = mechanismField(entity, mechanism, 'axis', mechanismFields.selector.axis);
    const { face } = mechanism;
    const written = checkbox('Noms écrits autour du bouton', face !== undefined, on => {
      withMechanism<typeof mechanism>(entity, { face: on ? {} : undefined });
      void render(true);
    });
    written.dataset.selectorFace = '';
    written.title = 'R-01 le tourne alors directement, dans les deux sens, sans ouvrir de liste. Pour des noms longs, élargir l’objet.';
    const title = el('input', { value: face?.title ?? '', maxLength: 24, placeholder: 'Sans titre' });
    title.dataset.field = 'face-title';
    title.onchange = () => withMechanism<typeof mechanism>(entity, { face: title.value.trim() ? { title: title.value.trim() } : {} });
    return el('section', {}, el('h3', {}, 'Sélecteur rotatif'),
      el('p', { className: 'hint' }, `${face ? 'E le tourne d’une position, T dans l’autre sens' : `E ouvre ses ${mechanism.labels.length} positions`} ; il envoie le numéro de la position choisie.`),
      el('h4', {}, 'Positions'),
      namesField(entity, mechanism.labels, labels => withMechanism<typeof mechanism>(entity, { labels }), 2),
      written, ...(face ? [field('Titre sous le bouton', title)] : []),
      ...(axisField ? [axisField] : []));
  }
  /** Step button (v18): each press goes to the next step, back to 1 after the last. */
  function stepButtonSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'step-button' }>) {
    const count = el('input', { type: 'number', min: '2', max: '12', step: '1', value: String(mechanism.count) });
    count.dataset.field = 'count';
    count.onchange = () => {
      const next = Math.round(count.valueAsNumber);
      if (!(next >= 2 && next <= 12)) {
        editor.refuse('Crans : de 2 à 12.');
        return;
      }
      // Names follow the count: cut, or completed with « Cran n ».
      const labels = mechanism.labels ? Array.from({ length: next }, (_, i) => mechanism.labels![i] ?? `Cran ${i + 1}`) : undefined;
      withMechanism<typeof mechanism>(entity, { count: next, labels });
      void render(true);
    };
    const named = checkbox('Nommer les crans', Boolean(mechanism.labels), on => withMechanism<typeof mechanism>(entity, {
      labels: on ? Array.from({ length: mechanism.count }, (_, i) => `Cran ${i + 1}`) : undefined,
    }));
    const section = el('section', {}, el('h3', {}, 'Bouton à crans'),
      el('p', { className: 'hint' }, 'Chaque appui (E) passe au cran suivant, puis revient au premier ; il envoie le numéro du cran.'),
      field('Nombre de crans', count), named);
    if (mechanism.labels) {
      section.append(namesField(entity, mechanism.labels, labels => withMechanism<typeof mechanism>(entity, { labels, count: labels.length }), 2));
    }
    return section;
  }

  const reading = actions.reading;
  /** A number per document seen: the room overview is rebuilt after each change of the room. */
  const stamps = new WeakMap<Room, number>();
  let stampCount = 0;
  const documentStamp = (room: Room) => {
    let stamp = stamps.get(room);
    if (stamp === undefined) stamps.set(room, stamp = ++stampCount);
    return String(stamp);
  };
  /** The entity whose reading view is shown: its fold is set again only for another entity. */
  let readingOf: string | undefined;
  /** The light shown in the inspector (LUMIERE-PIECE): `''` the level's, a room's id, undefined none. */
  let lightShown: string | undefined;
  /** What the panel shows: the entity (or the room) as it is now. */
  /** What commands the chosen object, as its card says it: « S’ouvre quand… », « S’ouvre à l’approche ». */
  let wired: { room?: Room; id?: string; key: string } = { key: '' };
  const wiring = (room: Room, { id }: Entity) => {
    if (wired.room !== room || wired.id !== id) {
      const door = room.floorPlan?.doors.find(item => id === `plan-door-${item.id}` || id === `plan-leaf-${item.id}`);
      wired = { room, id, key: JSON.stringify([
        room.links.filter(link => link.to === id).map(link => [link.input, room.entities.find(item => item.id === link.from)?.label]),
        (room.reactions ?? []).filter(item => commandedInputs([item]).has(`${id}/in`)).map(item => item.label), door,
      ]) };
    }
    return wired.key;
  };
  function currentKey() {
    const room = editor.editing ? editor.document : undefined;
    const entity = editor.selection;
    // R-01, or the capsule it starts in: every setting of the robot, whichever was clicked (greg 2026-12-22).
    if (room && editor.robotSelected) return `robot:${entity?.id ?? ''}|${documentStamp(room)}`;
    if (room && !entity && lightShown !== undefined) return `light:${lightShown}|${documentStamp(room)}|${JSON.stringify(room.lighting)}|${JSON.stringify(room.floorPlan?.rooms ?? [])}`;
    // The level's terminal (which object holds the program) changes the card of consoles and terminals.
    return room ? `${entity?.id ?? 'room'}|${entity ? JSON.stringify(entity) : documentStamp(room)}|${room.terminals?.map(item => `${item.entity}:${item.label}`).join(',') ?? ''}${entity ? `|${wiring(room, entity)}` : ''}${entity && characterOf(entity) ? `|${room.animations?.clips.map(clip => `${clip.id}:${clip.label}:${clip.role ?? ''}:${clip.tracks.length}`).join() ?? ''}|${JSON.stringify([room.reactions, room.memories])}` : ''}` : '';
  }
  async function render(force = false) {
    const room = editor.editing ? editor.document : undefined;
    const entity = editor.selection;
    const key = currentKey();
    if (!force && key === shown) return;
    // A control being used keeps its panel: the next change of selection rebuilds it.
    // The light views (LUMIERE-PIECE) are mostly chips: a pressed button does not hold its panel.
    // Nor does a fold just opened (TRAJETS-1): a point then dragged in the view shows its figures.
    const pressed = (key.startsWith('light:') && document.activeElement instanceof HTMLButtonElement) || document.activeElement?.tagName === 'SUMMARY';
    const using = !pressed && (container.contains(document.activeElement) || Boolean(reading?.contains(document.activeElement)) || Boolean(actions.planSlot?.contains(document.activeElement)) || Boolean(actions.handlingSlot?.contains(document.activeElement)));
    if (!force && using && shown.split('|')[0] === key.split('|')[0]) return;
    const previous = shown;
    shown = key;
    if (entity?.mechanism?.type !== 'push-block') actions.handlingSlot?.replaceChildren();
    if (!room) {
      container.replaceChildren();
      reading?.replaceChildren();
      actions.planSlot?.replaceChildren();
      return;
    }
    const body = el('div', { className: 'settings-body' });
    let readingView: HTMLElement | undefined;
    if (editor.robotSelected) {
      // R-01 chosen in the view or in the scene tree (greg 2026-12-11): every setting of the robot for this level.
      const back = el('button', { type: 'button', className: 'link-button', title: 'Revenir au résumé du niveau' }, '← Niveau');
      back.dataset.robotBack = '';
      back.onclick = () => editor.select(undefined);
      body.append(back, robotSettings(room, {
        document: () => editor.document,
        // Direct, from its capsule or from another one: R-01 stays chosen, whatever holds it now.
        commit: next => {
          const done = editor.commit(next);
          if (done && !editor.robotSelected) editor.selectRobot();
          return done;
        },
        select: id => editor.select(id),
        ...(actions.arm ? { placeStart: () => actions.arm!('spawn') } : {}),
        refresh: () => void render(true),
        ...(actions.addStation ? { addStation: actions.addStation } : {}),
        ...(actions.animate ? { animate: actions.animate } : {}),
      }));
      actions.planSlot?.replaceChildren();
      // Its capsule's own settings after them (recharge, light).
      // « R-01 démarre dedans » and its opening are said above, in « Départ ».
      const capsule = entity?.mechanism && genericSection(entity, entity.mechanism, ['start', 'opening']);
      if (capsule) body.append(capsule);
    } else if (!entity && lightShown !== undefined) {
      // The level's light, or a room's (lot LUMIERE-PIECE): from the « Lumière » rows of the tree.
      const host: LightInspectorHost = {
        editor, show: showLight,
        ...(actions.editLight ? { view: { get: actions.editLight.get, set: mode => { actions.editLight!.set(mode); void render(true); } } } : {}),
        ...(actions.openLights ? { openLights: actions.openLights } : {}),
      };
      body.append(lightShown ? roomLightSettings(room, lightShown, host) : levelLightSettings(room, host));
      actions.planSlot?.replaceChildren();
    } else if (!entity) {
      body.append(el('h2', {}, `Niveau « ${room.title} »`), roomSection(room));
      actions.planSlot?.replaceChildren();
    } else {
      // The name and the type are at the top of the inspector (sandbox-editor.ts); a display's
      // content is in « Apparence » and its reveal rules beside this panel (entity-fields.ts).
      const mechanism = entity.mechanism;
      // A door of the floor plan: its kind and look first, then its signals.
      // At the top of the inspector, under the name (the slot), or first in this panel.
      const planElement = planElementSection(room, entity);
      // A parametric form (lot FP-1): its parameters, always editable, at the top as well.
      // Several objects in one step (a platform and its ramps, lot PF-4).
      const editRoom = (change: (room: Room) => Room, select?: string) => {
        flush();
        const current = editor.document;
        if (current) editor.commit(change(current), select ?? entity.id);
        // A button just pressed still has the focus: its sheet shows the new state all the same (TAPIS-4).
        if (document.activeElement instanceof HTMLButtonElement && (container.contains(document.activeElement) || actions.planSlot?.contains(document.activeElement))) void render(true);
      };
      const form = formSection(entity, update, room, editRoom, actions.animate ? clip => actions.animate!(clip) : undefined, actions.openBelt);
      // A door of the plan, whichever of its parts was clicked: its settings first (greg 2026-12-17).
      const planDoor = planDoorSection(room, entity);
      // A machine of a line, a zone: one sheet, what it does then its numbers then its plugs (docs/246).
      const parts = form && hasPartsSection(entity) ? form : undefined;
      const top = [planElement?.querySelector('h3') ? planElement : undefined, parts ? undefined : form].filter(node => node !== undefined);
      if (actions.planSlot) actions.planSlot.replaceChildren(...top);
      else body.append(...top);
      if (planDoor) body.append(planDoor);
      let section: HTMLElement | undefined;
      if (mechanism?.type === 'decal') section = await superpositionSection(entity, mechanism);
      else if (mechanism?.type === 'photo-matrix') section = matrixSection(entity, mechanism);
      else if (mechanism?.type === 'compare') section = compareSection(entity, mechanism);
      else if (mechanism?.type === 'count') section = countSection(entity, mechanism);
      else if (mechanism?.type === 'step-button') section = stepButtonSection(entity, mechanism);
      else if (mechanism?.type === 'selector') section = selectorSection(entity, mechanism);
      else if (mechanism?.type === 'light') section = lightSection(entity, mechanism);
      else if (mechanism?.type === 'ai-console') section = await consoleSection(entity, mechanism);
      else if (mechanism?.type === 'terminal') section = terminalSection(entity, mechanism);
      else if (mechanism?.type === 'item' && mechanism.disk) section = await diskSection(entity, mechanism);
      else if (mechanism?.type === 'item') section = itemSection(entity, mechanism);
      else if (mechanism?.type === 'door') section = planDoor ? undefined : doorSection(entity, mechanism);
      else if (mechanism?.type === 'exit') section = exitSection(entity, mechanism);
      else if (mechanism?.type === 'switch') section = switchSection(entity, mechanism);
      else if (mechanism?.type === 'timed-button') section = timedSection(entity, mechanism);
      else if (mechanism?.type === 'socket') section = socketSection(entity, mechanism);
      else if (mechanism?.type === 'push-block') {
        const pushed = pushBlockSection(entity, mechanism);
        if (actions.handlingSlot) actions.handlingSlot.replaceChildren(pushed);
        else section = pushed;
      }
      else if (mechanism?.type === 'weight-plate') section = weightPlateSection(entity, mechanism);
      else if (mechanism?.type === 'security-camera') section = cameraSection(entity, mechanism);
      // AMBIANCES-1: an ambience point (a continuous sound, nothing to see) is no announcement.
      else if (mechanism?.type === 'speaker' && isAmbiencePoint(entity)) section = ambienceSection(entity);
      else if (mechanism) section = genericSection(entity, mechanism);
      if (parts) {
        body.append(parts);
        if (section) {
          section.querySelector('h3')?.remove();
          placeNumbers(parts, section);
        }
      } else if (section) body.append(section);
      // The whole sheet of a character, its moves and what the level does with it (docs/238).
      if (actions.openLogic && characterOf(entity)) {
        const go = el('button', { type: 'button', className: 'link-button', title: 'Son caractère, ses humeurs et tous ses mouvements' }, 'Ses mouvements dans Personnages ›');
        go.dataset.openCharacter = entity.id;
        go.onclick = () => actions.openLogic!({ at: 'character', entity: entity.id });
        body.append(go);
        if (entity.slime || entity.solid) {
          const combat = el('button', { type: 'button', className: 'link-button', title: 'Ses points faibles, combien de tirs il encaisse, sa barre de vie' }, 'Son combat dans Personnages ›');
          combat.dataset.openFight = entity.id;
          combat.onclick = () => actions.openLogic!({ at: 'character', entity: entity.id, part: 'fight' });
          body.append(el('br'), combat);
        }
      }
      const exits = clerkExitsSection(entity, room, change => { editRoom(change); void render(true); });
      if (exits) body.append(exits);
      const minds = companionLine(entity, actions.openLogic && (() => actions.openLogic!({ at: 'character', entity: entity.id, part: 'nature' })));
      if (minds) body.append(minds);
      const mode = characterOf(entity) && pickedMode(room, entity);
      if (characterOf(entity)) body.append(sectionFold('modes', modesSection(entity, room, { edit: change => { editRoom(change); void render(true); }, redraw: () => void render(true), openLogic: actions.openLogic })));
      // Everything that plays its animations, for « Personnages » to come straight to.
      const plays = el('div', {});
      plays.dataset.characterPlays = entity.id;
      if (characterOf(entity)) body.append(plays);
      const gestures = puppetGesturesSection(entity, room, change => { editRoom(change); void render(true); }, actions.openLogic ? clip => actions.openLogic!({ at: 'character', entity: entity.id, clip }) : undefined, mode);
      if (gestures) (characterOf(entity) ? plays : body).append(sectionFold('gestures', gestures));
      // What it plays along its way and as it behaves (docs/238); the animations themselves are made in « Personnages ».
      if (characterOf(entity)) {
        const moments = { edit: (change: (room: Room) => Room) => { editRoom(change); void render(true); }, open: (clip: string) => actions.openLogic?.({ at: 'character', entity: entity.id, clip }) };
        for (const part of [routeMomentsSection(entity, room, moments), behaviourMomentsSection(entity, room, moments, mode)]) if (part) plays.append(sectionFold('moments', part));
        if (actions.openLogic) plays.append(sectionFold('triggers', playsSection(entity, room, { ...moments, redraw: () => void render(true), openLogic: actions.openLogic })));
      }
      // A screen of the kit (lot Z-2): ZIA may show her face on it.
      if (isZiaScreenModel(entity.model) || isProjector(entity.model)) body.append(await screenSection(entity));
      if (isProjector(entity.model) && (entity.screen || entity.zia)) body.append(projectorSection(entity, {
        room: () => editor.document, change: next => update(entity.id, next), aim: actions.arm ? () => actions.arm!('aim') : undefined,
        range: rangeField, field, checkbox,
      }));
      if (mechanism && logicMechanisms.includes(mechanism.type)) body.append(backstageSection(entity));
      // Moved parts: their positions by step received (docs/35).
      if (mechanism && ['mirror', 'lens', 'splitter', 'prism', 'aperture', 'slider', 'gear'].includes(mechanism.type)) body.append(positionsSection(entity, mechanism, 'positions'));
      if (mechanism?.type === 'mirror' && mechanism.gimbal) body.append(positionsSection(entity, mechanism, 'tiltPositions'));
      // What points somewhere is aimed in the view: the next click gives the target.
      if (actions.arm && (mechanism?.type === 'projector' || (mechanism?.type === 'light' && mechanism.kind === 'spot'))) {
        const aim = el('button', { type: 'button', title: 'Cliquer ensuite le point visé dans la vue' }, 'Viser une cible');
        aim.onclick = () => actions.arm!('aim');
        body.append(aim);
      }
      if (mechanism?.type === 'crank' || mechanism?.type === 'lever') body.append(await stepSection(entity, mechanism));
      if (inspectorProfile(entity).reading) readingView = readingFields(entity);
    }
    // The selection may have changed while pictures were loading, or a field been edited (its own
    // render then left the panel alone, the field being in use): this body is stale.
    if (shown !== key || currentKey() !== key) return;
    // A field of the same entity taken in hand while pictures were loading keeps its panel too.
    const inHand = !(key.startsWith('light:') && document.activeElement instanceof HTMLButtonElement) && (container.contains(document.activeElement) || Boolean(reading?.contains(document.activeElement)));
    if (!force && inHand && previous.split('|')[0] === key.split('|')[0]) return;
    container.replaceChildren(...(body.childElementCount ? [body] : []));
    if ((entity?.model === 'arcade-cabinet' || entity?.model === 'logic-table') && previous.split('|')[0] !== key.split('|')[0]) {
      body.querySelector<HTMLElement>('[data-grid-settings], [data-table-settings]')?.scrollIntoView({ block: 'start' });
    }
    if (reading) {
      reading.replaceChildren(...(readingView ? [readingView] : []));
      // Folded unless the entity has a reading view (docs/34 § 5.6).
      // Set when the selection changes only: an author who unfolds it keeps it open while editing.
      const fold = reading.closest('details');
      if (fold && entity && entity.id !== readingOf) fold.open = Boolean(entity.inspect);
      readingOf = entity?.id;
    } else if (readingView) container.append(readingView);
  }
  const lightListeners = new Set<(shown: string | undefined) => void>();
  /** Shows the level's light (`''`) or a room's in the inspector, the selection emptied; undefined leaves it. */
  function showLight(target: string | undefined) {
    if (target !== undefined && (editor.selection || editor.robotSelected)) editor.select(undefined);
    lightShown = target;
    for (const listener of lightListeners) listener(target);
    void render(true);
  }
  // Another face of the same wall or floor clicked: « Face visée » follows it.
  const stopAimed = editor.onAimedFace(() => {
    wallSide = undefined;
    if (editor.selection?.structure) void render(true);
  });
  const stop = editor.onChange(() => {
    if (editingMiniGame) return;
    if (lightShown !== undefined && (editor.selection || editor.robotSelected)) {
      lightShown = undefined;
      for (const listener of lightListeners) listener(undefined);
    }
    // Keyboard undo can leave focus in the game sheet. A different title needs
    // the corresponding controls even while a field of the previous one has focus.
    const mechanism = editor.selection?.mechanism;
    const sheet = container.querySelector<HTMLElement>('[data-grid-settings]');
    const changedGame = !!sheet && mechanism?.type === 'terminal' && (sheet.dataset.gridSettings !== mechanism.grid?.game
      || sheet.dataset.gridGeneration !== (mechanism.grid?.generation ?? ''));
    void render(changedGame);
  });
  return {
    render: () => render(true),
    /** Shows the level's light (`''`) or a room's (LUMIERE-PIECE). */
    showLight,
    get lightShown() { return lightShown; },
    onLight(listener: (shown: string | undefined) => void) { lightListeners.add(listener); return () => lightListeners.delete(listener); },
    dispose: () => { stop(); stopAimed(); container.replaceChildren(); },
  };
}
