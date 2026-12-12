import { levelPaletteFields } from './palette-fields';
import { FRAME_STYLES } from '../content/opening-frame';
import { applyRoomTheme, checkFloorPlan, DOOR_LOOK_SPECS, editLamp, LAMP_LOOK_SPECS, planLamps, restyleDoor, roomLampLook, doorPlacement, floorPlanEntities, leadsNowhere, MAX_STRUCTURE, movePartition, movePillar, moveRoom, moveWall, OPENING_DEFAULTS, partitionBoxes, partitionRoom, planBounds, planSegments, roomAt, roomLights, roomHeight, ROOM_HEIGHTS, roomRaise, ROOM_RAISES, roomRects, ROOM_LIGHT_MODES, type RoomLightMode, type DoorFrame, SKIRTING_STYLES, type SkirtingStyle, withRoomHeight, withRoomRaise, singleRoomPlan, slideOpening, wallAt, type DoorLook, type LampLook, type OpeningKind, type PillarShape, type RoomTheme, type WallRun } from '../content/floor-plan';
import { stairsShape, storeyCount, storeyFall, storeyLabel, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { clampDuctHeight, ductClimbs, DUCT_FIT_TEXT, DUCT_LEVELS, ductElevation, ductFit, ductLevels, junctionAt, ductFootprint, ductHeight, ductLook, DUCT_ELEVATIONS, DUCT_LOOKS, type DuctLook, ductEnds, ductMiddle, openingFall, openingPlaces, OPENING_LENGTH, OUTER, portalArrow, portalPlacement } from '../content/floor-plan-ducts';
import { insertDuctPoint, interpretDuct, moveDuct, moveDuctPoint, restyleDuct, setDuctOpenings, removeDuctPoint, interpretPartition, interpretPolygon, interpretStroke, mergeRooms, nextId, setDuctLayout, type Stroke, placeLamp } from '../content/floor-plan-ops';
import type { PlanElement } from '../content/floor-plan-element';
import { PLAN_PRESETS } from '../content/floor-plan-presets';
import { bounds, nextCorner } from '../content/plan-rects';
import { floorPlanSchema, type FloorPlan, type Room } from '../content/room';
import { routesOf } from '../content/route-schema';
import { doorPicker } from './plan/door-picker';
import { lampPicker } from './plan/lamp-picker';
import { icon } from './icons';
import { KINDS, pillarShapeOptions, swatch, TOOLS, type Panel, type Tool } from './floor-plan-markup';
import { ROOM_THEMES } from '../content/floor-plan-data';
import { History } from './plan/history';
import { drawPlan } from './plan/render';
import { fitView, panBy, toGround, zoomAt, type PlanView } from './plan/view';
import { el } from './dom';
import { surfacePresetPicker } from './surface-preset-picker';
import { ceilingLightsPanel } from './ceiling-lights-panel';

type PlanRoom = FloorPlan['rooms'][number];
type Side = 'floor' | 'ceiling' | 'walls';
type Selection = { kind: 'room' | 'door' | 'pillar' | 'partition' | 'duct' | 'portal' | 'lamp' | 'stairs'; id: string; point?: number; spot?: { side: number; at: number } } | { kind: 'wall'; run: WallRun } | undefined;
const LEAF_KINDS: readonly OpeningKind[] = ['door', 'sliding'];


const slug = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(?![a-z])/, 'salle-').slice(0, 60) || 'plan';
const snapTo = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);
const fixed = (value: number) => Number(value.toFixed(3));

/**
 * « Plan » : the rooms of a level on a 2D plan (docs/24). One tool per thing to create — a
 * rectangle room, walls corner by corner (or a partition), a pillar, doors and openings — and
 * the hand to modify. Side panels set the styles of the rooms (with their lights), the light of
 * the level and its general parameters; the header proposes five ready plans. Every change is
 * validated, previewed in green or red before it is made, and undoable. The 3D editor never
 * moves the structure unless the author unlocks it (ADR 0019).
 */
