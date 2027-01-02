import { resizeRobot, robotFactor } from '../content/robot-scale';
import { ROBOT_OBJECT, robotObject, robotObjectId, withRobotObject } from './robot-object';
import { notesAfter } from '../content/author-notes';
import { stuckPosition } from '../content/stick-to-surface';
import { inputName } from '../content/wiring-graph';
import { describeTransform, parseTransform, type TransformCommand } from '../content/transform-command';
import { renderAssemblyPanel } from './assembly-panel';
import { renderGarnishPanel } from './garnish-panel';
import { garnishBase, regarnish } from '../content/dressed-prefabs';
import { withCapsuleBattery } from '../content/capsule';
import { levelPalette, type LevelPalette } from '../content/mesh-palette';
import { paletteSwatches } from './palette-swatches';
import { pictureKey } from './picture-key';
import { releaseApproach, takenDoors } from '../content/approach-door';
import { isLevelEnd } from '../content/unseen-volumes';
import { heldWhereTheyStand } from '../content/room-groups';
import { lockCommandedExits, lockedExitsText } from '../content/exit-lock';
import { withFreshLabels } from '../content/fresh-label';
import { copiedLogic, copiedLogicText, withCopiedLogic, type LogicSource } from '../content/logic-copy';
import { entityUses, planRemoval, withoutEntities } from '../content/entity-uses';
import { withIdentity, type LevelIdentity } from '../content/level-identity';
import type { LogicOpen } from '../content/level-logic';
import { askRemoval } from './removal-dialog';
import { linkedToNew } from '../content/link-next';
import { commandFrom, freeTargets, sharedTargets, shownWires, stepsOf } from '../content/command-from';
import { ambianceCost, ambianceOf, ambiancePresets, ambianceRefusal, setAmbiance, type AmbianceMode } from '../content/ambiance';
import { laserTargets, objectActions, objectTriggers, reactionObjects, reactionsCommanding, reactionsOf, roleWords, startsReactions } from '../content/reaction-words';
import { leadOfBelt } from '../content/belt-lead';
import { ports, type Entity, type Room } from '../content/room';
import { fitPhysics } from '../content/physics-materials';
import { roomSchema } from '../content/room-migrations';
import { createPiece, isAmbiencePoint } from '../content/pieces';
import { entityKind, foldedAtFirst, foldKind, inspectorProfile, isConstruction, materialRefusal } from '../content/inspector-profile';
import { entityConnections, signalName } from '../content/connections';
import { logicMechanisms } from '../content/asset-kit';
import { particlesOf } from '../content/particle-looks';
import { commandWords, TARGET_GROUPS, targetGroup, targetVerb } from '../content/link-words';
import { notesSuccess, rewardable, rewardsOf, rewardTargets, wiredTarget, withoutReward, withReward, withSuccessNote } from '../content/puzzle-rewards';
import type { PlanElement } from '../content/floor-plan-element';
import { rebuiltByPlan, isNumberedWall, closetDoorOf, isPlanDoorLeaf, isPlanLamp, planWithEditedLamps, planWithMovedDoors, structureChange } from '../content/floor-plan';
import { icon, iconSvg } from './icons';
import { ceilingsOf, setViewAids, viewAids, isDetectionZone } from './view-aids-pref';
import { floorsUpTo, levelStoreys, storeyOfView } from '../content/storey-view';
import { copyEntities, freelyTurnable, tiltEntity, turnEntity } from '../content/room-edit';
import { worldBox } from '../content/collision-bodies';
import { attach, carryChildren, descendants, detach, withAssemblyTree } from '../content/hierarchy';
import { describeError } from '../content/validation-messages';
import { arrowAt, GIZMO_SCALE, hitHorizontal, pickHit, rayAxis, rayEntity, RING_RADIUS, ringAt, scaleBoxes, scaleFactor, snap, type Axis } from '../runtime/editor-pick';
import { defaultOrbit } from '../runtime/orbit-camera';
import { isApproachLink } from '../content/approach-door';
import { placeSource } from './source-place';
import { placeBeside, placeOnFloorNear, slideOn, slidesOnSurfaces, surfaceHit } from '../runtime/placement';
import type { Face } from '../content/surface-materials';
import { mountBoxTool } from './box-tool';
import { cameraPreset, mountEditorCameraBar } from './editor-camera-bar';
import { mountEditNotice, PLAIN_CHANGE, refuse } from './edit-notice';
import { mountEntityFields, type Choice } from './entity-fields';
import type { startSession } from './session';
import { editPivotShown, setEditPivotShown } from './edit-pivot-pref';
import { mountObjectParticles } from './object-particles';
import { mountObjectSounds } from './object-sounds';
import { mountRouteTool, type ToolEntry } from './route-tool';
import { toolAbout } from './tool-about';
import { mountWayTool, wayTracing } from './way-tool';
import { modePicked, pickedMode } from './character-modes';
import { withTraits } from '../content/character-modes';
import { mountWayOverlay, type WayDots } from './way-overlay';
import { legsAfter, mountWayPoints } from './way-points';
import { followLinePieces, isLinePiece, lineOfPiece } from '../content/conveyor-line';
import { driveShares } from '../content/robot-drive';
import { startRobotMode } from '../content/robot-modes';
import { mobileRobot } from '../content/mobile-robots';
import { drawWay, footOf, mayTravel, offeredPoint, walks, wayOf as commonWay, withWayPoints, type Way } from '../content/ways';
import { planDoorOf, withoutOpening } from '../content/plan-openings';
import { followTubes } from '../content/tube-follow';
import { withSolidBodies } from '../content/tube-solid';
import { withLightShapes } from '../content/light-shapes';
import { withWallGates } from '../content/wall-gates';
import { reroute } from '../content/floor-line-avoid';
import { isSlope } from '../runtime/terrain';
import { CLIMB_COLOURS, jumpLinks, linkLabel, mainTop } from '../runtime/jump-reach';
import { cameraAimSegments } from '../content/camera-aim';
import { BLOWERS } from '../content/breeze';
import { rollingStops } from '../content/rolling-stops';

/** Colour of a moving platform's route in the edit view (lot P-2). */
/** Nobody jumps onto them: how high they stand is of no use to the author. */
const NOT_CLIMBED = new Set(['clerk', 'capsule', 'z-pet']);
export { sandboxEditorMarkup } from './studio-markup';

type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

/** Grid steps (m; 0 = free) and rotation steps (degrees) of the bar over the view, with their defaults. */
const SNAPS = [0, 0.01, 0.05, 0.1, 0.25, 0.5, 1] as const;
const TURNS = [1, 5, 10, 15, 30, 45, 90] as const;
const DEFAULT_SNAP = 0.05;
const DEFAULT_TURN = 10;
/** Where Ctrl+Z belongs to the text being typed. */
const TYPED_IN = 'textarea, [contenteditable=""], [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="button"])';
const stepName = (metres: number) => metres === 0 ? 'Libre' : metres >= 1 ? `${metres} m` : `${Math.round(metres * 100)} cm`;

/**
 * Thin bar over the top of the view: the grid and rotation steps, then the actions on the
 * selection, greyed out while nothing is selected. Keyboard: Ctrl+C, Ctrl+V, Suppr, K, Maj+K,
 * Ctrl+H, Alt+H; also R (turn), F (frame the selection), I (isolate), L (not pickable).
 */
const GRID_ICON = '<path d="M4 4h16v16H4z"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16" opacity=".6"/>';
const topBarMarkup = `
  <button class="has-icon" type="button" data-edit-pivot aria-label="Pivot de la caméra" aria-pressed="true" title="Repère de rotation de la caméra : montré pendant que la caméra bouge (encore un clic pour ne plus le montrer)">${icon('pivot')}</button>
  <span class="editor-topbar-sep" aria-hidden="true"></span>
  <label class="editor-setting" title="Pas de la grille : déplacements, flèches, échelle et poses depuis le catalogue">${iconSvg(GRID_ICON)}
    <select data-edit-snap aria-label="Grille">${SNAPS.map(step => `<option value="${step}"${step === DEFAULT_SNAP ? ' selected' : ''}>${stepName(step)}</option>`).join('')}</select></label>
  <label class="editor-setting" title="Pas de rotation de l’anneau vertical et de R : décor, mobilier et blocs tournent librement ; les mécanismes par quarts de tour">${icon('rotate')}
    <select data-edit-turn aria-label="Rotation">${TURNS.map(step => `<option value="${step}"${step === DEFAULT_TURN ? ' selected' : ''}>${step}°</option>`).join('')}</select></label>
  <span class="editor-topbar-sep" aria-hidden="true"></span>
  <button class="has-icon" type="button" data-edit-copy aria-label="Copier" title="Copier la sélection et ce qui lui est lié (Ctrl+C)">${icon('copy')}</button>
  <button class="has-icon" type="button" data-edit-paste aria-label="Coller" title="Coller la copie, décalée de 25 cm (Ctrl+V)" disabled>${icon('paste')}</button>
  <button class="has-icon" type="button" data-edit-delete aria-label="Supprimer" title="Supprimer la sélection (Suppr)">${icon('trash')}</button>
  <span class="editor-topbar-sep" aria-hidden="true"></span>
  <button class="has-icon" type="button" data-edit-link-parent aria-label="Lier" title="Lier : attache les objets sélectionnés à l’objet actif (le dernier choisi), qui les emporte (K)">${icon('chain')}</button>
  <button class="has-icon" type="button" data-edit-unlink-parent aria-label="Libérer" title="Libérer : détache la sélection de son parent (Maj+K)">${icon('chainOff')}</button>
  <span class="editor-topbar-sep" aria-hidden="true"></span>
  <button class="has-icon" type="button" data-edit-hide aria-label="Cacher" title="Cacher dans l’éditeur (Ctrl+H)">${icon('eyeOff')}</button>
  <button class="has-icon" type="button" data-edit-show-all aria-label="Tout montrer" title="Montrer tout ce qui est caché (Alt+H)">${icon('eye')}</button>
  <button class="has-icon" type="button" data-edit-pin aria-label="Bloquer le déplacement" aria-pressed="false" title="Bloquer le déplacement : la sélection ne bouge plus (flèches, glisser, rotation, échelle) ; encore un clic pour la libérer">${icon('lock')}</button>
  <button type="button" class="edit-stick" data-edit-stick aria-label="Coller à la surface" title="Coller à la surface : pose la sélection sur ce qui est dessous (sol ou objet), puis contre le mur le plus proche (60 cm au plus)">⤓</button>`;

/** Metres as an author reads them (« 0,16 »). */
const metres = (value: number) => String(Number(value.toFixed(3))).replace('.', ',');

/**
 * Folded or open sections marked `data-remember` keep their state in this browser, by kind of
 * object (norme d'usage, docs/103 : a wall keeps its own folds, a screen its own). A viewer
 * convenience: never required, and silently ignored where storage is unavailable.
 */
const foldKey = (fold: HTMLDetailsElement, kind: string) => `agi-r.inspector.${fold.dataset.remember}.${kind}`;
/** Keeps a fold the author just moved, for the kind of object it is shown for. */
function keepFold(fold: HTMLDetailsElement, kind: string) {
  // A fold set by `applyFolds` (its toggle event comes later) is not the author's choice.
  if (fold.dataset.applied === undefined || fold.dataset.applied === String(fold.open)) return;
  fold.dataset.applied = String(fold.open);
  try {
    localStorage.setItem(foldKey(fold, kind), fold.open ? 'open' : 'closed');
  } catch {
    // Not remembered: nothing else depends on it.
  }
}
/** The kind of object whose folds the panel shows. */
const shownKind = (root: HTMLElement) => root.dataset.foldKind?.split('|')[0] ?? '';
function rememberFolds(root: HTMLElement) {
  for (const fold of root.querySelectorAll<HTMLDetailsElement>('details[data-remember]')) {
    fold.dataset.defaultOpen = String(fold.open);
    fold.addEventListener('toggle', () => keepFold(fold, shownKind(root)));
  }
  // The first selection shown (`showSections`) applies the folds of its kind.
}
/** The folds of one kind of object: as the author left them, or their default. */
function applyFolds(root: HTMLElement, kind: string, folded: readonly string[]) {
  for (const fold of root.querySelectorAll<HTMLDetailsElement>('details[data-remember]')) {
    // On a busy page the toggle event of a click comes after the next selection: kept now, for the object left.
    keepFold(fold, shownKind(root));
    let open = fold.dataset.defaultOpen === 'true' && !folded.includes(fold.dataset.remember!);
    try {
      const saved = localStorage.getItem(foldKey(fold, kind));
      if (saved !== null) open = saved === 'open';
    } catch {
      // Private window or blocked storage: the default state stays.
    }
    fold.dataset.applied = String(open);
    if (fold.open !== open) fold.open = open;
  }
}

/** What the animation editor gives the 3D editor while its mode is on. */
export interface PoseHooks {
  /** One explicit target whose temporary pose may be edited in a read-only preview. */
  previewTarget?(): string | undefined;
  /** Offset of the previewed animation on an entity (undefined: none). */
  offset(id: string): readonly number[] | undefined;
  /**
   * A document change about to be committed: returns the document to commit instead (a key
   * written, the object left in place), or `held` when the change is kept as a pose not yet
   * keyed and nothing is to be committed.
   */
  record(candidate: Room, current: Room): Room | 'held';
  /** The mode shows the gizmo on something of its own (the cinematic camera, docs/144): the selection's stays away. */
  ownsGizmo?(): boolean;
  /** A key pressed in the view or in the animation panel: true when the animation mode used it. */
  key(event: KeyboardEvent): boolean;
  /**
   * A ring of the turn tool (or R) while a pose is recorded: true when the turn was taken as a
   * pose, about any of the three axes and by the Rotation step, so the room is not turned.
   */
  turn(axis: 'x' | 'y' | 'z', degrees: number, ids: readonly string[]): boolean;
}

export interface EditorHost {
  /** The running session (replaced by `rebuild`). */
  session(): Session;
  /** Replaces the session with this room; `editable` builds the edit view, paused. */
  rebuild(room: Room, editable: boolean): void;
  /** Before « Tester » or « Éditer »: resolves once the loading window is painted, if that load is a long one. */
  beforeSwitch?(room: Room, editable: boolean): Promise<void>;
  /** Opens « Orchestrer » on a reaction, or starts one from the selection (docs/45). */
  reactions?(request: { readonly open: string } | { readonly create: 'when' | 'do' }): void;
  /** Opens a line of the level's logic in the atelier that edits it (docs/140). */
  openLogic?(target: LogicOpen): void;
  /** Opens the atelier Sons on the selection (LIENS-26). */
  openSounds?(): void;
  /** Asks for a point of an object in the view (docs/175). */
  pickPoint?(done: (point: readonly [number, number, number], entity: Entity) => void): void;
  /** Opens the atelier Meshs on the model that draws this entity (lot C1). */
  openMeshes?(entity: Entity): void;
  /** Opens the atelier Meshs on a whole assembly of the level, as one mechanism (lot MA-1). */
  openMeshesAssembly?(instance: string, members: readonly Entity[]): void;
  /** The route tool was turned on: the catalogue shows « Tracés » (its tools, models and list; lot TR-5). */
  routesOpened?(): void;
  /** Adds a catalogue item at the view centre (the rail's speakers and cameras, lots CO-7 and CO-8). */
  addItem?(value: string): void;
  /** The same tile clicked with the pointer: its object follows it until a click in the view (POSE-1, docs/250). */
  pickItem?(value: string, label: string): void;
  /** Opens a tool of « Outils » (« Créer et relier » a door: LIENS-4). */
  openTool?(key: string): void;
  /** A model of « Outils » dragged towards the view (lot PF-3), as from the catalogue. */
  dragItem?: { start(value: string): void; end(): void };
}

/**
 * Sandbox edit mode (E1): the document is edited in the 3D view itself. The simulation is
 * paused; changes go through the room schema, then update the edit view in place (lighting
 * changes rebuild it). « Tester » restarts the simulation from the edited document.
 */
/** A history other than the room's, shown by the header's Annuler / Rétablir (an atelier's own document). */
export interface HistoryOwner {
  undo(): void;
  redo(): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoLabel?: string | undefined;
  readonly redoLabel?: string | undefined;
}

export function mountSandboxEditor(root: HTMLElement, stage: HTMLElement, toggle: HTMLButtonElement, host: EditorHost) {
  const panel = root.querySelector<HTMLElement>('[data-sandbox-editor]')!;
  /** The settings of what a tool has chosen (a room, its walls, its stairs), in the inspector's place. */
  const toolBox = document.createElement('div');
  toolBox.dataset.toolInspector = '';
  /** What the open tool is for, over the level's summary while nothing is chosen (CONTROLE-1). */
  const aboutBox = document.createElement('section');
  aboutBox.className = 'tool-about';
  aboutBox.dataset.toolAbout = '';
  aboutBox.hidden = true;
  panel.prepend(toolBox, aboutBox);
  const cameraBar = mountEditorCameraBar(stage, () => host.session(), () => draft, () => storeyView && { elevation: storeyView.elevation, shows: id => !storeyView!.mask.has(id) });
  const q = <T extends Element>(selector: string) => panel.querySelector<T>(selector)!;
  const form = q<HTMLFormElement>('[data-edit-form]');
  const label = q<HTMLInputElement>('[data-edit-label]');
  const positions = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-position]')];
  const sizes = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-size]')];
  const color = q<HTMLInputElement>('[data-edit-color]');
  // Grid step: in the bar over the view (topBar, below).
  const gridStep = { get value() { return snapSelect.value; } };
  const message = q<HTMLElement>('[data-edit-message]');
  const notice = mountEditNotice(stage, message);
  const connections = q<HTMLElement>('[data-connections]');
  const roomLinks = q<HTMLElement>('[data-room-links]');
  const kind = q<HTMLElement>('[data-entity-kind]');
  // « Ouvrir dans Meshs » (lot C1): an object's look is its model, edited in the atelier Meshs.
  const openMeshes = q<HTMLButtonElement>('[data-open-meshes]');
  openMeshes.onclick = () => {
    const current = prop();
    if (current) host.openMeshes?.(current);
  };
  // « Assemblage » (lot OU-3): the whole catalogue assembly chosen by a click in the view.
  const assemblyPanel = document.createElement('div');
  assemblyPanel.className = 'assembly-panel';
  assemblyPanel.dataset.assemblyPanel = '';
  assemblyPanel.hidden = true;
  const head = q<HTMLElement>('[data-inspector-head]');
  head.before(assemblyPanel);
  // « Garniture » (outil Déco, greg 2026-12-21): how the chosen furniture is filled, under its name and model.
  const garnishPanel = document.createElement('div');
  garnishPanel.className = 'garnish-panel';
  garnishPanel.dataset.garnishPanel = '';
  garnishPanel.hidden = true;
  head.after(garnishPanel);
  const transformSummary = q<HTMLElement>('[data-transform-summary]');
  rememberFolds(panel);
  let textures: Choice[] = [];
  const fields = mountEntityFields(form, () => textures, () => (draft?.entities ?? [])
    .filter(entity => entity.mechanism?.type === 'light').map(entity => ({ id: entity.id, label: entity.label })), () => draft?.memories ?? []);
  /** Shows the material of one face of the selection and outlines it in the view. */
  /** The face last clicked in the view, whatever the object (walls of the plan too, greg q. 891). */
  let aimed: { id: string; face: Face } | undefined;
  const aimedListeners = new Set<() => void>();
  function chooseFace(face: Face | undefined) {
    const next = face && selected ? { id: selected, face } : undefined;
    if (next?.id !== aimed?.id || next?.face !== aimed?.face) {
      aimed = next;
      for (const listener of aimedListeners) listener();
    }
    const current = prop();
    const shown = current && face && inspectorProfile(current).material ? face : '';
    fields.selectFace(shown);
    highlightFace();
  }
  function highlightFace() {
    const current = prop();
    const face = fields.face;
    if (!current || !face) {
      host.session().edit.ghost();
      return;
    }
    const axis = face === 'east' || face === 'west' ? 0 : face === 'top' || face === 'bottom' ? 1 : 2;
    const sign = face === 'east' || face === 'top' || face === 'south' ? 1 : -1;
    const size = [...current.size] as Vec3;
    const position = [...current.position] as Vec3;
    size[axis] = 0.02;
    position[axis] = current.position[axis]! + sign * current.size[axis]! / 2;
    host.session().edit.ghost({ position, size }, true);
  }
  fields.onFaceChange(() => highlightFace());
  // The body colour, like the other appearance settings, applies at once.
  color.addEventListener('change', () => { if (prop()) form.requestSubmit(); });
  // The level's palette under the body colour and the material's tint (docs/53 § 7.5 ter).
  const colorSwatches = paletteSwatches(color, 'Palette du niveau');
  color.after(colorSwatches.element);
  const tintInput = form.querySelector<HTMLInputElement>('[data-surface-tint]');
  const tintSwatches = tintInput ? paletteSwatches(tintInput, 'Palette du niveau (teinte)') : undefined;
  if (tintInput && tintSwatches) tintInput.after(tintSwatches.element);
  /** The palette of the draft shown last (computed again only when the room changed). */
  let paletteOf: { room: Room; palette: LevelPalette } | undefined;
  function showPalette() {
    if (!draft) return;
    if (paletteOf?.room !== draft) paletteOf = { room: draft, palette: levelPalette(draft) };
    colorSwatches.update(paletteOf.palette);
    tintSwatches?.update(paletteOf.palette);
  }

  let draft: Room | undefined;
  // Unlike Room.id this changes on reimport, unlike draft identity it survives edits and undo.
  let documentSession = 0;
  let selected: string | undefined;
  const past: Room[] = [];
  const future: Room[] = [];
  /**
   * « Déplacer » in progress. A lone display (`slide`, lot AF-1) follows the faces under the
   * cursor instead of a horizontal plane: `slid` is where it would land, turned to its face.
   */
  let drag: { pointer: number; id: string; offset: [number, number]; height: number; preview?: Vec3; members: Map<string, Vec3>; slide?: boolean; slid?: { entity: Entity; valid: boolean; reason?: string } } | undefined;
  /** Drag along one gizmo arrow: the selection slides along X, Y or Z, on the grid. */
  let axisDrag: { pointer: number; axis: Axis; t0: number; center: Vec3; members: Map<string, Vec3>; delta: number } | undefined;
  /**
   * Drag round one ring of the turn tool (greg, 2026-12-09): the selection follows the pointer
   * round the ring's axis, by steps of the Rotation setting (quarter turns about X and Z, and for
   * what turns by quarters only), shown live; one step of undo on release. A click without a drag
   * still turns by one step.
   */
  let turnDrag: { pointer: number; axis: Axis; center: Vec3; start: number; total: number; degrees: number; moved: boolean; back: boolean; originals: Entity[] } | undefined;
  /** Drag along one scale handle: the selection grows or shrinks along X, Y or Z (or on all three). */
  let scaleDrag: { pointer: number; axis: Axis; t0: number; center: Vec3; box: { min: Vec3; size: Vec3 }; members: Map<string, { position: Vec3; size: Vec3 }>; factor: number } | undefined;
  /**
   * What a click in the view does: only navigate, choose (default), move (arrows), turn (rings),
   * scale (handles) or draw a floor line (docs/54, one click per anchor). With « Sélection », a
   * click chooses and a drag still turns the view, even when it starts on an object.
   */
  // No « Vue » tool (greg, 2026-12-09): « Sélection » chooses on a click and navigates on a drag.
  type Tool = 'select' | 'move' | 'rotate' | 'scale' | 'line';
  let tool: Tool = 'select';
  /** « Sélection »: the object under a press, chosen when the press ends without a drag. */
  let pendingPick: { pointer: number; x: number; y: number; id: string | undefined; face: Face | undefined } | undefined;
  let hoverAxis: Axis | undefined;
  // Tool modes, top right of the view, from top to bottom.
  const toolBar = document.createElement('div');
  toolBar.className = 'editor-tools';
  toolBar.hidden = true;
  toolBar.setAttribute('role', 'toolbar');
  toolBar.setAttribute('aria-orientation', 'vertical');
  toolBar.setAttribute('aria-label', 'Outil de la vue');
  toolBar.innerHTML = `
    <button class="has-icon" type="button" data-tool-mode="select" aria-label="Sélection" title="Sélection : clic pour choisir un objet ou une face">${icon('pointer')}</button>
    <button class="has-icon" type="button" data-tool-mode="move" aria-label="Déplacer" title="Déplacer : flèches X (rouge), Y (vert), Z (bleu) sur un axe ; glisser l’objet au sol">${icon('move')}</button>
    <button class="has-icon" type="button" data-tool-mode="rotate" aria-label="Tourner" title="Tourner : clic sur un anneau ; l’anneau vertical tourne du pas de rotation, les autres d’un quart de tour (Maj : sens inverse)">${icon('rotate')}</button>
    <button class="has-icon" type="button" data-tool-mode="scale" aria-label="Échelle" title="Échelle : glisser une poignée X, Y ou Z, au pas de la grille">${icon('scale')}</button>
    <button type="button" class="editor-keep has-icon" data-keep-all aria-pressed="false" aria-label="Garder les proportions" title="Garder les proportions de l’outil Échelle : les poignées et les dimensions de l’inspecteur changent les trois axes ensemble" hidden>${icon('ratio')}</button>`;
  stage.append(toolBar);
  // « Tracé » (docs/54 and 55): floor lines, cables and pipes; their bars, clicks and keys, through the editor's commit.
  const lines = mountRouteTool(stage, {
    room: () => draft,
    commit: room => commit(room),
    refused: text => refuse(message, text),
    ray: (x, y) => host.session().edit.ray(x, y),
    project: point => host.session().edit.project(point),
    showRoutes: routes => host.session().edit.routes(routes),
    // What a tool draws shows whatever « Traits » says (CONDUITS-26).
    guides: segments => host.session().edit.guides(segments, true),
    handles: list => host.session().edit.handles(list),
    // The duct tool's three move arrows (lot CONDUITS-6): the view's own gizmo.
    gizmo: toolGizmo,
    // The floor a duct climbs to stays in sight, as the one « Pièces » works on (lot CONDUITS-15).
    showFloors: height => {
      workHeight = height;
      applyVisibility();
    },
    show3d: () => document.querySelector<HTMLButtonElement>('[data-aid="plan"][aria-pressed="true"]')?.click(),
    grid: () => Number(gridStep.value) || 0.01,
    blocked: (origin, direction, distance) => (draft?.entities ?? []).some(item => {
      // The floor, ramps and stairs carry the line; invisible volumes and hidden objects do not hide it.
      if (item.structure === 'floor' || item.structure === 'trigger' || isSlope(item) || item.mechanism?.type === 'zone') return false;
      if (off(item.id) || locked.has(item.id) || host.session().edit.cutaway.has(item.id)) return false;
      const t = rayEntity(origin, direction, item);
      return t !== undefined && t > 0 && t < distance;
    }),
    // A tube is laid on any shown box but invisible volumes; hidden and cut-away objects let the click through.
    surfaces: () => (draft?.entities ?? []).filter(item => item.structure !== 'trigger' && item.mechanism?.type !== 'zone'
      && !off(item.id) && !host.session().edit.cutaway.has(item.id)),
    chose: () => select(undefined),
    inspectTool: settings => {
      // Two choices at once made the inspector show a door while the tool set a room.
      if (settings && selected) select(undefined);
      toolBox.replaceChildren(...settings ? [settings] : []);
      panel.toggleAttribute('data-tool-chosen', Boolean(settings));
      if (settings) panel.closest('[data-panel]')?.scrollTo({ top: 0 });
    },
    leave: () => setTool('select'),
    draw: (asset, presetId) => drawRoute(asset, presetId),
    opened: () => host.routesOpened?.(),
    // Speakers and cameras of the rail (lots CO-7, CO-8).
    add: value => host.addItem?.(value),
    pick: (value, label) => host.pickItem?.(value, label),
    dragStart: value => host.dragItem?.start(value),
    dragEnd: () => host.dragItem?.end(),
    select: id => { setTool('select'); select(id); },
    automate: (id, next) => { setTool('select'); select(id); host.reactions?.({ create: next }); },
    // « Fin du niveau » laid in a duct (docs/200): the tool lets go, the object is chosen.
    addObject: entity => {
      if (!draft) return false;
      setTool('select');
      const [named] = withFreshLabels(draft, [entity]);
      if (!commit({ ...draft, entities: [...draft.entities, named!] }, named!.id)) return false;
      message.textContent = `${named!.label} : posé dans le conduit (Ctrl+Z pour revenir).`;
      return true;
    },
    // « Conduits » (lot CD-1): the room rebuilt from its plan, as the inspector's plan section does.
    commitPlan: room => commitPlan(room, undefined),
    // « Pièces » (PIECES-26): the storeys above the one drawn on, hidden while it draws; only what it hid comes back.
    hideForTool: ids => {
      const next = new Set(ids.filter(id => toolHidden.has(id) || !hidden.has(id)));
      for (const id of toolHidden) if (!next.has(id)) hidden.delete(id);
      for (const id of next) hidden.add(id);
      toolHidden = next;
      toolAsked = new Set(ids);
      if (selected && off(selected)) select(undefined);
      applyVisibility();
    },
    look: point => host.session().edit.focus([point[0], point[1], point[2]]),
    inSight: y => !storeyView || (y >= storeyView.elevation - 0.05 && y < storeyView.top - 0.05),
    pivotHeight: () => host.session().edit.focusPoint?.[1],
    shown: id => !off(id) && !host.session().edit.cutaway.has(id),
    viewWhole: (centre, radius, near) => {
      const session = host.session();
      session.edit.focus([centre[0], centre[1], centre[2]]);
      session.orbit = { ...session.orbit, distance: near ? radius * 2.1 : Math.max(session.orbit.distance, radius * 2.1) };
    },
    viewHeight: y => {
      const edit = host.session().edit;
      const at = edit.focused ?? [0, 0, 0];
      workHeight = y;
      edit.focus([at[0], y, at[2]]);
      applyVisibility();
    },
  });
  function drawRoute(asset: 'marking' | 'cable' | 'pipe' | 'barrier' | 'glow', presetId: string) {
    if (!editing()) return;
    select(undefined);
    setTool('line');
    lines.start(asset, presetId);
  }
  // Settings and actions on the selection: a thin bar over the top of the view.
  const topBar = document.createElement('div');
  topBar.className = 'editor-topbar';
  topBar.hidden = true;
  topBar.setAttribute('role', 'toolbar');
  topBar.setAttribute('aria-label', 'Réglages et actions de l’éditeur');
  topBar.innerHTML = topBarMarkup;
  stage.append(topBar);
  /** Controls of the bar over the view (steps, actions on the selection). */
  const tools = <T extends Element>(selector: string) => topBar.querySelector<T>(selector)!;
  // Undo and redo sit in the page header.
  const undoButton = root.querySelector<HTMLButtonElement>('[data-edit-undo]')!;
  const redoButton = root.querySelector<HTMLButtonElement>('[data-edit-redo]')!;
  /**
   * An atelier with a document of its own (« Meshs » and its asset) takes the header's Annuler and
   * Rétablir while it is open: one place for the history, whatever the atelier (docs/41 § 3.2).
   */
  let historyOwner: HistoryOwner | undefined;
  function drawHistory() {
    const undoable = historyOwner ? historyOwner.canUndo : past.length > 0;
    const redoable = historyOwner ? historyOwner.canRedo : future.length > 0;
    undoButton.disabled = !undoable;
    redoButton.disabled = !redoable;
    const undoLabel = historyOwner?.undoLabel;
    const redoLabel = historyOwner?.redoLabel;
    undoButton.title = undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)';
    redoButton.title = redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)';
  }
  // Pivot of the edit camera: shown while the camera moves, or never (kept in this browser).
  const pivotButton = tools<HTMLButtonElement>('[data-edit-pivot]');
  const syncPivot = () => {
    const on = editPivotShown();
    pivotButton.setAttribute('aria-pressed', String(on));
    pivotButton.title = on
      ? 'Repère de rotation de la caméra : montré pendant que la caméra bouge (cliquer pour le masquer)'
      : 'Repère de rotation de la caméra : masqué (cliquer pour le montrer pendant que la caméra bouge)';
  };
  syncPivot();
  pivotButton.onclick = () => {
    setEditPivotShown(!editPivotShown());
    syncPivot();
    host.session().edit.pivot(editPivotShown() && !portrait());
  };
  const snapSelect = tools<HTMLSelectElement>('[data-edit-snap]');
  const turnSelect = tools<HTMLSelectElement>('[data-edit-turn]');
  // The step of the vertical ring and of R. Under 90°, props (decor, furniture, blocks) turn
  // freely; mechanisms keep quarter turns (their directions follow the axes).
  turnSelect.onchange = () => {
    if (turnStep() < 90) message.textContent = `Rotation par pas de ${turnStep()}° : décor, mobilier et blocs tournent librement ; les mécanismes restent aux quarts de tour.`;
  };
  /** Degrees of one turn (the Rotation setting). */
  const turnStep = () => Number(turnSelect.value);
  let savedTool: Tool | undefined;
  function setTool(next: typeof tool) {
    if (savedTool) next = 'select';
    tool = next;
    for (const button of toolBar.querySelectorAll<HTMLButtonElement>('[data-tool-mode]')) button.setAttribute('aria-pressed', String(button.dataset.toolMode === next));
    // « Garder les proportions » belongs to the scale tool: shown only with it.
    toolBar.querySelector<HTMLButtonElement>('[data-keep-all]')!.hidden = next !== 'scale';
    stage.querySelector('canvas')?.setAttribute('data-edit-tool', next);
    lines.setActive(next === 'line');
    updateGizmo();
  }
  for (const button of toolBar.querySelectorAll<HTMLButtonElement>('[data-tool-mode]')) button.onclick = () => setTool(button.dataset.toolMode as typeof tool);
  /** Tools that show a gizmo on the selection. */
  const gizmoTool = () => tool === 'move' || tool === 'rotate' || tool === 'scale' ? tool : undefined;
  /** Walls, floors, ceilings and lintels of a floor plan: set in the plan, never moved here. */
  const structural = () => group().some(immovable);
  /** The arrows are on a chosen point of a tool or of a route (POINTS-2): the selection waits for them. */
  let pointGizmo = false;
  function toolGizmo(center?: readonly number[], hot?: Axis, flat?: boolean) {
    pointGizmo = center !== undefined;
    host.session().edit.gizmo(center ? 'move' : undefined, center, hot, flat);
    if (!center) updateGizmo();
  }
  function updateGizmo(hot?: Axis) {
    if (pointGizmo || !editing() || pose?.ownsGizmo?.()) return;
    const box = boxTool.active ? undefined : groupBox(group());
    host.session().edit.gizmo(structural() ? undefined : gizmoTool(), box?.position, hot);
  }
  /** Gizmo handle under the pointer for the current tool. */
  function handleAt(x: number, y: number) {
    const box = groupBox(group());
    if (pointGizmo || !box || !gizmoTool() || structural()) return undefined;
    const { origin, direction } = host.session().edit.ray(x, y);
    const center = box.position as Vec3;
    const scale = Math.hypot(...center.map((value, k) => value - origin[k]!)) * GIZMO_SCALE;
    const axis = tool !== 'rotate'
      ? arrowAt(origin as Vec3, direction as Vec3, center, scale, scale * 0.12)
      : ringAt(origin as Vec3, direction as Vec3, center, scale * RING_RADIUS, scale * 0.09);
    return axis ? { axis, origin: origin as Vec3, direction: direction as Vec3, center } : undefined;
  }
  /**
   * Turns the selection about a world axis: about Y by `steps` steps of the Rotation setting (free
   * angles for props; mechanisms, ramps and props lying on a side keep quarter turns), about X and
   * Z by quarter turns (props lying on a side).
   */
  function turnSelection(axis: Axis, steps: number) {
    if (blocked()) return;
    // Recording a pose (mode « Animer »): the three rings turn the pose freely, not the room.
    if (pose?.turn(axis, steps * turnStep(), group().map(item => item.id))) {
      showSelection();
      return;
    }
    try {
      const quarter = group().filter(item => axis === 'y' && turnStep() % 90 !== 0 && !freelyTurnable(item));
      const turned = new Map(group().map(item => [item.id, axis !== 'y' ? laid(item, axis, steps)
        : quarter.includes(item) ? turnEntity(item, Math.sign(steps) * 90) : turnEntity(item, steps * turnStep())]));
      if (draft && commitGroup({ ...draft, entities: objects(draft).map(item => turned.get(item.id) ?? item) }) && quarter.length) {
        message.textContent = `« ${quarter[0]!.label} » tourne par quarts de tour (ses directions suivent les axes) : quart de tour appliqué.`;
      }
    } catch (error) {
      refuse(message, describeError(error));
    }
  }
  /**
   * Where the pointer is round a ring (radians, right-handed about the axis, as the quarter turns
   * of `room-edit`), or undefined when the ring is seen edge-on.
   */
  function ringAngle(x: number, y: number, axis: Axis, center: Vec3): number | undefined {
    const { origin, direction } = host.session().edit.ray(x, y);
    const k = { x: 0, y: 1, z: 2 }[axis];
    if (Math.abs(direction[k]!) < 0.08) return undefined;
    const t = (center[k]! - origin[k]!) / direction[k]!;
    if (t <= 0) return undefined;
    const v = [0, 1, 2].map(i => origin[i]! + direction[i]! * t - center[i]!) as [number, number, number];
    // Right over the centre the angle means nothing: the drag waits for the pointer to leave it.
    if (Math.hypot(...v) < 0.02) return undefined;
    // +90° sends +X to −Z about Y, +Y to +Z about X, +X to +Y about Z.
    return axis === 'y' ? Math.atan2(-v[2], v[0]) : axis === 'x' ? Math.atan2(v[2], v[1]) : Math.atan2(v[1], v[0]);
  }
  /** An object laid on its side by quarter turns; R-01 only turns about the vertical. */
  function laid(item: Entity, axis: 'x' | 'z', quarters: number) {
    if (item.id === ROBOT_OBJECT) throw new Error('R‑01 reste debout : tournez-le avec l’anneau vertical (vert).');
    return tiltEntity(item, axis, quarters);
  }
  /** The selection of a ring drag turned by `steps` (undefined when it cannot turn so). */
  function turnedBy(state: NonNullable<typeof turnDrag>, degrees: number): Entity[] | undefined {
    try {
      return state.originals.map(item => {
        // Lying on a side goes by quarter turns only.
        if (state.axis !== 'y') return laid(item, state.axis, Math.round(degrees / 90));
        // What turns by quarter turns only (mechanisms…) takes the nearest one.
        return freelyTurnable(item) || degrees % 90 === 0 ? turnEntity(item, degrees) : turnEntity(item, Math.round(degrees / 90) * 90);
      });
    } catch (error) {
      refuse(message, describeError(error));
      return undefined;
    }
  }
  /** Shows a ring drag turned by `degrees`, in the view only (the room changes on release). */
  function showTurn(state: NonNullable<typeof turnDrag>, degrees: number) {
    const turned = turnedBy(state, degrees);
    if (!turned) return;
    state.degrees = degrees;
    for (const item of turned) previewItem(item);
    const box = groupBox(turned);
    host.session().edit.select(box);
    host.session().edit.gizmo('rotate', box?.position, state.axis);
    const hint = state.axis === 'y' ? 'Maj : par crans, relâchez pour garder' : 'relâchez pour garder';
    message.textContent = `Rotation ${state.axis.toUpperCase()} : ${degrees > 0 ? '+' : ''}${degrees}° (${hint})`;
  }
  /** Other selected entities (Shift+click): moved, turned, duplicated and deleted with the main one. */
  const extra = new Set<string>();
  /** Editor-only visibility and locking (never saved in the room, as in classic level editors). */
  const hidden = new Set<string>();
  /** What a tool of the rail hid (« Pièces », PIECES-4): given back when it closes. */
  let toolHidden = new Set<string>();
  /**
   * Walls, floors and ceilings of a floor plan unlocked in the scene tree: the author may move or
   * resize them by hand (a ceiling height…). Editor-only, never saved; the plan rebuilds them.
   */
  const unlocked = new Set<string>();
  /** Fixed in the 3D editor: part of the floor plan and not unlocked. */
  // AC-2 (docs/93): a door leaf of the plan is free: it slides along its wall (commit); so are its lamps (PIECES-22).
  const isFixed = (item: Entity) => Boolean(item.structure) && !unlocked.has(item.id) && !isPlanDoorLeaf(item) && !closetDoorOf(item) && !isPlanLamp(item);
  /** The opening of the plan an object is a part of (PIECES-21), removed as a whole. */
  const openingOf = (item: Entity) => (item.structure && draft?.floorPlan ? planDoorOf(draft.floorPlan, item.id) : undefined);
  /** « Bloquer le déplacement » : editor-only, never saved (like hiding and locking). */
  const pinned = new Set<string>();
  /** Neither moved, turned nor scaled here: floor-plan structure, or blocked by the author. */
  const immovable = (item: Entity) => isFixed(item) || pinned.has(item.id);
  /** Refuses a move of the selection when part of it is blocked, and says why. */
  const blocked = () => {
    const item = group().find(immovable);
    if (item) message.textContent = isFixed(item) ? `« ${item.label} » appartient au plan d’étage : déplacez-le avec l’outil « Pièces ».` : `« ${item.label} » est bloqué : « Bloquer le déplacement » le libère.`;
    return Boolean(item);
  };
  const locked = new Set<string>();
  /** « Copier » : the copied entities (as they were), the main ones first, and how many pastes since. */
  let clipboard: { entities: Entity[]; heads: string[]; pastes: number; logic: LogicSource } | undefined;
  const controller = new AbortController();
  const { signal } = controller;

  /** The objects of the level by id, listed once per state of the document (its lists are replaced, never changed). */
  let listed: { readonly entities: readonly Entity[]; readonly byId: ReadonlyMap<string, Entity> } | undefined;
  const placed = (id: string | undefined) => {
    if (!draft || id === undefined) return undefined;
    if (listed?.entities !== draft.entities) listed = { entities: draft.entities, byId: new Map([...draft.entities].reverse().map(item => [item.id, item])) };
    return listed!.byId.get(id);
  };
  const entity = (id = selected) => (id === ROBOT_OBJECT ? draft && robotObject(draft) : placed(id));
  /** The active object of the room: not R-01, whose settings the inspector shows (robot-object.ts). */
  const prop = () => (selected === ROBOT_OBJECT ? undefined : entity());
  /** The room's objects, R-01's stand-in with them while it is chosen: `commit` writes it back as the start. */
  const objects = (room: Room) => {
    const robot = selected === ROBOT_OBJECT || extra.has(ROBOT_OBJECT) ? robotObject(room) : undefined;
    return robot ? [...room.entities, robot] : room.entities;
  };
  /** Refuses what only an object of the room can do (copied, hidden, deleted…) when R-01 is chosen. */
  const robotRefuses = () => {
    const robot = group().some(item => item.id === ROBOT_OBJECT);
    if (robot) message.textContent = 'R‑01 se déplace et se tourne ; il ne se copie pas, ne se cache pas et ne se supprime pas.';
    return robot;
  };
  /** R-01 (or its start capsule) chosen alone: resized as one, its proportions always kept. */
  const robotAlone = () => Boolean(draft) && selected === robotObjectId(draft!) && !extra.size;
  /** Resizes R-01 chosen alone, or refuses to resize it among other objects; false: nothing of R-01 here. */
  const resizesRobot = (factor?: number) => {
    if (!draft || !group().some(item => item.id === robotObjectId(draft!))) return false;
    if (!robotAlone()) message.textContent = 'R‑01 se redimensionne seul : choisissez-le sans les autres objets.';
    else if (factor !== undefined) {
      const next = resizeRobot(draft, factor);
      commitGroup(next);
      message.textContent = `R‑01 à ${Math.round((next.robotScale ?? 1) * 100)} % de sa taille normale (de 50 à 200 %).`;
    }
    return true;
  };
  /** The whole selection: the main entity first, then the others that still exist. */
  const group = () => [selected, ...extra].flatMap(id => {
    const item = id ? entity(id) : undefined;
    return item ? [item] : [];
  });
  /** The selection and everything linked below it (previews, duplicates, hiding). */
  const assembly = () => {
    const members = group();
    const below = descendants(draft?.entities ?? [], members.map(item => item.id)).filter(id => !members.some(item => item.id === id));
    return [...members, ...below.flatMap(id => entity(id) ?? [])];
  };
  /**
   * Mode « Animer »: where the animation preview shows an entity (its pose at the play head)
   * and what becomes of a change made while a pose is recorded. Unset outside that mode.
   */
  let pose: PoseHooks | undefined;
  /** The entity where the view shows it: its place in the room, plus the offset of the previewed animation. */
  const shown = (item: Entity): Entity => {
    const offset = pose?.offset(item.id);
    return offset ? { ...item, position: [item.position[0] + offset[0]!, item.position[1] + offset[1]!, item.position[2] + offset[2]!] } : item;
  };
  function groupBox(items: readonly Entity[]) {
    if (!items.length) return undefined;
    // A freely turned prop: the box around its turned footprint.
    const boxes = items.map(item => worldBox(shown(item)));
    const min = [0, 1, 2].map(axis => Math.min(...boxes.map(item => item.position[axis]! - item.size[axis]! / 2)));
    const max = [0, 1, 2].map(axis => Math.max(...boxes.map(item => item.position[axis]! + item.size[axis]! / 2)));
    return { position: min.map((value, axis) => (value + max[axis]!) / 2), size: min.map((value, axis) => max[axis]! - value) };
  }
  /** Shows an object at `position` during a drag (none: where the room puts it); R-01 follows its capsule. */
  function previewAt(id: string, position?: Vec3) {
    const item = entity(id);
    if (!draft || !item) return;
    if (id !== ROBOT_OBJECT) host.session().edit.preview(id, position);
    if (id === robotObjectId(draft)) showStart(position ? { ...item, position } : item);
  }
  /** R-01 where this stand-in (or this start capsule) puts it, in the view only. */
  function showStart(item: Entity) {
    if (!draft) return;
    if (item.id !== ROBOT_OBJECT) return void host.session().edit.start(draft.spawn, item);
    const { spawn, spawnHeading } = withRobotObject({ ...draft, entities: [item] });
    host.session().edit.start(spawn, undefined, spawnHeading);
  }
  /** Shows a turned object, in the view only. */
  function previewItem(item: Entity) {
    if (item.id !== ROBOT_OBJECT) host.session().edit.upsert(item);
    if (draft && item.id === robotObjectId(draft)) showStart(item);
  }
  let previewMask: ReadonlySet<string> | undefined;
  /**
   * « Étage seul » (greg, 2026-12-22): what the other storeys hold (`mask`), the floors of the storey
   * shown (`floors`, never cut away), and what « Masquer les plafonds » hides of it with the ceiling
   * of the storey below, kept in sight (`kept`: its floors and what stands on them). A layer of its
   * own: the author's hidden objects stay as they are.
   */
  let storeyView: { storey: number; elevation: number; top: number; mask: Set<string>; floors: Set<string>; kept: Set<string> } | undefined;
  /** Hidden one by one by the author, or by the tool at work: « Étage seul » does not bring them back. */
  const byHand = new Set<string>();
  let toolAsked: ReadonlySet<string> = new Set();
  /**
   * Height one works at: the storey a tool is on, the one the camera turns in, or the last one added
   * (ETAGES-VUS-1). « Masquer les plafonds » never hides the floors up to there, nor what stands on them.
   */
  let workHeight = 0;
  let workFloors: ReadonlySet<string> = new Set();
  /** What « Masquer les plafonds » would take with those floors, and leaves in sight. */
  let workKept: ReadonlySet<string> = new Set();
  function findWorkFloors() {
    workFloors = new Set(draft && workHeight ? floorsUpTo(draft, workHeight) : []);
    const ceilings = new Set(workFloors.size ? ceilingsOf(draft!.entities.filter(item => !workFloors.has(item.id))) : []);
    workKept = new Set(workFloors.size ? ceilingsOf(draft!.entities).filter(id => !ceilings.has(id)) : []);
  }
  /** The camera went up or down to another storey: its floor and those under it are in sight. */
  let turnedIn: number | undefined;
  function followPivot() {
    const y = host.session().edit.focusPoint?.[1];
    const elevations = draft ? levelStoreys(draft).map(item => item.elevation) : [];
    if (y === undefined || !elevations.length) return;
    const now = storeyOfView(elevations, y, turnedIn);
    if (now === turnedIn) return;
    turnedIn = now;
    workHeight = elevations[now]!;
    applyVisibility();
  }
  /** Not shown in the view: hidden by the author or a tool, or on another storey than the one shown alone. */
  function off(id: string) {
    // An atelier's own preview (`previewMask`) chooses its storey itself.
    if (previewMask) return hidden.has(id);
    if (!storeyView) return hidden.has(id) && (!workKept.has(id) || byHand.has(id) || toolAsked.has(id));
    return storeyView.mask.has(id) || (hidden.has(id) && (!storeyView.kept.has(id) || byHand.has(id) || toolAsked.has(id)));
  }
  /**
   * « Zones de détection » off (greg, 2026-12-23): the zones neither drawn nor picked, but the
   * chosen ones. Like the walls cut away, a matter of the view: the scene tree's eyes do not change.
   */
  let zonesShown = true;
  let zonesAway: ReadonlySet<string> = new Set();
  function findZonesAway(): ReadonlySet<string> {
    if (zonesShown || !draft) return new Set();
    const chosen = new Set(group().map(item => item.id));
    return new Set(draft.entities.filter(item => isDetectionZone(item) && !chosen.has(item.id)).map(item => item.id));
  }
  /** The selection or the document changed: the view is told only when other zones are concerned. */
  function followZones() {
    const next = findZonesAway();
    if (next.size !== zonesAway.size || [...next].some(id => !zonesAway.has(id))) applyVisibility();
  }
  function applyVisibility() {
    const edit = host.session().edit;
    zonesAway = findZonesAway();
    findWorkFloors();
    if (previewMask) edit.hide(new Set([...hidden, ...previewMask, ...zonesAway]));
    else if (storeyView) edit.hide(new Set([...[...hidden, ...storeyView.mask].filter(off), ...zonesAway]), storeyView.floors);
    else edit.hide(new Set([...[...hidden].filter(off), ...zonesAway]), workFloors.size ? workFloors : undefined);
  }
  const editing = () => draft !== undefined;

  function roomCentre(room: Room): Vec3 {
    const xs = room.entities.flatMap(({ position, size }) => [position[0] - size[0] / 2, position[0] + size[0] / 2]);
    const zs = room.entities.flatMap(({ position, size }) => [position[2] - size[2] / 2, position[2] + size[2] / 2]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, 0.8, (Math.min(...zs) + Math.max(...zs)) / 2];
  }

  /**
   * Aide au saut (lot P-1, docs/73) : une plateforme choisie (seule) montre, par des traits
   * colorés et des cotes, si R-01 l'atteint depuis le sol et depuis les surfaces voisines : vert à
   * pied ou d'un saut simple, orange en saut chargé, rouge impossible. `moved`: the selection
   * where a drag puts it now. Nothing in play: the edit view only.
   */
  function showJumps(moved?: readonly Entity[]) {
    const session = host.session();
    showCameraAim(moved);
    const found = moved ? moved.find(item => item.id === selected) : entity();
    // A point being dragged (lot P-2b): its route is shown as it will be.
    const main = found && routeDrag && routeDrag.id === found.id ? withWay(found, routeDrag.route) : found;
    const alone = moved ? moved.length === 1 : group().length === 1;
    showWays(alone ? main : undefined);
    const top = !boxTool.active && !savedTool && editing() && draft && main && alone && !stage.closest('[data-characters]') ? mainTop(main) : undefined;
    if (!top) {
      session.edit.jumps([]);
      return;
    }
    // The other pieces of the same belt: they go on from this one, nothing to jump.
    const belt = lineOfPiece(draft!, main!);
    const others = draft!.entities.filter(item => item.id !== main!.id && !(belt && isLinePiece(belt, item)));
    const canvas = stage.querySelector('canvas');
    const rect = canvas?.getBoundingClientRect();
    const camera = rect ? session.edit.ray(rect.left + rect.width / 2, rect.top + rect.height / 2).origin : undefined;
    // In Animer the labels would hide the object being posed, and its arrows (docs/190).
    const links = main!.slime || main!.model === 'quadruped' || NOT_CLIMBED.has(main!.mechanism?.type ?? '') || stage.closest('[data-animate]') ? [] : jumpLinks(top, others, camera, draft!.robotScale, driveShares(draft!.settings?.robotDrive, startRobotMode(draft!.settings?.robotModes)));
    session.edit.jumps(links.map(link => ({ from: link.from, end: link.end, color: CLIMB_COLOURS[link.up], label: linkLabel(link), to: link.to })));
  }

  /**
   * The way in the view (TRAJETS-3, greg 2027-01-01): that of the object chosen alone, and no other, whatever
   * « Traits » says, its points to drag. A character without a way is offered one.
   */
  function showWays(main: Entity | undefined) {
    const edit = host.session().edit;
    edit.overlay(ways.place);
    const room = !savedTool && !stage.closest('[data-characters]') && editing() ? draft : undefined;
    const own = room && !boxTool.active ? main : undefined, way = own && wayOf(own), tracing = own !== undefined && wayTool.tracing === own.id;
    const y = own && !walks(own) ? mainTop(own)?.y : undefined;
    const base = own && (walks(own) ? footOf(own) : y === undefined ? undefined : [own.position[0], y, own.position[2]] as const);
    const drawn = way?.points.length && base ? drawWay(own, way, base, room!.entities) : undefined;
    // Not while it waits at its place in this mood, nor in « Animer », where its way has its own sheet.
    const first = own && base && !way && !tracing && !locked.has(own.id) && mayTravel(own) && !stage.closest('[data-animate]') ? offeredPoint(own) : undefined;
    const offered = first && drawWay(own!, { points: [first] }, base!, room!.entities);
    ways.show({ own: drawn ?? (offered && { ...offered, dashed: true }), tracing });
    // Its points in 3D (greg answer 210): a dot on each; none while the way is being traced, the clicks are for the next points.
    wayPoints.show(own && base && !tracing && (drawn || first) ? {
      id: own.id, base, points: way?.points ?? [], flat: Boolean(own.slime), ...(way?.closed ? { closed: true } : {}), ...(first ? { first } : {}),
      raised: way?.points.map((point, index) => drawn!.stops[index + 1]![1] - base[1] - point[1]) ?? [],
    } : undefined);
  }

  /** Lot CM-1: a camera chosen alone shows its range, field, sweep and tilt in the view. */
  function showCameraAim(moved?: readonly Entity[]) {
    const found = moved ? moved.find(item => item.id === selected) : entity();
    const alone = moved ? moved.length === 1 : group().length === 1;
    const camera = editing() && alone && found?.mechanism?.type === 'security-camera' ? found : undefined;
    host.session().edit.aims(camera ? cameraAimSegments(camera, camera.mechanism as Extract<Entity['mechanism'], { type: 'security-camera' }>) : []);
  }

  /** A point of a moving platform being dragged: the route shown meanwhile, committed on release. */
  let routeDrag: { id: string; route: Way } | undefined;
  /** The way of the mode its sheet is about, when that one has its own (docs/238 § 4). */
  function ownWay(entity: Entity) {
    const mode = entity.modeTraits && draft && pickedMode(draft, entity)?.name, way = mode === undefined ? undefined : entity.modeTraits![mode]?.way;
    return mode !== undefined && way?.points.length ? { mode, way } : undefined;
  }
  /** The points an object travels through, in the mood its sheet is about. */
  const wayOf = (entity: Entity): Way | undefined => ownWay(entity)?.way ?? commonWay(entity);
  function withWay(item: Entity, { points }: Way): Entity {
    const own = ownWay(item);
    return own ? withTraits(item, own.mode, { way: { ...own.way, points: [...points] } }) : withWayPoints(item, points);
  }
  /** « Tracer le trajet » (lot TRAJETS-1): the points of what travels, one click each. */
  const wayTool = mountWayTool(stage, {
    ray: (x, y) => host.session().edit.ray(x, y),
    grid: () => Number(gridStep.value) || 0.05,
    height: (id, points) => {
      const item = draft?.entities.find(other => other.id === id), last = points.at(-1)?.[1] ?? 0;
      return item && !item.slime ? rollingStops(item, [[0, 0, 0], ...points], draft!.entities).at(-1)?.at(-1)?.[1] ?? last : last;
    },
    preview: (id, points) => {
      const item = draft?.entities.find(other => other.id === id);
      routeDrag = item && points ? { id, route: { points: [...points], ...(wayOf(item)?.closed ? { closed: true as const } : {}) } } : undefined;
      if (draft && editing()) showJumps();
    },
    commit: (id, points) => replaceEntity(id, item => {
      if (ownWay(item) || !item.route) return withWay(item, { points: [...points] });
      const { legs, ...route } = item.route;
      const kept = legs?.slice(0, points.length);
      return { ...item, route: { ...route, points: [...points], ...(kept?.length ? { legs: kept } : {}) } };
    }),
  });
  const showPicked = () => { if (draft && editing()) showJumps(); };
  modePicked.add(showPicked);
  wayTracing.start = id => {
    const item = draft?.entities.find(other => other.id === id);
    if (!item || !editing()) return;
    if (selected !== id) select(id);
    const robot = mobileRobot(item);
    const top = mainTop(item)?.y ?? item.position[1];
    wayTool.start({ id, label: item.label || id, place: item.position, plane: robot || item.slime ? item.position[1] - item.size[1] / 2 : top, ...(robot?.flies ? { level: 1, points: [[0, 1, 0]] as const } : {}) });
  };
  /** The points of the route of what is chosen, edited in the view with the gestures of every 3D point (POINTS-2). */
  const ways = mountWayOverlay(stage, {
    spot: point => host.session().edit.spot(point),
    focus: () => stage.querySelector('canvas')?.focus({ preventScroll: true }),
  });
  const wayPoints = mountWayPoints({
    ray: (x, y) => host.session().edit.ray(x, y),
    project: point => host.session().edit.project(point),
    grid: () => Number(gridStep.value) || 0.05,
    gizmo: toolGizmo,
    dots: (points, middles, chosen, grab) => ways.dots({ points, middles, chosen, grab } satisfies WayDots),
    preview: (id, points) => {
      const way = draft?.entities.find(item => item.id === id);
      routeDrag = way && points ? { id, route: { ...wayOf(way), points: points.map(point => [...point] as [number, number, number]) } } : undefined;
      if (routeDrag) stage.dataset.routeDrag = String(wayPoints.dragging);
      else delete stage.dataset.routeDrag;
      if (draft && editing()) showJumps();
    },
    commit: (id, points, change) => replaceEntity(id, item => {
      const next = withWay(item, { points: points.map(point => [...point] as [number, number, number]) });
      if (!next.route || ownWay(item) || (change.added === undefined && change.removed === undefined)) return next;
      const { legs, ...route } = next.route;
      const kept = legsAfter(legs, change);
      return { ...next, route: { ...route, ...(kept ? { legs: kept } : {}) } };
    }),
  });

  /** « Dessiner les boîtes » (docs/208): the collision boxes of the chosen object, drawn on it. */
  const boxTool = mountBoxTool(stage, {
    ray: (x, y) => host.session().edit.ray(x, y),
    project: point => host.session().edit.project(point),
    entity: id => (pose ? undefined : draft?.entities.find(item => item.id === id)),
    commit: next => replaceEntity(next.id, () => next),
    draw: (lines, balls) => {
      host.session().edit.guides(lines);
      host.session().edit.handles(balls);
    },
    changed: on => {
      // Its lines show whatever « Traits » says, and only one tool has the view.
      if (on) setTool('select');
      if (editing()) host.session().edit.linesOn(on || viewAids().lines);
      showSelection();
    },
    report: text => refuse(message, text),
  });

  const listeners = new Set<() => void>();
  let told = false;
  /** « Personnages » shows the character itself: no box round it, nothing that moves it. */
  const portrait = () => previewMask !== undefined && stage.closest('[data-characters]') !== null;
  function showSelection() {
    // Shown several times by one gesture: the panels that follow are told once, after it.
    if (!told) {
      told = true;
      queueMicrotask(() => { told = false; for (const listener of listeners) listener(); });
    }
    const current = entity();
    if (wayTool.tracing && (wayTool.tracing !== selected || !editing())) wayTool.stop();
    boxTool.sync(editing() && !extra.size ? selected : undefined);
    for (const id of [...extra]) if (!entity(id) || id === selected) extra.delete(id);
    host.session().edit.select(portrait() ? undefined : groupBox(group()));
    host.session().edit.pivot(editPivotShown() && !portrait());
    followZones();
    updateGizmo();
    label.value = current?.label ?? '';
    positions.forEach((field, i) => { field.value = current ? String(current.position[i]) : ''; });
    sizes.forEach((field, i) => { field.value = current ? String(current.size[i]) : ''; });
    color.value = current?.color ?? '#000000';
    const chosen = prop();
    fields.load(chosen);
    showPalette();
    if (editing()) highlightFace();
    for (const control of form.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) {
      // The sheets of a platform, a belt or a path refuse some directions by themselves (LIENS-11).
      if (!control.closest('[data-object-settings], [data-reading-slot], [data-room-wiring], [data-connections], .platform-group, [data-platform-path]')) control.disabled = !current;
    }
    showSections(chosen);
    if (current && !chosen) showRobotPlace(current);
    // R-01 and its start capsule always keep their proportions.
    if (robotAlone()) for (const axis of panel.querySelectorAll<HTMLButtonElement>('[data-keep-axis]')) axis.disabled = true;
    showAssembly(chosen);
    showGarnish(chosen);
    drawHistory();
    showLinks();
    showJumps();
    stage.querySelector('canvas')?.setAttribute('data-edit-selection', current?.id ?? '');
    stage.querySelector('canvas')?.setAttribute('data-edit-group', String(group().length));
  }

  /**
   * Only the sections that apply to the selection (inspector-profile.ts): a material for walls,
   * floors, ceilings and blocks, a colour for kit models and mechanisms, the marking of a decal,
   * the wiring of what has signals. Nothing selected: the room panel and the room's wiring.
   */
  /** « Place et taille » of R-01 chosen: its place can be typed, like any object's. */
  function showRobotPlace(current: Entity) {
    const transform = q<HTMLElement>('[data-transform]');
    transform.hidden = false;
    for (const control of transform.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button')) control.disabled = control.matches('[data-keep-axis]');
    transformSummary.textContent = `· ${current.size.map(metres).join(' × ')} m`;
  }
  function showSections(current: Entity | undefined) {
    const profile = current ? inspectorProfile(current) : undefined;
    const kindOfFolds = foldKind(current);
    const folded = foldedAtFirst(current, Boolean(draft?.floorPlan), draft?.entities);
    const foldState = `${kindOfFolds}|${folded.join(',')}`;
    if (panel.dataset.foldKind !== foldState) {
      applyFolds(panel, kindOfFolds, folded);
      panel.dataset.foldKind = foldState;
    }
    const appearance = q<HTMLElement>('[data-appearance]');
    q<HTMLElement>('[data-color-label]').hidden = !profile?.color;
    // Why there is no textured material: a tooltip on the section title, not a paragraph.
    const reason = current && !profile?.material && !profile?.marking ? materialRefusal(current) : undefined;
    const appearanceTitle = appearance.querySelector('summary')!;
    if (reason) appearanceTitle.title = `Pas de matériau texturé : ${reason}`;
    else if (profile?.material) appearanceTitle.title = 'Cliquez une face dans la vue : elle est choisie ici. Chaque réglage s’applique aussitôt.';
    else appearanceTitle.removeAttribute('title');
    // Lot C1 (greg's choice): an object's look (colour, model, material) is its model, edited in
    // Meshs; walls, floors, ceilings and construction volumes keep their material here. A
    // display's content (text, symbol, picture) is game content: in « Fonctionnement ».
    const construction = current ? isConstruction(current) : false;
    const interactions = q<HTMLElement>('[data-interactions]');
    const decal = q<HTMLElement>('[data-decal-fields]');
    const colorLabel = q<HTMLElement>('[data-color-label]');
    const displayHome = current && !construction && profile?.marking ? interactions : appearance;
    if (decal.parentElement !== displayHome) {
      if (displayHome === interactions) {
        interactions.querySelector('summary')!.after(decal);
        // The words first, then their colour.
        decal.querySelector('[data-decal-group="content"]')!.append(colorLabel);
      } else {
        appearance.querySelector('summary')!.after(colorLabel);
        q<HTMLElement>('[data-surface-fields]').after(decal);
      }
    }
    // The kit variant (another model of the kit for the same object) is which mesh draws it: beside
    // « Ouvrir dans Meshs » for an object, in « Apparence » otherwise.
    const modelChoice = q<HTMLElement>('[data-model-choice-label]');
    // A piece of a belt laid by points is made again by its line: another model would not stay.
    if (current && draft && lineOfPiece(draft, current)) modelChoice.hidden = true;
    const modelHome = current && !construction ? head.parentElement! : appearance;
    if (modelChoice.parentElement !== modelHome) {
      if (modelHome === appearance) colorLabel.after(modelChoice);
      else head.after(modelChoice);
    }
    // Quick settings for a published model live beside its shortcut to the full Meshs atelier.
    const modelGrain = q<HTMLElement>('[data-model-grain-box]');
    if (modelGrain.parentElement !== modelHome) {
      if (modelHome === appearance) modelChoice.after(modelGrain);
      else head.after(modelGrain);
    }
    appearance.hidden = !profile || !construction || (!profile.color && !profile.material && !profile.marking);
    const kindText = current ? entityKind(current) : '';
    kind.textContent = kindText;
    // A parametric form (lot FP-1) is edited by its parameters, in « Fonctionnement › Forme ».
    // An ambience point (AMBIANCES-1) and the end of the level (FIN-1) have no model to open: nothing is drawn of it.
    openMeshes.hidden = !current || construction || current.mechanism?.type === 'decal' || Boolean(current.form) || isAmbiencePoint(current) || isLevelEnd(current) || !host.openMeshes;
    kind.hidden = !current || !openMeshes.hidden;
    q<HTMLElement>('[data-open-meshes-kind]').textContent = kindText;
    openMeshes.title = current ? `Ouvrir le modèle de « ${current.label} » dans l’atelier Meshs : forme, couleurs, matériaux` : '';
    q<HTMLElement>('[data-transform]').hidden = !current;
    q<HTMLElement>('[data-name-field]').hidden = !current;
    q<HTMLElement>('[data-room-wiring]').hidden = Boolean(current);
    // Nothing selected: the room summary (object-panel.ts) sits above the room wiring; an object: its settings open « Fonctionnement ».
    const settings = q<HTMLElement>('[data-object-settings]');
    const home = current ? q<HTMLElement>('[data-interactions]') : q<HTMLElement>('[data-room-settings]');
    if (settings.parentElement !== home) {
      if (current) home.querySelector('summary')!.after(settings);
      else home.append(settings);
    }
    // Actions on the selection (bar over the view): greyed out while nothing is selected.
    for (const control of topBar.querySelectorAll<HTMLButtonElement>('[data-edit-copy], [data-edit-link-parent], [data-edit-unlink-parent], [data-edit-hide], [data-edit-pin], [data-edit-stick]')) control.disabled = !current;
    tools<HTMLButtonElement>('[data-edit-paste]').disabled = !clipboard;
    tools<HTMLButtonElement>('[data-edit-pin]').setAttribute('aria-pressed', String(Boolean(current) && group().every(item => pinned.has(item.id))));
    // Structure: position, size and the actions that move or remove it belong to the plan.
    const fixed = Boolean(current && isFixed(current));
    // Its card (plan-element) already leads to the plan and holds the lock: said again only without one.
    q<HTMLElement>('[data-structure-hint]').hidden = !fixed;
    // Blocked by the author: place and size are read-only too (« Bloquer le déplacement »).
    const still = Boolean(current && immovable(current));
    for (const control of panel.querySelectorAll<HTMLInputElement | HTMLButtonElement>('[data-transform] input, [data-transform] button')) control.disabled = !current || still;
    tools<HTMLButtonElement>('[data-edit-delete]').disabled = !current || (fixed && !openingOf(current));
    panel.querySelector<HTMLElement>('[data-signal-fields]')!.hidden = !current || !profile?.signals;
    // « Liens » (docs/103, bloc 3): its own fold, after what the object does.
    q<HTMLElement>('[data-links]').hidden = !current || !profile?.signals;
    transformSummary.textContent = current
      ? `· ${current.size.map(metres).join(' × ')} m${fixed ? ' · plan' : still ? ' (bloqué)' : ''}` : '';
    syncFunction();
    // The picture tiles follow their section, shown just now.
    fields.refresh();
  }

  /**
   * « Fonctionnement » only when it has something for the selection: the settings of its type
   * (object-panel.ts, filled asynchronously), its display rules or its wiring. Collisions are in
   * « Config Mesh » (mesh-panel.ts).
   */
  function syncFunction() {
    const settings = q<HTMLElement>('[data-object-settings]');
    const used = !q<HTMLElement>('[data-decal-behaviour]').hidden;
    // A first title that only repeats the kind written under the name (« Interrupteur ») is left out.
    const title = settings.querySelector<HTMLElement>('h3');
    if (title) title.hidden = prop() !== undefined && !title.title && title.textContent === kind.textContent;
    q<HTMLElement>('[data-interactions]').hidden = !prop() || (!used && !settings.childElementCount);
    // The reading view (object-panel.ts) fills its slot after the selection: shown once it is there.
    const current = prop();
    q<HTMLElement>('[data-reading-group]').hidden = !current || !inspectorProfile(current).reading || !q<HTMLElement>('[data-reading-slot]').childElementCount;
    showExtras();
  }
  /**
   * What few objects have (particles, a movement in a loop, a text to read): one line « Ajouter »
   * until the author wants it, then its own fold (docs/246).
   */
  const extras: readonly { box: string; label: string; title: string; has(room: Room, entity: Entity): boolean; start(box: HTMLDetailsElement): void }[] = [
    { box: '[data-object-particles]', label: '+ Particules', title: 'Fumée, étincelles, gouttes… qui sortent de l’objet', has: (_room, item) => particlesOf(item).length > 0,
      start: box => box.querySelector<HTMLElement>('[data-particles-add]')?.click() },
    { box: '[data-object-ambiance]', label: '+ Mouvement en boucle', title: 'Il tourne, se balance, clignote… avec le niveau', has: (room, item) => ambianceOf(room, item.id) !== undefined,
      start: box => box.querySelector<HTMLElement>('select')?.focus() },
    { box: '[data-reading-group]', label: '+ Texte à lire', title: 'Un texte ou une image que le joueur lit en gros plan avec E', has: (_room, item) => item.inspect !== undefined,
      start: box => box.querySelector<HTMLElement>('input, textarea')?.focus() },
  ];
  /** The folds asked for on the object shown, still empty. */
  let wantedExtras: { id?: string; boxes: Set<string> } = { boxes: new Set() };
  function showExtras() {
    const current = prop();
    const line = q<HTMLElement>('[data-extras]');
    if (wantedExtras.id !== current?.id) wantedExtras = { ...(current ? { id: current.id } : {}), boxes: new Set() };
    const offered = extras.flatMap(extra => {
      const box = q<HTMLDetailsElement>(extra.box);
      const away = Boolean(draft && current) && !box.hidden && !extra.has(draft!, current!) && !wantedExtras.boxes.has(extra.box);
      box.toggleAttribute('data-empty', away);
      if (!away) return [];
      const add = document.createElement('button');
      Object.assign(add, { type: 'button', textContent: extra.label, title: extra.title });
      add.dataset.addExtra = extra.box.slice(1, -1).replace('data-', '');
      add.onclick = () => {
        wantedExtras.boxes.add(extra.box);
        showExtras();
        box.open = true;
        extra.start(box);
      };
      return [add];
    });
    line.hidden = !offered.length;
    line.replaceChildren(line.firstElementChild!, ...offered);
  }
  new MutationObserver(syncFunction).observe(q<HTMLElement>('[data-object-settings]'), { childList: true });
  new MutationObserver(syncFunction).observe(q<HTMLElement>('[data-reading-slot]'), { childList: true });

  const button = (text: string, label: string, action: () => void) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.setAttribute('aria-label', label);
    element.title = label;
    element.onclick = action;
    return element;
  };
  const removeLink = (index: number) => { if (draft) commit({ ...draft, links: draft.links.filter((_, i) => i !== index) }); };
  /** A name that selects its object (the other end of a link). */
  const goTo = (id: string, label: string) => {
    const link = button(label, `Choisir « ${label} »`, () => select(id));
    link.className = 'connection-target';
    return link;
  };
  /** One link as a line: its words (with the other end by name) on the left, × on the right. */
  const linkRow = (tag: 'div' | 'li', parts: (Node | string)[], remove: HTMLButtonElement) => {
    const row = document.createElement(tag);
    row.className = 'connection-row';
    const text = document.createElement('span');
    text.append(...parts);
    row.append(text, remove);
    return row;
  };

  const why = q<HTMLDetailsElement>('[data-why]');
  const whyBody = q<HTMLElement>('[data-why-body]');
  /** The diagnostic reads a world of its own, built from the draft: the edit view's is paused and partial. */
  async function showWhy() {
    const room = draft;
    const id = selected;
    if (why.hidden || !why.open || !room || !id) {
      whyBody.replaceChildren();
      return;
    }
    const [{ whyBlock }, { World }] = await Promise.all([import('./why-dialog'), import('../runtime/world')]);
    if (draft !== room || selected !== id) return;
    try {
      whyBody.replaceChildren(whyBlock(new World(room), id, select));
    } catch (error) {
      whyBody.textContent = describeError(error);
    }
  }
  why.ontoggle = () => { void showWhy(); };

  /** A reaction named in the inspector: a click opens its card in « Orchestrer ». */
  const openReaction = (id: string, text: string) => {
    const link = button(text, `Ouvrir « ${text} » dans « Orchestrer »`, () => host.reactions?.({ open: id }));
    link.className = 'connection-target';
    link.dataset.openReaction = id;
    return link;
  };
  /**
   * The reactions that name the selection (docs/45): what each does with it, a click to open it,
   * and a new one started by it or commanding it, written in « Orchestrer ».
   */
  /**
   * « Ambiance » of the selection (docs/46 § 6.6): a preset in a loop that plays with the level,
   * always, while another object is on, or only when a reaction starts it. An ordinary clip of
   * the room (« Animer » opens it as any other); nothing else changes.
   */
  /** « Son » of the selection (LIENS-26): what it plays and when, chosen here; the rest in « Sons ». */
  const showSounds = mountObjectSounds(q('[data-object-sounds]'), {
    room: () => draft,
    commit: (next, text) => { commit(next); message.textContent = `${text} (Ctrl+Z pour revenir).`; },
    ...(host.openSounds ? { open: host.openSounds } : {}),
  });
  /** « Particules » of the selection (docs/175): what comes out of it, whatever it is. */
  const showParticles = mountObjectParticles(q('[data-object-particles]'), {
    room: () => draft,
    commit: (next, id) => commit(next, id),
    ...(host.pickPoint ? { pick: done => host.pickPoint!(done) } : {}),
    play: (id, jets) => host.session().edit.particles(id, jets),
  });
  /** A choice only a few objects have: « Air soufflé » of a grille (GRAPHISME-10), « Liquide » of a puddle (11). */
  const fewHave = ([['breeze', item => (BLOWERS as readonly string[]).includes(item.model ?? '')], ['liquid', item => item.model === 'puddle'], ['drips', item => item.model === 'puddle' && item.liquid !== 'oil']] as const satisfies readonly (readonly [string, (item: Entity) => boolean])[]).map(([key, has]) => {
    const field = q<HTMLSelectElement>(`[data-${key}]`);
    field.addEventListener('change', () => {
      const current = prop();
      if (!draft || !current) return;
      commit({ ...draft, entities: draft.entities.map(item => {
        if (item.id !== current.id) return item;
        const next: Entity = { ...item, [key]: field.value };
        if (!field.value) delete next[key];
        return next;
      }) }, current.id);
    });
    return (current: Entity | undefined) => {
      q<HTMLElement>(`[data-${key}-label]`).hidden = !current || Boolean(current.mechanism) || !has(current);
      field.value = current?.[key] ?? '';
    };
  });
  let ambianceShownFor: string | undefined;
  function showAmbiance(current: Entity | undefined) {
    const box = q<HTMLElement>('[data-object-ambiance]');
    const body = q<HTMLElement>('[data-ambiance-body]');
    const offered = draft && current && !current.structure && !current.backstage ? ambiancePresets.filter(preset => !ambianceRefusal(draft!, current, preset)) : [];
    box.hidden = !draft || !current || !offered.length;
    const summary = q<HTMLElement>('[data-ambiance-summary]');
    if (box.hidden || !draft || !current) { body.replaceChildren(); summary.textContent = ''; ambianceShownFor = undefined; return; }
    const room = draft;
    const now = ambianceOf(room, current.id);
    summary.textContent = now ? `· ${now.preset?.label ?? 'réglée dans « Animer »'}` : '';
    // Folded for an object without ambiance; open for one that has one, each time it is selected.
    if (ambianceShownFor !== current.id) box.toggleAttribute('open', Boolean(now));
    ambianceShownFor = current.id;
    const choose = document.createElement('select');
    choose.dataset.ambiancePreset = '';
    choose.setAttribute('aria-label', 'Ambiance de l’objet');
    choose.append(new Option('ne bouge pas', ''));
    for (const category of [...new Set(ambiancePresets.map(preset => preset.category))]) {
      const group = document.createElement('optgroup');
      group.label = category;
      for (const preset of ambiancePresets.filter(item => item.category === category)) {
        const refusal = ambianceRefusal(room, current, preset);
        const option = new Option(`${preset.label}${refusal ? ` — ${refusal}` : ''}`, preset.id);
        option.disabled = refusal !== undefined;
        group.append(option);
      }
      choose.append(group);
    }
    choose.value = now?.preset?.id ?? '';
    if (now && !now.preset) { choose.prepend(new Option('(réglée dans « Animer »)', 'custom')); choose.value = 'custom'; }
    const sources = room.entities.filter(item => item.id !== current.id && item.mechanism && ports[item.mechanism.type].output === 'boolean' && !item.backstage);
    const apply = (preset: string, mode: AmbianceMode, source?: string) => {
      const chosen = ambiancePresets.find(item => item.id === preset);
      if (preset === 'custom') return;
      commit(setAmbiance(room, current.id, chosen, mode, source));
      message.textContent = chosen ? `Ambiance « ${chosen.label} » : ${mode === 'always' ? 'joue avec le niveau' : mode === 'while' ? 'joue tant que l’objet choisi est allumé' : 'jouée par une réaction (« Jouer »)'} (Ctrl+Z pour revenir).` : 'Ambiance retirée (Ctrl+Z pour revenir).';
    };
    choose.onchange = () => apply(choose.value, now?.mode ?? 'always', now?.source);
    const labelled = (text: string, control: HTMLElement) => { const label = document.createElement('label'); label.append(text, control); return label; };
    const rows: HTMLElement[] = [labelled('Cet objet ', choose)];
    if (now?.preset) {
      const mode = document.createElement('select');
      mode.dataset.ambianceMode = '';
      mode.setAttribute('aria-label', 'Quand l’ambiance joue');
      mode.append(new Option('toujours', 'always'), ...(sources.length ? [new Option('tant que…', 'while')] : []), new Option('jamais au départ (une réaction la lance)', 'never'));
      mode.value = now.mode;
      mode.onchange = () => apply(now.preset!.id, mode.value as AmbianceMode, mode.value === 'while' ? (now.source ?? sources[0]?.id) : undefined);
      rows.push(labelled('Seulement ', mode));
      if (now.mode === 'while') {
        const source = document.createElement('select');
        source.dataset.ambianceSource = '';
        source.setAttribute('aria-label', 'Objet qui l’autorise');
        for (const item of sources) source.append(new Option(`« ${item.label} » est allumé`, item.id));
        source.value = now.source ?? '';
        source.onchange = () => apply(now.preset!.id, 'while', source.value);
        rows.push(labelled('tant que ', source));
      }
      const [cost, why] = ambianceCost(now.preset);
      const note = document.createElement('p');
      note.className = 'object-ambiance-cost';
      note.title = why;
      note.textContent = `Coût : ${cost.toLowerCase()} — ${why}`;
      rows.push(note);
    }
    body.replaceChildren(...rows);
  }
  function showReactions(picked: Entity | undefined) {
    // A piece of a belt line shows what commands the whole line (TAPIS-4).
    const current = draft && picked ? leadOfBelt(draft, picked) ?? picked : picked;
    const box = q<HTMLElement>('[data-object-reactions]');
    const usable = draft && current && host.reactions && [...reactionObjects(draft), ...laserTargets(draft)].some(item => item.id === current.id);
    box.hidden = !usable;
    if (!usable || !draft || !current) { box.replaceChildren(); return; }
    const title = document.createElement('p');
    title.className = 'object-reactions-title';
    const named = reactionsOf(draft, current.id);
    title.textContent = named.length ? `Réactions (${named.length})` : 'Réactions';
    const items = named.map(({ reaction, roles }) => {
      const row = document.createElement('div');
      row.className = 'connection-row';
      const text = document.createElement('span');
      text.append(openReaction(reaction.id, reaction.label), ` — ${[...roles].map(role => roleWords[role]).join(', ')}${reaction.enabled === false ? ' (désactivée)' : ''}`);
      row.append(text);
      return row;
    });
    const tools = document.createElement('div');
    tools.className = 'object-reactions-new';
    const starts = !current.mechanism || startsReactions(current) ? objectTriggers(current, draft)[0] : undefined;
    if (starts) tools.append(button(`+ Quand il ${starts.label}…`, `Nouvelle réaction déclenchée quand « ${current.label} » ${starts.label}`, () => host.reactions?.({ create: 'when' })));
    if (objectActions(draft, current).length) tools.append(button('+ Le commander…', `Nouvelle réaction qui commande « ${current.label} »`, () => host.reactions?.({ create: 'do' })));
    for (const item of tools.children) (item as HTMLElement).dataset.newReaction = '';
    if (!named.length && !tools.childElementCount) { box.replaceChildren(); box.hidden = true; return; }
    box.replaceChildren(title, ...items, tools);
  }

  /** The step at which a lever, a selector or a code commands (LIENS-28), by control; its last one at first. */
  const commandSteps = new Map<string, number>();
  const commandStep = (item: Entity | undefined) => item ? commandSteps.get(item.id) ?? stepsOf(item)?.length ?? 1 : 1;
  /** « Quand il est au cran… »: the step chosen applies to what is linked or created just below. */
  function stepChoice(current: Entity) {
    const steps = stepsOf(current);
    const label = document.createElement('label');
    let field: HTMLInputElement | HTMLSelectElement;
    if (steps) {
      field = document.createElement('select');
      field.append(...steps.map((name, index) => new Option(name, String(index + 1))));
    } else field = Object.assign(document.createElement('input'), { type: 'number', step: 'any' });
    field.dataset.commandStep = '';
    field.value = String(commandStep(current));
    field.onchange = () => { if (field.value !== '' && Number.isFinite(Number(field.value))) commandSteps.set(current.id, Number(field.value)); };
    label.append(steps ? 'Commande quand il est sur' : 'Commande quand il vaut', field);
    return label;
  }

  /** The control whose next placed object is linked to it (« Créer et relier », LIENS-4). */
  let linkNext: string | undefined;
  /** What a control may command, made and linked in one step: no need to place both, then link. */
  function createTargets(current: Entity) {
    const row = document.createElement('div');
    row.className = 'connection-create';
    row.dataset.connectionCreate = '';
    const title = document.createElement('span');
    title.textContent = 'ou créer';
    const make = (label: string, hint: string, key: string, go: () => void) => {
      const node = document.createElement('button');
      Object.assign(node, { type: 'button', textContent: label, title: hint });
      node.dataset.createTarget = key;
      node.onclick = () => { linkNext = current.id; go(); };
      return node;
    };
    const place = (value: string) => () => {
      host.addItem!(value);
      if (linkNext === current.id) { linkNext = undefined; message.textContent = 'Rien n’a été posé : montrez du sol au centre de la vue, puis recommencez.'; }
    };
    /** Beside the control it answers, in its room; no place there: at the centre of the view. */
    const beside = (piece: 'lamp' | 'exit', put: typeof placeBeside) => {
      const placed = draft && put(draft, createPiece(draft, piece), current, Number(gridStep.value) || 0.01);
      if (!draft || !placed) return place(piece)();
      const [named] = withFreshLabels(draft, [placed]);
      commit({ ...draft, entities: [...draft.entities, named!] }, named!.id);
    };
    row.append(title,
      ...(host.openTool ? [make('+ Porte…', `Choisir une porte et la poser sur un mur : « ${current.label} » l’ouvrira`, 'door', () => {
        host.openTool!('doors');
        message.textContent = `Cliquez sur un mur : la porte posée sera ouverte par « ${current.label} ».`;
      })] : []),
      make('+ Voyant', `Un voyant posé à côté, allumé par « ${current.label} »`, 'lamp', () => beside('lamp', placeBeside)),
      make('+ Fin du niveau', `Un point invisible en jeu, déverrouillé par « ${current.label} » : R-01 qui passe dessus finit le niveau`, 'exit', () => beside('exit', placeOnFloorNear)));
    return row;
  }

  /**
   * LIENS-39: the same from the other side. An exit or a door waits for a control the author has not
   * placed yet: it is made on the nearest wall or on the floor, already linked.
   */
  function createSources(current: Entity) {
    const row = document.createElement('div');
    row.className = 'connection-create';
    row.dataset.connectionCreateSource = '';
    const title = document.createElement('span');
    title.textContent = 'ou créer';
    const make = (label: string, hint: string, piece: 'switch' | 'plate', mount: 'wall' | 'floor') => {
      const node = document.createElement('button');
      Object.assign(node, { type: 'button', textContent: label, title: hint });
      node.dataset.createSource = piece;
      node.onclick = () => {
        if (!draft) return;
        const placed = placeSource(draft, createPiece(draft, piece), current, mount, Number(gridStep.value) || 0.01);
        if (!placed) {
          message.textContent = `Pas de place libre près de « ${current.label} » : posez la commande depuis Outils, puis reliez-la ici.`;
          return;
        }
        const [control] = withFreshLabels(draft, [placed]);
        if (commit({ ...draft, entities: [...draft.entities, control!], links: [...draft.links, { from: control!.id, to: current.id, input: 'in' }] }, current.id)) {
          message.textContent = `« ${control!.label} » posé ${mount === 'wall' ? 'au mur' : 'au sol'} : il commande « ${current.label} » (Ctrl+Z retire les deux).`;
        }
      };
      return node;
    };
    row.append(title,
      make('+ Interrupteur', `Un interrupteur posé sur le mur le plus proche : il commande « ${current.label} » et reste allumé`, 'switch', 'wall'),
      make('+ Plaque au sol', `Une plaque posée au sol : elle commande « ${current.label} » tant que R-01 ou une caisse est dessus`, 'plate', 'floor'));
    return row;
  }

  /**
   * Wiring of the selection only (docs/34 § 5.5): each input with its source, the output with its
   * destinations, by name; a list to link what is still free. Same rules as before: typed
   * ports, one link per input, validated by the room schema. Nothing selected: every link of the
   * room, folded in « Câblage de la salle ».
   */
  /** Inputs an author rarely wires (way, speed, pause…): folded under « Autres entrées ». */
  const spareInputs: ReadonlySet<string> = new Set(['reverse', 'speed', 'pause', 'enable', 'progress']);
  let spareOpen = false;
  /** The commanded object whose « Commander un autre objet » is open. */
  let outputOpen: string | undefined;
  const linkInView = q<HTMLButtonElement>('[data-tool-link]');
  const linksHome = linkInView.parentElement!;
  /** The success of a puzzle, kept as a state of the logic that reactions read (lot E-8). */
  function successNote(current: Entity) {
    const label = document.createElement('label');
    const note = Object.assign(document.createElement('input'), { type: 'checkbox', checked: Boolean(draft && notesSuccess(draft, current.id)) });
    note.dataset.puzzleSuccess = '';
    note.onchange = () => {
      if (draft && commit(withSuccessNote(draft, current.id, note.checked), current.id)) {
        message.textContent = note.checked ? `État « Réussi : ${current.label} » ajouté à la Logique (Ctrl+Z pour revenir).` : 'État de réussite retiré.';
      }
    };
    label.append(note, 'Retenir qu’elle est réussie');
    label.title = 'Ajoute à la logique du niveau un état « Réussi », que les réactions peuvent lire';
    return label;
  }
  function showLinks() {
    const current = prop();
    const wiring = draft && current ? entityConnections(draft, current.id) : undefined;
    // The plan wires a door to its second leaf, and rewrites it: not a link of the author's.
    const ownLeaf = current?.id.startsWith('plan-door-') ? current.id.replace('plan-door-', 'plan-leaf-') : undefined;
    const targets = (wiring?.output?.targets ?? []).filter(target => target.id !== ownLeaf);
    const rows: HTMLElement[] = [];
    const spare: HTMLElement[] = [];
    /** Objects it commands, however they listen. */
    let driven = 0;
    // TAPIS-4: a piece of a belt line takes its orders from the first one; its own inputs would only repeat them.
    const lead = draft && current ? leadOfBelt(draft, current) : undefined;
    if (lead) {
      const row = document.createElement('div');
      row.className = 'connection-row';
      row.dataset.connectionLead = lead.id;
      const text = document.createElement('span');
      text.append('Commandé avec toute la ligne par ', goTo(lead.id, lead.label));
      row.append(text);
      rows.push(row);
    }
    for (const input of lead ? [] : wiring?.inputs ?? []) {
      // The main input reads as what the object does (« S’allume quand… », docs/246); the others by their name.
      const source = input.source && draft ? entity(input.source.id) : undefined;
      const words = input.name === 'in' ? commandWords(current!, source) : { before: `« ${inputName(input.name)} » suit`, after: '', none: undefined };
      let row: HTMLElement;
      // An input held by reactions has them as its only master: no wire is offered (docs/45, ADR 0078).
      const masters = draft && current && !input.source ? reactionsCommanding(draft, current.id, input.name) : [];
      // They are named under « Réactions », once.
      if (masters.length && host.reactions) continue;
      if (masters.length) {
        row = document.createElement('div');
        row.className = 'connection-row';
        const text = document.createElement('span');
        text.append('Commandé par ', ...masters.flatMap((reaction, index) => [...(index ? [', '] : []), openReaction(reaction.id, `réaction « ${reaction.label} »`)]));
        row.append(text);
      } else if (input.source) {
        row = linkRow('div', [`${words.before} `, goTo(input.source.id, input.source.label), words.after],
          button('×', `Déconnecter ${input.source.label} → ${current!.label}`, () => removeLink(input.source!.index)));
      } else {
        row = document.createElement('div');
        row.className = 'connection-row';
        const choose = document.createElement('select');
        // A yes/no input may also follow a number « at step… »: a comparator is added between them (docs/35).
        const numbers = input.type === 'boolean' && draft
          ? draft.entities.filter(item => item.id !== current!.id && item.mechanism && ports[item.mechanism.type].output === 'number') : [];
        choose.add(new Option(input.candidates.length || numbers.length ? 'choisir une commande…' : 'aucune commande possible dans ce niveau', ''));
        choose.dataset.connectionSource = input.name;
        for (const candidate of input.candidates) choose.add(new Option(candidate.label, candidate.id));
        if (numbers.length) {
          const group = document.createElement('optgroup');
          group.label = 'Quand un levier, une manivelle ou un nombre est au cran…';
          for (const item of numbers) group.append(new Option(`${item.label} ${item.mechanism?.type === 'keypad' || item.mechanism?.type === 'sum' ? 'vaut…' : 'au cran…'}`, `step:${item.id}`));
          choose.append(group);
        }
        choose.disabled = !input.candidates.length && !numbers.length;
        choose.onchange = () => {
          if (!draft || !current || !choose.value) return;
          if (choose.value.startsWith('step:')) {
            const source = entity(choose.value.slice(5))!;
            const comparator = { ...createPiece(draft, 'compare', current.position[0] + 0.25, current.position[2]), label: `${source.label} au cran 1` };
            if (commit({ ...draft, entities: [...draft.entities, comparator], links: [...draft.links,
              { from: source.id, to: comparator.id, input: 'in' }, { from: comparator.id, to: current.id, input: input.name }] }, comparator.id)) {
              message.textContent = `Comparateur ajouté : choisissez le cran de « ${source.label} » qui active « ${current.label} ».`;
            }
            return;
          }
          commit({ ...draft, links: [...draft.links, { from: choose.value, to: current.id, input: input.name }] });
        };
        const label = document.createElement('label');
        label.append(words.before, choose);
        label.title = `Signal attendu : ${signalName(input.type)}`;
        row.append(label);
        if (words.none) {
          const none = document.createElement('p');
          none.className = 'hint';
          none.textContent = words.none;
          row.append(none);
        }
      }
      row.dataset.connectionInput = input.name;
      (!masters.length && !input.source && spareInputs.has(input.name) ? spare : rows).push(row);
      const link = input.source && draft?.links[input.source.index];
      if (input.name === 'in' && input.type === 'boolean' && !masters.length && !current!.backstage && (!link || isApproachLink(link))) rows.push(createSources(current!));
    }
    // What is rarely wired waits in one line, until something drives it.
    if (spare.length) {
      const more = document.createElement('details');
      more.className = 'spare-inputs';
      more.dataset.spareInputs = '';
      more.open = spareOpen;
      more.ontoggle = () => { spareOpen = more.open; };
      const title = document.createElement('summary');
      title.textContent = `Autres entrées (${spare.length})`;
      more.append(title, ...spare);
      rows.push(more);
    }
    // Its button waits here when nothing goes out.
    linkInView.hidden = true;
    linksHome.append(linkInView);
    if (wiring?.output && draft && current) {
      const room = draft;
      const { output } = wiring;
      const number = output.type === 'number';
      const out: HTMLElement[] = [];
      // What goes by the signal of its trap or its trip, or through a gate « ET » of the machines (docs/73, TABLES-2).
      const unwired = number ? [] : rewardsOf(room, current.id).map(id => entity(id)!).filter(item => item.id !== ownLeaf && !targets.some(target => target.id === item.id));
      const gates = new Set(unwired.flatMap(item => room.links.filter(link => link.to === item.id).map(link => link.from)));
      const shown = targets.filter(target => !gates.has(target.id));
      for (const target of shown) {
        const item = entity(target.id)!;
        const verb = target.input === 'in' ? targetVerb(item) : 'Commande';
        const row = linkRow('div', [`${verb} `, goTo(target.id, target.label), ...(target.input === 'in' ? [] : [` (${inputName(target.input)})`])],
          button('×', `Déconnecter ${current.label} → ${target.label}`, () => removeLink(target.index)));
        row.dataset.connectionTarget = target.id;
        out.push(row);
      }
      for (const item of unwired) {
        const row = linkRow('div', [`${targetVerb(item)} `, goTo(item.id, item.label)],
          button('×', `Déconnecter ${current.label} → ${item.label}`, () => { if (draft) commit(withoutReward(draft, current.id, item.id), current.id); }));
        row.dataset.connectionTarget = item.id;
        out.push(row);
      }
      driven = out.length;
      // LIENS-28: a number commands a yes/no at one of its steps, and what is commanded already takes a second command.
      const direct = output.candidates.filter(item => !entity(item.value.split('/')[0]!)?.backstage);
      const free = number ? freeTargets(room, current.id) : [];
      const shared = sharedTargets(room, current.id);
      // Platforms follow a signal without a wire: offered beside the rest (« Récompense », before docs/246).
      const signalled = number ? [] : rewardTargets(room, current.id).filter(target => !wiredTarget(entity(target.id)!) && !unwired.some(item => item.id === target.id));
      const none = !direct.length && !free.length && !shared.length && !signalled.length;
      const choose = document.createElement('select');
      choose.add(new Option(none ? 'Rien à commander dans ce niveau' : 'Commander…', ''));
      choose.setAttribute('aria-label', `Commander un objet avec « ${current.label} »`);
      const offers = [...[...free, ...direct].map(({ value }) => {
        const [id, port] = value.split('/');
        const item = entity(id!)!;
        return { value, group: port === 'in' ? targetGroup(item) : 'Autres' as const, label: port === 'in' ? item.label : `${item.label} (${inputName(port!)})` };
      }), ...signalled.map(({ id }) => { const item = entity(id)!; return { value: `${id}/@signal`, group: targetGroup(item), label: item.label }; })];
      for (const name of TARGET_GROUPS) {
        const inside = offers.filter(offer => offer.group === name);
        if (!inside.length) continue;
        const group = document.createElement('optgroup');
        group.label = name;
        group.append(...inside.map(offer => new Option(offer.label, offer.value)));
        choose.append(group);
      }
      if (shared.length) {
        const group = document.createElement('optgroup');
        group.label = 'Déjà commandé : ajouter une condition';
        for (const { entity: id, input, by } of shared) {
          const label = `${entity(id)!.label}${input === 'in' ? '' : ` (${inputName(input)})`}`;
          group.append(new Option(`${label} : avec « ${by} », les deux`, `${id}/${input}/and`), new Option(`${label} : avec « ${by} », l’un ou l’autre`, `${id}/${input}/or`));
        }
        choose.append(group);
      }
      choose.disabled = none;
      choose.dataset.connectionAdd = '';
      choose.onchange = () => {
        const [to, port, join] = choose.value.split('/');
        if (!draft || !to || !port) return;
        if (port === '@signal') return void commit(withReward(draft, current.id, to), current.id);
        if (!join && !free.some(item => item.value === choose.value)) return void commit({ ...draft, links: [...draft.links, { from: current.id, to, input: port }] });
        const made = commandFrom(draft, current.id, to, port, { value: commandStep(current), ...(join ? { join: join as 'and' | 'or' } : {}) });
        if ('refusal' in made) {
          refuse(message, made.refusal);
          choose.value = '';
        } else if (commit(made.room, current.id)) message.textContent = `${made.text} (Ctrl+Z pour revenir).`;
      };
      const add = document.createElement('div');
      add.className = 'connection-add';
      linkInView.hidden = false;
      add.append(choose, linkInView);
      if (number) out.push(stepChoice(current));
      out.push(add);
      if (host.addItem) out.push(createTargets(current));
      if (rewardable(current)) out.push(successNote(current));
      // An object that is commanded first (a door, a belt, a loudspeaker) seldom commands another: one line until it does.
      if (wiring.inputs.length && !driven && !logicMechanisms.includes(current.mechanism!.type)) {
        const more = document.createElement('details');
        more.className = 'spare-inputs';
        more.dataset.spareOutput = '';
        more.open = outputOpen === current.id;
        more.ontoggle = () => { if (more.isConnected) outputOpen = more.open ? current.id : undefined; };
        const title = document.createElement('summary');
        title.textContent = 'Commander un autre objet';
        more.append(title, ...out);
        rows.push(more);
      } else rows.push(...out);
    }
    connections.replaceChildren(...rows);
    showReactions(current);
    // How many links it has, readable while the fold is closed.
    const count = (wiring ? wiring.inputs.filter(input => input.source).length + driven : 0)
      + q('[data-object-reactions]').querySelectorAll(':scope > .connection-row').length;
    q<HTMLElement>('[data-links-summary]').textContent = count ? `· ${count}` : '';
    showParticles(current);
    for (const show of fewHave) show(current);
    showSounds(current);
    showAmbiance(current);
    showExtras();
    // « Pourquoi ? » of the selection, at the level's start: computed only while it is open.
    why.hidden = !wiring?.inputs.some(input => input.source);
    void showWhy();
    // Nothing selected: every link of the room, by name, each one removable.
    const name = (id: string) => draft?.entities.find(item => item.id === id)?.label ?? id;
    roomLinks.replaceChildren(...(draft?.links ?? []).map((link, index) => {
      return linkRow('li', [goTo(link.from, name(link.from)), ' → ', goTo(link.to, link.input === 'in' ? name(link.to) : `${name(link.to)} (${inputName(link.input)})`)], button('×', `Déconnecter ${name(link.from)} → ${name(link.to)}`, () => removeLink(index)));
    }));
    if (!roomLinks.childElementCount) {
      const none = document.createElement('li');
      none.className = 'hint';
      none.textContent = 'Aucune liaison : choisissez un objet pour relier son signal.';
      roomLinks.append(none);
    }
    q<HTMLElement>('[data-room-wiring]').querySelector('summary')!.textContent = `Liens du niveau (${draft?.links.length ?? 0})`;
    // Wires in the view, from source to destination (hidden objects hide their wires; a wire goes on
    // through the blocks set backstage, so that a lever still shows what it commands).
    if (draft) {
      const at = new Map(draft.entities.map(item => [item.id, item.position]));
      host.session().edit.links(shownWires(draft, id => off(id) || (stage.closest('[data-characters]') !== null && previewMask?.has(id) === true)).flatMap(([from, to]) => {
        const [a, b] = [at.get(from), at.get(to)];
        return a && b ? [[a, b] as const] : [];
      }));
    }
  }

  function select(id: string | undefined, keepGroup = false) {
    if (!keepGroup) extra.clear();
    const changed = id !== selected;
    // Another object chosen before anything was placed: the author moved on.
    if (id && id !== linkNext) linkNext = undefined;
    selected = id;
    if (changed) fields.selectFace('');
    if (id) lines.select(undefined);
    showSelection();
    if (changed && editing()) highlightFace();
  }

  /** Where R-01 starts from a capsule: that capsule's place and turn ('' without one). */
  const startKey = (room: Room) => {
    const capsule = room.entities.find(item => item.mechanism?.type === 'capsule' && item.mechanism.start);
    return capsule ? JSON.stringify([capsule.id, capsule.position, capsule.size, capsule.yaw ?? 0]) : '';
  };
  /** What R-01 is drawn from in the edit view, besides its place. */
  const robotKey = ({ battery, settings, robotScale }: Room) => JSON.stringify([robotScale, battery, settings?.robotModes, settings?.trainee, settings?.freedArms, settings?.deckBalance, settings?.capabilities, settings?.capabilityStates]);
  /** Lamps and capsules with a light: the editor moves their lights in place (lot BUGS-1). */
  const lit = (item: Entity) => item.mechanism?.type === 'light' || (item.mechanism?.type === 'capsule' && Boolean(item.mechanism.light));
  /** The rooms with a mist (docs/257): it follows them in place. */
  const misty = (room: Room) => room.floorPlan?.rooms.filter(item => item.mist);
  /** Those lights as the view builds them, their place and size apart: a moved lamp keeps its look. */
  const lightLooks = (room: Room) => room.entities.filter(lit).map(item => JSON.stringify({ ...item, position: undefined, size: undefined })).join();
  /**
   * The level settings the edit view is built from. Left out: the engine's, applied live (shadow
   * filter, lamp shadow), and those nothing shows while editing (docs/154): sounds, voices, loading
   * messages, falls, waiting reactions, Ghost and Browser Protocol, resource budgets; and R-01's settings, applied
   * live too (`edit.robot`). « Tester » builds the room from the
   * document, with all of them.
   */
  const builtSettings = (room: Room) => JSON.stringify({
    ...room.settings, engine: undefined, resources: undefined, loading: undefined, browserProtocol: undefined, ghostProtocol: undefined,
    fall: undefined, fallHold: undefined, deckBalance: undefined, actionSounds: undefined, materialSounds: undefined, audio: undefined, soundLibrary: undefined,
    soundFiles: undefined, voices: undefined, lexicon: undefined,
    robotModes: undefined, robotDrive: undefined, trainee: undefined, freedArms: undefined, capabilities: undefined, capabilityStates: undefined, idleReactions: undefined,
  });
  /**
   * Level settings are built once per view: those changes need a new edit view. A
   * lamp or the start that moved does not (lot BUGS-1, greg 2026-12-16), nor a lamp added, removed
   * or set otherwise (lot LAMPES-1): the view changes them in place, the camera stays put.
   */
  function needsRebuild(before: Room, after: Room) {
    return builtSettings(before) !== builtSettings(after);
  }

  /** A new edit view for `next`, the camera kept where it looked. */
  function rebuildView(next: Room) {
    const kept = host.session().edit.focused;
    host.rebuild(next, true);
    host.session().edit.focus(kept ?? roomCentre(next));
    applyVisibility();
    lines.roomChanged();
  }

  function show(next: Room, previous: Room) {
    if (needsRebuild(previous, next)) return rebuildView(next);
    const edit = host.session().edit;
    // R-01 moved (its start, or its start capsule moved, turned or resized): it goes there in this view.
    if (JSON.stringify([previous.spawn, previous.spawnHeading]) !== JSON.stringify([next.spawn, next.spawnHeading]) || startKey(previous) !== startKey(next)) {
      const capsule = next.entities.find(item => item.mechanism?.type === 'capsule' && item.mechanism.start);
      if (!edit.start(next.spawn, capsule, next.spawnHeading)) return rebuildView(next);
    }
    // Its battery, modes, capabilities or straitjacket set in the inspector (greg 2026-12-22): it takes
    // its new pose at once, without a new view nor an animation; they are tried in play.
    if (robotKey(previous) !== robotKey(next)) edit.robot(next);
    // Lamps added, removed or set otherwise (lot LAMPES-1, greg 2026-12-18): their lights change in
    // this view, the Lab is not held by a new one. Only moved (BUGS-1): they follow in place.
    if (lightLooks(previous) !== lightLooks(next)) {
      if (!edit.editLights(next)) return rebuildView(next);
    } else {
      const lamps = new Map(previous.entities.filter(lit).map(item => [item.id, JSON.stringify(item)]));
      const moved = next.entities.filter(item => lit(item) && lamps.get(item.id) !== JSON.stringify(item));
      if (moved.length && !edit.moveLights(moved)) return rebuildView(next);
    }
    // Room light is applied live: sliders preview without rebuilding the view.
    if (JSON.stringify([previous.lighting, misty(previous)]) !== JSON.stringify([next.lighting, misty(next)])) edit.lighting(next.lighting, next.floorPlan);
    if (JSON.stringify(previous.settings?.engine) !== JSON.stringify(next.settings?.engine)) edit.engine(next.settings?.engine);
    // A volume, a reach or a sound chosen in « Sons » changes nothing of the picture: nothing is built again for it.
    const before = new Map(previous.entities.map(item => [item.id, pictureKey(item)]));
    const after = new Set(next.entities.map(item => item.id));
    for (const id of before.keys()) if (!after.has(id)) edit.remove(id);
    for (const item of next.entities) if (before.get(item.id) !== pictureKey(item)) edit.upsert(item);
    if (JSON.stringify(previous.routes ?? []) !== JSON.stringify(next.routes ?? [])) edit.routes(next.routes ?? []);
    lines.roomChanged();
  }

  /** Validates a candidate document; on success it becomes the draft (undoable). */
  /**
   * `plan`: a change made by the floor plan (« Plan d’étage… »), the only one allowed to move,
   * resize or remove walls, floors, ceilings and lintels (entities with `structure`).
   */
  function commit(candidate: unknown, keepSelection = selected, plan = false) {
    if (!draft) return false;
    if (candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities)) candidate = withRobotObject(candidate as Room);
    // Lot AC-2 (docs/93): a door of the plan moved here slides along its wall; the plan rebuilds it
    // (its room is checked below, with the whole change).
    if (!plan && !pose && candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities) && draft.floorPlan) {
      try {
        const doors = planWithMovedDoors(draft, candidate as Room);
        if (doors) {
          candidate = rebuiltByPlan(candidate as Room, doors);
          plan = true;
        }
        // PIECES-22: a lamp of the plan moved, set or removed here is so in the plan, for good. A
        // generated lamp takes the id of a placed one, wherever the level names it.
        const lamps = planWithEditedLamps({ entities: draft.entities, floorPlan: doors ?? draft.floorPlan }, candidate as Room);
        if (lamps) {
          const text = lamps.renamed.size ? JSON.stringify(candidate).replace(/"plan-light-[^"\\]+"/g, id => { const to = lamps.renamed.get(id.slice(1, -1)); return to ? `"${to}"` : id; }) : undefined;
          candidate = rebuiltByPlan(text ? JSON.parse(text) as Room : candidate as Room, lamps.plan);
          if (keepSelection) keepSelection = lamps.renamed.get(keepSelection) ?? keepSelection;
          for (const id of [...extra]) {
            const to = lamps.renamed.get(id);
            if (to) { extra.delete(id); extra.add(to); }
          }
          plan = true;
        }
      } catch (error) {
        refuse(message, describeError(error));
        showSelection();
        return false;
      }
    }
    // Linked objects follow their parent (moves and quarter turns); deleted parents free them.
    try {
      if (candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities)) {
        candidate = carryChildren(draft, candidate as Room, plan ? isNumberedWall : undefined);
        // One that leaves its room lets go of that room's floor or wall (docs/219).
        if (!plan && !pose) candidate = heldWhereTheyStand(draft, candidate as Room);
      }
    } catch (error) {
      refuse(message, describeError(error));
      return false;
    }
    // Recording a pose (mode « Animer »): a moved, turned or resized object keeps its place in
    // the room; the change becomes a pose of the animation instead.
    if (pose && !plan && candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities)) {
      const recorded = pose.record(candidate as Room, draft);
      if (recorded === 'held') {
        showSelection();
        return true;
      }
      candidate = recorded;
    }
    // Physical properties that mean nothing after the change (a block made static, a solid made
    // visual, another mechanism) leave with it instead of refusing the edit (ADR 0132).
    if (candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities)) {
      const entities = (candidate as Room).entities;
      if (entities.some(entity => entity?.physics && fitPhysics(entity) !== entity)) candidate = { ...candidate, entities: entities.map(entity => (entity?.physics ? fitPhysics(entity) : entity)) };
    }
    // LIENS-4: the object asked for from a control is linked to it, in this same step of undo.
    const linked = linkNext && candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities) ? linkedToNew(draft, candidate as Room, linkNext, commandStep(entity(linkNext))) : undefined;
    const source = linkNext;
    if (linked) candidate = linked.room;
    // LIENS-14: an exit it starts to command waits for that command, locked.
    let exitsLocked = false;
    // LIENS-7: a door the author now commands stops opening at the approach.
    if (candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).links)) {
      const released = releaseApproach(candidate as Room).room;
      candidate = lockCommandedExits(draft, released);
      exitsLocked = candidate !== released;
    }
    const parsed = roomSchema.safeParse(candidate);
    if (!parsed.success) {
      refuse(message, describeError(parsed.error));
      if (plan) showSelection();
      return false;
    }
    // Floor lines that avoid furniture go round a moved, added or resized object (docs/54 § 6.4),
    // in this same step of undo.
    // A piece of a belt traced by points takes its points along (POINTS-2).
    // Tubes laid on a moved object go with it (docs/55 § 8.1), in the same step too.
    // Solid pipes (docs/55 § 8.3) get the boxes of their points, whatever moved them.
    // A first capsule brings R-01 a battery to recharge (ADR 0148).
    // The gate of an opening in a wall stays in it, and goes with it (question 3192).
    const rerouted = withLightShapes(withWallGates(withSolidBodies(followTubes(draft, reroute(draft, followLinePieces(draft, withCapsuleBattery(draft, parsed.data))))), draft), draft);
    // A path that would no longer fit the schema (over 64 points): the lines keep theirs.
    // An author's note goes along with the object it is on (docs/234).
    const accepted = notesAfter(draft, rerouted === parsed.data ? rerouted : roomSchema.safeParse(rerouted).data ?? parsed.data);
    const fixed = plan ? undefined : structureChange(draft, accepted, unlocked);
    if (fixed) {
      refuse(message, fixed);
      showSelection();
      return false;
    }
    past.push(draft);
    if (past.length > 50) past.shift();
    future.length = 0;
    const previous = draft;
    draft = accepted;
    showNow(draft, previous);
    const taken = takenDoors(previous, draft);
    const locked = exitsLocked ? lockedExitsText(previous, draft) : undefined;
    message.textContent = taken.length ? `${taken.map(door => `« ${door.label} »`).join(', ')} ne s’ouvre plus à l’approche de R-01 : elle attend maintenant ce qui la commande.`
      : locked ?? PLAIN_CHANGE;
    if (linked) {
      linkNext = undefined;
      message.textContent = `« ${draft.entities.find(item => item.id === source)?.label} » commande maintenant « ${linked.target.label} » (Ctrl+Z retire l’objet et son lien).`;
    } else if (source && draft.entities.some(item => !previous.entities.some(other => other.id === item.id))) {
      message.textContent = 'Posé, mais pas relié : rien ne s’y commande. Une porte s’ouvre seulement s’il y a une pièce derrière elle.';
    }
    select(keptChoice(keepSelection));
    return true;
  }

  /** The choice still there after a change; R-01 stays chosen when it goes into a capsule or out of it. */
  function keptChoice(id: string | undefined) {
    if (id === undefined || entity(id)) return id === ROBOT_OBJECT && draft ? robotObjectId(draft) : id;
    return id === ROBOT_OBJECT && draft ? robotObjectId(draft) : undefined;
  }

  function replaceEntity(id: string, change: (item: Entity) => Entity) {
    if (!draft) return;
    commit({ ...draft, entities: draft.entities.map(item => item.id === id ? change(item) : item) });
  }

  /**
   * LIENS-22 (docs/140): with « Masquer les plafonds » on, the ceiling of a new room is hidden too:
   * its floor can be furnished at once. New backstage blocks are hidden as when the level opens (LIENS-28).
   */
  function showNow(now: Room, before: Room) {
    const known = new Set(before.entities.map(item => item.id));
    const added = [...viewAids().ceilings ? ceilingsOf(now.entities) : [], ...now.entities.filter(item => item.backstage).map(item => item.id)].filter(id => !known.has(id));
    for (const id of added) hidden.add(id);
    // A storey more, from any tool or the plan: in sight at once (ETAGES-VUS-1).
    const [storeys, had] = [levelStoreys(now), levelStoreys(before)];
    const more = storeys.length > had.length;
    if (more) workHeight = storeys.at(-1)!.elevation;
    show(now, before);
    // The view first knows the ceiling, then hides it (a view built again has hidden it already).
    if (added.length || more) applyVisibility();
  }
  function travel(previous: Room[], next: Room[]) {
    const target = previous.pop();
    if (!target || !draft) return;
    next.push(draft);
    const before = draft;
    const robot = selected !== undefined && selected === robotObjectId(before);
    draft = target;
    showNow(draft, before);
    select(robot ? robotObjectId(draft) : keptChoice(selected));
  }

  /** Where the author was looking, and what was chosen (FINITION-1): found again after a test. */
  interface EditView { readonly focus?: [number, number, number]; readonly orbit: ReturnType<typeof defaultOrbit>; readonly selected?: string }
  /** The document as « Tester » left it, with its history: found again by « Éditer » (LIENS-40). */
  let tested: { readonly room: Room; readonly text: string; readonly view: EditView } | undefined;
  async function enter(start?: Room) {
    const same = !start && tested && JSON.stringify(host.session().world.room) === tested.text ? tested : undefined;
    const back = same?.room;
    let room = structuredClone(start ?? back ?? host.session().world.room);
    tested = undefined;
    // A room without any link gets its assembly tree from the contacts (table on the floor,
    // paper on the table, poster on its wall…); authors refine it with K / Maj+K.
    try {
      const tree = withAssemblyTree(room);
      if (tree !== room) room = roomSchema.parse(tree);
    } catch {
      // Keep the room as it is: links are an editing aid.
    }
    host.rebuild(room, true);
    draft = room;
    documentSession++;
    // The same level back from its test: what was done before can still be undone.
    if (!back) past.length = future.length = 0;
    hidden.clear();
    storeyView = undefined;
    if (!back) workHeight = 0;
    turnedIn = undefined;
    byHand.clear();
    toolHidden = new Set();
    // Backstage logic blocks are not part of the picture: hidden until the author asks for them
    // (eye of the scene tree, « Tout montrer »).
    for (const item of room.entities) if (item.backstage) hidden.add(item.id);
    // Ceilings hidden from the start unless the author chose to see them (greg, 2026-12-09).
    if (viewAids().ceilings) for (const id of ceilingsOf(room.entities)) hidden.add(id);
    applyVisibility();
    // The catalogue's « Tracés » list follows the room opened (lot TR-5).
    lines.roomChanged();
    unlocked.clear();
    locked.clear();
    pinned.clear();
    extra.clear();
    panel.hidden = false;
    toggle.innerHTML = `${icon('play')}<span>Tester</span>`;
    toggle.setAttribute('aria-pressed', 'true');
    // Overview of the whole room; the view bar switches to plan, front or robot views.
    // Back from a test, the author finds the view as it was left.
    const overview = same?.view ?? cameraPreset(room, 'three-quarter');
    host.session().edit.focus(overview.focus);
    host.session().orbit = overview.orbit;
    cameraBar.show(true);
    toolBar.hidden = topBar.hidden = false;
    setTool(tool);
    message.textContent = '';
    select(same ? keptChoice(same.view.selected) : undefined);
    const { listPictures } = await import('../loading/author-pictures');
    textures = await listPictures();
    if (editing()) fields.load(prop());
  }

  function leave(play = true) {
    wayTool.stop();
    boxTool.stop();
    const room = draft;
    const view: EditView = { focus: host.session().edit.focused, orbit: host.session().orbit, selected };
    draft = undefined;
    drag = undefined;
    selected = undefined;
    panel.hidden = true;
    cameraBar.show(false);
    toolBar.hidden = topBar.hidden = true;
    axisDrag = scaleDrag = turnDrag = undefined;
    lines.hide();
    showWays(undefined);
    for (const listener of listeners) listener();
    toggle.innerHTML = `${icon('edit')}<span>Éditer</span>`;
    toggle.setAttribute('aria-pressed', 'false');
    if (play && room) {
      host.rebuild(room, false);
      tested = { room, text: JSON.stringify(host.session().world.room), view };
      // Back to the third-person camera behind R-01.
      host.session().orbit = defaultOrbit();
    }
  }

  toggle.classList.add('has-icon');
  let switching = false;
  /** « Tester » or « Éditer »: resolves once the other mode is there (« Essayer » then works on its world). */
  async function switchMode() {
    if (switching) return;
    switching = true;
    try {
      await host.beforeSwitch?.(draft ?? host.session().world.room, !editing());
    } finally {
      switching = false;
    }
    if (editing()) {
      leave();
      // The keys drive R-01 at once: left on « Éditer », they did nothing and Espace went back to the editor.
      stage.querySelector('canvas')?.focus({ preventScroll: true });
    } else void enter();
  }
  toggle.onclick = () => void switchMode();

  // Pointer: capture phase on the stage, before the session's orbit handler on the canvas.
  stage.addEventListener('pointerdown', event => {
    // A tile's object follows the pointer: the press places it (`tile-placing.ts`) or moves the camera.
    if (!editing() || event.button !== 0 || stage.dataset.placing !== undefined || !(event.target instanceof HTMLCanvasElement)) return;
    if (!savedTool && (boxTool.pointerDown(event) || wayTool.pointerDown(event))) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      return;
    }
    if (!savedTool && wayPoints.pointerDown(event)) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      return;
    }
    // A gizmo handle of the selection wins over a route cross drawn under it.
    const handle = selected ? handleAt(event.clientX, event.clientY) : undefined;
    if (!savedTool && !handle && lines.pointerDown(event, tool)) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      return;
    }
    if (handle) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      if (tool === 'rotate') {
        const start = ringAngle(event.clientX, event.clientY, handle.axis, handle.center);
        if (blocked()) return;
        // Recording a pose, or a ring seen edge-on: a click turns by one step, as before.
        if (pose || start === undefined) {
          turnSelection(handle.axis, event.shiftKey ? -1 : 1);
          return;
        }
        turnDrag = { pointer: event.pointerId, axis: handle.axis, center: handle.center, start, total: 0, degrees: 0, moved: false, back: event.shiftKey, originals: group() };
        event.target.setPointerCapture(event.pointerId);
        return;
      }
      const start = rayAxis(handle.origin, handle.direction, handle.center, handle.axis);
      if (!start) return;
      if (tool === 'scale') {
        if (resizesRobot() && !robotAlone()) return;
        const members = group();
        const box = groupBox(members)!;
        scaleDrag = {
          pointer: event.pointerId, axis: handle.axis, t0: start.t, center: handle.center, factor: 1,
          box: { min: box.position.map((value, k) => value - box.size[k]! / 2) as Vec3, size: box.size as Vec3 },
          members: new Map(members.map(item => [item.id, { position: [...item.position] as Vec3, size: [...item.size] as Vec3 }])),
        };
        event.target.setPointerCapture(event.pointerId);
        return;
      }
      axisDrag = {
        pointer: event.pointerId, axis: handle.axis, t0: start.t, center: handle.center, delta: 0,
        members: new Map(assembly().map(item => [item.id, [...item.position] as Vec3])),
      };
      event.target.setPointerCapture(event.pointerId);
      return;
    }
    const session = host.session();
    const { origin, direction } = session.edit.ray(event.clientX, event.clientY);
    // Hidden and locked entities are not pickable: what is behind them can be reached.
    const cut = session.edit.cutaway;
    // Picked where the view shows it (an animated pose), dragged from where the room puts it.
    const robot = robotObject(draft!);
    const pickable = [...draft!.entities, ...(robot ? [robot] : [])].filter(item => !off(item.id) && !previewMask?.has(item.id) && !zonesAway.has(item.id) && !locked.has(item.id) && !cut.has(item.id)).map(shown);
    const boxHit = pickHit({ entities: pickable }, origin as Vec3, direction as Vec3);
    // A shown halo (« Halos » of the view bar) chooses its lamp when it is nearer than the box behind it.
    const glow = session.edit.glowAt(origin, direction);
    const glowEntity = glow && pickable.find(item => item.id === glow.id);
    const boxDistance = boxHit && Math.hypot(...boxHit.point.map((value, axis) => value - origin[axis]!));
    const picked = glowEntity && (boxDistance === undefined || glow.distance < boxDistance) ? glowEntity : boxHit?.entity;
    const hit = picked && entity(picked.id);
    if (!hit || !picked) {
      // A click beside everything chooses nothing: the level's own panel comes back (FINITION-6).
      if (tool === 'select' && !event.shiftKey && selected !== undefined) pendingPick = { pointer: event.pointerId, x: event.clientX, y: event.clientY, id: undefined, face: undefined };
      return;
    }
    if (event.shiftKey) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      // Shift+click adds to or removes from the selection; the last added becomes the active one.
      toggleInSelection(hit.id);
      return;
    }
    // The face under the pointer becomes the face shown in « Apparence ».
    const clicked = surfaceHit({ entities: [picked] }, origin as Vec3, direction as Vec3)?.face;
    if (tool === 'select') {
      // The view still turns from here: the object is chosen only if the press ends where it began.
      pendingPick = { pointer: event.pointerId, x: event.clientX, y: event.clientY, id: hit.id, face: clicked };
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    event.target.focus();
    if (hit.id !== selected && !extra.has(hit.id)) {
      choosePicked(hit.id);
      chooseFace(clicked);
      return;
    }
    chooseFace(clicked);
    // Only « Déplacer » drags an object along the floor; the other tools just choose. The
    // structure of a floor plan stays where the plan puts it.
    if (tool !== 'move' || immovable(hit)) return;
    if (hit.id !== selected) {
      // Pressing another member of the group makes it the main one and drags the whole group.
      extra.delete(hit.id);
      if (selected) extra.add(selected);
      selected = hit.id;
    }
    const members = assembly();
    if (members.length === 1 && slidesOnSurfaces(hit)) {
      drag = { pointer: event.pointerId, id: hit.id, offset: [0, 0], height: hit.position[1], members: new Map([[hit.id, [...hit.position] as Vec3]]), slide: true };
      event.target.setPointerCapture(event.pointerId);
      return;
    }
    const point = hitHorizontal(origin as Vec3, direction as Vec3, hit.position[1]);
    if (!point) return;
    drag = {
      pointer: event.pointerId, id: hit.id, offset: [hit.position[0] - point[0], hit.position[2] - point[2]], height: hit.position[1],
      members: new Map(assembly().map(item => [item.id, [...item.position] as Vec3])),
    };
    event.target.setPointerCapture(event.pointerId);
  }, { capture: true, signal });

  stage.addEventListener('pointermove', event => {
    if (editing() && boxTool.pointerMove(event)) {
      event.stopPropagation();
      return;
    }
    if (editing()) {
      wayTool.pointerMove(event);
      wayPoints.pointerMove(event);
    }
    if (editing() && lines.pointerMove(event)) {
      event.stopPropagation();
      return;
    }
    if (scaleDrag && event.pointerId === scaleDrag.pointer) {
      event.stopPropagation();
      const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
      const hit = rayAxis(origin as Vec3, direction as Vec3, scaleDrag.center, scaleDrag.axis);
      if (!hit) return;
      const k = { x: 0, y: 1, z: 2 }[scaleDrag.axis];
      scaleDrag.factor = scaleFactor(scaleDrag.box.size[k]!, snap(hit.t - scaleDrag.t0, Number(gridStep.value) || 0.01));
      if (robotAlone()) scaleDrag.factor = robotFactor(draft!, scaleDrag.factor);
      // Preview: the outline and a ghost of the new box; the room changes when the handle is released.
      const scaled = scaledMembers(scaleDrag);
      const box = groupBox(scaled);
      host.session().edit.select(box);
      host.session().edit.ghost(box, true);
      host.session().edit.gizmo('scale', box?.position, scaleDrag.axis);
      const main = scaled.find(item => item.id === selected);
      if (main) sizes.forEach((field, i) => { field.value = String(main.size[i]); });
      return;
    }
    if (turnDrag && event.pointerId === turnDrag.pointer) {
      event.stopPropagation();
      const angle = ringAngle(event.clientX, event.clientY, turnDrag.axis, turnDrag.center);
      if (angle === undefined) return;
      // Accumulated angle, in degrees, so that a drag can go round more than half a turn.
      let change = (angle - turnDrag.start) * 180 / Math.PI;
      change = ((change % 360) + 540) % 360 - 180;
      turnDrag.start = angle;
      turnDrag.total += change;
      const delta = turnDrag.total;
      if (Math.abs(delta) > 3) turnDrag.moved = true;
      if (!turnDrag.moved) return;
      // About Y: free, to the degree; Shift holds it to the step of « Rotation » (greg, 2026-12-09).
      // About X and Z: quarter turns, the only way an object lies on its side.
      const step = turnDrag.axis !== 'y' ? 90 : event.shiftKey ? turnStep() : 1;
      const degrees = Math.round(delta / step) * step;
      if (degrees !== turnDrag.degrees) showTurn(turnDrag, degrees);
      return;
    }
    if (axisDrag && event.pointerId === axisDrag.pointer) {
      event.stopPropagation();
      const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
      const hit = rayAxis(origin as Vec3, direction as Vec3, axisDrag.center, axisDrag.axis);
      if (!hit) return;
      const k = { x: 0, y: 1, z: 2 }[axisDrag.axis];
      axisDrag.delta = snap(hit.t - axisDrag.t0, Number(gridStep.value) || 0.01);
      const moved: Entity[] = [];
      for (const [id, start] of axisDrag.members) {
        const position = [...start] as Vec3;
        position[k] = Number((start[k]! + axisDrag.delta).toFixed(3));
        previewAt(id, position);
        const item = entity(id);
        if (item) moved.push({ ...item, position });
      }
      const box = groupBox(moved);
      host.session().edit.select(box);
      host.session().edit.gizmo('move', box?.position, axisDrag.axis);
      showJumps(moved);
      const main = moved.find(item => item.id === selected);
      if (main) positions.forEach((field, i) => { field.value = String(main.position[i]); });
      return;
    }
    // Hovering a handle highlights it.
    if (!drag && editing() && selected && gizmoTool() && event.buttons === 0) {
      const hot = handleAt(event.clientX, event.clientY)?.axis;
      if (hot !== hoverAxis) {
        hoverAxis = hot;
        updateGizmo(hot);
      }
    }
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
    if (drag.slide) {
      slideDrag(drag, origin as Vec3, direction as Vec3);
      return;
    }
    const point = hitHorizontal(origin as Vec3, direction as Vec3, drag.height);
    const current = entity(drag.id);
    if (!point || !current) return;
    const step = Number(gridStep.value);
    drag.preview = [snap(point[0] + drag.offset[0], step), drag.height, snap(point[2] + drag.offset[1], step)];
    // AC-2: a door leaf of the plan stays in its wall (its thin side is across the wall).
    if (isPlanDoorLeaf(current)) {
      const across = current.size[0] < current.size[2] ? 0 : 2;
      drag.preview[across] = drag.members.get(drag.id)![across]!;
    }
    // The main entity snaps to the grid; the others keep their offsets to it.
    const origin0 = drag.members.get(drag.id)!;
    const dx = drag.preview[0] - origin0[0];
    const dz = drag.preview[2] - origin0[2];
    const moved: Entity[] = [];
    for (const [id, start] of drag.members) {
      const position: Vec3 = [Number((start[0] + dx).toFixed(3)), start[1], Number((start[2] + dz).toFixed(3))];
      previewAt(id, position);
      const item = entity(id);
      if (item) moved.push({ ...item, position });
    }
    host.session().edit.select(groupBox(moved));
    showJumps(moved);
    positions[0]!.value = String(drag.preview[0]);
    positions[2]!.value = String(drag.preview[2]);
  }, { capture: true, signal });

  /**
   * A display dragged over the surfaces (lot AF-1, docs/77): its outline goes green or red on the
   * face under the cursor; the display itself follows while it keeps its side (it turns on release).
   */
  function slideDrag(state: NonNullable<typeof drag>, origin: Vec3, direction: Vec3) {
    const current = entity(state.id);
    if (!current || !draft) return;
    const cut = host.session().edit.cutaway;
    const others = draft.entities.filter(item => item.id !== state.id && !off(item.id) && !zonesAway.has(item.id) && !cut.has(item.id));
    const hit = surfaceHit({ entities: others }, origin, direction);
    const edit = host.session().edit;
    if (!hit) {
      state.slid = undefined;
      edit.ghost();
      return;
    }
    const slid = slideOn(draft, current, hit, Number(gridStep.value) || 0.01);
    state.slid = slid;
    const sameSide = slid.entity.mechanism?.type === 'decal' && current.mechanism?.type === 'decal' && slid.entity.mechanism.facing === current.mechanism.facing;
    edit.preview(state.id, slid.valid && sameSide ? slid.entity.position : undefined);
    edit.ghost({ position: slid.entity.position, size: slid.entity.size }, slid.valid);
    edit.select({ position: slid.entity.position, size: slid.entity.size });
    positions.forEach((field, i) => { field.value = String(slid.entity.position[i]); });
  }

  /** The selection as a scale drag leaves it (unchanged entities when the factor is 1). */
  function scaledMembers(state: NonNullable<typeof scaleDrag>) {
    const ids = [...state.members.keys()];
    const boxes = scaleBoxes(ids.map(id => state.members.get(id)!), state.box, state.axis, state.factor, keepAll() || robotAlone());
    return ids.flatMap((id, index) => {
      const item = entity(id);
      return item ? [{ ...item, ...boxes[index]! } as Entity] : [];
    });
  }
  const endScaleDrag = (event: PointerEvent, keep: boolean) => {
    if (!scaleDrag || event.pointerId !== scaleDrag.pointer) return false;
    event.stopPropagation();
    const state = scaleDrag;
    scaleDrag = undefined;
    host.session().edit.ghost();
    if (keep && state.factor !== 1 && resizesRobot(state.factor)) return true;
    if (keep && state.factor !== 1 && draft) {
      const scaled = new Map(scaledMembers(state).map(item => [item.id, item]));
      commitGroup({ ...draft, entities: objects(draft).map(item => scaled.get(item.id) ?? item) });
    } else showSelection();
    return true;
  };
  const endTurnDrag = (event: PointerEvent, keep: boolean) => {
    if (!turnDrag || event.pointerId !== turnDrag.pointer) return false;
    event.stopPropagation();
    const state = turnDrag;
    turnDrag = undefined;
    if (!state.moved) {
      // A click on the ring: one step, as the key R.
      if (keep) turnSelection(state.axis, state.back ? -1 : 1);
      return true;
    }
    const turned = keep && state.degrees ? turnedBy(state, state.degrees) : undefined;
    if (turned && draft) {
      // The view shows the turned entities already: committing them changes nothing more to draw.
      const map = new Map(turned.map(item => [item.id, item]));
      commitGroup({ ...draft, entities: objects(draft).map(item => map.get(item.id) ?? item) });
    } else {
      for (const item of state.originals) previewItem(item);
      showSelection();
    }
    return true;
  };
  const endAxisDrag = (event: PointerEvent, keep: boolean) => {
    if (endTurnDrag(event, keep)) return true;
    if (endScaleDrag(event, keep)) return true;
    if (!axisDrag || event.pointerId !== axisDrag.pointer) return false;
    event.stopPropagation();
    const { members, axis, delta } = axisDrag;
    axisDrag = undefined;
    for (const member of members.keys()) previewAt(member);
    const k = { x: 0, y: 1, z: 2 }[axis];
    if (keep && delta && draft) {
      commitGroup({ ...draft, entities: objects(draft).map(item => {
        const start = members.get(item.id);
        if (!start) return item;
        const position = [...start] as Vec3;
        position[k] = Number((start[k]! + delta).toFixed(3));
        return { ...item, position };
      }) });
    } else showSelection();
    return true;
  };
  const endDrag = (event: PointerEvent, keep: boolean) => {
    if (boxTool.pointerUp(event, keep) || lines.pointerUp(event, keep)) {
      event.stopPropagation();
      return;
    }
    if (endAxisDrag(event, keep)) return;
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { id, preview, members, slide, slid } = drag;
    drag = undefined;
    for (const member of members.keys()) previewAt(member);
    const current = entity(id);
    if (slide) {
      host.session().edit.ghost();
      if (keep && slid && current && draft && (slid.entity.position.some((value, i) => value !== current.position[i]) || JSON.stringify(slid.entity.mechanism) !== JSON.stringify(current.mechanism))) {
        if (!slid.valid) {
          refuse(message, slid.reason ?? 'Placement impossible ici.');
          showSelection();
        } else commit({ ...draft, entities: draft.entities.map(item => item.id === id ? slid.entity : item) }, id);
      } else showSelection();
      return;
    }
    if (keep && preview && current && draft && preview.some((value, i) => value !== current.position[i])) {
      const start = members.get(id)!;
      const dx = preview[0] - start[0];
      const dz = preview[2] - start[2];
      commit({ ...draft, entities: objects(draft).map(item => {
        const from = members.get(item.id);
        return from ? { ...item, position: [Number((from[0] + dx).toFixed(3)), from[1], Number((from[2] + dz).toFixed(3))] } : item;
      }) }, id);
    } else showSelection();
  };
  stage.addEventListener('edit-pivot', followPivot, { signal });
  stage.addEventListener('pointerup', event => endDrag(event, true), { capture: true, signal });
  // « Sélection »: a press that did not turn the view (under 5 px) chooses the object under it.
  stage.addEventListener('pointerup', event => {
    const pick = pendingPick;
    pendingPick = undefined;
    if (!pick || pick.pointer !== event.pointerId || !editing() || tool !== 'select') return;
    if (Math.hypot(event.clientX - pick.x, event.clientY - pick.y) > 5) return;
    if (pick.id === undefined) return select(undefined);
    if (!entity(pick.id)) return;
    // A second click on the same object (a double-click) chooses that piece alone (lot OU-3).
    const now = performance.now();
    const again = lastPick?.id === pick.id && now - lastPick.time < 450;
    lastPick = { id: pick.id, time: now };
    if (again && extra.size) select(pick.id);
    else if (pick.id !== selected && !extra.has(pick.id)) choosePicked(pick.id);
    chooseFace(pick.face);
    (event.target instanceof HTMLCanvasElement ? event.target : stage.querySelector('canvas'))?.focus();
  }, { capture: true, signal });
  stage.addEventListener('pointercancel', () => { pendingPick = undefined; }, { capture: true, signal });
  stage.addEventListener('pointercancel', event => endDrag(event, false), { capture: true, signal });

  // Diagnostic for tests and tooling: where the selection appears on screen.
  stage.addEventListener('diagnostic', () => {
    lines.probe();
    const current = entity();
    const canvas = stage.querySelector('canvas');
    if (!canvas) return;
    if (!current) delete canvas.dataset.editAnchor;
    else canvas.dataset.editAnchor = host.session().edit.project(current.position).map(value => value.toFixed(0)).join(',');
  }, { signal });

  // Keyboard: capture on window so the paused session never sees edit shortcuts.
  window.addEventListener('keydown', event => {
    // Undo and redo from any control of the Lab that has the focus but takes no text (LIENS-19,
    // docs/140): the button that made the change, a tab, a node, a box to tick. Dialogs keep their own.
    const history = (event.ctrlKey || event.metaKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase())
      && event.target instanceof Element && !!event.target.closest('.studio-shell') && !event.target.closest(`${TYPED_IN}, dialog, [role="dialog"], [data-mini-stage]`);
    if (event.key === 'Escape' && stage.dataset.placing !== undefined) return;
    // The tile just clicked keeps the focus: Échap lets go of the object it placed (FINITION-2). So does « Éditer ».
    const letGo = event.key === 'Escape' && event.target instanceof Element && !!event.target.closest('[data-equipment-model], [data-catalog-item], [data-equipment-item], [data-edit-mode], [data-tools-open] button');
    if (!editing() || (event.target !== document.body && !(event.target instanceof HTMLCanvasElement) && !history && !letGo)) return;
    // An atelier that has the keyboard (Meshs, docs/53 § 6) takes its own shortcuts: the room's rest.
    if (document.querySelector('[data-atelier-keys]:not([hidden])')) return;
    // Dialogs and « Jouer ici » own their keys. Arrows must not move the selected cabinet.
    if (event.target instanceof HTMLCanvasElement && event.target.closest('dialog, [data-mini-stage]')) return;
    // The preview uses camera navigation and selection, with room history still available.
    if (savedTool && event.target instanceof HTMLCanvasElement && stage.contains(event.target)) {
      const undoRedo = (event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase());
      const key = event.key.toLowerCase();
      const poseTarget = pose?.previewTarget?.();
      const posing = !portrait() && poseTarget !== undefined && selected === poseTarget && group().length === 1
        && !event.ctrlKey && !event.metaKey && !event.altKey
        && ['r', 'k', 'enter', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'pageup', 'pagedown'].includes(key);
      if (!undoRedo && !posing && !['f', 'escape'].includes(key)) return;
    }
    // Mode « Animer »: transport, pose keys and the timeline's own shortcuts come first.
    if (pose?.key(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (boxTool.keyDown(event) || wayTool.keyDown(event) || wayPoints.keyDown(event) || lines.keyDown(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const key = event.key.toLowerCase();
    const current = entity();
    const robotKeys = !event.ctrlKey && !event.metaKey ? ['delete', 'backspace', 'k', 'h', 'l', 'i'] : ['c', 'h'];
    if (current && typed === undefined && robotKeys.includes(event.key.toLowerCase()) && robotRefuses()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    let handled = true;
    const ctrl = event.ctrlKey || event.metaKey;
    // A typed transform under way (« g x 10 », lot CONSTRUIRE-1): its keys go to it.
    if (typed !== undefined && typedKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (ctrl && key === 'z' && !event.shiftKey) travel(past, future);
    else if (ctrl && (key === 'y' || key === 'z')) travel(future, past);
    else if (ctrl && key === 'c' && current) copySelection();
    else if (ctrl && key === 'v' && clipboard) paste();
    else if (ctrl && event.code === 'KeyH' && current) hideGroup();
    else if (event.altKey && event.code === 'KeyH') showAll();
    else if (key === 't' && !ctrl && !event.altKey) setTool('line');
    else if (key === 'escape') select(undefined);
    else if (current && (key === 'delete' || key === 'backspace')) removeSelected();
    else if (key === 'f' && !ctrl && !event.altKey) frameSelection();
    // Maj+R: the quarter turn (q. 841); G, R, S: a typed transform, as in Blender.
    else if (current && key === 'r' && event.shiftKey && !event.repeat && !ctrl && !event.altKey) turnSelection('y', 1);
    else if (current && ['g', 'r', 's'].includes(key) && !event.shiftKey && !ctrl && !event.altKey && !event.repeat && !blocked()) startTyped(key);
    else if (current && (key.startsWith('arrow') || key === 'pageup' || key === 'pagedown') && blocked()) {
      // Blocked: the message says why.
    } else if (current && key.startsWith('arrow')) {
      const step = Number(gridStep.value) || 0.01;
      const dx = Number(key === 'arrowright') - Number(key === 'arrowleft');
      const dz = Number(key === 'arrowdown') - Number(key === 'arrowup');
      changeGroup(item => ({ ...item, position: [snap(item.position[0] + dx * step, 0.001), item.position[1], snap(item.position[2] + dz * step, 0.001)] }));
    } else if (current && (key === 'pageup' || key === 'pagedown')) {
      const step = Number(gridStep.value) || 0.01;
      changeGroup(item => ({ ...item, position: [item.position[0], snap(item.position[1] + (key === 'pageup' ? step : -step), 0.001), item.position[2]] }));
    } else if (current && key === 'k' && !event.ctrlKey) {
      if (event.shiftKey) unlinkSelection();
      else linkSelection();
    } else if (current && key === 'h' && !ctrl && !event.altKey) hideGroup();
    else if (current && key === 'l' && !event.ctrlKey) lockGroup();
    else if (current && key === 'i' && !event.ctrlKey) isolateGroup();
    else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });
  window.addEventListener('keyup', event => { if (editing()) lines.keyUp(event); }, { signal });

  /** The members of the catalogue assembly `item` was placed with (lot OU-3), shown in the view. */
  function assemblyOf(item: Entity | undefined) {
    if (!item?.assembly || !draft) return [];
    return draft.entities.filter(other => other.assembly === item.assembly && !off(other.id) && !locked.has(other.id));
  }
  /**
   * A click in the view (réponse 309): a member of a catalogue assembly chooses the whole assembly,
   * the clicked piece active; any other object, itself.
   */
  function choosePicked(id: string) {
    select(id);
    const members = assemblyOf(entity(id));
    if (members.length < 2) return;
    for (const member of members) if (member.id !== id) extra.add(member.id);
    showSelection();
  }
  let lastPick: { id: string; time: number } | undefined;
  /** The panel « Assemblage » when the selection is exactly one assembly (several pieces). */
  const trials = new Set<string>();
  function showAssembly(current: Entity | undefined) {
    // A piece shown « essayée » goes back to its place when the panel is drawn again.
    for (const id of trials) host.session().edit.trial(id);
    trials.clear();
    const members = assemblyOf(current);
    const chosen = group();
    const whole = members.length > 1 && chosen.length === members.length && members.every(member => chosen.some(item => item.id === member.id));
    assemblyPanel.hidden = !whole;
    if (!whole) return assemblyPanel.replaceChildren();
    renderAssemblyPanel(assemblyPanel, current!.assembly!, [current!, ...members.filter(member => member.id !== current!.id)], {
      set: (id, mechanism) => {
        if (draft) commitGroup({ ...draft, entities: draft.entities.map(item => (item.id === id ? { ...item, mechanism } : item)) });
      },
      choose: id => select(id),
      trial: (id, share) => {
        if (share > 0) trials.add(id);
        else trials.delete(id);
        host.session().edit.trial(id, share > 0 ? share : undefined);
      },
      ...(host.openMeshes ? { meshes: (item: Entity) => host.openMeshes!(item) } : {}),
      ...(host.openMeshesAssembly ? { meshesAssembly: (instance: string, list: readonly Entity[]) => host.openMeshesAssembly!(instance, list) } : {}),
    });
  }

  /** The panel « Garniture » for the furniture chosen, or for the one under the object chosen. */
  function showGarnish(current: Entity | undefined) {
    const base = draft ? garnishBase(draft, current) : undefined;
    renderGarnishPanel(garnishPanel, draft, base, {
      choose: (baseId, garnish, arrangement) => {
        if (!draft) return;
        let next: Room;
        try {
          next = regarnish(draft, baseId, garnish, arrangement);
        } catch (error) {
          refuse(message, describeError(error));
          return;
        }
        if (commit(next, baseId)) choosePicked(baseId);
      },
    });
  }

  /** Multiple selection: adds `id` as the new active object, or removes it when already chosen. */
  function toggleInSelection(id: string) {
    if (!selected) select(id);
    else if (id === selected) {
      const next = [...extra].pop();
      if (next) extra.delete(next);
      selected = next;
      showSelection();
    } else if (extra.has(id)) {
      extra.delete(id);
      showSelection();
    } else {
      extra.add(selected);
      selected = id;
      showSelection();
    }
  }

  /**
   * Links the selected objects to the active one (the last chosen), like a CAD assembly: select
   * the paper, Shift+click the table, press K. The table then carries the paper.
   */
  function linkSelection() {
    const parent = entity();
    const children = [...extra].filter(id => id !== selected);
    if (!draft || !parent || !children.length) {
      message.textContent = 'Lier : choisissez l’objet à attacher, puis Maj+clic sur son support (l’objet actif), puis K.';
      return;
    }
    try {
      if (commitGroup(attach(draft, children, parent.id))) message.textContent = `${children.length} objet(s) lié(s) à « ${parent.label} ».`;
    } catch (error) {
      refuse(message, describeError(error));
    }
  }
  function unlinkSelection() {
    const members = group().filter(item => item.parent);
    if (!draft || !members.length) {
      message.textContent = 'Aucun objet lié dans la sélection.';
      return;
    }
    if (commitGroup(detach(draft, members.map(item => item.id)))) message.textContent = `${members.length} liaison(s) retirée(s).`;
  }

  /** Applies a change to every selected entity in one undo step. */
  /** « Coller à la surface » (lot CONSTRUIRE-1, note 9): down on what is under, then against a wall. */
  function stickSelection() {
    if (!draft || blocked()) return;
    const members = new Set(group().map(item => item.id));
    const others = draft.entities.filter(item => !members.has(item.id));
    const moved = new Map<string, [number, number, number]>();
    for (const item of group()) {
      const position = stuckPosition(item, others);
      if (position) moved.set(item.id, position);
    }
    if (!moved.size) {
      message.textContent = 'Déjà posé : rien dessous ni mur à moins de 60 cm.';
      return;
    }
    if (commitGroup({ ...draft, entities: objects(draft).map(item => (moved.has(item.id) ? { ...item, position: moved.get(item.id)! } : item)) })) {
      message.textContent = 'Collé à la surface (Ctrl+Z pour revenir).';
    }
  }

  /** The transform being typed (« g x 10 »), shown under the view until Entrée or Échap. */
  let typed: string | undefined;
  function showTyped() {
    if (typed === undefined) return;
    const read = parseTransform(typed);
    message.textContent = `⌨ ${typed.toUpperCase()} · ${read.command ? `${describeTransform(read.command)} — Entrée pour appliquer, Échap pour annuler` : read.problem}`;
    message.dataset.typedTransform = typed;
  }
  function startTyped(key: string) {
    typed = key;
    showTyped();
  }
  function stopTyped(text?: string) {
    typed = undefined;
    delete message.dataset.typedTransform;
    if (text !== undefined) message.textContent = text;
  }
  /** A key of the typed transform: letters of axes, digits, Entrée, Échap, Retour arrière. */
  function typedKey(event: KeyboardEvent) {
    if (typed === undefined) return false;
    const key = event.key;
    if (key === 'Escape') stopTyped('Saisie annulée.');
    else if (key === 'Enter') {
      const read = parseTransform(typed);
      if (!read.command) {
        showTyped();
        return true;
      }
      stopTyped();
      applyTyped(read.command);
    } else if (key === 'Backspace') {
      typed = typed.length > 1 ? typed.slice(0, -1) : typed;
      showTyped();
    } else if (/^[xyzXYZ0-9.,\- ]$/.test(key) && !event.ctrlKey && !event.metaKey) {
      typed += key.toLowerCase();
      showTyped();
    } else if (/^[grsGRS]$/.test(key) && !event.ctrlKey && !event.metaKey) {
      // Another of G, R, S starts over with it.
      typed = key.toLowerCase();
      showTyped();
    } else return false;
    return true;
  }
  function applyTyped(command: TransformCommand) {
    const said = describeTransform(command);
    if (command.op === 'move') {
      const delta = command.value / 100;
      changeGroup(item => {
        const position: [number, number, number] = [item.position[0], item.position[1], item.position[2]];
        position[command.axis!] = snap(position[command.axis!] + delta, 0.001);
        return { ...item, position };
      });
    } else if (command.op === 'scale') {
      if (resizesRobot(command.value)) return;
      changeGroup(item => ({ ...item, size: item.size.map((value, axis) => (command.axis === undefined || command.axis === axis ? snap(value * command.value, 0.001) : value)) as [number, number, number] }));
    } else {
      const axis = (['x', 'y', 'z'] as const)[command.axis ?? 1];
      if (axis !== 'y' && command.value % 90 !== 0) {
        message.textContent = `Autour de ${axis.toUpperCase()}, un objet se couche par quarts de tour : tapez 90, 180 ou -90.`;
        return;
      }
      if (axis === 'y') {
        if (!draft) return;
        try {
          const ids = new Set(group().map(item => item.id));
          commitGroup({ ...draft, entities: objects(draft).map(item => (ids.has(item.id) ? (freelyTurnable(item) || command.value % 90 === 0 ? turnEntity(item, command.value) : turnEntity(item, Math.round(command.value / 90) * 90)) : item)) });
        } catch (error) {
          refuse(message, describeError(error));
          return;
        }
      } else turnSelection(axis, Math.round(command.value / 90));
    }
    if (!message.textContent || message.textContent === PLAIN_CHANGE) message.textContent = `${said} : appliqué (Ctrl+Z pour revenir).`;
  }

  function changeGroup(change: (item: Entity) => Entity) {
    if (!draft) return;
    const ids = new Set(group().map(item => item.id));
    commitGroup({ ...draft, entities: objects(draft).map(item => ids.has(item.id) ? change(item) : item) });
  }

  /** Commits a change to the selection and keeps the whole group selected (chained edits). */
  function commitGroup(candidate: Room) {
    const kept = [...extra];
    if (!commit(candidate)) return false;
    for (const id of kept) if (entity(id) && id !== selected) extra.add(id);
    // `commit` has shown the chosen object: only a group of several is shown once more.
    if (extra.size) showSelection();
    return true;
  }

  /**
   * A room rebuilt by its plan (one undo step). LIENS-16: when that removes something the level still
   * uses, says where first; the change is then made with those uses taken away, or not at all.
   */
  function commitPlan(candidate: unknown, keepSelection: string | undefined): boolean {
    const next = candidate as Room;
    const lost = draft && Array.isArray(next?.entities) ? planRemoval(draft, next) : undefined;
    if (!lost?.uses.length) return commit(candidate, keepSelection, true);
    const title = lost.labels.length === 1 ? `« ${lost.labels[0]} »` : `${lost.labels.length} éléments du plan`;
    const remove = () => {
      if (commit(lost.clean(), undefined, true)) message.textContent = 'Plan changé, liens retirés (Ctrl+Z pour revenir).';
    };
    message.textContent = `${title} sert encore ailleurs dans le niveau (${lost.uses.length} lien${lost.uses.length > 1 ? 's' : ''}).`;
    askRemoval(root, { title: `${title} ${lost.labels.length > 1 ? 'servent' : 'sert'} encore ailleurs`, uses: lost.uses, remove, ...(host.openLogic ? { open: host.openLogic } : {}) });
    return false;
  }

  function removeSelected() {
    const members = group();
    if (!draft || !members.length) return;
    // An opening of the plan, whichever part of it is chosen (PIECES-21): its wall is whole again.
    const openings = members.map(openingOf);
    if (draft.floorPlan && openings.every(item => item !== undefined)) {
      const gone = new Set(openings.map(item => item!.id));
      try {
        if (commitPlan(rebuiltByPlan(draft, [...gone].reduce(withoutOpening, draft.floorPlan)), undefined)) message.textContent = 'Ouverture supprimée : le mur est plein (Ctrl+Z pour revenir).';
      } catch (error) {
        refuse(message, describeError(error));
      }
      return;
    }
    const ids = new Set(members.map(item => item.id));
    const title = members.length === 1 ? `« ${members[0]!.label} »` : `${members.length} objets`;
    const remove = () => {
      if (draft && commit(withoutEntities(draft, ids), undefined)) message.textContent = `${title} : supprimé${members.length > 1 ? 's' : ''} (Ctrl+Z pour revenir).`;
    };
    const uses = entityUses(draft, ids);
    if (!uses.length) { commit(withoutEntities(draft, ids), undefined); return; }
    // What the schema would still refuse (a terminal's program, a floppy's reader…) is said now, not after the click.
    const left = roomSchema.safeParse(carryChildren(draft, withoutEntities(draft, ids)));
    if (!left.success && !uses.some(use => use.blocks)) uses.unshift({ text: describeError(left.error).replace(/^[\w.]+ : /, ''), blocks: true });
    // LIENS-3 (docs/140): it serves elsewhere: where, and the choice to take those links away too.
    message.textContent = `${title} sert encore ailleurs dans le niveau (${uses.length} lien${uses.length > 1 ? 's' : ''}).`;
    askRemoval(root, { title: `${title} sert encore ailleurs`, uses, remove, ...(host.openLogic ? { open: host.openLogic } : {}) });
  }

  function hideGroup() {
    for (const item of assembly()) {
      hidden.add(item.id);
      byHand.add(item.id);
    }
    message.textContent = `${hidden.size} élément(s) caché(s) dans l’éditeur. « Tout montrer » (Alt+H) les rend visibles.`;
    select(undefined);
    applyVisibility();
  }
  function lockGroup() {
    const members = group();
    const lock = members.some(item => !locked.has(item.id));
    for (const item of members) if (lock) locked.add(item.id); else locked.delete(item.id);
    message.textContent = lock ? 'Verrouillé : ne se sélectionne plus dans la vue (choisissez-le dans l’arborescence pour le déverrouiller).' : 'Déverrouillé.';
    showSelection();
  }
  function isolateGroup() {
    const keep = new Set(assembly().map(item => item.id));
    for (const item of draft?.entities ?? []) if (!keep.has(item.id)) {
      hidden.add(item.id);
      byHand.add(item.id);
    }
    message.textContent = 'Seule la sélection est affichée. « Tout montrer » (Alt+H) rétablit le niveau.';
    applyVisibility();
  }

  // Name, place and size apply as soon as a field changes (Entrée or leaving the field): no
  // « Appliquer » button. Sizes keep their proportions on the axes chosen below them.
  const keep = [...panel.querySelectorAll<HTMLButtonElement>('[data-keep-axis]')];
  /**
   * « Garder les proportions » under the scale tool: the three axes at once, for the scale
   * handles and for the inspector's dimensions (it presses or releases the three axis buttons).
   */
  const keepToggle = toolBar.querySelector<HTMLButtonElement>('[data-keep-all]')!;
  const kept = () => keep.filter(button => button.getAttribute('aria-pressed') === 'true').map(button => Number(button.dataset.keepAxis));
  const keepAll = () => kept().length === 3;
  const showKeep = () => keepToggle.setAttribute('aria-pressed', String(keepAll()));
  keepToggle.onclick = () => {
    const on = !keepAll();
    for (const button of keep) button.setAttribute('aria-pressed', String(on));
    showKeep();
  };
  for (const button of keep) button.onclick = () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    showKeep();
  };
  sizes.forEach((input, axis) => input.addEventListener('change', () => {
    const current = entity();
    const linked = kept();
    if (current && robotAlone()) {
      if (input.valueAsNumber > 0) resizesRobot(input.valueAsNumber / current.size[axis]!);
      showSelection();
      return;
    }
    if (current && linked.length >= 2 && linked.includes(axis) && Number.isFinite(input.valueAsNumber) && input.valueAsNumber > 0) {
      const factor = input.valueAsNumber / current.size[axis]!;
      for (const other of linked) if (other !== axis) sizes[other]!.value = String(Number((current.size[other]! * factor).toFixed(4)));
    }
    form.requestSubmit();
  }));
  for (const input of [label, ...positions]) input.addEventListener('change', () => form.requestSubmit());
  form.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (event.key !== 'Enter' || !target.matches('[data-edit-label], [data-edit-position], [data-edit-size]')) return;
    event.preventDefault();
    target.dispatchEvent(new Event('change', { bubbles: true }));
  });

  form.onsubmit = event => {
    event.preventDefault();
    const current = entity();
    if (!current) return;
    const position = positions.map(field => field.valueAsNumber);
    const size = sizes.map(field => field.valueAsNumber);
    if (![...position, ...size].every(Number.isFinite)) {
      refuse(message, 'Position et dimensions doivent être des nombres.');
      return;
    }
    if (current.id === ROBOT_OBJECT) {
      commit({ ...draft!, entities: objects(draft!).map(item => (item.id === ROBOT_OBJECT ? { ...item, position: position as Vec3 } : item)) });
      return;
    }
    const change = (item: Entity) => fields.apply({ ...item, label: label.value.trim() || item.label, position, size, color: color.value } as Entity);
    // The colour of a door of the plan is the plan's (`tint`), both leaves alike: on the leaf alone, the next edit of the plan lost it.
    const door = current.structure === 'door' && color.value !== current.color && draft?.floorPlan ? planDoorOf(draft.floorPlan, current.id) : undefined;
    if (door && draft?.floorPlan) {
      const leaves = [`plan-door-${door.id}`, `plan-leaf-${door.id}`];
      commit({ ...draft, floorPlan: { ...draft.floorPlan, doors: draft.floorPlan.doors.map(item => (item.id === door.id ? { ...item, tint: color.value } : item)) },
        entities: draft.entities.map(item => (item.id === current.id ? change(item) : leaves.includes(item.id) ? { ...item, color: color.value } : item)) });
      return;
    }
    replaceEntity(current.id, change);
  };
  /** « Copier » : the selection and what is linked below it, as it is now. */
  function copySelection() {
    const members = assembly();
    if (!members.length || !draft) return;
    // The room is never changed in place: it stays as it is now, with the logic of these objects.
    clipboard = { logic: draft, entities: structuredClone(members), heads: group().map(item => item.id), pastes: 0 };
    message.textContent = `${members.length} élément(s) copié(s). « Coller » (Ctrl+V) les ajoute, décalés de 25 cm.`;
    showSelection();
  }
  /** « Coller » : new copies, 25 cm further at each paste; the copies of the main ones are selected. */
  function paste() {
    if (!draft || !clipboard) return;
    clipboard.pastes++;
    const { copies, ids } = copyEntities(clipboard.entities, new Set(draft.entities.map(item => item.id)), 0.25 * clipboard.pastes);
    if (!copies.length) return;
    const heads = clipboard.heads.flatMap(id => ids.get(id) ?? []);
    // LIENS-18 (docs/140): their wires and reactions come with them.
    const logic = copiedLogic(clipboard.logic, draft, ids);
    if (commit(withCopiedLogic({ ...draft, entities: [...draft.entities, ...withFreshLabels(draft, copies)] }, logic), heads[0] ?? copies[0]!.id)) {
      for (const id of heads.slice(1)) extra.add(id);
      showSelection();
      message.textContent = `${copies.length} élément(s) collé(s)${copiedLogicText(logic)}`;
    }
  }
  function showAll() {
    hidden.clear();
    storeyView = undefined;
    byHand.clear();
    setViewAids({ storey: false, zones: true });
    zonesShown = true;
    toolHidden = new Set();
    applyVisibility();
    message.textContent = 'Tout est montré.';
    showSelection();
  }
  /** « Bloquer le déplacement » : on for the whole selection, or off when it is all blocked. */
  function pinSelection() {
    const members = group();
    if (!members.length) return;
    const pin = members.some(item => !pinned.has(item.id));
    for (const item of members) if (pin) pinned.add(item.id); else pinned.delete(item.id);
    message.textContent = pin ? 'Déplacement bloqué : la sélection ne bouge plus (encore un clic pour la libérer).' : 'Déplacement libéré.';
    showSelection();
  }
  /** F : frames the selection (aimed at its top, from a distance that fits it), or the room. */
  function frameSelection() {
    const current = entity();
    if (!draft) return;
    const session = host.session();
    if (!current) {
      const [cx, cy, cz] = roomCentre(draft);
      session.edit.focus([cx, cy + (storeyView?.elevation ?? 0), cz]);
      return;
    }
    const [x, y, z] = current.position;
    const span = Math.max(...current.size);
    // Shown alone, a storey stays the one shown: a wall framed by its top does not lead to the next.
    session.edit.focus([x, Math.min(y + current.size[1] / 2 + 0.12, storeyView && !off(current.id) ? storeyView.top - 0.1 : Infinity), z]);
    session.orbit = { yaw: session.orbit.yaw, pitch: 0.65, distance: Math.min(3, Math.max(1, 1.8 * span + 0.6)), tilt: 0 };
  }
  tools<HTMLButtonElement>('[data-edit-copy]').onclick = copySelection;
  tools<HTMLButtonElement>('[data-edit-paste]').onclick = paste;
  tools<HTMLButtonElement>('[data-edit-delete]').onclick = removeSelected;
  tools<HTMLButtonElement>('[data-edit-link-parent]').onclick = linkSelection;
  tools<HTMLButtonElement>('[data-edit-unlink-parent]').onclick = unlinkSelection;
  tools<HTMLButtonElement>('[data-edit-hide]').onclick = hideGroup;
  tools<HTMLButtonElement>('[data-edit-show-all]').onclick = showAll;
  tools<HTMLButtonElement>('[data-edit-pin]').onclick = pinSelection;
  tools<HTMLButtonElement>('[data-edit-stick]').onclick = stickSelection;
  undoButton.onclick = () => { if (historyOwner) historyOwner.undo(); else travel(past, future); };
  redoButton.onclick = () => { if (historyOwner) historyOwner.redo(); else travel(future, past); };

  return {
    /** The edited document while editing (Studio export uses it rather than the paused world). */
    get document() { return draft; },
    get documentSession() { return documentSession; },
    /** Whether the level was changed since it was opened, also while it is tested (LIENS-40). */
    get edited() { return past.length > 0; },
    get editing() { return editing(); },
    /** « Tester », as its button: resolves once the test's world is there. */
    async test() { if (editing()) await switchMode(); },
    /**
     * The sheet an export just wrote (docs/235). A fact, not a change to undo: every step of the
     * history takes it, and so does the document a test left aside.
     */
    keepIdentity(identity: LevelIdentity) {
      for (const steps of [past, future]) for (const [index, room] of steps.entries()) steps[index] = withIdentity(room, identity);
      if (draft) {
        draft = withIdentity(draft, identity);
        for (const listener of listeners) listener();
        return;
      }
      const world = host.session().world.room as { identity?: LevelIdentity };
      const same = tested && JSON.stringify(world) === tested.text ? tested : undefined;
      world.identity = identity;
      if (same) tested = { ...same, room: withIdentity(same.room, identity), text: JSON.stringify(world) };
    },
    /** Grid step in metres (0 = free), shared with the Studio tools. */
    get grid() { return Number(gridStep.value); },
    /** Degrees of one turn (« Rotation » of the bar over the view). */
    get turnStep() { return turnStep(); },
    /** Enters edit mode on a given room (a new room from a model) or on the running one. */
    edit(room?: Room) { return enter(room); },
    /** Validates and applies a whole document change (one undo step); selects `id` when given. */
    commit(candidate: unknown, id?: string) { return commit(candidate, id ?? selected); },
    /**
     * Lot PV-3 (docs/91): the selection, with what is linked under it, slid by (dx, dz) on the
     * ground as a drag in the view would: the main object snaps to the grid, the others follow.
     * One undo step; false when refused (structure of the plan, a blocked object, an invalid room).
     */
    slideSelection(dx: number, dz: number) {
      const main = entity();
      if (!editing() || !draft || !main || blocked()) return false;
      const step = Number(gridStep.value) || 0.01;
      const tx = snap(main.position[0] + dx, step) - main.position[0];
      const tz = snap(main.position[2] + dz, step) - main.position[2];
      if (Math.abs(tx) < 1e-6 && Math.abs(tz) < 1e-6) return false;
      const ids = new Set(assembly().map(item => item.id));
      return commitGroup({ ...draft, entities: objects(draft).map(item => ids.has(item.id)
        ? { ...item, position: [Number((item.position[0] + tx).toFixed(3)), item.position[1], Number((item.position[2] + tz).toFixed(3))] as Vec3 } : item) });
    },
    /** Whether the selection may move (not the plan's structure, not blocked). Says why not. */
    get movable() { return Boolean(entity()) && !blocked(); },
    /** Entities hidden in the editor view (H, « Masquer », the eye of the scene tree). */
    isHidden(id: string) { return off(id); },
    /** Hidden by the author (or a tool), whatever storey the view shows: the plan 2D has its own storeys. */
    isHiddenByAuthor(id: string) { return hidden.has(id); },
    /** Out of sight because another storey is shown alone. */
    isOnOtherStorey(id: string) { return storeyView?.mask.has(id) === true; },
    /** Zones not drawn (« Zones de détection » off): not pickable either. */
    isZoneAway(id: string) { return zonesAway.has(id); },
    /** « Zones de détection » of the view bar: drawn, or only the chosen ones. */
    showZones(on: boolean) {
      if (on === zonesShown) return;
      zonesShown = on;
      if (editing()) applyVisibility();
    },
    /** « Étage seul »: the storey shown alone, with what the others hold; undefined shows them all. */
    showStorey(view: { storey: number; elevation: number; top: number; mask: readonly string[]; floors: readonly string[]; kept: readonly string[] } | undefined) {
      if (!editing() || (!view && !storeyView)) return;
      storeyView = view && { ...view, mask: new Set(view.mask), floors: new Set(view.floors), kept: new Set(view.kept) };
      if (view) lines.rooms.showStorey(view.storey);
      if (selected && off(selected)) select(undefined);
      else showSelection();
      applyVisibility();
    },
    /** Hides or shows entities in the editor view only (the game always shows them); `ceilings`: by « Masquer les plafonds ». */
    setHidden(ids: readonly string[], hide: boolean, ceilings = false) {
      if (!editing()) return;
      for (const id of ids) {
        if (hide) {
          hidden.add(id);
          if (!ceilings) byHand.add(id);
        } else {
          hidden.delete(id);
          byHand.delete(id);
          // The eye of the scene tree wins over « Étage seul », until the next storey or change.
          if (!ceilings) storeyView?.mask.delete(id);
        }
      }
      if (selected && off(selected)) select(undefined);
      else showSelection();
      applyVisibility();
    },
    /** Floor-plan structure locked in the 3D editor (unless unlocked in the scene tree). */
    isLocked(id: string) { const item = entity(id); return Boolean(item && isFixed(item)); },
    /** Locks or unlocks floor-plan structure for hand editing (editor only). */
    setLocked(ids: readonly string[], lock: boolean) {
      if (!editing()) return;
      for (const id of ids) if (lock) unlocked.delete(id); else unlocked.add(id);
      showSelection();
    },
    /** A room rebuilt by the floor plan: may move its walls, floors and ceilings (one undo step). */
    commitPlan(candidate: unknown, id?: string) { return commitPlan(candidate, id ?? selected); },
    /** Draws these pieces at `share` (0..1) of their action, the document unchanged; 0 puts them back (AC-3b). */
    trial(ids: readonly string[], share: number) {
      for (const id of ids) {
        if (share > 0) trials.add(id);
        else trials.delete(id);
        host.session().edit.trial(id, share > 0 ? share : undefined);
      }
    },
    select(id: string | undefined) { select(id); },
    /** R-01 chosen, as an object: itself, or the capsule it starts in (greg 2026-12-22). */
    selectRobot() { if (draft) select(robotObjectId(draft)); },
    /** Whether R-01 (or its start capsule) is the active object. */
    get robotSelected() { return Boolean(draft && selected && selected === robotObjectId(draft)); },
    /** What a press on R-01 does with the current tool: drag its start, only choose it, or nothing (another tool, a handle under the pointer, several objects chosen). */
    startGesture(x: number, y: number): 'drag' | 'choose' | undefined {
      if (savedTool || tool === 'line' || (selected && handleAt(x, y)) || extra.size) return undefined;
      return tool === 'select' || tool === 'move' ? 'drag' : 'choose';
    },
    /** R-01 (or its start capsule) shown at `position` during a drag; none: back where the room puts it. */
    previewStart(position?: Vec3) { if (draft) previewAt(robotObjectId(draft), position); },
    /** From the catalogue (lot C3): draws a marking, cable or pipe of this model, point by point. */
    drawRoute(asset: 'marking' | 'cable' | 'pipe' | 'barrier' | 'glow', presetId: string) { drawRoute(asset, presetId); },
    /** The catalogue's « Tracés » part: tool cards, models, routes of the room (lot TR-5). */
    get routePanel() { return lines.side; },
    /** The tool open in « Outils », or none. */
    aboutTool(tool: ToolEntry | undefined) {
      aboutBox.hidden = !tool;
      if (aboutBox.dataset.toolAbout === (tool?.key ?? '')) return;
      aboutBox.dataset.toolAbout = tool?.key ?? '';
      aboutBox.replaceChildren(...tool ? toolAbout(tool) : []);
    },
    /** « Conduits » of the « Outils » tab (lot CD-2): its panel shown, this duct chosen in the view. */
    openDuct(id: string) {
      lines.side.querySelector<HTMLButtonElement>('[data-route-duct]')?.click();
      lines.ducts.select(id);
    },
    /** « Pièces » of the « Outils » tab (its tile pressed by the caller), on what was clicked in the view (PIECES-24). */
    showInRooms(element: PlanElement, y: number) {
      select(undefined);
      lines.rooms.show(element, y);
    },
    /** « Plateformes » › « Tapis » of the « Outils » tab, on a line drawn by points (TAPIS-3). */
    openBelt(line: string) { lines.openBelt(line); },
    /** « Portes » of the « Outils » tab, on an opening nothing stands for in the view (INSPECTEUR-8). */
    openOpening(id: string) {
      select(undefined);
      lines.doors.choose(id);
    },
    /** An author's note (docs/234), from the scene tree or the plan: set in the inspector; `look`: the view goes to it. */
    chooseNote(id: string, look = false) {
      if (!editing()) return;
      select(undefined);
      lines.notes.choose(id, look);
    },
    get chosenNote() { return lines.notes.chosen; },
    /**
     * A note written during the test (docs/234): `write` puts it in the level being tested, and the
     * document waiting for « Éditer » gets it too, as a step of its own that can be undone.
     */
    notedInTest(change: (room: Room) => Room, write: () => void) {
      const world = () => JSON.stringify(host.session().world.room);
      const waiting = tested?.text === world() ? tested : undefined;
      write();
      if (!waiting) return;
      past.push(waiting.room);
      if (past.length > 50) past.shift();
      future.length = 0;
      tested = { ...waiting, room: change(waiting.room), text: world() };
    },
    /** What a tool has chosen (a room, a duct, a route) let go: the inspector is asked for something else. */
    releaseTool() { if (toolBox.childElementCount) lines.select(undefined); },
    /** From the scene tree (lot C5): chooses a route; its window shows its settings and points. */
    selectRoute(id: string) {
      if (!editing()) return;
      select(undefined);
      lines.select(id);
    },
    /** Display and picking only. Keep the tree, author visibility and rule targets independent. */
    previewMask(mask: ReadonlySet<string> | undefined) {
      // setHidden invalidates the shadow maps. Selecting another object in the same room
      // should not rebuild them.
      if (previewMask === mask || (mask && previewMask?.size === mask.size && [...mask].every(id => previewMask!.has(id)))) return;
      previewMask = mask;
      if (!editing()) return;
      applyVisibility();
      // « Personnages »: alone, without the wires and the route of the level.
      if (stage.closest('[data-characters]')) showSelection();
    },
    /** The mode « Personnages » shows of a character (docs/238 § 4). */
    previewMode(shown: { readonly entity: string; readonly mode?: string | undefined } | undefined) { host.session().edit.mode(shown); },
    previewMasked(id: string) { return !!previewMask?.has(id); },
    /** Temporarily constrain the scene to selection and camera navigation. */
    previewOnly(enabled: boolean) {
      if (enabled === !!savedTool) return;
      const previous = savedTool ?? tool;
      savedTool = enabled ? tool : undefined;
      setTool(previous);
      if (editing()) showJumps();
    },
    /** Whether the route tool is on (the catalogue shows its tile as pressed). */
    get drawingRoute() { return tool === 'line'; },
    /** F : frames the selection (or the room), as the key does. */
    frame() { frameSelection(); },
    /** Ctrl+Z / Ctrl+Y from a dialog that has the focus (level settings). */
    undo() { travel(past, future); },
    redo() { travel(future, past); },
    /**
     * Gives the header's Annuler / Rétablir to an atelier's own history while it is open (`undefined`:
     * back to the room's). The owner calls `drawHistory` when its history changes.
     */
    setHistoryOwner(owner: HistoryOwner | undefined) { historyOwner = owner; drawHistory(); },
    drawHistory() { drawHistory(); },
    /** Reloads the imported textures offered as materials (after an import or a deletion). */
    async refreshTextures() {
      const { listPictures } = await import('../loading/author-pictures');
      textures = await listPictures();
      if (editing()) fields.load(prop());
    },
    /** Adds or removes an entity from the multiple selection (Shift+click in a list). */
    toggle(id: string) { toggleInSelection(id); },
    /** Ids of the multiple selection, the active one first. */
    get selectedIds() { return group().map(item => item.id).filter(id => id !== ROBOT_OBJECT); },
    /** Selects several entities at once, the first one as the active one: one refresh, however many they are. */
    /** A control waits for the next object placed, to command it (LIENS-4). */
    get linking() { return linkNext !== undefined; },
    /** Chooses an object as a click in the view does: with its whole catalogue assembly (LIENS-11). */
    choose: (id: string) => choosePicked(id),
    selectGroup(ids: readonly string[]) {
      const [active, ...others] = ids.filter(id => entity(id));
      extra.clear();
      for (const id of others) extra.add(id);
      select(active, true);
    },
    /** Ids of the objects « Copier » holds (the ones that were selected), for an atelier that pastes them its own way. */
    get copiedIds(): readonly string[] { return clipboard?.heads ?? []; },
    link: linkSelection,
    unlink: unlinkSelection,
    report(text: string) { message.textContent = text; },
    /** Animer opened or closed: the jump labels leave the view, or come back. */
    refreshAids() { if (draft && editing()) showJumps(); },
    /** The same line for what the editor refuses to do, and why (marked over the view). */
    refuse(text: string) { refuse(message, text); },
    /** Shows a room light without recording it (live slider preview). */
    previewLighting(lighting: Room['lighting']) { host.session().edit.lighting(lighting); },
    get selection() { return prop(); },
    /** The face of the selection clicked in the view (undefined: chosen another way). */
    get aimedFace() { return aimed && aimed.id === selected ? aimed.face : undefined; },
    onAimedFace(listener: () => void) {
      aimedListeners.add(listener);
      return () => aimedListeners.delete(listener);
    },
    /** Mode « Animer »: displayed poses and pose recording (undefined: the editor edits the room alone). */
    setPose(hooks: PoseHooks | undefined) {
      pose = hooks;
      if (editing()) showSelection();
    },
    /** Redraws the selection outline and the gizmo (the previewed pose moved under them). */
    refreshSelection() {
      if (!editing()) return;
      host.session().edit.select(portrait() ? undefined : groupBox(group()));
      host.session().edit.pivot(editPivotShown() && !portrait());
      updateGizmo();
    },
    /** Called after every selection or document change (contextual panels). */
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Leaves edit mode without restarting (scene change). */
    cancel() { leave(false); },
    dispose() {
      controller.abort();
      modePicked.delete(showPicked);
      boxTool.dispose();
      cameraBar.dispose();
      notice.dispose();
      toolBar.remove();
      topBar.remove();
    },
  };
}