export function mountFloorPlan(host: HTMLElement, actions: {
  /** The room being edited, if any (its plan is loaded when the dialog opens). */
  current(): Room | undefined;
  create(room: Room): Promise<void> | void;
  apply(plan: FloorPlan): boolean;
  build(plan: FloorPlan, id: string, title: string): Room;
  /** Opens the ambient light of the level (the tree's « Lumière globale »), the plan closed. */
  openAmbience?(): void;
  /** Opens a duct in the 3D view's « Conduits » tool (lot CD-2, réponse 387), the plan closed. */
  editDuct3d?(id: string): void;
}) {
  const dialog = host.querySelector<HTMLDialogElement>('[data-floor-plan]')!;
  const q = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;
  const canvas = q<HTMLCanvasElement>('[data-plan-canvas]');
  const ctx = canvas.getContext('2d')!;
  const context = q<HTMLElement>('[data-plan-context]');
  const grid = q<HTMLSelectElement>('[data-plan-grid]');
  /**
   * Ducts shown on the plan (lot CD-2, réponse 380 de greg : le plan sera vite surchargé) ; hidden,
   * they are not drawn nor picked, and are set in the 3D view. Kept in this browser; the duct tool shows them again.
   */
  const ductsBox = q<HTMLInputElement>('[data-plan-show-ducts]');
  const DUCTS_SHOWN_KEY = 'agi-r-plan-ducts-shown';
  ductsBox.checked = (() => { try { return localStorage.getItem(DUCTS_SHOWN_KEY) !== 'off'; } catch { return true; } })();
  const ductsShown = () => ductsBox.checked;
  const showDucts = (on: boolean) => {
    ductsBox.checked = on;
    try { localStorage.setItem(DUCTS_SHOWN_KEY, on ? 'on' : 'off'); } catch { /* private mode */ }
    if (!on && (selection?.kind === 'duct' || selection?.kind === 'portal')) selection = undefined;
    refresh();
  };
  ductsBox.onchange = () => showDucts(ductsBox.checked);
  const height = q<HTMLInputElement>('[data-plan-height]');
  const wall = q<HTMLInputElement>('[data-plan-wall]');
  const problems = q<HTMLUListElement>('[data-plan-problems]');
  const summary = q<HTMLOutputElement>('[data-plan-summary]');
  const create = q<HTMLButtonElement>('[data-plan-create]');
  const apply = q<HTMLButtonElement>('[data-plan-apply]');
  const title = q<HTMLInputElement>('[data-plan-title]');
  const openingWidth = q<HTMLInputElement>('[data-plan-opening-width]');
  const autoDoor = q<HTMLInputElement>('[data-plan-auto]');
  const pillarSize = q<HTMLInputElement>('[data-plan-pillar-size]');
  const pillarShape = q<HTMLSelectElement>('[data-plan-pillar-shape]');
  const undoButton = q<HTMLButtonElement>('[data-plan-undo]');
  const redoButton = q<HTMLButtonElement>('[data-plan-redo]');
  const hint = q<HTMLElement>('[data-plan-hint]');
  const toolTitle = q<HTMLElement>('[data-plan-tool-title]');
  const storeyBar = q<HTMLElement>('[data-plan-storeys]');
  const shadows = q<HTMLInputElement>('[data-plan-shadows]');
  const styleLights = q<HTMLInputElement>('[data-plan-style-lights]');
  // The level's palette under the finishes' tints of the chosen room, as under every surface colour.
  const levelRoom = () => actions.current();
  levelPaletteFields(context, levelRoom);
  const history = new History<FloorPlan>();
  let plan: FloorPlan = singleRoomPlan();
  /** The whole plan with its storeys (PL-5); `plan` is the storey being edited, `storey` its number. */
  let whole: FloorPlan = plan;
  let storey = 0;
  /** The whole plan with the storey being edited put back. */
  const full = () => withStorey(whole, storey, plan);
  let routes: ReturnType<typeof routesOf> = [];
  let mode: Tool = 'rect';
  let panel: Panel | undefined;
  let openingKind: OpeningKind = 'passage';
  /** Look of the next opening (ADR 0084): a kit model, kept when it fits the kind and the wall. */
  let openingLook: DoorLook | undefined;
  /** Look of the next lamp (ADR 0085); undefined: the lamp of the room's style. */
  let lampLook: LampLook | undefined;
  /** The lamp the lamp tool would place under the pointer, and whether it may. */
  let lampHover: { x: number; z: number; ok: boolean } | undefined;
  let selection: Selection;
  let view: PlanView = { x: 0, z: 0, scale: 30 };
  /** The stroke in progress, or the opening under the pointer before a click. */
  let stroke: { from: [number, number]; to: [number, number]; result: Stroke; pointer?: number } | undefined;
  /** A hand drag in progress: what moves, the plan before it, and whether it changed. */
  let drag: { pointer: number; base: FloorPlan; kind: 'room' | 'pillar' | 'partition'; id: string; dx: number; dz: number }
    | { pointer: number; base: FloorPlan; kind: 'wall'; run: WallRun }
    | { pointer: number; base: FloorPlan; kind: 'ductPoint'; id: string; index: number }
    | { pointer: number; base: FloorPlan; kind: 'duct'; id: string; dx: number; dz: number }
    | { pointer: number; base: FloorPlan; kind: 'door'; id: string }
    | { pointer: number; base: FloorPlan; kind: 'lamp'; id: string; dx: number; dz: number } | undefined;
  let panning: { pointer: number; x: number; y: number } | undefined;
  /** A teleport being dragged from one duct to another (PL-11). */
  let link: { pointer: number; from: string; start: [number, number]; to: [number, number]; portal?: string; fromEnd?: 0 | 1 } | undefined;
  /**
   * Corners clicked with the walls tool, and the corner under the pointer: a room of any shape
   * (started in the void, closed on its first corner) or an interior wall (started in a room,
   * validated with Entrée).
   */
  let path: [number, number][] | undefined;
  let pathHover: [number, number] | undefined;
  /** The pillar the pillar tool would place under the pointer, and whether it may. */
  let pillarHover: { x: number; z: number; size: number; ok: boolean } | undefined;
  /** Why the last gesture was refused, shown until the next change. */
  let refusal = '';
  let spaceDown = false;
  /**
   * A teleport asked for from the card of a duct (greg, réponse 171): the next click on a duct
   * is where R-01 comes out (from a dead end: the very point clicked).
   */
  let pendingLink: { from: string; fromEnd?: 0 | 1 } | undefined;
  /** The selection the column last showed (a new one closes the level's settings). */
  let lastChosen = '';

  const size = () => ({ width: canvas.width, height: canvas.height });
  /** The drawing buffer follows the size on screen (one pixel per CSS pixel): no distortion. */
  function resize() {
    const width = Math.max(200, Math.round(canvas.clientWidth));
    const height = Math.max(150, Math.round(canvas.clientHeight));
    if (canvas.width === width && canvas.height === height) return false;
    canvas.width = width;
    canvas.height = height;
    return true;
  }
  new ResizeObserver(() => { if (dialog.open && resize()) draw(); }).observe(canvas);
  const step = () => Number(grid.value);
  /** Pixel distances turned into metres at the current zoom. */
  const metres = (pixels: number) => pixels / view.scale;
  /** The point of the chosen duct under the pointer (PL-19), within 10 pixels. */
  function ductHandleAt([x, z]: readonly [number, number]): { id: string; index: number } | undefined {
    if (selection?.kind !== 'duct') return undefined;
    const id = selection.id;
    const duct = plan.ducts.find(item => item.id === id);
    const index = duct?.points.findIndex(point => Math.hypot(point[0] - x, point[1] - z) <= metres(10)) ?? -1;
    return index >= 0 ? { id, index } : undefined;
  }
  /** The side of the chosen duct nearest the pointer (PL-19), within half its width and 6 pixels. */
  function ductSideAt([x, z]: readonly [number, number]): { id: string; side: number } | undefined {
    if (selection?.kind !== 'duct') return undefined;
    const id = selection.id;
    const duct = plan.ducts.find(item => item.id === id);
    if (!duct) return undefined;
    for (let side = 0; side < duct.points.length - 1; side++) {
      const [a, b] = [duct.points[side]!, duct.points[side + 1]!];
      const within = (value: number, p: number, q: number) => value >= Math.min(p, q) - 1e-6 && value <= Math.max(p, q) + 1e-6;
      const reach = 0.3 + metres(6);
      if (Math.abs(a[1] - b[1]) < 1e-6 ? within(x, a[0], b[0]) && Math.abs(z - a[1]) <= reach : within(z, a[1], b[1]) && Math.abs(x - a[0]) <= reach) return { id, side };
    }
    return undefined;
  }
  const room = () => (selection?.kind === 'room' ? plan.rooms.find(item => item.id === (selection as { id: string }).id) : undefined);
  const door = () => (selection?.kind === 'door' ? plan.doors.find(item => item.id === (selection as { id: string }).id) : undefined);
  const pillar = () => (selection?.kind === 'pillar' ? plan.pillars.find(item => item.id === (selection as { id: string }).id) : undefined);
  const ductChosen = () => (selection?.kind === 'duct' ? plan.ducts.find(item => item.id === (selection as { id: string }).id) : undefined);
  const portalChosen = () => (selection?.kind === 'portal' ? plan.portals.find(item => item.id === (selection as { id: string }).id) : undefined);
  const hatchBoxes = [...dialog.querySelectorAll<HTMLInputElement>('[data-plan-duct-hatch]')];
  const ductHeightPick = dialog.querySelector<HTMLInputElement>('[data-plan-duct-height]')!;
  const newDuctHeight = () => clampDuctHeight(ductHeightPick.valueAsNumber);
  const ductLookPick = dialog.querySelector<HTMLSelectElement>('[data-plan-duct-look]')!;
  const ductLightPick = dialog.querySelector<HTMLInputElement>('[data-plan-duct-light]')!;
  const newDuctStyle = () => ({ look: ductLookPick.value as DuctLook, light: ductLightPick.checked });
  const ductElevationPick = dialog.querySelector<HTMLSelectElement>('[data-plan-duct-elevation]')!;
  const newDuctElevation = () => Number(ductElevationPick.value);
  const hatches = (): [boolean, boolean] => [hatchBoxes[0]?.checked === true, hatchBoxes[1]?.checked === true];
  const partition = () => (selection?.kind === 'partition' ? plan.partitions.find(item => item.id === (selection as { id: string }).id) : undefined);
  /** Whether a room has lamps placed one by one. */
  const hasOwnLamps = (from: FloorPlan, roomId: string) => from.lamps.some(item => roomAt(from, item.x, item.z)?.id === roomId);
  /** The chosen lamp, generated or placed, by its entity id. */
  const lamp = () => (selection?.kind === 'lamp' ? planLamps(plan).find(item => item.entity === (selection as { id: string }).id) : undefined);
  /** The lamps are drawn (and picked) with the « Lumière » tool. */
  const lampsShown = () => mode === 'lamp';
  const groundOf = (event: MouseEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return toGround(view, size(), (event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
  };
  const pixelOf = (event: MouseEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height];
  };

  function fit() {
    view = fitView(size(), planBounds(plan), 2);
    draw();
  }

  /**
   * What the corners draw: an interior wall when the path starts in a room (its first side, once
   * there is one, runs inside a room), else a room of any shape.
   */
  function pathKind(points: readonly [number, number][]): 'room' | 'interior' | 'duct' {
    if (mode === 'duct') return 'duct';
    const [a, b] = points;
    if (!a) return 'room';
    if (b) return roomAt(plan, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) ? 'interior' : 'room';
    // One corner: in a room, or on one of its walls (a room just beside it).
    return [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([dx, dz]) => roomAt(plan, a[0] + dx!, a[1] + dz!)) ? 'interior' : 'room';
  }
  /** The path with the corner under the pointer, and what closing it there would give. */
  function pathOverlay() {
    if (!path) return {};
    const shown = pathHover ? [...path, pathHover] : path;
    if (pathKind(shown) === 'duct') return { path: shown, pathInterior: true, pathDuct: true, pathResult: shown.length >= 2 ? interpretDuct(plan, shown, hatches(), newDuctHeight(), newDuctElevation(), newDuctStyle()) : undefined };
    if (pathKind(shown) === 'interior') return { path: shown, pathInterior: true, pathResult: shown.length >= 2 ? interpretPartition(plan, shown) : undefined };
    return { path: shown, pathResult: shown.length >= 3 ? interpretPolygon(plan, shown, { model: modelRoom() }) : undefined };
  }

  /** The arrow of the teleport being dragged: green over another duct. */
  function linkOverlay() {
    if (!link) return undefined;
    const over = ductAt(...link.to);
    if (link.fromEnd !== undefined) {
      const from = plan.ducts.find(item => item.id === link!.from);
      const start = from ? (link.fromEnd ? from.points.at(-1)! : from.points[0]!) : link.start;
      const ok = Boolean(over) && !('reason' in portalPlacement(plan.ducts, { from: link.from, to: over!.id, fromEnd: link.fromEnd, at: [link.to[0], link.to[1]] }));
      return { from: [start[0], start[1]] as [number, number], to: link.to, ok };
    }
    return { from: link.start, to: link.to, ok: Boolean(over && over.id !== link.from) };
  }
  /** The duct under a point of the plan, a few pixels around it. */
  function ductAt(x: number, z: number) {
    if (!ductsShown()) return undefined;
    const reach = metres(6);
    return plan.ducts.find(item => ductFootprint(item).some(box =>
      x >= box.x - reach && x <= box.x + box.width + reach && z >= box.z - reach && z <= box.z + box.depth + reach));
  }
  /** The teleport arrow under a point: its line within a few pixels. */
  function portalAt(x: number, z: number) {
    if (!ductsShown()) return undefined;
    const reach = metres(7);
    return plan.portals.find(item => {
      const line = portalArrow(plan.ducts, item);
      if (!line) return false;
      const [ax, az] = line.from;
      const [dx, dz] = [line.to[0] - ax, line.to[1] - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(ax + dx * t - x, az + dz * t - z) <= reach;
    });
  }

  /** Marks of the links to other storeys (PL-6b, PL-6c; greg's answer 121) on the storey shown. */
  function storeyLinks() {
    if (storeyCount(whole) < 2 || !ductsShown()) return [];
    const all = full();
    const byId = new Map(all.ducts.map(item => [item.id, item] as const));
    const links: { at: readonly [number, number]; text: string; hole?: { x: number; z: number; width: number; depth: number } }[] = [];
    for (const portal of all.portals) {
      const [from, to] = [byId.get(portal.from), byId.get(portal.to)];
      if (!from || !to || (from.storey ?? 0) === (to.storey ?? 0) || portal.fromEnd === undefined) continue;
      const [here, there] = [from.storey ?? 0, to.storey ?? 0];
      const way = there > here ? '↑' : '↓';
      const fall = storeyFall(all, portal);
      if (here === storey) {
        links.push({ at: ductEnds(from)[portal.fromEnd]!.point, text: `${way} ${fall ? 'chute vers' : 'vers'} ${storeyLabel(all, there)} : ${to.id}`, ...(fall ? { hole: fall.hole } : {}) });
      } else if (there === storey) {
        const at = fall ? [fall.hole.x + fall.hole.width / 2, fall.hole.z + fall.hole.depth / 2] as const : portal.at ?? ductMiddle(to);
        links.push({ at, text: `${fall ? 'chute' : 'arrivée'} depuis ${storeyLabel(all, here)} : ${from.id}`, ...(fall ? { hole: fall.hole } : {}) });
      }
    }
    return links;
  }

  function draw() {
    // The routes of the level (cables, pipes, paint) are drawn on the ground storey only.
    drawPlan(ctx, size(), view, ductsShown() ? plan : { ...plan, ducts: [], portals: [] }, { step: step(), below: storey ? storeyPlan(whole, storey - 1) : undefined, selection, routes: storey ? [] : routes, stroke: stroke?.result, from: stroke?.from, to: stroke?.to, pillar: pillarHover, lamp: lampHover, lights: lampsShown(), portalDrag: linkOverlay(), storeyLinks: storeyLinks(), ...pathOverlay() });
    hint.textContent = path
      ? pathKind(path) === 'duct'
        ? `Conduit : ${path.length} point(s). Cliquez le point suivant ; Entrée ou un double-clic valide le conduit ; Échap retire le dernier point.`
        : pathKind(path) === 'interior'
        ? `Mur intérieur : ${path.length} point(s). Cliquez le point suivant ; Entrée ou un double-clic valide le mur ; Échap retire le dernier point.`
        : `Pièce libre : ${path.length} angle(s). Cliquez l’angle suivant ; le premier point, un double-clic ou Entrée ferme la pièce ; Échap retire le dernier angle.`
      : TOOLS[mode].help;
    // One line (the plan never moves under the pointer); the whole text on hover.
    hint.title = hint.textContent;
    canvas.dataset.planPathKind = path ? pathKind(path) : '';
    canvas.dataset.planPath = String(path?.length ?? 0);
    canvas.dataset.planScale = view.scale.toFixed(1);
    canvas.dataset.planCentre = `${view.x.toFixed(3)},${view.z.toFixed(3)}`;
  }

  /** Validation, counts, buttons, side panel, then the context bar of the selection. */
  function refresh() {
    let issues: string[];
    try {
      // The whole building (PL-5): its stairs are checked against the storeys they join.
      issues = checkFloorPlan(full());
    } catch (error) {
      issues = [error instanceof Error ? error.message : String(error)];
    }
    problems.replaceChildren(...[...(refusal ? [refusal] : []), ...issues].map(text => el('li', { textContent: text })));
    const count = issues.length ? undefined : floorPlanEntities(plan).length;
    const lights = issues.length ? 0 : roomLights(plan).length;
    summary.textContent = `${plan.rooms.length} pièce(s), ${plan.doors.length} ouverture(s)${plan.pillars.length ? `, ${plan.pillars.length} pilier(s)` : ''}${lights ? `, ${lights} lumière(s)` : ''}${count !== undefined ? ` · ${count}/${MAX_STRUCTURE} éléments` : ''}${issues.length ? ` · ⚠ ${issues.length}` : ''}`;
    canvas.dataset.planRooms = String(plan.rooms.length);
    canvas.dataset.planDoors = String(plan.doors.length);
    canvas.dataset.planPillars = String(plan.pillars.length);
    canvas.dataset.planStairs = String(plan.stairs.length);
    canvas.dataset.planPartitions = String(plan.partitions.length);
    canvas.dataset.planDucts = String(plan.ducts.length);
    canvas.dataset.planDuctsShown = String(ductsShown());
    canvas.dataset.planPortals = plan.portals.map(item => `${item.from}${item.fromEnd !== undefined ? `#${item.fromEnd}` : ''}>${item.to}${item.both ? '<' : ''}`).join(',');
    canvas.dataset.planLamps = String(plan.lamps.length);
    canvas.dataset.planLights = String(lights);
    canvas.dataset.planValid = String(!issues.length);
    canvas.dataset.planSelection = selection ? selection.kind === 'wall' ? `wall:${selection.run.axis}:${fixed(selection.run.line)}` : `${selection.kind}:${selection.id}${selection.point !== undefined ? `#${selection.point}` : ''}` : '';
    // The points of the chosen duct (PL-19), for the tests.
    const chosenId = selection?.kind === 'duct' ? selection.id : undefined;
    const chosenDuct = chosenId ? plan.ducts.find(item => item.id === chosenId) : undefined;
    canvas.dataset.planDuctPoints = chosenDuct ? chosenDuct.points.map(point => point.map(fixed).join(' ')).join(',') : '';
    create.disabled = issues.length > 0;
    renderStoreys();
    apply.disabled = issues.length > 0 || !actions.current();
    height.value = String(plan.height);
    wall.value = String(plan.wall);
    shadows.checked = Boolean(plan.ambience?.shadows);
    q<HTMLElement>('[data-plan-light-count]').textContent = `${lights} lumière(s) dans ${plan.rooms.filter(item => item.lights || hasOwnLamps(plan, item.id)).length} pièce(s) éclairée(s) sur ${plan.rooms.length}.`;
    const target = room();
    q<HTMLElement>('[data-plan-style-target]').textContent = target ? `S’applique à « ${target.label} ». Sans pièce choisie, à toutes les pièces.` : 'S’applique à toutes les pièces. Choisissez une pièce avec la Main pour ne changer qu’elle.';
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-style]')) {
      button.setAttribute('aria-pressed', String(target ? target.theme === button.dataset.planStyle : plan.rooms.every(item => item.theme === button.dataset.planStyle)));
    }
    undoButton.disabled = !history.canUndo;
    redoButton.disabled = !history.canRedo;
    buildContext();
    draw();
  }

  /** A finished change: validated by the schema, one undo step. */
  function change(next: unknown) {
    const parsed = floorPlanSchema.safeParse(next);
    if (!parsed.success) {
      problems.replaceChildren(el('li', { textContent: 'Valeur hors limites : vérifiez les dimensions (1 à 100 m, hauteur 2 à 8 m).' }));
      return;
    }
    history.record(plan);
    plan = parsed.data;
    refusal = '';
    refresh();
  }
  function travel(direction: 'undo' | 'redo') {
    const next = direction === 'undo' ? history.undo(plan) : history.redo(plan);
    if (!next) return;
    plan = next;
    // The selection may no longer exist.
    if (selection?.kind === 'room' && !room()) selection = undefined;
    if (selection?.kind === 'door' && !door()) selection = undefined;
    if (selection?.kind === 'pillar' && !pillar()) selection = undefined;
    if (selection?.kind === 'partition' && !partition()) selection = undefined;
    if (selection?.kind === 'duct' && !ductChosen()) selection = undefined;
    if (selection?.kind === 'portal' && !portalChosen()) selection = undefined;
    if (selection?.kind === 'lamp' && !lamp()) selection = undefined;
    if (selection?.kind === 'wall') selection = undefined;
    refresh();
  }

  function setMode(next: Tool) {
    mode = next;
    // The duct tool shows the ducts again (they were hidden to lighten the plan).
    if (next === 'duct' && !ductsShown()) showDucts(true);
    pendingLink = undefined;
    stroke = undefined;
    path = undefined;
    pathHover = undefined;
    pillarHover = undefined;
    lampHover = undefined;
    link = undefined;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.setAttribute('aria-pressed', String(button.dataset.planMode === next));
    // The options of the tool; the bar keeps its height, so the plan never moves under the pointer.
    q<HTMLElement>('[data-plan-doorbar]').hidden = next !== 'door';
    q<HTMLElement>('[data-plan-pillarbar]').hidden = next !== 'pillar';
    q<HTMLElement>('[data-plan-lampbar]').hidden = next !== 'lamp';
    q<HTMLElement>('[data-plan-ductbar]').hidden = next !== 'duct';
    canvas.dataset.planTool = next;
    // The left menu (greg 2026-12-10): the name of the tool, its help, then its settings.
    q<HTMLElement>('[data-plan-tool-panel]').toggleAttribute('data-plan-hand', next === 'hand');
    toolTitle.replaceChildren(el('span', { innerHTML: icon(TOOLS[next].icon) }), document.createTextNode(` ${TOOLS[next].label}`));
    // A tool chosen: its settings take the column (the panel closes).
    if (panel) setPanel(undefined);
    else layoutSide();
    draw();
  }
  /**
   * The left column shows one thing at a time (réponse 174): the open panel (Styles, Niveau),
   * else the card of the chosen element, else the settings of the tool.
   */
  function layoutSide() {
    for (const section of dialog.querySelectorAll<HTMLElement>('[data-plan-side-panel]')) section.hidden = section.dataset.planSidePanel !== panel;
    q<HTMLElement>('[data-plan-tool-panel]').hidden = Boolean(panel || selection);
    context.hidden = Boolean(panel || !selection);
    q<HTMLElement>('[data-plan-side]').dataset.planShows = panel ?? (selection ? 'card' : 'tool');
  }
  // The kinds and looks of the next opening, in pictures: every one (the wall is not known yet).
  const toolPicker = doorPicker(pick => {
    // Another look only: the width chosen stays.
    if (pick.kind === openingKind) setLook(pick.look);
    else setKind(pick.kind, pick.look);
  });
  q<HTMLElement>('[data-plan-door-picker]').append(toolPicker.element);
  // The lamp to place, in pictures: the room's style first, then each kit lamp.
  const toolLamps = lampPicker(look => { lampLook = look; }, { theme: true });
  q<HTMLElement>('[data-plan-lamp-picker]').append(toolLamps.element);
  /** The look of the next opening, when it fits its kind. */
  function setLook(look: DoorLook | undefined) {
    openingLook = look && DOOR_LOOK_SPECS[look].kinds.includes(openingKind) ? look : undefined;
    toolPicker.set({ kind: openingKind, look: openingLook }, undefined);
  }
  function setKind(kind: OpeningKind, look = openingLook) {
    openingKind = kind;
    openingWidth.value = String(OPENING_DEFAULTS[kind].width);
    autoDoor.disabled = !LEAF_KINDS.includes(kind);
    setLook(look);
  }
  /** Opens a side panel, or closes it when it is the open one. */
  function setPanel(next: Panel | undefined) {
    panel = next;
    layoutSide();
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-panel]')) button.setAttribute('aria-pressed', String(button.dataset.planPanel === next));
    // The canvas is narrower or wider: its buffer follows before the next drawing.
    resize();
    draw();
  }
  /** A tool picked by the author: its settings take the column, so another tool drops the selection. */
  function pickTool(next: Tool) {
    if (next !== 'hand' && selection) {
      selection = undefined;
      setMode(next);
      refresh();
    } else setMode(next);
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.onclick = () => pickTool(button.dataset.planMode as Tool);
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-panel]')) button.onclick = () => setPanel(panel === button.dataset.planPanel ? undefined : button.dataset.planPanel as Panel);

  /** The finishes of a new room: the chosen one, the last one, or on an empty storey the last of the plan. */
  function modelRoom(): PlanRoom | undefined {
    const model = room() ?? plan.rooms.at(-1) ?? whole.rooms.at(-1);
    if (!model) return undefined;
    const copy = { ...model };
    delete copy.storey;
    return copy;
  }
  const strokeOptions = () => ({
    step: step(), reach: Math.max(0.12, metres(8)), click: Math.max(0.1, metres(6)), opening: openingKind, look: openingLook,
    width: Number.isFinite(openingWidth.valueAsNumber) ? openingWidth.valueAsNumber : OPENING_DEFAULTS[openingKind].width,
    model: modelRoom(),
  });
  /** What a stroke gives with the current tool: each tool keeps its own results (and refusals). */
  function forTool(result: Stroke): Stroke {
    if (result.kind === 'none') return result;
    if (result.kind === 'invalid') {
      const fits = mode === 'door' ? Boolean(result.segment) : mode === 'rect' ? Boolean(result.rects) : mode === 'walls' && !result.segment && !result.rects;
      return fits ? result : { kind: 'none' };
    }
    const allowed: Record<Tool, readonly Stroke['kind'][]> = { hand: [], pillar: [], lamp: [], duct: [], stairs: [], rect: ['room', 'grow', 'notch'], walls: ['partition'], door: ['opening'] };
    return allowed[mode].includes(result.kind) ? result : { kind: 'none' };
  }
  const read = (from: [number, number], to: [number, number]) => forTool(interpretStroke(plan, from, to, strokeOptions()));

  /** A ground point on the grid. */
  const snapped = (point: [number, number]): [number, number] => [fixed(snapTo(point[0], step())), fixed(snapTo(point[1], step()))];
  /** The next corner of the path: on the grid, straight along X or Z from the last one. */
  const cornerAt = (point: [number, number]): [number, number] => {
    const last = path?.at(-1);
    return last ? nextCorner(last, snapped(point)) as [number, number] : snapped(point);
  };
  /**
   * Ends the path (Entrée, double-click): a room closes (with the corner it needs), an interior
   * wall is built as drawn; or says why it cannot.
   */
  function closePath() {
    if (!path) return;
    const corners = path;
    const kind = pathKind(corners);
    const interior = kind === 'interior';
    path = undefined;
    pathHover = undefined;
    const result = kind === 'duct' ? interpretDuct(plan, corners, hatches(), newDuctHeight(), newDuctElevation(), newDuctStyle()) : interior ? interpretPartition(plan, corners)
      : corners.length >= 2 ? interpretPolygon(plan, corners, { model: modelRoom() }) : undefined;
    if (result?.kind === 'room') {
      change(result.plan);
      selection = { kind: 'room', id: result.id };
    } else if (result?.kind === 'interior') {
      change(result.plan);
      selection = { kind: 'partition', id: result.id };
    } else if (result?.kind === 'duct') {
      change(result.plan);
      selection = { kind: 'duct', id: result.id };
    } else if (result?.kind === 'split') {
      // The wall closed part of the room off: the new room is chosen (PL-9).
      change(result.plan);
      selection = { kind: 'room', id: result.id };
    } else if (result?.kind === 'invalid') refusal = result.reason;
    refresh();
  }
  /** A click while drawing a path: a new corner, or the first one again to close a room. */
  function addCorner(point: [number, number]) {
    if (!path) return;
    const first = path[0]!;
    if (pathKind(path) === 'room' && path.length >= 3 && Math.hypot(point[0] - first[0], point[1] - first[1]) <= Math.max(metres(10), step() / 2)) {
      closePath();
      return;
    }
    const corner = cornerAt(point);
    const last = path.at(-1)!;
    if (Math.abs(corner[0] - last[0]) > 1e-6 || Math.abs(corner[1] - last[1]) > 1e-6) path.push(corner);
    draw();
  }

  /** The pillar the tool would place at a ground point, and why it may not. */
  function pillarAt(point: [number, number]) {
    const side = Number.isFinite(pillarSize.valueAsNumber) ? Math.min(2, Math.max(0.1, pillarSize.valueAsNumber)) : 0.3;
    const [x, z] = [fixed(snapTo(point[0], step() / 2)), fixed(snapTo(point[1], step() / 2))];
    const shape = pillarShape.value as PillarShape;
    const next = { ...plan, pillars: [...plan.pillars, { id: nextId('pilier', plan.pillars), x, z, size: side, ...(shape === 'square' ? {} : { shape }) }] };
    const before = checkFloorPlan({ ...plan, stairs: [] }).length;
    const issues = checkFloorPlan({ ...next, stairs: [] });
    const reason = !roomAt(plan, x, z) ? 'Un pilier se pose dans une pièce.' : issues.length > before ? issues.at(-1)! : '';
    return { x, z, size: side, next, reason };
  }

  /** The lamp under a ground point (its bar for a long one), if any. */
  function lampNear(x: number, z: number) {
    const reach = Math.max(metres(10), 0.15);
    return planLamps(plan).find(item => {
      const spec = LAMP_LOOK_SPECS[item.look];
      const [w, d] = spec.long ? (item.turn ? [spec.size[2], spec.size[0]] : [spec.size[0], spec.size[2]]) : [0, 0];
      return Math.abs(item.x - x) <= w / 2 + reach && Math.abs(item.z - z) <= d / 2 + reach;
    });
  }
  /** The lamp the tool would place at a ground point, and why it may not. */
  function lampAt(point: [number, number]) {
    const at: [number, number] = [fixed(snapTo(point[0], step() / 2)), fixed(snapTo(point[1], step() / 2))];
    return { at, result: placeLamp(plan, at, lampLook) };
  }
  /** The stairs whose footprint holds a ground point (PL-6a). */
  function stairsAt(x: number, z: number) {
    return plan.stairs.find(item => {
      const { rect } = stairsShape(plan, item);
      return x >= rect.x && x <= rect.x + rect.width && z >= rect.z && z <= rect.z + rect.depth;
    });
  }
  /**
   * The stairs tool (PL-6a): a click on stairs turns them a quarter; a click in a room of a storey
   * with one above sets stairs there, along the room's longer side, towards its middle.
   */
  function placeStairs(point: [number, number]) {
    const turned = stairsAt(...point);
    const order = ['+x', '+z', '-x', '-z'] as const;
    if (turned) {
      const direction = order[(order.indexOf(turned.direction) + 1) % 4]!;
      change({ ...plan, stairs: plan.stairs.map(item => (item === turned ? { ...item, direction } : item)) });
      selection = { kind: 'stairs', id: turned.id };
      return;
    }
    if (storey + 1 >= storeyCount(whole)) {
      refusal = 'Escalier : ajoutez d’abord un étage au-dessus (« Ajouter un étage »).';
      return;
    }
    const inside = roomAt(plan, point[0], point[1]);
    if (!inside) {
      refusal = 'Escalier : cliquez dans une pièce.';
      return;
    }
    const alongX = inside.width >= inside.depth;
    const centre = alongX ? inside.x + inside.width / 2 : inside.z + inside.depth / 2;
    const direction = alongX ? (point[0] <= centre ? '+x' : '-x') : (point[1] <= centre ? '+z' : '-z');
    const [x, z] = [fixed(snapTo(point[0], step() / 2)), fixed(snapTo(point[1], step() / 2))];
    const next = { ...plan, stairs: [...plan.stairs, { id: nextId('escalier', [...whole.stairs, ...plan.stairs]), x, z, direction, width: 1, steps: 'human' as const }] };
    const issues = checkFloorPlan(withStorey(whole, storey, floorPlanSchema.parse(next))).filter(problem => problem.startsWith('Escalier'));
    if (issues.length) {
      refusal = issues[0]!;
      return;
    }
    change(next);
    selection = { kind: 'stairs', id: next.stairs.at(-1)!.id };
  }

  /** Hand: the pillar under the pointer, the opening, then the wall, then the room. */
  function pick(x: number, z: number): Selection {
    const reach = metres(6);
    const light = lampsShown() ? lampNear(x, z) : undefined;
    if (light) return { kind: 'lamp', id: light.entity };
    const post = plan.pillars.find(item => Math.abs(item.x - x) <= item.size / 2 + reach && Math.abs(item.z - z) <= item.size / 2 + reach);
    if (post) return { kind: 'pillar', id: post.id };
    const steps = stairsAt(x, z);
    if (steps) return { kind: 'stairs', id: steps.id };
    const near = plan.doors.find(item => Math.hypot(item.x - x, item.z - z) <= Math.max(metres(10), item.width / 2));
    if (near) return { kind: 'door', id: near.id };
    const jump = portalAt(x, z);
    if (jump) return { kind: 'portal', id: jump.id };
    const tunnel = ductAt(x, z);
    if (tunnel) return { kind: 'duct', id: tunnel.id };
    const inner = plan.partitions.find(item => partitionBoxes(plan, item).some(box =>
      x >= box.x - reach && x <= box.x + box.width + reach && z >= box.z - reach && z <= box.z + box.depth + reach));
    if (inner) return { kind: 'partition', id: inner.id };
    const run = wallAt(plan, x, z, Math.max(0.12, metres(8)));
    if (run) return { kind: 'wall', run };
    const under = roomAt(plan, x, z);
    return under ? { kind: 'room', id: under.id } : undefined;
  }

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('dblclick', event => {
    if (path) return closePath();
    // On a side of the chosen duct, with the hand: a point more (PL-19).
    if (mode !== 'hand') return;
    const at = ductSideAt(groundOf(event));
    if (!at) return;
    const [x, z] = groundOf(event);
    const added = insertDuctPoint(plan, at.id, at.side, [fixed(snapTo(x, step() / 2)), fixed(snapTo(z, step() / 2))]);
    if ('reason' in added) refusal = added.reason;
    else {
      change(added.plan);
      selection = { kind: 'duct', id: at.id, point: added.index };
    }
    refresh();
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const [px, pz] = pixelOf(event);
    view = zoomAt(view, size(), event.deltaY < 0 ? 1.2 : 1 / 1.2, px, pz);
    draw();
  }, { passive: false });

  canvas.addEventListener('pointerdown', event => {
    canvas.focus();
    // Navigation is not a tool: right or middle button, or Space held, slides the view.
    if (event.button === 1 || event.button === 2 || spaceDown) {
      panning = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button !== 0) return;
    const point = groundOf(event);
    // The head of a teleport's arrow (hand or Téléportation tool): dragged to another duct, R-01
    // comes out of that one (PL-10c).
    if (pendingLink) {
      // The teleport asked for in the duct's card: this click is where R-01 comes out.
      const asked = pendingLink;
      pendingLink = undefined;
      const target = ductAt(...point);
      if (!target || target.id === asked.from) refusal = 'Téléportation : cliquez sur un autre conduit, là où R-01 doit ressortir (reprenez « + Téléportation » dans la fiche).';
      else dropLink({ from: asked.from, ...(asked.fromEnd !== undefined ? { fromEnd: asked.fromEnd } : {}) }, point, target);
      refresh();
      return;
    }
    if (mode === 'hand' && !path) {
      const head = plan.portals.map(item => ({ item, line: portalArrow(plan.ducts, item) }))
        .find(({ line }) => line && Math.hypot(line.to[0] - point[0], line.to[1] - point[1]) <= metres(12));
      if (head?.line) {
        selection = { kind: 'portal', id: head.item.id };
        link = { pointer: event.pointerId, from: head.item.from, start: [head.line.from[0], head.line.from[1]], to: point, portal: head.item.id, ...(head.item.fromEnd !== undefined ? { fromEnd: head.item.fromEnd } : {}) };
        canvas.setPointerCapture(event.pointerId);
        refresh();
        return;
      }
    }
    if ((mode === 'walls' || mode === 'duct') && path) {
      addCorner(point);
      return;
    }
    if (mode === 'lamp') {
      // On a lamp: choose it (and drag it); elsewhere in a room: a new lamp.
      const near = lampNear(...point);
      if (near) {
        selection = { kind: 'lamp', id: near.entity };
        drag = { pointer: event.pointerId, base: plan, kind: 'lamp', id: near.entity, dx: near.x - point[0], dz: near.z - point[1] };
        canvas.setPointerCapture(event.pointerId);
      } else {
        const { result } = lampAt(point);
        if ('reason' in result) refusal = result.reason;
        else {
          change(result.plan);
          selection = { kind: 'lamp', id: result.entity };
        }
      }
      lampHover = undefined;
      refresh();
      return;
    }
    if (mode === 'stairs') {
      placeStairs(point);
      refresh();
      return;
    }
    if (mode === 'pillar') {
      const placed = pillarAt(point);
      if (placed.reason) refusal = placed.reason;
      else {
        change(placed.next);
        selection = { kind: 'pillar', id: placed.next.pillars.at(-1)!.id };
      }
      refresh();
      return;
    }
    if (mode !== 'hand') {
      stroke = { from: point, to: point, result: read(point, point), pointer: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      draw();
      return;
    }
    // A point of the chosen duct (PL-19): chosen, and dragged.
    const handle = ductHandleAt(point);
    if (handle) {
      selection = { kind: 'duct', id: handle.id, point: handle.index };
      drag = { pointer: event.pointerId, base: plan, kind: 'ductPoint', id: handle.id, index: handle.index };
      canvas.setPointerCapture(event.pointerId);
      refresh();
      return;
    }
    // A side of the chosen duct clicked (PL-21): the spot where « + Ouverture » puts one.
    const sideHit = ductSideAt(point);
    selection = pick(...point);
    if (sideHit && selection?.kind === 'duct' && selection.id === sideHit.id) {
      const side = plan.ducts.find(item => item.id === sideHit.id)!.points;
      const [a, b] = [side[sideHit.side]!, side[sideHit.side + 1]!];
      const at = Math.abs(a[1] - b[1]) < 1e-6 ? Math.abs(point[0] - a[0]) : Math.abs(point[1] - a[1]);
      // Kept clear of the side's bends and ends, where an opening fits.
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const margin = OUTER + OPENING_LENGTH / 2;
      const clear = length < margin * 2 ? length / 2 : Math.min(length - margin, Math.max(margin, at));
      selection = { ...selection, spot: { side: sideHit.side, at: Math.round(clear * 20) / 20 } };
    }
    const chosen = room();
    const post = pillar();
    const inner = partition();
    if (post) drag = { pointer: event.pointerId, base: plan, kind: 'pillar', id: post.id, dx: post.x - point[0], dz: post.z - point[1] };
    else if (inner) drag = { pointer: event.pointerId, base: plan, kind: 'partition', id: inner.id, dx: point[0], dz: point[1] };
    else if (chosen) drag = { pointer: event.pointerId, base: plan, kind: 'room', id: chosen.id, dx: chosen.x - point[0], dz: chosen.z - point[1] };
    else if (selection?.kind === 'wall') drag = { pointer: event.pointerId, base: plan, kind: 'wall', run: selection.run };
    else if (selection?.kind === 'door') drag = { pointer: event.pointerId, base: plan, kind: 'door', id: selection.id };
    // A whole duct, taken anywhere on it but its points (greg 2026-12-10): it slides, on the grid.
    else if (selection?.kind === 'duct') drag = { pointer: event.pointerId, base: plan, kind: 'duct', id: selection.id, dx: point[0], dz: point[1] };
    else if (selection?.kind === 'lamp') {
      const chosenLamp = lamp()!;
      drag = { pointer: event.pointerId, base: plan, kind: 'lamp', id: selection.id, dx: chosenLamp.x - point[0], dz: chosenLamp.z - point[1] };
    }
    if (drag) canvas.setPointerCapture(event.pointerId);
    refresh();
  });

  canvas.addEventListener('pointermove', event => {
    if (panning && event.pointerId === panning.pointer) {
      const rect = canvas.getBoundingClientRect();
      view = panBy(view, (event.clientX - panning.x) * canvas.width / rect.width, (event.clientY - panning.y) * canvas.height / rect.height);
      panning.x = event.clientX;
      panning.y = event.clientY;
      draw();
      return;
    }
    const point = groundOf(event);
    if (link && event.pointerId === link.pointer) {
      link.to = point;
      draw();
      return;
    }
    if ((mode === 'walls' || mode === 'duct') && path) {
      pathHover = cornerAt(point);
      draw();
      return;
    }
    if (mode === 'pillar') {
      const placed = pillarAt(point);
      pillarHover = { x: placed.x, z: placed.z, size: placed.size, ok: !placed.reason };
      draw();
      return;
    }
    if (mode === 'lamp' && !drag) {
      // Over a lamp: it is chosen by a click; elsewhere, where the next one would hang.
      const { at, result } = lampAt(point);
      lampHover = lampNear(...point) ? undefined : { x: at[0], z: at[1], ok: !('reason' in result) };
      draw();
      return;
    }
    if (mode !== 'hand' && mode !== 'lamp') {
      if (stroke?.pointer === event.pointerId) {
        stroke = { ...stroke, to: point, result: read(stroke.from, point) };
      } else if (mode === 'door') {
        // Before a click: the opening this tool would make here (only on a wall).
        const hover = read(point, point);
        stroke = hover.kind === 'opening' || (hover.kind === 'invalid' && hover.segment) ? { from: point, to: point, result: hover } : undefined;
      }
      draw();
      return;
    }
    if (!drag || event.pointerId !== drag.pointer) return;
    try {
      if (drag.kind === 'room') plan = moveRoom(drag.base, drag.id, fixed(snapTo(point[0] + drag.dx, step())), fixed(snapTo(point[1] + drag.dz, step())));
      else if (drag.kind === 'pillar') plan = movePillar(drag.base, drag.id, fixed(snapTo(point[0] + drag.dx, step() / 2)), fixed(snapTo(point[1] + drag.dz, step() / 2)));
      // An interior wall moves by whole grid steps (dx, dz hold where the drag started).
      else if (drag.kind === 'partition') plan = movePartition(drag.base, drag.id, fixed(snapTo(point[0] - drag.dx, step())), fixed(snapTo(point[1] - drag.dz, step())));
      else if (drag.kind === 'lamp') {
        const { dx, dz } = drag;
        const [x, z] = [fixed(snapTo(point[0] + dx, step() / 2)), fixed(snapTo(point[1] + dz, step() / 2))];
        const moved = editLamp(drag.base, drag.id, item => ({ ...item, x, z }));
        // Out of the rooms or over a pillar: the lamp stays at its last good place.
        if (!checkFloorPlan({ ...moved.plan, stairs: [] }).length && moved.entity) {
          plan = moved.plan;
          selection = { kind: 'lamp', id: moved.entity };
        }
      } else if (drag.kind === 'duct') {
        // Refused where the duct cannot go: it stays at its last good place, the reason shown.
        const [dx, dz] = [fixed(snapTo(point[0] - drag.dx, step() / 2)), fixed(snapTo(point[1] - drag.dz, step() / 2))];
        const moved = dx || dz ? moveDuct(drag.base, drag.id, dx, dz) : { plan: drag.base };
        if ('reason' in moved) refusal = moved.reason;
        else {
          plan = moved.plan;
          refusal = '';
        }
      } else if (drag.kind === 'ductPoint') {
        // A point of a duct (PL-19): on the grid; refused where the duct cannot go, it stays put.
        const moved = moveDuctPoint(drag.base, drag.id, drag.index, [fixed(snapTo(point[0], step() / 2)), fixed(snapTo(point[1], step() / 2))]);
        if ('reason' in moved) refusal = moved.reason;
        else {
          plan = moved.plan;
          refusal = '';
        }
      } else if (drag.kind === 'wall') {
        const line = fixed(snapTo(drag.run.axis === 'x' ? point[1] : point[0], step()));
        plan = moveWall(drag.base, drag.run, line);
        selection = { kind: 'wall', run: { ...drag.run, line } };
      } else {
        const opening = drag.base.doors.find(item => item.id === (drag as { id: string }).id);
        const place = opening && doorPlacement(drag.base, opening);
        if (place) plan = slideOpening(drag.base, drag.id, snapTo(place.axis === 'x' ? point[0] : point[1], step() / 2));
      }
    } catch {
      // Out of range (a room under 1 m): the drag stays at its last valid place.
    }
    draw();
  });
  canvas.addEventListener('pointerleave', () => {
    if (!pillarHover && !lampHover) return;
    pillarHover = undefined;
    lampHover = undefined;
    draw();
  });

  canvas.addEventListener('pointerup', event => {
    if (panning && event.pointerId === panning.pointer) {
      panning = undefined;
      return;
    }
    if (link && event.pointerId === link.pointer) {
      const dropped = groundOf(event);
      const drop = link;
      link = undefined;
      dropLink(drop, dropped, ductAt(...dropped));
      refresh();
      return;
    }
    if (mode !== 'hand' && stroke?.pointer === event.pointerId) {
      const { result, from, to } = stroke;
      stroke = undefined;
      const click = Math.hypot(to[0] - from[0], to[1] - from[1]) < strokeOptions().click;
      if (result.kind === 'room' || result.kind === 'partition' || result.kind === 'grow' || result.kind === 'notch') {
        change(result.plan);
        selection = { kind: 'room', id: result.kind === 'room' ? result.id : result.room };
      } else if (result.kind === 'opening') {
        // A door that only a signal opens, when the author asked for it.
        const made = result.plan.doors.find(item => item.id === result.id);
        change(made && LEAF_KINDS.includes(made.kind) && !autoDoor.checked
          ? { ...result.plan, doors: result.plan.doors.map(item => item === made ? { ...item, auto: false } : item) } : result.plan);
        selection = { kind: 'door', id: result.id };
      } else if (result.kind === 'invalid') refusal = result.reason;
      else if (mode === 'duct' && click) {
        // A click: the first point of a ventilation duct (PL-10).
        path = [snapped(from)];
        pathHover = undefined;
        selection = undefined;
      } else if (mode === 'walls' && click) {
        // A click: the first corner of a room of any shape (in the void) or of an interior wall
        // (in a room, or on one of its walls).
        path = [snapped(from)];
        pathHover = undefined;
        selection = undefined;
      } else if (mode === 'walls') refusal = 'Murs : cliquez hors des pièces pour commencer une pièce angle par angle, dans une pièce pour un mur intérieur (Entrée le valide), ou tracez d’un mur à l’autre d’une pièce pour la cloisonner.';
      else if (mode === 'door' && click) refusal = 'Portes et ouvertures : cliquez sur un mur (sur un mur extérieur : une porte ou une chatière, fermées tant qu’aucune pièce n’est derrière).';
      refresh();
      return;
    }
    if (drag && event.pointerId === drag.pointer) {
      const base = drag.base;
      drag = undefined;
      if (plan !== base) {
        const moved = plan;
        plan = base;
        change(moved);
      }
    }
  });

  /**
   * A teleport's arrow let go (or the click asked for in a duct's card) at `dropped`, on `target`:
   * from a dead end, R-01 comes out at that point; an arrow's head changes its arrival; otherwise
   * a new teleport from duct to duct.
   */
  function dropLink(drop: { from: string; portal?: string; fromEnd?: 0 | 1 }, dropped: [number, number], target: ReturnType<typeof ductAt>) {
    const { from, portal, fromEnd } = drop;
    if (fromEnd !== undefined) {
      // A dead end's teleport (PL-14d): R-01 comes out where the arrow was let go, in any duct.
      if (!target) refusal = 'Téléportation : relâchez sur le point d’un conduit où R-01 doit ressortir.';
      else {
        const at: [number, number] = [Math.round(dropped[0] * 20) / 20, Math.round(dropped[1] * 20) / 20];
        const jump = portal ? plan.portals.find(item => item.id === portal) : plan.portals.find(item => item.from === from && item.fromEnd === fromEnd);
        const next = { id: jump?.id ?? nextId('teleport', plan.portals), from, to: target.id, both: false, fromEnd, at };
        const place = portalPlacement(plan.ducts, next);
        if ('reason' in place) refusal = `Téléportation refusée : elle ${place.reason}`;
        else {
          change({ ...plan, portals: jump ? plan.portals.map(item => item === jump ? next : item) : [...plan.portals, next] });
          selection = { kind: 'portal', id: next.id };
        }
      }
      return;
    }
    if (portal) {
      // The arrow's head let go on another duct: the teleport's arrival changes.
      const jump = plan.portals.find(item => item.id === portal);
      if (jump && target && target.id !== from && target.id !== jump.to) {
        const place = portalPlacement(plan.ducts, { from, to: target.id });
        if ('reason' in place) refusal = `Téléportation refusée : elle ${place.reason}`;
        else change({ ...plan, portals: plan.portals.map(item => item === jump ? { ...item, to: target.id } : item) });
      } else if (!target) refusal = 'Téléportation : relâchez la pointe de la flèche sur le conduit d’arrivée.';
      selection = { kind: 'portal', id: portal };
      return;
    }
    if (target && target.id !== from) addPortal(from, target.id);
    else if (!target) refusal = 'Téléportation : relâchez sur le conduit d’arrivée.';
  }

  /** A hidden teleport from one duct to another, where the plan finds a place for it. */
  function addPortal(from: string, to: string) {
    const place = portalPlacement(plan.ducts, { from, to });
    if ('reason' in place) {
      refusal = `Téléportation refusée : elle ${place.reason}`;
      return;
    }
    const same = plan.portals.find(item => (item.from === from && item.to === to) || (item.from === to && item.to === from));
    if (same) {
      selection = { kind: 'portal', id: same.id };
      return;
    }
    const id = nextId('teleport', plan.portals);
    change({ ...plan, portals: [...plan.portals, { id, from, to, both: false }] });
    selection = { kind: 'portal', id };
  }

  canvas.addEventListener('keydown', event => {
    if (event.key === ' ') { spaceDown = true; event.preventDefault(); }
  });
  canvas.addEventListener('keyup', event => { if (event.key === ' ') spaceDown = false; });
  const keys: Record<string, Tool> = { v: 'hand', r: 'rect', m: 'walls', i: 'pillar', o: 'door', d: 'duct', e: 'stairs', l: 'lamp' };
  dialog.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (target !== canvas && target.closest('input, select, textarea')) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') travel(event.shiftKey ? 'redo' : 'undo');
    else if ((event.ctrlKey || event.metaKey) && key === 'y') travel('redo');
    else if (!event.ctrlKey && !event.metaKey && keys[key]) pickTool(keys[key]);
    else if (key === 'f') fit();
    else if (key >= '1' && key <= '5' && mode === 'door') setKind(KINDS[Number(key) - 1]!);
    else if (path && key === 'enter') closePath();
    else if (path && (key === 'escape' || key === 'backspace')) {
      // Back one corner; without any left, the path is dropped.
      path.pop();
      if (!path.length) path = undefined;
      draw();
    } else if (key === 'delete' || key === 'backspace') remove();
    else if (key === 'escape' && pendingLink) {
      pendingLink = undefined;
      refresh();
    } else if (key === 'escape' && (stroke || selection)) {
      // Échap cancels the stroke, then the selection; a second one closes the dialog.
      stroke = undefined;
      selection = undefined;
      refresh();
    } else return;
    event.preventDefault();
  });

  /** Removes the selection: a room, an opening, a pillar, or a wall (its two rooms merge). */
  function remove() {
    if (selection?.kind === 'room' && plan.rooms.length > 1) {
      const id = selection.id;
      const gone = plan.rooms.find(item => item.id === id)!;
      selection = undefined;
      // Its pillars and interior walls go with it.
      change({ ...plan, rooms: plan.rooms.filter(item => item !== gone), pillars: plan.pillars.filter(item => roomAt(plan, item.x, item.z) !== gone),
        partitions: plan.partitions.filter(item => partitionRoom(plan, item) !== gone), lamps: plan.lamps.filter(item => roomAt(plan, item.x, item.z) !== gone) });
    } else if (selection?.kind === 'lamp') {
      const id = selection.id;
      selection = undefined;
      // A generated lamp: its room's other lamps stay, as placed lamps.
      change(editLamp(plan, id, () => undefined).plan);
    } else if (selection?.kind === 'duct' && selection.point !== undefined) {
      // A chosen point (PL-19): only that point goes.
      const { id, point } = selection;
      const next = removeDuctPoint(plan, id, point);
      if ('reason' in next) refusal = next.reason;
      else {
        selection = { kind: 'duct', id };
        change(next.plan);
      }
      refresh();
    } else if (selection?.kind === 'duct') {
      const id = selection.id;
      selection = undefined;
      // Its teleports go with it.
      change({ ...plan, ducts: plan.ducts.filter(item => item.id !== id), portals: plan.portals.filter(item => item.from !== id && item.to !== id) });
    } else if (selection?.kind === 'portal') {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, portals: plan.portals.filter(item => item.id !== id) });
    } else if (selection?.kind === 'stairs') {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, stairs: plan.stairs.filter(item => item.id !== id) });
    } else if (selection?.kind === 'door' || selection?.kind === 'pillar' || selection?.kind === 'partition') {
      const { id, kind } = selection;
      selection = undefined;
      change(kind === 'door' ? { ...plan, doors: plan.doors.filter(item => item.id !== id) }
        : kind === 'pillar' ? { ...plan, pillars: plan.pillars.filter(item => item.id !== id) } : { ...plan, partitions: plan.partitions.filter(item => item.id !== id) });
    } else if (selection?.kind === 'wall') {
      const run = selection.run;
      const between = planSegments(plan).filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < 1e-6 &&
        item.from >= run.from - 1e-6 && item.to <= run.to + 1e-6 && item.before && item.after);
      const pairs = [...new Set(between.map(item => `${item.before!.id}|${item.after!.id}`))];
      try {
        if (pairs.length !== 1) throw new Error('Ce mur sépare plusieurs pièces ou donne sur l’extérieur : il reste. Pour changer la forme d’une pièce, utilisez « Pièce rectangle » (agrandir, entailler).');
        const [a, b] = pairs[0]!.split('|') as [string, string];
        const next = mergeRooms(plan, a, b);
        selection = { kind: 'room', id: a };
        change(next);
      } catch (error) {
        problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
      }
    }
  }

  const updateRoom = (patch: (item: PlanRoom) => PlanRoom) => {
    const chosen = room();
    if (chosen) change({ ...plan, rooms: plan.rooms.map(item => item === chosen ? patch(item) : item) });
  };
  const checkbox = (label: string, checked: boolean, data: string, set: (value: boolean) => void, title = '') => {
    const input = el('input', { type: 'checkbox', checked });
    input.dataset[data] = '';
    input.onchange = () => set(input.checked);
    return el('label', { className: 'floor-plan-check', title }, input, ` ${label}`);
  };

  /** The small bar of the selection: what can be set on it, nothing else. */
  function buildContext() {
    const chosenRoom = room();
    const opening = door();
    const post = pillar();
    const inner = partition();
    // « Plus… » stays open when the bar is drawn again for the same room (a tint just chosen).
    context.dataset.planFor = chosenRoom?.id ?? '';
    context.replaceChildren();
    // Another element chosen on the plan closes the level's settings: its card shows.
    const chosenKey = canvas.dataset.planSelection ?? '';
    if (panel === 'settings' && chosenKey && chosenKey !== lastChosen) panel = undefined;
    lastChosen = chosenKey;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-panel]')) button.setAttribute('aria-pressed', String(button.dataset.planPanel === panel));
    layoutSide();
    // With a creation tool, the card of what it just made; this button (or Échap) brings back the tool.
    if (selection && mode !== 'hand') {
      const back = el('button', { type: 'button', className: 'floor-plan-link', title: 'Revenir aux réglages de l’outil (Échap)' }, `← Réglages de l’outil ${TOOLS[mode].label}`);
      back.dataset.planBackTool = '';
      back.onclick = () => {
        selection = undefined;
        refresh();
      };
      context.append(back);
    }
    const trash = el('button', { type: 'button', className: 'icon-button', title: 'Supprimer (Suppr)', ariaLabel: 'Supprimer' }, '🗑');
    trash.onclick = () => remove();
    const stairsId = selection?.kind === 'stairs' ? selection.id : undefined;
    const stairsChosen = stairsId ? plan.stairs.find(item => item.id === stairsId) : undefined;
    // Every card of the left menu (greg 2026-12-10): a title, labelled groups, deleting last.
    const group = (title: string, ...children: (Node | string)[]) => el('div', { className: 'floor-plan-field-group' }, el('b', {}, title), ...children);
    const heading = (text: string) => el('span', {}, text);
    const deleting = (text: string) => {
      trash.textContent = `🗑 ${text}`;
      trash.className = 'floor-plan-danger';
      return el('div', { className: 'floor-plan-actions-grid' }, trash);
    };
    if (chosenRoom) {
      const name = el('input', { value: chosenRoom.label, maxLength: 40, ariaLabel: 'Nom de la pièce' });
      name.dataset.planRoomLabel = '';
      name.onchange = () => { if (name.value.trim()) updateRoom(item => ({ ...item, label: name.value.trim() })); };
      // The style of the room in pictures (greg 2026-12-10): floor, walls and ceiling of each theme.
      const theme = el('div', { className: 'floor-plan-theme-cards', role: 'group', ariaLabel: 'Style de la pièce' });
      for (const id of Object.keys(ROOM_THEMES) as RoomTheme[]) {
        const card = el('button', { type: 'button', title: `Sol, murs et plafond « ${ROOM_THEMES[id].label} »` },
          el('span', { className: 'floor-plan-swatches' }, ...(['floor', 'walls', 'ceiling'] as const).map(part => el('i', { style: `background:${swatch(ROOM_THEMES[id][part])}` }))),
          el('span', {}, ROOM_THEMES[id].label));
        card.dataset.planThemeCard = id;
        card.setAttribute('aria-pressed', String(chosenRoom.theme === id));
        card.onclick = () => change(applyRoomTheme(plan, chosenRoom.id, id));
        theme.append(card);
      }
      // The ceiling lamps by preset (MS-3, docs/78): kind, lamp, automatic layout.
      const lit = ceilingLightsPanel(plan, chosenRoom, patch => updateRoom(item => ({ ...item, ...patch })));
      // Light mode of the room (EX-1): its lamps and the colour of its ambience.
      const mode = el('select', { ariaLabel: 'Éclairage de la pièce', title: 'Couleur et force de la lumière dans la pièce : ses lampes et son ambiance' });
      mode.dataset.planRoomLight = '';
      mode.append(new Option('Éclairage du thème', ''), ...Object.entries(ROOM_LIGHT_MODES).map(([value, spec]) => new Option(spec.label, value)));
      mode.value = chosenRoom.light ?? '';
      mode.onchange = () => updateRoom(item => {
        const next = { ...item, light: (mode.value || undefined) as RoomLightMode | undefined };
        if (!next.light) delete next.light;
        return next;
      });
      // Skirting boards along the foot of the room's walls (PL-17): none or one of two styles.
      const skirting = el('select', { ariaLabel: 'Plinthes de la pièce', title: 'Plinthes au pied des murs de la pièce : elles s’arrêtent aux ouvertures et autour des conduits' });
      skirting.dataset.planRoomSkirting = '';
      skirting.append(new Option('Sans plinthes', ''), ...Object.entries(SKIRTING_STYLES).map(([value, spec]) => new Option(`Plinthes ${spec.label.toLowerCase()}`, value)));
      skirting.value = chosenRoom.skirting ?? '';
      skirting.onchange = () => updateRoom(item => {
        const next = { ...item, skirting: (skirting.value || undefined) as SkirtingStyle | undefined };
        if (!next.skirting) delete next.skirting;
        return next;
      });
      // ZIA's network in the room (lot Z-4): good by default; the icon of the player's corner shows it.
      const network = el('select', { ariaLabel: 'Réseau de ZIA dans la pièce', title: 'Qualité du réseau de ZIA dans la pièce : bon, moyen (lettres lentes), faible (pas de réponse), coupé (ZIA ne parle que par un haut-parleur)' });
      network.dataset.planRoomZia = '';
      network.append(new Option('Bon (par défaut)', ''), new Option('Moyen', '2'), new Option('Faible', '1'), new Option('Coupé', '0'));
      network.value = chosenRoom.ziaNetwork === undefined || chosenRoom.ziaNetwork === 3 ? '' : String(chosenRoom.ziaNetwork);
      network.onchange = () => updateRoom(item => {
        const next = { ...item, ziaNetwork: network.value === '' ? undefined : Number(network.value) };
        if (next.ziaNetwork === undefined) delete next.ziaNetwork;
        return next;
      });
      // Floor, walls and ceiling in pictures, each among its own presets, their settings in a
      // small dialog (MS-1, MS-2, docs/78). A finish changed by hand: the room is no longer its theme.
      const picker = (side: Side) => surfacePresetPicker(side, chosenRoom[side], next => updateRoom(item => {
        const custom = { ...item, [side]: next };
        delete custom.theme;
        return custom;
      }), { room: levelRoom });
      const floorPicker = picker('floor');
      // A raised floor (PL-10b-3): sills and ramps or stairs at its openings follow.
      const raise = el('select', { ariaLabel: 'Sol surélevé', title: 'Hauteur du sol de la pièce : ses ouvertures vers une pièce plus basse prennent un seuil, et une rampe (jusqu’à 30 cm) ou des marches de l’autre côté' });
      raise.dataset.planRoomRaise = '';
      for (const value of ROOM_RAISES) raise.append(el('option', { value: String(value), textContent: value ? `Sol à ${Math.round(value * 100)} cm` : 'Sol au niveau 0', selected: Math.abs(roomRaise(chosenRoom) - value) < 1e-6 }));
      raise.onchange = () => updateRoom(item => withRoomRaise(plan, item, Number(raise.value)));
      // A ceiling of its own (PL-15): any height from 2 to 8 m, a few offered; the walls follow.
      const ceiling = el('input', { type: 'number', min: '2', max: '8', step: '0.1', value: String(roomHeight(plan, chosenRoom)), ariaLabel: 'Hauteur sous plafond (m)',
        title: 'Hauteur du plafond de la pièce (m) : un mur entre deux pièces monte au plafond le plus haut' });
      ceiling.dataset.planRoomHeight = '';
      ceiling.setAttribute('list', 'floor-plan-room-heights');
      ceiling.style.width = '4.5em';
      ceiling.onchange = () => updateRoom(item => withRoomHeight(plan, item, ceiling.valueAsNumber));
      const heights = el('datalist', { id: 'floor-plan-room-heights' });
      for (const value of ROOM_HEIGHTS) heights.append(el('option', { value: String(value) }));
      // Heights offered as chips, any other in the field (PL-15).
      const chips = el('div', { className: 'floor-plan-chips', role: 'group', ariaLabel: 'Hauteurs proposées' });
      for (const value of ROOM_HEIGHTS) {
        const chip = el('button', { type: 'button', textContent: `${String(value).replace('.', ',')} m` });
        chip.setAttribute('aria-pressed', String(Math.abs(roomHeight(plan, chosenRoom) - value) < 1e-6));
        chip.onclick = () => updateRoom(item => withRoomHeight(plan, item, value));
        chips.append(chip);
      }
      // What the room holds, at a glance.
      const rects = roomRects(chosenRoom);
      const area = rects.reduce((sum, item) => sum + item.width * item.depth, 0);
      const box = bounds(rects);
      const inside = (x: number, z: number) => roomAt(plan, x, z) === chosenRoom;
      const lamps = plan.lamps.filter(item => inside(item.x, item.z)).length;
      const pillars = plan.pillars.filter(item => inside(item.x, item.z)).length;
      const stats = el('div', { className: 'floor-plan-stats' },
        el('span', {}, el('b', {}, `${fixed((box.maxX - box.minX))} × ${fixed((box.maxZ - box.minZ))} m`), `${fixed(area)} m²`),
        el('span', {}, el('b', {}, `${fixed(roomHeight(plan, chosenRoom))} m`), roomRaise(chosenRoom) ? `sol ↑ ${Math.round(roomRaise(chosenRoom) * 100)} cm` : 'sous plafond'),
        el('span', {}, el('b', {}, `${lamps} lampe${lamps > 1 ? 's' : ''}`), `${pillars} pilier${pillars > 1 ? 's' : ''}`));
      // Quick actions: the tool to add to the room, then deleting it.
      const actions = el('div', { className: 'floor-plan-actions-grid' });
      for (const [tool, text] of [['door', '＋ Porte'], ['lamp', '＋ Lampe'], ['pillar', '＋ Pilier'], ['stairs', '＋ Escalier']] as [Tool, string][]) {
        const button = el('button', { type: 'button', textContent: text, title: TOOLS[tool].help });
        button.onclick = () => setMode(tool);
        actions.append(button);
      }
      trash.textContent = '🗑 Supprimer la pièce';
      trash.className = 'floor-plan-danger';
      actions.append(trash);
      context.append(el('span', {}, chosenRoom.label), stats,
        group('Nom', name), group('Style (sol, murs, plafond)', theme),
        group('Hauteur sous plafond', chips, el('label', { title: ceiling.title }, 'Autre (m)', ceiling, heights)),
        group('Sol', floorPicker, raise), group('Murs', picker('walls')), group('Plafond', picker('ceiling')), group('Lumière', lit, mode), group('Plinthes', skirting), group('Réseau de ZIA', network), group('Ajouter, supprimer', actions));
    } else if (opening) {
      // Kinds and looks in pictures, as the wall allows: with a room behind, what opens; on an
      // outside wall, what stays shut (a door, a bricked doorway, a flap…).
      const kind = doorPicker(pick => change(restyleDoor(plan, opening.id, pick)), { label: 'Type d’ouverture' });
      kind.set({ kind: opening.kind, look: opening.look }, leadsNowhere(plan, opening));
      kind.element.dataset.planDoorKind = '';
      const number = (field: 'width' | 'height', label: string, min: number) => {
        const input = el('input', { type: 'number', min: String(min), max: field === 'width' ? '8' : '7.5', step: '0.05', value: String(opening[field]), ariaLabel: label });
        input.dataset.planDoorField = field;
        input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, [field]: input.valueAsNumber } : item) }); };
        return el('label', {}, label, input);
      };
      // Frame round the opening (GR-8): none, or a style; a low passage gets the small one.
      const frame = el('select', { ariaLabel: 'Encadrement', title: 'Encadrement de l’ouverture : jambages et tête, à la taille d’une porte (plus fin autour d’un passage bas)' });
      frame.dataset.planDoorFrame = '';
      frame.append(new Option('Sans encadrement', 'none'), ...Object.entries(FRAME_STYLES).map(([value, spec]) => new Option(`Encadrement ${spec.label.toLowerCase()}`, value)));
      frame.value = opening.frame ?? 'none';
      frame.onchange = () => change({ ...plan, doors: plan.doors.map(item => {
        if (item !== opening) return item;
        const next: typeof item = { ...item, frame: frame.value as DoorFrame };
        if (next.frame === 'none') delete next.frame;
        return next;
      }) });
      const wallOf = doorPlacement(plan, opening);
      const sides = [roomAt(plan, opening.x - (wallOf?.axis === 'z' ? 0.3 : 0), opening.z - (wallOf?.axis === 'x' ? 0.3 : 0)), roomAt(plan, opening.x + (wallOf?.axis === 'z' ? 0.3 : 0), opening.z + (wallOf?.axis === 'x' ? 0.3 : 0))]
        .filter((item): item is PlanRoom => Boolean(item)).map(item => item.label);
      context.append(heading(OPENING_DEFAULTS[opening.kind].label),
        el('span', { className: 'hint' }, sides.length > 1 ? `Entre ${sides.join(' et ')}` : sides.length ? `Mur extérieur de ${sides[0]}` : 'Sur un mur'),
        group('Type et modèle', kind.element), group('Taille', number('width', 'Largeur (m)', 0.4), number('height', 'Hauteur (m)', 0.4)), group('Encadrement', frame));
      if ((LEAF_KINDS.includes(opening.kind) || opening.kind === 'crawl') && leadsNowhere(plan, opening)) {
        const crawl = opening.kind === 'crawl';
        const note = el('span', { className: 'floor-plan-note', title: crawl
          ? 'Aucune pièce derrière : le passage bas est fermé par une chatière, sans mécanisme. Ajoutez une pièce derrière pour qu’il s’ouvre.'
          : 'Aucune pièce derrière : la porte est posée fermée, sans mécanisme. Ajoutez une pièce derrière pour qu’elle s’ouvre.' }, crawl ? 'Chatière condamnée : ne mène nulle part' : 'Condamnée : ne mène nulle part');
        note.dataset.planDoorNowhere = '';
        context.append(group('Ouverture', note));
      } else if (LEAF_KINDS.includes(opening.kind)) {
        context.append(group('Ouverture', checkbox('S’ouvre à l’approche', opening.auto, 'planDoorAuto', value => change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, auto: value } : item) }),
          'Décochée : la porte attend un signal (interrupteur, code…) à câbler dans l’éditeur')));
      }
      context.append(deleting('Supprimer l’ouverture'));
    } else if (post) {
      const input = el('input', { type: 'number', min: '0.1', max: '2', step: '0.05', value: String(post.size), ariaLabel: 'Côté du pilier (m)' });
      input.dataset.planPillarField = '';
      input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) change({ ...plan, pillars: plan.pillars.map(item => item === post ? { ...item, size: input.valueAsNumber } : item) }); };
      const shape = el('select', { ariaLabel: 'Forme du pilier' });
      shape.dataset.planPillarShapeField = '';
      shape.innerHTML = pillarShapeOptions;
      shape.value = post.shape ?? 'square';
      shape.onchange = () => change({ ...plan, pillars: plan.pillars.map(item => {
        if (item !== post) return item;
        const next: typeof item = { ...item, shape: shape.value as PillarShape };
        if (next.shape === 'square') delete next.shape;
        return next;
      }) });
      const inRoom = roomAt(plan, post.x, post.z);
      context.append(heading('Pilier'), el('span', { className: 'hint' }, `${inRoom ? `${inRoom.label}, ` : ''}x ${fixed(post.x)} m, z ${fixed(post.z)} m ; glissez-le pour le déplacer`),
        group('Forme', shape), group('Taille', el('label', {}, 'Côté (m)', input)), deleting('Supprimer le pilier'));
    } else if (selection?.kind === 'lamp' && lamp()) {
      // A lamp: its model in pictures (the room's style first), a quarter turn for a long one, the
      // same lamp for its whole room. A generated lamp makes its room's lamps placed ones.
      const chosenLamp = lamp()!;
      const own = chosenLamp.own ? plan.lamps.find(item => item.id === chosenLamp.own) : undefined;
      const picker = lampPicker(look => {
        const edited = editLamp(plan, chosenLamp.entity, item => {
          const next: typeof item = { ...item, look };
          if (!look) delete next.look;
          return next;
        });
        if (edited.entity) selection = { kind: 'lamp', id: edited.entity };
        change(edited.plan);
      }, { theme: true });
      picker.set(own ? own.look : undefined);
      picker.element.dataset.planLampLook = '';
      const turn = el('button', { type: 'button', className: 'icon-button has-icon', title: 'Tourner d’un quart', ariaLabel: 'Tourner d’un quart' });
      turn.innerHTML = icon('rotate');
      turn.dataset.planLampTurn = '';
      turn.hidden = !LAMP_LOOK_SPECS[chosenLamp.look].long;
      turn.onclick = () => {
        const edited = editLamp(plan, chosenLamp.entity, item => {
          const next: typeof item = { ...item, turn: !item.turn };
          if (!next.turn) delete next.turn;
          return next;
        });
        if (edited.entity) selection = { kind: 'lamp', id: edited.entity };
        change(edited.plan);
      };
      const all = el('button', { type: 'button', className: 'icon-button has-icon', title: 'Ce modèle pour toutes les lampes de la pièce', ariaLabel: 'Ce modèle pour toutes les lampes de la pièce' });
      all.innerHTML = icon('copy');
      all.dataset.planLampRoom = '';
      all.onclick = () => {
        const next = roomLampLook(plan, chosenLamp.room, own?.look);
        // The chosen lamp is a placed one now: the one at its place.
        const same = planLamps(next).find(item => item.room === chosenLamp.room && item.x === chosenLamp.x && item.z === chosenLamp.z);
        if (same) selection = { kind: 'lamp', id: same.entity };
        change(next);
      };
      trash.title = 'Retirer la lampe (Suppr)';
      turn.append(' Tourner');
      all.append(' Toute la pièce');
      const lampRoom = plan.rooms.find(item => item.id === chosenLamp.room);
      context.append(heading('Lampe'), el('span', { className: 'hint' }, `${lampRoom ? `${lampRoom.label} ; ` : ''}${own ? 'posée à la main' : 'générée par le style de la pièce'} ; glissez-la pour la déplacer`),
        group('Modèle', picker.element), group('Réglages', el('div', { className: 'floor-plan-actions-grid' }, turn, all)), deleting('Retirer la lampe'));
    } else if (ductChosen()) {
      const tunnel = ductChosen()!;
      const length = tunnel.points.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - tunnel.points[index]![0], point[1] - tunnel.points[index]![1]), 0);
      trash.title = 'Supprimer le conduit (Suppr) ; ses passages bas restent';
      const hatch = (end: 0 | 1, label: string) => checkbox(label, tunnel.hatch?.[end] === true, `planDuctEnd${end}`, value => {
        const next: [boolean, boolean] = [tunnel.hatch?.[0] === true, tunnel.hatch?.[1] === true];
        next[end] = value;
        const { hatch: _old, ...rest } = tunnel;
        void _old;
        change({ ...plan, ducts: plan.ducts.map(item => item === tunnel ? (next.some(Boolean) ? { ...rest, hatch: next } : rest) : item) });
      }, 'Une trappe fermée qui s’ouvre sur un signal (à câbler dans Automatiser)');
      const tall = el('input', { type: 'number', min: '23', max: '150', step: '1', value: String(Math.round(ductHeight(tunnel) * 100)), ariaLabel: 'Hauteur intérieure (cm)',
        title: 'Hauteur intérieure, de 23 cm à 1,5 m : sous 30 cm R-01 n’entre pas ; jusqu’à 45 cm il se replie ; au-delà il passe debout. Les passages bas suivent.' });
      tall.dataset.planDuctHeightOf = '';
      tall.setAttribute('list', 'plan-duct-heights');
      tall.onchange = () => {
        if (!Number.isFinite(tall.valueAsNumber)) return;
        const next = setDuctLayout(plan, tunnel.id, { height: clampDuctHeight(tall.valueAsNumber) });
        if ('reason' in next) {
          refusal = next.reason;
          refresh();
        } else change(next.plan);
      };
      tall.title = `${DUCT_FIT_TEXT[ductFit(ductHeight(tunnel))]}. ${tall.title}`;
      const dress = el('select', { ariaLabel: 'Habillage du conduit' });
      dress.dataset.planDuctLookOf = '';
      for (const [id, info] of Object.entries(DUCT_LOOKS)) dress.append(el('option', { value: id, textContent: info.label, selected: ductLook(tunnel) === id }));
      // Its twins (joined by a teleport) take the same look (greg 2026-12-10).
      const restyle = (patch: { look?: DuctLook; light?: boolean }) => change(restyleDuct(plan, tunnel.id, patch));
      dress.onchange = () => restyle({ look: dress.value as DuctLook });
      const glow = checkbox('Lumière', Boolean(tunnel.light), 'planDuctLightOf', value => restyle({ light: value }), 'Réglettes au plafond du conduit, une par tronçon');
      const laid = el('select', { ariaLabel: 'Hauteur de pose', title: 'Au sol, ou sur un socle, avec une rampe (jusqu’à 30 cm) ou des marches à chaque bouche. Les passages bas suivent.' });
      laid.dataset.planDuctElevationOf = '';
      for (const value of DUCT_ELEVATIONS) laid.append(el('option', { value: String(value), textContent: value ? `${Math.round(value * 100)} cm` : 'au sol', selected: !ductClimbs(tunnel) && Math.abs(ductElevation(tunnel) - value) < 1e-6 }));
      // A duct that climbs (PL-14a): « Posé à » sets one height everywhere again.
      if (ductClimbs(tunnel)) laid.prepend(el('option', { value: '', textContent: 'en pente', selected: true, disabled: true }));
      laid.onchange = () => {
        const next = setDuctLayout(plan, tunnel.id, { elevation: Number(laid.value) });
        if ('reason' in next) {
          refusal = next.reason;
          refresh();
        } else change(next.plan);
      };
      // Its height at each point (PL-14a): between two points of different heights it climbs, by
      // a ramp or stairs in the middle of the side.
      const levels = ductLevels(tunnel);
      const heights = el('div', { className: 'floor-plan-levels', title: 'Hauteur du conduit à chaque point : entre deux hauteurs différentes, il monte ou descend au milieu du côté (rampe jusqu’à 30 cm, marches au-delà)' });
      heights.append('Hauteur aux points ');
      levels.forEach((level, index) => {
        const pick = el('select', { ariaLabel: index === 0 ? 'Hauteur au départ' : index === levels.length - 1 ? 'Hauteur à l’arrivée' : `Hauteur au point ${index + 1}` });
        pick.dataset.planDuctLevel = String(index);
        for (const value of DUCT_LEVELS) pick.append(el('option', { value: String(value), textContent: value ? `${Math.round(value * 100)}` : '0', selected: Math.abs(level - value) < 1e-6 }));
        if (!DUCT_LEVELS.some(value => Math.abs(level - value) < 1e-6)) pick.append(el('option', { value: String(level), textContent: String(Math.round(level * 100)), selected: true }));
        pick.onchange = () => {
          const next = setDuctLayout(plan, tunnel.id, { levels: levels.map((value, at) => at === index ? Number(pick.value) : value) });
          if ('reason' in next) {
            refusal = next.reason;
            refresh();
          } else change(next.plan);
        };
        heights.append(pick);
      });
      heights.append(' cm');
      // The chosen point (PL-19): its height, and taking it off.
      const at = selection?.kind === 'duct' ? selection.point : undefined;
      const pointGroup = el('div', { className: 'floor-plan-field-group' });
      pointGroup.dataset.planDuctPoint = at === undefined ? '' : String(at);
      if (at !== undefined && tunnel.points[at]) {
        const [px, pz] = tunnel.points[at]!;
        const takeOff = el('button', { type: 'button', textContent: 'Retirer ce point', title: 'Un bout ou un point en ligne droite (Suppr) ; un coin se déplace' });
        takeOff.dataset.planDuctPointRemove = '';
        takeOff.onclick = () => remove();
        const level = el('select', { ariaLabel: 'Hauteur du point (cm)', title: 'Entre deux points de hauteurs différentes, le conduit monte ou descend au milieu du côté' });
        level.dataset.planDuctPointLevel = '';
        for (const value of DUCT_LEVELS) level.append(el('option', { value: String(value), textContent: value ? `${Math.round(value * 100)} cm` : 'au sol', selected: Math.abs(levels[at]! - value) < 1e-6 }));
        level.onchange = () => {
          const next = setDuctLayout(plan, tunnel.id, { levels: levels.map((value, index) => index === at ? Number(level.value) : value) });
          if ('reason' in next) {
            refusal = next.reason;
            refresh();
          } else change(next.plan);
        };
        pointGroup.append(el('b', {}, at === 0 ? 'Point de départ' : at === tunnel.points.length - 1 ? 'Point d’arrivée' : `Point ${at + 1}`),
          el('span', { className: 'hint' }, `x ${fixed(px)} m, z ${fixed(pz)} m`), el('label', {}, 'Hauteur', level), takeOff);
      } else pointGroup.append(el('b', {}, 'Points'), el('span', { className: 'hint' }, 'Glissez un point rond pour le déplacer ; double-clic sur un côté pour ajouter un point ; un point choisi : sa hauteur ici, Suppr le retire.'));
      // Fans (PL-14b): one in the middle of a side, stopped by a signal (wired in Automatiser).
      const fans = el('div', { className: 'floor-plan-levels', title: 'Un ventilateur au milieu du côté bloque le conduit ; un signal l’arrête et l’écarte contre la paroi (à câbler dans Automatiser)' });
      tunnel.points.slice(1).forEach((_, index) => {
        fans.append(checkbox(`côté ${index + 1}`, tunnel.fans?.includes(index) === true, `planDuctFan${index}`, value => {
          const next = [...new Set([...(tunnel.fans ?? []).filter(item => item !== index), ...(value ? [index] : [])])].sort((a, b) => a - b);
          const { fans: _old, ...rest } = tunnel;
          void _old;
          change({ ...plan, ducts: plan.ducts.map(item => item === tunnel ? (next.length ? { ...rest, fans: next } : rest) : item) });
        }, `Ventilateur au milieu du côté ${index + 1}`));
      });
      // Dead ends (PL-14d): an end closed by a wall; « Téléportations » below sends R-01 from it
      // elsewhere in the network.
      const caps = el('div', { className: 'floor-plan-levels', title: 'Un bout fermé par une paroi, qui peut être hors des pièces ; « + Depuis l’impasse » (Téléportations) envoie R-01 ailleurs' });
      caps.append('Impasse ');
      ([0, 1] as const).forEach(end => {
        if (junctionAt(tunnel, end, plan.ducts)) return;
        caps.append(checkbox(end ? 'à l’arrivée' : 'au départ', tunnel.capped?.[end] === true, `planDuctCap${end}`, value => {
          const next: [boolean, boolean] = [tunnel.capped?.[0] === true, tunnel.capped?.[1] === true];
          next[end] = value;
          const { capped: _old, ...rest } = tunnel;
          void _old;
          change({ ...plan, ducts: plan.ducts.map(item => item === tunnel ? (next.some(Boolean) ? { ...rest, capped: next } : rest) : item),
            portals: value ? plan.portals : plan.portals.filter(item => !(item.from === tunnel.id && item.fromEnd === end)) });
        }, end ? 'Le bout d’arrivée fermé : une impasse' : 'Le bout de départ fermé : une impasse'));
      });
      // A dead end to another storey (PL-6b): R-01 comes out halfway along a duct of that storey.
      const upstairs = storeyCount(whole) < 2 ? [] : ([0, 1] as const).filter(end => tunnel.capped?.[end]).map(end => {
        const others = full().ducts.filter(item => (item.storey ?? 0) !== storey);
        const mine = full().portals.find(item => item.from === tunnel.id && item.fromEnd === end);
        const goes = el('select', { ariaLabel: `Bout ${end ? 'd’arrivée' : 'de départ'} : vers un autre étage`, title: 'Vers un conduit d’un étage plus bas qui passe juste dessous, R-01 tombe dedans (sans pouvoir remonter) ; sinon il est téléporté au milieu du conduit choisi' });
        goes.dataset.planDuctStorey = String(end);
        // A duct of a lower storey right under the end: a fall (PL-6c); any other, a teleport.
        const falls = (to: string) => storeyFall(full(), { id: 'essai', from: tunnel.id, fromEnd: end, to, both: false }) !== undefined;
        goes.append(new Option('reste à cet étage', ''), ...others.map(item => new Option(`${storeyLabel(whole, item.storey ?? 0)} : ${item.id}${falls(item.id) ? ' (chute)' : ' (téléportation)'}`, item.id)));
        goes.value = mine && others.some(item => item.id === mine.to) ? mine.to : '';
        goes.onchange = () => {
          const all = full();
          const kept = all.portals.filter(item => !(item.from === tunnel.id && item.fromEnd === end));
          const portals = goes.value ? [...kept, { id: nextId('etage', all.portals), from: tunnel.id, fromEnd: end, to: goes.value, both: false }] : kept;
          // Between storeys: the whole building changes (not undone with the storey's own history).
          whole = { ...all, portals };
          plan = storeyPlan(whole, storey);
          refresh();
        };
        return el('label', {}, end ? 'Arrivée vers' : 'Départ vers', goes);
      });
      // Openings of its roof and floor (PL-21, réponses 190 à 192) : each with its settings; a click
      // on a side of the duct marks where « + Ouverture » puts the next one.
      const openings = tunnel.openings ?? [];
      const setOpenings = (next: typeof openings) => {
        const made = setDuctOpenings(plan, tunnel.id, next);
        if ('reason' in made) {
          refusal = made.reason.replace(/^Le conduit \d+/, 'Le conduit');
          refresh();
        } else change(made.plan);
      };
      const others = plan.ducts.filter(item => item.id !== tunnel.id);
      const holes = el('div', { className: 'floor-plan-openings' });
      openings.forEach((opening, number) => {
        const row = el('div', { className: 'floor-plan-opening' });
        row.dataset.planDuctOpening = String(number);
        const replace = (patch: Partial<typeof opening>) => setOpenings(openings.map((item, at) => {
          if (at !== number) return item;
          const next = { ...item, ...patch } as Record<string, unknown>;
          for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === false) delete next[key];
          return next as typeof opening;
        }));
        const face = el('select', { ariaLabel: `Ouverture ${number + 1}` });
        face.dataset.planDuctOpeningFace = '';
        face.append(el('option', { value: 'top', textContent: 'en haut', selected: opening.face === 'top' }), el('option', { value: 'bottom', textContent: 'en bas', selected: opening.face === 'bottom' }));
        face.onchange = () => replace({ face: face.value as 'top' | 'bottom', grate: undefined, to: undefined, toAt: undefined });
        const take = el('button', { type: 'button', className: 'icon-button', title: 'Retirer cette ouverture', ariaLabel: 'Retirer cette ouverture' }, '×');
        take.onclick = () => setOpenings(openings.filter((_, at) => at !== number));
        row.append(el('span', {}, `Côté ${opening.side + 1}`), face);
        if (opening.face === 'top') row.append(checkbox('Grille', Boolean(opening.grate), `planDuctOpeningGrate${number}`, value => replace({ grate: value || undefined }), 'Une grille : on voit à travers, R-01 ne passe pas'));
        else {
          // Into the room under it when 50 cm are free (laid high, or upstairs over a room); else the dark.
          const place = openingPlaces(tunnel).find(item => item.opening === opening);
          const fall = place && storey === 0 ? openingFall(place, {}) : undefined;
          if (fall === 'room') row.append(el('span', { className: 'hint' }, 'R-01 tombe dans la pièce'));
          else {
            const lead = el('select', { ariaLabel: 'Où mène le trou', title: storey ? 'Au-dessus d’une pièce de l’étage du dessous, R-01 y tombe ; ailleurs, le noir' : 'Un trou vers le noir : déconnexion, ou un conduit où R-01 ressort' });
            lead.dataset.planDuctOpeningTo = '';
            lead.append(el('option', { value: '', textContent: 'noir : déconnexion', selected: !opening.to }), ...others.map(item => el('option', { value: item.id, textContent: `noir : vers ${item.id}`, selected: opening.to === item.id })));
            lead.onchange = () => replace({ to: lead.value || undefined, toAt: undefined });
            row.append(lead);
          }
        }
        row.append(take);
        holes.append(row);
      });
      const spot = selection?.kind === 'duct' ? selection.spot : undefined;
      const addHole = el('button', { type: 'button', title: spot ? `Une ouverture de 60 cm au point cliqué du côté ${spot.side + 1}` : 'Cliquez d’abord sur un côté du conduit, là où l’ouvrir' }, spot ? `+ Ouverture ici (côté ${spot.side + 1})` : '+ Ouverture : cliquez sur un côté');
      addHole.dataset.planDuctOpeningAdd = '';
      addHole.disabled = !spot || openings.length >= 8;
      addHole.onclick = () => { if (spot) setOpenings([...openings, { side: spot.side, at: spot.at, face: 'top' }]); };
      holes.append(addHole);
      // Teleports (réponse 171, no tool of their own): those leaving this duct or arriving in it,
      // and a button per kind of start; the next click on another duct is where R-01 comes out.
      const mineJumps = plan.portals.filter(item => item.from === tunnel.id || item.to === tunnel.id);
      const jumps: Node[] = mineJumps.map(item => {
        const show = el('button', { type: 'button', className: 'floor-plan-link', title: 'Choisir cette téléportation : son sens, son arrivée (glisser la pointe de la flèche)' },
          item.from === tunnel.id ? `${item.fromEnd !== undefined ? `Impasse ${item.fromEnd ? 'à l’arrivée' : 'au départ'}` : 'D’ici'} → ${item.to}${item.both ? ' (aller-retour)' : ''}` : `${item.from} → ici${item.both ? ' (aller-retour)' : ''}`);
        show.dataset.planDuctPortal = item.id;
        show.onclick = () => {
          selection = { kind: 'portal', id: item.id };
          refresh();
        };
        return show;
      });
      const ask = (label: string, fromEnd?: 0 | 1) => {
        const waiting = pendingLink?.from === tunnel.id && pendingLink.fromEnd === fromEnd;
        const button = el('button', { type: 'button', ariaPressed: String(waiting), title: fromEnd === undefined ? 'Puis cliquez sur un autre conduit : R-01 passe de celui-ci à celui-là sans le voir, à l’endroit que le plan choisit' : 'Puis cliquez sur le point d’un autre conduit où R-01 ressort' },
          waiting ? 'Cliquez sur le conduit d’arrivée (Échap annule)' : label);
        button.dataset.planDuctPortalAdd = fromEnd === undefined ? '' : String(fromEnd);
        button.disabled = plan.ducts.length < 2;
        button.onclick = () => {
          pendingLink = waiting ? undefined : { from: tunnel.id, ...(fromEnd !== undefined ? { fromEnd } : {}) };
          refresh();
          canvas.focus();
        };
        return button;
      };
      jumps.push(ask('+ Téléportation vers un autre conduit'));
      for (const end of [0, 1] as const) {
        if (tunnel.capped?.[end] && !plan.portals.some(item => item.from === tunnel.id && item.fromEnd === end)) jumps.push(ask(`+ Depuis l’impasse ${end ? 'à l’arrivée' : 'au départ'}`, end));
      }
      if (plan.ducts.length < 2) jumps.push(el('span', { className: 'hint' }, 'Il faut un deuxième conduit.'));
      // The card of the duct (greg 2026-12-10): every setting in view, by group.
      const hatches = [...(junctionAt(tunnel, 0, plan.ducts) || tunnel.capped?.[0] ? [] : [hatch(0, 'Trappe au départ')]), ...(junctionAt(tunnel, 1, plan.ducts) || tunnel.capped?.[1] ? [] : [hatch(1, 'Trappe à l’arrivée')])];
      context.append(heading('Conduit'), el('span', { className: 'hint' }, `${fixed(length)} m, ${tunnel.points.length} points, ${DUCT_FIT_TEXT[ductFit(ductHeight(tunnel))]}`),
        pointGroup, group('Taille et pose', el('label', {}, 'Hauteur intérieure (cm)', tall), el('label', {}, 'Posé à', laid), heights),
        group('Habillage', el('label', {}, 'Matière', dress), glow),
        group('Bouts', ...hatches, caps, ...upstairs), group('Téléportations', ...jumps), group('Ventilateurs', fans), group('Ouvertures (haut, bas)', holes), deleting('Supprimer le conduit'));
      // Lot CD-2 (réponse 387): the same duct in the 3D view, where its points are moved where they are seen.
      if (actions.editDuct3d) {
        const in3d = el('button', { type: 'button', className: 'plan-duct-3d', textContent: 'Éditer en 3D ›', title: 'Ferme le plan et ouvre ce conduit dans la vue 3D (Outils › Conduits) : ses points s’y glissent là où on les voit' });
        in3d.setAttribute('data-plan-duct-3d', '');
        in3d.onclick = () => {
          const id = tunnel.id;
          // What the plan changed is applied first (the duct must exist in the room), never for nothing.
          const before = actions.current()?.floorPlan;
          const same = before !== undefined && JSON.stringify(floorPlanSchema.parse(before)) === JSON.stringify(full());
          if (!same && !actions.apply(full())) return;
          dialog.close();
          actions.editDuct3d!(full().ducts.some(item => item.id === id) ? id : tunnel.id);
        };
        context.insertBefore(in3d, context.children[1] ?? null);
      }
      // The button takes the whole duct, even with one of its points chosen (Suppr takes the point).
      trash.onclick = () => {
        selection = { kind: 'duct', id: tunnel.id };
        remove();
      };
    } else if (portalChosen()) {
      const jump = portalChosen()!;
      trash.title = 'Retirer la téléportation (Suppr) ; les conduits restent';
      const place = portalPlacement(plan.ducts, jump);
      const arrival = el('select', { ariaLabel: 'Conduit d’arrivée', title: 'Le conduit d’où R-01 ressort' });
      arrival.dataset.planPortalTo = '';
      const dead = jump.fromEnd !== undefined;
      for (const item of plan.ducts.filter(item => dead || item.id !== jump.from)) arrival.append(el('option', { value: item.id, textContent: item.id, selected: item.id === jump.to }));
      arrival.onchange = () => {
        // A dead end's teleport lands halfway along the new duct (its point moves with the arrow).
        const { at: _at, ...moved } = { ...jump, to: arrival.value };
        void _at;
        const reason = portalPlacement(plan.ducts, moved);
        if ('reason' in reason) {
          refusal = `Téléportation refusée : elle ${reason.reason}`;
          refresh();
          return;
        }
        change({ ...plan, portals: plan.portals.map(item => item === jump ? moved : item) });
      };
      const both = checkbox('Dans les deux sens', jump.both, 'planPortalBoth', value => {
        change({ ...plan, portals: plan.portals.map(item => item === jump ? { ...item, both: value } : item) });
      }, 'R-01 revient aussi par le même endroit, dans l’autre sens');
      context.append(heading(dead ? 'Impasse téléportée' : 'Téléportation'),
        el('span', { className: 'hint' }, dead ? `Depuis le bout ${jump.fromEnd ? 'd’arrivée' : 'de départ'} de ${jump.from}` : `Depuis ${jump.from}`),
        group('Arrivée', arrival, ...(dead ? [] : [both])),
        ...('reason' in place ? [el('span', { className: 'floor-plan-note', title: dead ? place.reason : 'Les deux conduits n’ont plus de côté pareil : voir les problèmes' }, dead ? '⚠ arrivée refusée' : '⚠ aucun endroit caché')] : []), deleting('Retirer la téléportation'));
    } else if (stairsChosen) {
      // Stairs (PL-6a): their width, a quarter turn, deleting.
      const steps = stairsChosen;
      const width = el('input', { type: 'number', min: '0.8', max: '2', step: '0.1', value: String(steps.width), ariaLabel: 'Largeur de l’escalier (m)' });
      width.dataset.planStairsWidth = '';
      width.onchange = () => {
        if (!Number.isFinite(width.valueAsNumber)) return;
        const next = { ...plan, stairs: plan.stairs.map(item => (item === steps ? { ...item, width: Math.min(2, Math.max(0.8, width.valueAsNumber)) } : item)) };
        const issues = checkFloorPlan(withStorey(whole, storey, floorPlanSchema.parse(next))).filter(problem => problem.startsWith('Escalier'));
        if (issues.length) {
          refusal = issues[0]!;
          refresh();
        } else change(next);
      };
      const turn = el('button', { type: 'button', textContent: '↻ Quart de tour' });
      turn.dataset.planStairsTurn = '';
      turn.onclick = () => placeStairs([steps.x, steps.z]);
      // Steps and underside (lots ES-1, ES-2, greg 2026-12-10): checked like the width (a longer flight may no longer fit).
      const edit = (patch: Partial<typeof steps>) => {
        const next = { ...plan, stairs: plan.stairs.map(item => (item === steps ? { ...item, ...patch } : item)) };
        const issues = checkFloorPlan(withStorey(whole, storey, floorPlanSchema.parse(next))).filter(problem => problem.startsWith('Escalier'));
        if (issues.length) {
          refusal = issues[0]!;
          refresh();
        } else change(next);
      };
      const kind = el('select', { ariaLabel: 'Type d’escalier', title: 'Marches humaines (17 cm) : seul le mode humanoïde les monte ; marches du robot (6 cm) : tous les modes, plus long ; cage du tank : une pièce spéciale compacte que le tank replié monte (spirale ou lacets)' });
      kind.dataset.planStairsSteps = '';
      kind.append(new Option('humain (humanoïde seul)', 'human'), new Option('du robot (tous les modes)', 'robot'), new Option('cage du tank en spirale', 'spiral'), new Option('cage du tank en lacets', 'switchback'));
      kind.value = steps.steps ?? 'robot';
      kind.onchange = () => {
        const value = kind.value as NonNullable<typeof steps.steps>;
        // A stairwell needs room before its way in (and its way out above it): moved in by up to 1 m when it lacks it.
        const fits = (patch: Partial<typeof steps>) => !checkFloorPlan(withStorey(whole, storey, floorPlanSchema.parse({ ...plan, stairs: plan.stairs.map(item => (item === steps ? { ...item, ...patch } : item)) }))).some(problem => problem.startsWith('Escalier'));
        const sign = steps.direction[0] === '+' ? 1 : -1;
        const moved = [0, 0.25, 0.5, 0.75, 1].map(shift => (steps.direction[1] === 'x' ? { x: fixed(steps.x + sign * shift) } : { z: fixed(steps.z + sign * shift) }))
          .find(place => fits({ steps: value, ...place }));
        edit({ steps: value, ...(moved ?? {}) });
      };
      const cage = steps.steps === 'spiral' || steps.steps === 'switchback';
      const inRoom = roomAt(plan, steps.x, steps.z);
      const shape = stairsShape(whole, { ...steps, storey: storey || undefined });
      const where = `${inRoom ? `${inRoom.label}, ` : ''}monte vers ${storeyLabel(whole, storey + 1)}`;
      if (cage) {
        // Stairwells of the tank (lot ES-3, greg 2026-12-10): turns per storey and the hand they turn to.
        const spiral = steps.steps === 'spiral';
        const turns = el('select', { ariaLabel: spiral ? 'Tours par étage' : 'Virages', title: spiral ? 'Moins de tours : des volées plus longues, la cage grandit' : 'Moins de virages : des volées plus longues, la cage s’allonge' });
        turns.dataset.planStairsTurns = '';
        for (const count of [1, 2, 3, 4]) turns.append(new Option(spiral ? `${count} tour${count > 1 ? 's' : ''}` : `${count} virage${count > 1 ? 's' : ''}`, String(count)));
        turns.value = String(steps.turns ?? 2);
        turns.onchange = () => edit({ turns: Number(turns.value) });
        const hand = el('select', { ariaLabel: 'Sens de rotation' });
        hand.dataset.planStairsHand = '';
        hand.append(new Option('à gauche', 'left'), new Option('à droite', 'right'));
        hand.value = steps.hand ?? 'left';
        hand.onchange = () => edit({ hand: hand.value as 'left' | 'right' });
        const belt = checkbox('Tapis roulant', steps.belt === true, 'planStairsBelt', value => edit({ belt: value ? true : undefined }), 'Les volées avancent seules vers le haut (0,6 m/s) : R-01 monte plus vite, même à l’arrêt');
        const size = shape.cage ? `${fixed(shape.cage.rect.width)} × ${fixed(shape.cage.rect.depth)} m` : '';
        context.append(heading('Cage d’escalier du tank'), el('span', { className: 'hint' }, `${where} · ${size}, ${shape.cage?.flights.length ?? 0} volées`),
          group('Type', el('label', {}, 'Type', kind), el('label', {}, spiral ? 'Tours par étage' : 'Virages', turns), el('label', {}, 'Tourne', hand), belt),
          group('Sens', el('div', { className: 'floor-plan-actions-grid' }, turn)), deleting('Supprimer la cage'));
      } else {
        // Underneath (answer 284, greg 2026-12-11): solid, open, or a closet with a low door.
        const under = el('select', { ariaLabel: 'Dessous', title: 'Plein : un bloc jusqu’au sol ; ouvert : R-01 passe dessous là où il y a la place ; placard : fermé, une porte basse au bout haut s’ouvre quand R-01 approche' });
        under.dataset.planStairsUnder = '';
        under.append(new Option('plein', 'full'), new Option('ouvert', 'open'), new Option('placard à porte basse', 'closet'));
        under.value = steps.closet ? 'closet' : steps.open ? 'open' : 'full';
        under.onchange = () => edit({ open: under.value === 'open' ? true : undefined, closet: under.value === 'closet' ? true : undefined });
        // Each long side (answer 285): auto, nothing, a railing or a wall; human stairs take a handrail along a wall (286).
        const side = (index: 0 | 1, label: string) => {
          const pick = el('select', { ariaLabel: `Côté ${label}`, title: 'Auto : rien le long d’un mur de la pièce, une rambarde côté vide. Mur : jusqu’à l’étage du dessus' });
          pick.dataset.planStairsSide = String(index);
          pick.append(new Option('auto', 'auto'), new Option('rien', 'none'), new Option('rambarde', 'rail'), new Option('mur', 'wall'));
          pick.value = steps.sides?.[index] ?? 'auto';
          pick.onchange = () => {
            const sides: [typeof pick.value, typeof pick.value] = [steps.sides?.[0] ?? 'auto', steps.sides?.[1] ?? 'auto'];
            sides[index] = pick.value;
            edit({ sides: sides.every(value => value === 'auto') ? undefined : sides as NonNullable<typeof steps.sides> });
          };
          return el('label', {}, `Côté ${label}`, pick);
        };
        // Answer 283: the stairs keep the camera out of the volume under them, unless this is checked.
        const camera = checkbox('La caméra traverse', steps.camera === false, 'planStairsCamera', value => edit({ camera: value ? false : undefined }), 'Coché : la caméra passe à travers l’escalier au lieu de se rapprocher du robot');
        context.append(heading('Escalier'), el('span', { className: 'hint' }, `${where} · ${fixed(shape.run)} m de long`),
          group('Marches', el('label', {}, 'Type', kind), el('label', {}, 'Dessous', under)), group('Côtés', side(0, 'gauche'), side(1, 'droit'), camera),
          group('Largeur', el('label', {}, 'Largeur (m)', width)), group('Sens', el('div', { className: 'floor-plan-actions-grid' }, turn)), deleting('Supprimer l’escalier'));
      }
    } else if (inner) {
      const length = partitionBoxes(plan, inner).reduce((sum, box) => sum + Math.max(box.width, box.depth), 0);
      trash.title = 'Supprimer le mur intérieur (Suppr)';
      const room = partitionRoom(plan, inner);
      context.append(heading('Mur intérieur'), el('span', { className: 'hint' }, `${fixed(length)} m${room ? `, dans ${room.label}` : ''} ; glissez-le pour le déplacer`), deleting('Supprimer le mur'));
    } else if (selection?.kind === 'wall') {
      const run = selection.run;
      const line = el('input', { type: 'number', step: '0.05', value: String(fixed(run.line)), ariaLabel: 'Position du mur (m)' });
      line.dataset.planWallLine = '';
      line.onchange = () => {
        if (!Number.isFinite(line.valueAsNumber)) return;
        try {
          const next = moveWall(plan, run, line.valueAsNumber);
          selection = { kind: 'wall', run: { ...run, line: line.valueAsNumber } };
          change(next);
        } catch (error) {
          problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
        }
      };
      trash.title = 'Supprimer le mur : ses deux pièces n’en font plus qu’une (Suppr)';
      context.append(heading('Mur'), el('span', { className: 'hint' }, `${fixed(run.to - run.from)} m ; glissez-le pour le déplacer`), group('Position', el('label', {}, 'Ligne (m)', line)), deleting('Supprimer le mur'));
    }
  }



  // Styles: the theme of the chosen room (or of every room), with its lights when asked.
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-style]')) {
    button.onclick = () => {
      const theme = button.dataset.planStyle as RoomTheme;
      const targets = room() ? [room()!.id] : plan.rooms.map(item => item.id);
      let next = plan;
      for (const id of targets) next = applyRoomTheme(next, id, theme);
      // A room with lamps of its own keeps them (they take the style's lamp unless chosen).
      change({ ...next, rooms: next.rooms.map(item => targets.includes(item.id) ? { ...item, lights: styleLights.checked && !hasOwnLamps(next, item.id) } : item) });
    };
  }
  // Light of the level.
  // The ambient light of the whole level lives in the tree's « Lumière globale » (réponse 178): the
  // plan keeps its shadows only, and the level of a plan made before stays as it was.
  const ambience = () => ({ level: plan.ambience?.level ?? 0.9, shadows: plan.ambience?.shadows ?? false });
  q<HTMLButtonElement>('[data-plan-ambient-open]').onclick = () => {
    dialog.close();
    actions.openAmbience?.();
  };
  q<HTMLButtonElement>('[data-plan-ambient-open]').hidden = !actions.openAmbience;
  shadows.onchange = () => change({ ...plan, ambience: { ...ambience(), shadows: shadows.checked } });
  // « All »: the generated lamps in every room without lamps of its own; « None »: no lamp at all.
  q<HTMLButtonElement>('[data-plan-light-all]').onclick = () => change({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: !hasOwnLamps(plan, item.id) })) });
  q<HTMLButtonElement>('[data-plan-light-none]').onclick = () => change({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: false })), lamps: [] });

  height.onchange = () => { if (Number.isFinite(height.valueAsNumber)) change({ ...plan, height: height.valueAsNumber }); };
  wall.onchange = () => { if (Number.isFinite(wall.valueAsNumber)) change({ ...plan, wall: wall.valueAsNumber }); };
  grid.onchange = () => draw();
  undoButton.onclick = () => travel('undo');
  redoButton.onclick = () => travel('redo');
  q<HTMLButtonElement>('[data-plan-fit]').onclick = () => fit();
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-zoom]')) {
    button.onclick = () => {
      // Around the middle of the plan, like the wheel around the pointer.
      view = zoomAt(view, size(), button.dataset.planZoom === 'in' ? 1.25 : 1 / 1.25, size().width / 2, size().height / 2);
      draw();
    };
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-preset]')) {
    button.onclick = () => {
      const preset = PLAN_PRESETS.find(item => item.id === button.dataset.planPreset)!;
      history.record(plan);
      plan = preset.make();
      // A model replaces the whole building: one storey again.
      whole = plan;
      storey = 0;
      renderStoreys();
      title.value = preset.label;
      selection = undefined;
      path = undefined;
      refusal = '';
      setMode('hand');
      fit();
      refresh();
    };
  }

  // Storeys (PL-5, docs/57 § 2.6): a tab per storey, « + Étage » (up to 3: a new storey starts
  // empty, drawn over the watermark of the one under it; greg 2026-12-10), « Retirer » for the top one. Undo stays within a storey.
  function goToStorey(next: number) {
    whole = full();
    storey = next;
    plan = storeyPlan(whole, storey);
    selection = undefined;
    path = undefined;
    refusal = '';
    history.clear();
    renderStoreys();
    refresh();
  }
  function renderStoreys() {
    const count = storeyCount(whole);
    const tabs = Array.from({ length: count }, (_, index) => {
      // Each storey says how many rooms it has (the one drawn: as it is now).
      const rooms = index === storey ? plan.rooms.length : whole.rooms.filter(item => (item.storey ?? 0) === index).length;
      const tab = el('button', { type: 'button', title: `Dessiner ${storeyLabel(whole, index)}` }, storeyLabel(whole, index), el('small', {}, ` ${rooms} pièce${rooms > 1 ? 's' : ''}`));
      tab.dataset.planStorey = String(index);
      tab.setAttribute('aria-pressed', String(index === storey));
      tab.onclick = () => { if (index !== storey) goToStorey(index); };
      return tab;
    });
    const add = el('button', { type: 'button', textContent: '＋ Ajouter un étage', title: 'Ajouter un étage vide au-dessus (3 au plus), à dessiner sur le filigrane de l’étage du dessous' });
    add.dataset.planStoreyAdd = '';
    add.hidden = count >= 3;
    add.onclick = () => {
      whole = full();
      const labels = whole.storeys ?? [{ label: storeyLabel(whole, 0) }];
      whole = withStorey({ ...whole, storeys: [...labels, { label: `Étage ${count}` }] }, count, { ...whole, rooms: [], pillars: [], lamps: [], partitions: [], ducts: [], doors: [], portals: [], stairs: [] });
      storey = count;
      plan = storeyPlan(whole, storey);
      goToStorey(count);
    };
    const remove = el('button', { type: 'button', textContent: 'Retirer l’étage', title: 'Retire l’étage du haut et tout ce qu’il contient' });
    remove.dataset.planStoreyRemove = '';
    remove.hidden = count < 2 || storey !== count - 1;
    remove.onclick = () => {
      const keep = (item: { readonly storey?: number | undefined }) => (item.storey ?? 0) !== storey;
      const { storeys: labels = [], ...rest } = whole;
      const ducts = whole.ducts.filter(keep);
      const ids = new Set(ducts.map(duct => duct.id));
      whole = { ...rest, ...(count > 2 ? { storeys: labels.slice(0, -1) } : {}), rooms: whole.rooms.filter(keep), pillars: whole.pillars.filter(keep), lamps: whole.lamps.filter(keep),
        partitions: whole.partitions.filter(keep), ducts, doors: whole.doors.filter(keep), portals: whole.portals.filter(portal => ids.has(portal.from) && ids.has(portal.to)) } as FloorPlan;
      storey = count - 2;
      plan = storeyPlan(whole, storey);
      goToStorey(storey);
    };
    storeyBar.replaceChildren(...tabs, add, remove);
  }

  create.onclick = async () => {
    const name = title.value.trim() || 'Plan d’étage';
    try {
      const built = actions.build(full(), slug(name), name);
      dialog.close();
      await actions.create(built);
    } catch (error) {
      problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
    }
  };
  apply.onclick = () => {
    if (actions.apply(full())) dialog.close();
  };
  q<HTMLButtonElement>('[data-plan-close]').onclick = () => dialog.close();

  return {
    /**
     * Opens the dialog on the plan of the room being edited, or on a single room; with `focus`
     * (« Modifier dans le plan » from the 3D inspector, PL-12), that element chosen with the Main.
     */
    open(focus?: PlanElement) {
      const current = actions.current();
      const existing = current?.floorPlan;
      whole = existing ? structuredClone(existing) : singleRoomPlan();
      storey = 0;
      plan = storeyPlan(whole, 0);
      renderStoreys();
      // The room's lines and tubes over its own plan (docs/55 lot T2), read-only.
      routes = existing ? routesOf(current?.routes) : [];
      title.value = current?.title ?? 'Plan d’étage';
      selection = undefined;
      stroke = undefined;
      refusal = '';
      history.clear();
      setMode(existing ? 'hand' : 'rect');
      setKind('passage');
      setPanel(undefined);
      if (focus && existing) {
        // An element of another storey (a duct upstairs…): that storey is drawn (greg 2026-12-10).
        const lists: Record<string, readonly { id: string; storey?: number | undefined }[]> = { room: whole.rooms, pillar: whole.pillars, partition: whole.partitions, door: whole.doors, duct: whole.ducts, lamp: whole.lamps };
        const owner = focus.kind === 'wall' ? whole.rooms.find(item => item.id === focus.rooms[0]) : focus.kind === 'portal' ? whole.ducts.find(item => item.id === whole.portals.find(jump => jump.id === focus.id)?.from) : lists[focus.kind]?.find(item => item.id === focus.id);
        if (owner?.storey) {
          storey = owner.storey;
          plan = storeyPlan(whole, storey);
          renderStoreys();
        }
        // A duct or teleport asked for (« Voir dans le plan 2D »): the ducts shown again.
        if ((focus.kind === 'duct' || focus.kind === 'portal') && !ductsShown()) showDucts(true);
        selection = focus.kind === 'wall' ? { kind: 'wall', run: focus.run } : { kind: focus.kind, id: focus.id };
        setMode('hand');
      }
      dialog.showModal();
      resize();
      fit();
      refresh();
      canvas.focus();
    },
  };
}
