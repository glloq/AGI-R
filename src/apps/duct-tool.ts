import { AXIS_NAMES, grabAt as grabPoint, lockOf, nudgeOf, toggledLock, type Axis } from '../content/points-3d';
import { POINT_COLORS } from './point-marks';
import type { Entity, FloorPlan, Room } from '../content/room';
import { floorPlanSchema } from '../content/room';
import { rebuiltByPlan } from '../content/floor-plan';
import { ROBOT_HATCH_TINTS } from '../content/floor-plan-data';
import { DUCT_FIT_TEXT, DUCT_HEIGHTS, DUCT_LOOKS, DUCT, ductFit, ductHeight, ductSpan, DUCT_WIDTHS, ductWidth, ductLevels, ductLook, junctionAt, levelAlong, portalPlacement, sideClimb, climbGrade, DUCT_SLIDE, DUCT_STEEPEST, downOnly, TRAP_LENGTH, type DuctLook, type PlanDuct } from '../content/floor-plan-ducts';
import { extendDuct, insertDuctPoint, interpretDuct, interpretStroke, moveDuct, removeDuct, moveDuctPoint, restyleDuct, setDuctHeight, setDuctWidth, nextId, removeDuctPoint, setDuctLayout, setDuctOpenings, softenDuctPoint, withDuctStorey } from '../content/floor-plan-ops';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { planElementOf } from '../content/floor-plan-element';
import { surfaceHit } from '../content/tube-route';
import { alongAxis, onLevel } from '../content/tube-points';
import { arrowAt, GIZMO_SCALE, rayAxis } from '../runtime/editor-pick';
import { hiddenStopInDuct, levelEndAtEnd, levelEndInDuct } from '../content/duct-end-of-level';
import { ductName } from '../content/duct-name';
import { joinPoints, movedGroup, nearestSpot, ductBase, ductCentre, ductHandles, ductMiddles, ductOutline, HANDLE_LIFT, movedPoints, nextDuctPoints, sideAt, snapTo } from '../content/duct-edit';
import { climbAlong, FLOOR_APART, floorOver, floorUnder, levelOptions, topLevel } from '../content/duct-floors';
import { DUCT_BELT_SPEEDS, DUCT_LEAN_HEIGHT } from '../content/duct-belt';
import { landingOn, layLanding, withLanding, type DuctLanding } from '../content/duct-landing';
import { layShaft, leadShaft, pulledShaft, shaftPlace, shaftStart, storeyAt, type PulledShaft, type ShaftPlace } from '../content/duct-shaft';
import { branchPoints, branchReach, ductFaceAt, leavePoints, openFace, placeFace, pullLength, pullTarget, spotsOn, type DuctFace } from '../content/duct-extrude';
import { ductGhost, ductGlow, faceGlow, type GuideShape } from '../content/duct-glow';
import { leaveWall, reachWall, spotSize, spotWords, wallGlow, wallSpot, type WallSpot } from '../content/duct-walls';
import { withoutLostGates } from '../content/duct-access';
import { ductGates, type GateLook } from './duct-gates';
import type { BeltLook } from '../content/conveyor-look';
import { BELT_LOOKS } from '../content/conveyor-look-names';
import { DUCT_FILLS, DUCT_GAUGES, ductGauge, type DuctFill, type DuctGauge } from '../content/duct-fill';

/*
 * « Conduits », a tool of the « Outils » tab (lot CD-1, docs/81; greg 2026-12-12): the ducts of the
 * floor plan edited in the 3D view, where the author sees them. Same data (`floorPlan.ducts`) and
 * same operations as the plan's window (floor-plan-ops.ts): the plan keeps showing and editing them,
 * nothing is moved out of it. The gestures are those of the routes' points (lot TR-1): drag a cross
 * (the point slides at its height, its neighbours follow so that the sides stay along X or Z), Maj
 * lifts or lowers it, Ctrl+clic puts it back on the floor, a blue « + » in the middle of a side adds
 * a point, Suppr takes the chosen point off. « Tracer dans la vue » lays a new duct by clicks on the
 * floor, corners at right angles added on their own. One kind of duct for now (« Conduit simple »);
 * the others are shown greyed until greg validates this one.
 * Lot CD-7 (greg 2026-12-18 « trop d'étapes »): no « Tracer » button any more. The tool open, the
 * floor pressed and dragged lays a straight duct at the release, a click starts a duct by points;
 * the void around the rooms takes points too (the floor's plane), an end there stays closed.
 * Lot CONDUITS-3 (docs/110, greg 2026-12-19 « beaucoup plus simple »): no kinds to choose before
 * laying; one « Style » card for the next duct or the chosen one; what an end, a point or a place of
 * the duct can be is offered where it is clicked; an end chosen then the floor clicked makes the duct
 * longer (`extendDuct`).
 */

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Guide = GuideShape;

export interface DuctHost {
  /** Says a refusal over the view too, where the author is clicking (docs/190). */
  refused?(text: string): void;
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  guides(segments: readonly Guide[]): void;
  /** The handles drawn as balls over everything (lot CD-6, shared with the other point editors). */
  handles?(list: readonly PointHandle[]): void;
  grid(): number;
  surfaces(): readonly Entity[];
  /** Adds an object to the room and chooses it (« Fin du niveau » in a duct); false when refused. */
  addObject?(entity: Entity): boolean;
  /** Shows the settings of the chosen duct in the inspector; none: nothing is chosen any more (docs/190). */
  inspect?(settings: HTMLElement | undefined): void;
  /** Chooses an object and starts a reaction that commands it (a hatch, in « Orchestrer »). */
  automate?(id: string, next: 'do' | 'when'): void;
  /** The view's three move arrows at `center` (lot CONDUITS-6), `hot` the one dragged; none: hidden. */
  gizmo?(center?: Vec3, hot?: GizmoAxis, flat?: boolean): void;
  /** Keeps the floors of the storey at `height` in sight, which « Masquer les plafonds » hides with the slabs (lot CONDUITS-15). */
  showFloors?(height: number): void;
}

type GizmoAxis = 'x' | 'y' | 'z';
/** What the inspector offers at the place clicked on a duct. */
type DuctHere = 'branch' | 'up' | 'down' | 'fall' | 'trap' | 'grate' | 'fan' | 'gate' | 'point' | 'end' | 'stop';

/** A handle of a point editor: a ball of `size` m at `at` (lot CD-6). */
export interface PointHandle { readonly at: Vec3; readonly color: readonly [number, number, number]; readonly size: number }

const GRAB = 14;
/** Shortest side, in pixels on screen, whose « + » can be clicked. */
const PLUS_SIDE = 5 * GRAB;
// The Lab's one look of 3D points (lot POINTS-1).
const WHITE = POINT_COLORS.point;
const HOT = POINT_COLORS.hot;
const PLUS = POINT_COLORS.plus;
/** How near a handle a press over the duct itself must be to take it (lot CONDUITS-17): on its ball. */
const ON_DUCT = 8;
/** The whole duct's handle (lot CD-5). */
const MOVE = [0.3, 0.9, 0.55] as const;
const OUTLINE = [0.45, 0.86, 0.81] as const;
/** How far over the whole duct's handle its green arrow floats (lot CONDUITS-5, m). */
const RISE_ARROW = 0.35;
/**
 * The slopes offered for a side (lot CONDUITS-5), in degrees: a smooth ramp up to 30° (greg
 * 2026-12-20: no steps); steeper, R-01 only goes down it (lot CONDUITS-17).
 */
const SLOPES = [70, 60, 45, 30, 25, 16, 10, 5, 0, -5, -10, -16, -25, -30, -45, -60, -70] as const;
/** Heights offered for the first point of the next duct (lot CONDUITS-6), in metres above its floor. */
/** The fastest belt speed offered for a side (lot CONDUITS-9), an acceleration (m/s). */
const BELT_BOOST = 2.2;
const START_LEVELS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1, 1.5, 2] as const;
const DRAFT = [0.95, 0.76, 0.19] as const;
const LIFT = [0.3, 0.85, 0.35] as const;
const WRONG = [1, 0.25, 0.2] as const;
/** The volume of a duct not laid yet: deeper than DRAFT, read on a pale floor. */
const GHOST = [1, 0.62, 0] as const;
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
/** How far off the height being drawn a wall is still aimed at (m, CONDUITS-22). */
const WALL_REACH = 0.3;
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;

/** How a duct being drawn reaches another one, or a wall: the points it adds and the height of the last. */
interface DuctJoin { readonly id?: string; readonly spot?: WallSpot; readonly start?: [number, number]; readonly points: readonly [number, number][]; readonly level: number }

export function mountDuctTool(stage: HTMLElement, host: DuctHost) {
  let open = false;
  let selected: string | undefined;
  let point: number | undefined;
  /** More points of the chosen duct taken with Maj + clic (lot CONDUITS-6): moved together by the arrows. */
  let picked = new Set<number>();
  /** Height of the first point of the next duct above its floor (lot CONDUITS-6, greg 2026-12-20). */
  let startLevel = 0;
  /** The storey chosen for the next duct (lot CONDUITS-1); undefined: the storey of the first click. */
  let drawStorey: number | undefined;
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** A point being dragged: its index (after the « + » adds it), where it goes, its height (Maj). */
  let drag: { pointer: number; index: number; whole?: boolean; rise?: { from: number; by: number }; move?: { axis: GizmoAxis; centre: Vec3; from: number; by: number; indices: number[]; x: number; y: number }; insert?: number; start: Point; to?: Point; level?: number; lifted: boolean; moved: boolean; lock?: Axis; /** Its height comes from the wall it slides on. */ slid?: boolean } | undefined;
  /** A duct being laid by clicks: its storey and points. */
  /**
   * The duct being drawn (lot CONDUITS-1): its points and their heights above its storey's floor;
   * `level` is the height of the next point (Page↑ / Page↓ while drawing), `fixed` a storey chosen
   * in the panel (else the first click's).
   */
  let drawing: { storey: number; fixed?: boolean; points: [number, number][]; levels: number[]; level: number; extend?: { id: string; end: 0 | 1 }; like?: PlanDuct; from?: { id: string; side: number; at: Point; shaft?: PulledShaft; laid?: boolean; landing?: DuctLanding };
    /** Begun on a wall (CONDUITS-22), and which of its ends are on one: they open there as chosen. */
    wall?: WallSpot; mouths?: [boolean, boolean];
    /** What was drawn before a click made earlier points climb, for « ↶ Point ». */
    flat?: { count: number; points: [number, number][]; levels: number[]; level: number } } | undefined;
  /**
   * Lot EXTRUDE-1 (greg 2026-12-22 « se mettre sur une face et l'extruder ») : the face of a duct
   * under the pointer, lit; pressed, then pulled past a few pixels, it lays the duct's longer end or
   * a branch, seen as it goes; pressed and released in place, a click on the duct as before.
   */
  let faceHover: DuctFace | undefined;
  /** The place of a wall under the pointer (CONDUITS-22), lit: a click puts an end of the duct there. */
  let wallHover: WallSpot | undefined;
  /** What the next end laid on a wall is (CONDUITS-22): a plain opening, or a hatch. */
  let mouth: 'open' | 'hatch' | 'auto' = 'open';
  /** The duct the one being drawn would join (CONDUITS-21): lit, with the way there. */
  let joinHover: DuctJoin | undefined;
  /** The ball of a place pressed (lot CONDUITS-18): dragged up or down, a shaft comes out there. */
  let rising: { pointer: number; x: number; y: number; place: ShaftPlace; landing?: DuctLanding | undefined; from: number; started: boolean; shaft?: PulledShaft | undefined } | undefined;
  let pull: { pointer: number; x: number; y: number; face: DuctFace; started: boolean; length: number; /** Pressed from above: the place, whatever the side. */ from?: { side: number; at: Point } | undefined; join?: typeof drawing } | undefined;
  let hover: Point | undefined;
  /** The height a click there would lay the point at, over the drawing's storey; and that floor in the world, nothing being drawn. */
  let hoverLevel: number | undefined;
  let hoverY = 0;
  /** Why a click under the pointer would be refused (lot CONDUITS-26): the way there still shows, in red. */
  let hoverWrong: string | undefined;
  /** What a click on the floor would lead out of the end or the place chosen (lot CONDUITS-26): shown as a drawing, nothing begun yet. */
  let ghost: { drawing: typeof drawing; hover: Point; level: number; y: number } | undefined;
  /** While drawing, Maj held (greg 2026-12-20 « tracer des montées et descentes dans le volume 3D »): the next point's place, frozen, its height following the pointer. */
  let lifting: Point | undefined;
  /**
   * The button held on the floor (lot CD-7, greg 2026-12-18 « trop d'étapes »): the tool lays a
   * duct as soon as it is open. Pressed then dragged, a straight duct along X or Z laid at the
   * release; pressed and released in place, its first point, the next ones by clicks.
   */
  let press: { pointer: number; x: number; y: number; straight: boolean } | undefined;
  /** The style of the next duct (lot CONDUITS-3: the same card sets the chosen duct's). */
  let height: number = DUCT.height;
  let width: number = DUCT.width;
  let look: DuctLook = 'alu';
  let light = true;
  /** What runs inside the next duct and its LED points (lot CONDUITS-2). */
  let fill: DuctFill | 'none' = 'none';
  let leds = false;
  /**
   * The place of the chosen duct clicked (lot CONDUITS-3): a side and where on it, in the plan.
   * With `point` (a ball clicked), what the « Sélection » card is about: an end, a point, a side.
   */
  let place: { side: number; at: Point } | undefined;
  /** The folds the author opened (INSPECTEUR-9): the chosen duct's style, the look of an end's hatch. */
  const unfolded = new Set<string>();
  /** A click in the view asked for: the point of another duct where a teleport arrives (lot CD-2b). */
  let picking: { what: 'teleport'; end: 0 | 1 } | undefined;

  const element = document.createElement('div');
  element.className = 'duct-side';
  element.dataset.ductSide = '';
  element.hidden = true;
  /** What is chosen is set in the inspector (docs/103), what comes next stays in the tool. */
  const inspector = document.createElement('div');
  inspector.className = 'duct-side';
  inspector.dataset.ductInspector = '';
  /** The duct the inspector shows, '' for none. */
  let inspected = '';

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? floorPlanSchema.parse(current) : undefined;
  };
  const ducts = () => plan()?.ducts ?? [];
  /** The plan with the landing a branch or a shaft from a slope leaves (lot CONDUITS-19): laid with it, not before. */
  let landed: { plan: unknown; landing: DuctLanding; made: FloorPlan | undefined } | undefined;
  function withLandingOf(landing: DuctLanding | undefined): FloorPlan | undefined {
    if (!landing) return plan();
    const current = host.room()?.floorPlan;
    if (landed?.plan !== current || landed?.landing !== landing) {
      const whole = plan();
      const made = whole && layLanding(whole, landing);
      landed = { plan: current, landing, made: made && 'plan' in made ? made.plan : whole };
    }
    return landed!.made;
  }
  const chosen = () => ducts().find(item => item.id === selected);
  const step = () => Math.max(0.05, host.grid());
  const canvas = () => stage.querySelector('canvas');
  const view0 = canvas;

  /** An operation on the whole plan (lot CONDUITS-15: a duct may join two storeys), the room rebuilt and recorded. */
  function edit(make: (whole: FloorPlan) => { plan: FloorPlan } | { reason: string }, unwire?: string, after?: (room: Room) => Room): FloorPlan | undefined {
    const whole = plan();
    const current = host.room();
    // A hatch that now opens on its own or with an object (CD-3, CD-4) drops the author's wires to
    // it: the first wire of an input wins, theirs would hide the new one.
    const room = current && unwire ? { ...current, links: current.links.filter(link => link.to !== unwire && !link.to.startsWith(`${unwire}-e`)) } : current;
    if (!whole || !room) return undefined;
    const made = make(whole);
    if ('reason' in made) {
      say(made.reason);
      return undefined;
    }
    try {
      const next = withoutLostGates(rebuiltByPlan(room, made.plan));
      if (!host.commitPlan(after ? after(next) : next)) return undefined;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return undefined;
    }
    return made.plan;
  }
  /** The hatches inside the ducts (lot CONDUITS-23). */
  const gates = ductGates({
    room: () => host.room(), plan: () => plan(), duct: () => chosen(), edit, say, refresh, ray, project: point => host.project(point), grid: step,
    choose(id) {
      if (id !== selected) select(id);
      point = undefined;
      picked = new Set();
      place = undefined;
    },
    hit(x, y) {
      const { origin, direction } = ray(x, y);
      return surfaceHit(host.surfaces(), origin, direction)?.entity;
    },
    automate: host.automate && ((id, next) => host.automate!(id, next)),
    lookRows: (style, target) => hatchLookRows(style, target),
  });
  /** The message alone, during a drag that redraws nothing else of the panel. */
  function showMessage() {
    const note = element.querySelector<HTMLElement>('[data-duct-message]');
    if (!note) return;
    note.hidden = !message;
    note.textContent = message ?? '';
    note.dataset.kind = messageKind;
  }
  /** The hatch chosen: nothing else of the duct is. */
  const gateChosen = () => point === undefined && !place && gates.chosen !== undefined && Boolean(chosen()?.hatches?.some(item => item.n === gates.chosen));

  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
    if (text && kind === 'error') host.refused?.(text);
  }

  function ray(x: number, y: number) {
    return host.ray(x, y) as { origin: Vec3; direction: Vec3 };
  }

  /** The room whose floor is under a client point, if the view shows one there. */
  function floorHit(whole: FloorPlan, origin: Vec3, direction: Vec3) {
    const hit = surfaceHit(host.surfaces(), origin, direction);
    const found = hit ? planElementOf(whole, hit.entity) : undefined;
    return { hit, room: found?.kind === 'room' && found.part === 'floor' ? whole.rooms.find(room => room.id === found.id) : undefined };
  }
  /**
   * Where a click lays a point of a duct: on the floor under the pointer, its storey from its height,
   * at `level` over that storey's floor. Drawing from the floor of a room (lot CONDUITS-15), the floor
   * of a room upstairs, set in the air, or down below is aimed at like any other: the duct goes there.
   */
  function floorAt(x: number, y: number): { at: [number, number]; storey: number; level: number } | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const on = (storey: number, level: number) => {
      const at = onLevel(origin, direction, storeyElevation(whole, storey) + level, step());
      return at && { at, storey, level };
    };
    if (drawing) {
      // On the plane of the next point's height: the cross stays under the pointer at any height.
      const { storey, level } = drawing;
      const [last, from] = [drawing.points.at(-1), drawing.levels.at(-1) ?? level];
      if (last && Math.abs(from - level) < 1e-6 && Math.abs(from - floorUnder(whole, storey, last, from)) < 1e-6) {
        const { room } = floorHit(whole, origin, direction);
        const aimed = room && floorOver(whole, storey, room);
        if (aimed !== undefined && Math.abs(aimed - from) >= FLOOR_APART) return on(storey, aimed);
      }
      return on(storey, level);
    }
    const { hit, room } = floorHit(whole, origin, direction);
    // Outside the rooms (lot CD-7): the floor's plane of the storey chosen, where nothing stands.
    if (!hit) return on(drawStorey ?? 0, 0);
    let storey = 0;
    for (let index = 1; index < storeyCount(whole); index++) if (storeyElevation(whole, index) <= hit.at[1] + 0.05) storey = index;
    // A room set in the air (lot CONDUITS-15): from its floor.
    const floor = room && (room.storey ?? 0) === storey ? floorOver(whole, storey, room) : 0;
    // The surface hit gives the storey only (lot CD-7): the point is where the pointer meets that
    // storey's floor, as the next clicks are, never the top of a wall or of a duct.
    return on(storey, floor >= FLOOR_APART ? floor : 0) ?? { at: [snapTo(hit.at[0], step()), snapTo(hit.at[2], step())], storey, level: 0 };
  }

  /** What a click at `at` adds to the duct being drawn: its corner, and the climb to a floor aimed at (lot CONDUITS-15). */
  function pointsTo(at: Point, level: number): { kept: number; points: [number, number][]; levels: number[]; start?: [number, number] } | { reason: string } {
    const whole = withLandingOf(drawing?.from?.landing);
    if (!drawing || !whole) return { kept: 0, points: [], levels: [] };
    // Its first side out of another duct (lot CONDUITS-17): square to its wall, from the nearest place that takes it.
    const begun = drawing.points.length === 1 ? drawing.from : undefined;
    const wall = drawing.points.length === 1 ? drawing.wall : undefined;
    const out = wall ? leaveWall(wall, at, drawnWidth(), press?.straight) : begun?.shaft ? ledFrom(begun.at, at) : begun ? leavePoints(whole, begun.id, begun.side, begun.at, at) : undefined;
    const ahead = out ?? nextDuctPoints(drawing.points, at, drawnWidth());
    if ('reason' in ahead) return ahead;
    const start = out && 'start' in out ? { start: out.start } : {};
    const drawn = start.start ? [start.start] : drawing.points;
    const kept = drawn.length;
    const from = drawing.levels.at(-1) ?? level;
    // Aimed at, or its height chosen first in the list: a floor is reached flat, through its wall.
    const ground = Math.abs(level - from) >= FLOOR_APART && Math.abs(floorUnder(whole, drawing.storey, at, level) - level) < 1e-6;
    return { ...start, ...(kept && ahead.added.length && (ground || Math.abs(level - drawing.level) > 1e-6) ? climbAlong(whole, drawing.storey, drawn, drawing.levels, ahead.added, level, drawnWidth()) : { kept, points: ahead.added, levels: ahead.added.map(() => level) }) };
  }
  /** The first side out of the end of a shaft (lot CONDUITS-18): from behind it, on over it. */
  function ledFrom(from: Point, to: Point): { start: [number, number]; added: [number, number][] } | { reason: string } {
    const ahead = nextDuctPoints([from], to, drawnWidth() + DUCT.shell);
    if ('reason' in ahead || !ahead.added.length || !drawing?.like) return { reason: 'Cliquez plus loin de la gaine : le conduit part de son bout.' };
    return { start: shaftStart(drawing.like, from, ahead.added[0]!), added: ahead.added };
  }
  /** Adds what a click laid to the duct being drawn; gone down to a storey under its own, it is measured from there. */
  function lay({ kept, points, levels, start }: { kept: number; points: readonly [number, number][]; levels: readonly number[]; start?: [number, number] }) {
    if (!drawing) return;
    hoverWrong = undefined;
    if (start) drawing.points[0] = start;
    if (kept < drawing.points.length) {
      drawing.flat = { count: kept + points.length, points: [...drawing.points], levels: [...drawing.levels], level: drawing.levels.at(-1)! };
      drawing.points.length = kept;
      drawing.levels.length = kept;
    }
    drawing.points.push(...points);
    drawing.levels.push(...levels);
    drawing.level = levels.at(-1) ?? drawing.level;
    settle();
  }
  /** The storey under `storey` that a point `level` over its floor (negative) belongs to. */
  function storeyUnder(whole: FloorPlan, storey: number, level: number): number {
    let under = storey;
    while (under > 0 && storeyElevation(whole, under) > storeyElevation(whole, storey) + level + 1e-6) under--;
    return under;
  }
  function settle() {
    const whole = plan();
    if (!drawing || !whole || drawing.level > -1e-6) return;
    const under = storeyUnder(whole, drawing.storey, drawing.level);
    const up = storeyElevation(whole, drawing.storey) - storeyElevation(whole, under);
    const lifted = (value: number) => Math.max(0, Math.round((value + up) * 1000) / 1000);
    drawing.storey = under;
    delete drawing.flat;
    drawing.levels = drawing.levels.map(lifted);
    drawing.level = lifted(drawing.level);
  }
  /** A height over the floor of a storey, kept between the ground and the top of the building (lot CONDUITS-15). */
  function clampIn(storey: number, value: number) {
    const whole = plan();
    const [low, high] = whole ? [-storeyElevation(whole, storey), topLevel(whole, storey)] : [0, 2];
    return Math.round(Math.min(high, Math.max(low, value)) * 1000) / 1000;
  }
  /** The height of the next point, set by hand: from there the clicks stay at it. */
  function setDrawLevel(value: number) {
    if (!drawing) return;
    drawing.level = clampIn(drawing.storey, value);
    settle();
  }
  /** The chosen duct laid at other heights, and points: measured from a storey under its own when it goes down there. */
  function layAt(all: FloorPlan, duct: PlanDuct, levels: readonly number[], points?: readonly Point[]) {
    const storey = duct.storey ?? 0;
    const under = storeyUnder(all, storey, Math.min(...levels));
    const up = storeyElevation(all, storey) - storeyElevation(all, under);
    return setDuctLayout(under < storey ? withDuctStorey(all, duct.id, under) : all, duct.id, { levels: levels.map(value => Math.max(0, Math.round((value + up) * 1000) / 1000)), ...(points ? { points } : {}) });
  }

  /** The cross or the « + » under a client point, on the chosen duct. */
  /** The points the arrows move (lot CONDUITS-6): those taken with Maj + clic and the chosen one; none: the whole duct. */
  const taken = (): number[] => [...new Set([...picked, ...(point !== undefined ? [point] : [])])].sort((a, b) => a - b);
  /** Where the three arrows stand: over the points taken, else on the whole duct's handle. */
  function gizmoCentre(): Vec3 | undefined {
    const whole = plan();
    const duct = chosen();
    if (!whole || !duct || !host.gizmo) return undefined;
    const handles = ductHandles(whole, duct);
    const indices = taken();
    if (!indices.length) return ductCentre(handles);
    const at = indices.map(index => handles[index]!).filter(Boolean);
    return [0, 1, 2].map(k => at.reduce((sum, item) => sum + item[k]!, 0) / at.length) as unknown as Vec3;
  }
  function gizmoAt(x: number, y: number, share = 1): GizmoAxis | undefined {
    const centre = gizmoCentre();
    if (!centre) return undefined;
    const { origin, direction } = ray(x, y);
    const scale = Math.hypot(...centre.map((value, k) => value - origin[k]!)) * GIZMO_SCALE;
    return arrowAt(origin as Vec3, direction as Vec3, centre, scale, scale * 0.12 * share);
  }

  function grabAt(x: number, y: number, reach = GRAB): { index: number; insert?: number; whole?: boolean; rise?: boolean; gizmo?: GizmoAxis } | undefined {
    const whole = plan();
    const duct = chosen();
    if (!whole || !duct) return undefined;
    // The whole duct's handle (lot CD-5) first: it stands apart, over the middle.
    const centre = ductCentre(ductHandles(whole, duct));
    const [cx, cy] = host.project(centre);
    if (Math.hypot(cx - x, cy - y) <= reach) return { index: -1, whole: true };
    // Its points next: the arrow over the handle may stand in front of one seen from above.
    const point = grabPoint(ductHandles(whole, duct), undefined, host.project, x, y, reach);
    if (point) return point;
    // The three arrows (lot CONDUITS-6): the points taken, else the whole duct.
    const gizmo = gizmoAt(x, y, reach / GRAB);
    if (gizmo) return { index: -1, gizmo };
    // The arrow over the whole duct's handle (lot CONDUITS-5): the duct up or down, as a move tool's.
    const [ax, ay] = host.project(liftOf(centre));
    if (!host.gizmo && Math.hypot(ax - x, ay - y) <= reach) return { index: -1, whole: true, rise: true };
    // From afar a side is short on screen: its « + » would take every click meant for a place of the duct (docs/200).
    const handles = ductHandles(whole, duct), ends = handles.map(at => host.project(at));
    const middles = ductMiddles(whole, duct).map((at, index) => (Math.hypot(ends[index]![0] - ends[index + 1]![0], ends[index]![1] - ends[index + 1]![1]) >= PLUS_SIDE ? at : undefined));
    return grabPoint(handles, duct.points.length < 16 ? middles : undefined, host.project, x, y, reach);
  }
  /**
   * What a press at a client point takes: a handle of the chosen duct, or a face to pull. Over the
   * duct itself a handle is taken only when the pointer is really on it (lot CONDUITS-17, greg 2026-12-28 « trop
   * de points sur le conduit, ça m'a empêché de démarrer proche d'un point »).
   */
  function under(x: number, y: number): { grabbed?: NonNullable<ReturnType<typeof grabAt>>; face?: DuctFace } {
    if (liftAt(x, y)) return {};
    const face = faceAt(x, y);
    const grabbed = grabAt(x, y, face || ductUnder(x, y)?.id === selected ? ON_DUCT : GRAB);
    return grabbed ? { grabbed } : face ? { face } : {};
  }

  /** Where the green arrow that lifts the whole duct stands (lot CONDUITS-5): over its handle. */
  const liftOf = (centre: Vec3): Vec3 => [centre[0], centre[1] + RISE_ARROW, centre[2]];

  /** The points and heights the chosen duct shows now (a drag under way included). */
  function shownShape(duct: PlanDuct): { points: Point[]; levels: number[] } {
    let points: Point[] = duct.points.map(item => [item[0], item[1]]);
    let levels = ductLevels(duct);
    if (!drag) return { points, levels };
    if (drag.rise) return { points, levels: levels.map(value => clampIn(duct.storey ?? 0, value + drag!.rise!.by)) };
    if (drag.move) return movedGroup(points, levels, drag.move.indices.length ? drag.move.indices : points.map((_, index) => index), drag.move.axis, drag.move.by);
    if (drag.whole) {
      const [dx, dz] = drag.to ? [drag.to[0] - drag.start[0], drag.to[1] - drag.start[1]] : [0, 0];
      return { points: points.map(([x, z]) => [x + dx, z + dz] as Point), levels };
    }
    if (drag.insert !== undefined) {
      points = [...points.slice(0, drag.insert + 1), drag.start, ...points.slice(drag.insert + 1)];
      levels = [...levels.slice(0, drag.insert + 1), levels[drag.insert]!, ...levels.slice(drag.insert + 1)];
    }
    if (drag.to) points = movedPoints(points, drag.index, drag.to);
    if (drag.level !== undefined) levels = levels.map((value, index) => (index === drag!.index ? drag!.level! : value));
    return { points, levels };
  }

  /** The width of the duct being drawn: its duct's when it goes on from one. */
  const drawnFrom = () => drawing?.like ?? ducts().find(item => item.id === drawing?.extend?.id);
  const drawnWidth = () => styleOf(drawnFrom()).width;

  function drawGuides() {
    const whole = plan();
    const shown = canvas();
    if (shown) {
      delete shown.dataset.ductLift;
      delete shown.dataset.ductLiftBall;
    }
    const guides: Guide[] = [];
    const balls: PointHandle[] = [];
    // A point (lot CD-6): a ball over everything, and a thin stem down to the duct's roof so that its
    // place reads in 3D; without the balls (an older host), a cross as before.
    const cross = ([x, y, z]: Vec3, half: number, color: readonly [number, number, number], stem = 0) => {
      if (host.handles) balls.push({ at: [x, y, z], color, size: Math.max(0.06, half * 0.6) });
      else guides.push({ points: [x - half, y, z, x + half, y, z, x, y - half, z, x, y + half, z, x, y, z - half, x, y, z + half], color });
      if (stem > 0) guides.push({ points: [x, y, z, x, y - stem, z], color });
    };
    const duct = chosen();
    const probe: string[] = [];
    let ghostText: string | undefined;
    let centreProbe: string | undefined;
    let gizmoShown = false;
    if (open && whole && duct && !drawing) {
      const { points, levels } = shownShape(duct);
      const base = ductBase(whole, duct);
      guides.push(...ductOutline(points, levels, base, ductHeight(duct), OUTLINE, { width: ductWidth(duct), incline: Boolean(duct.incline) }));
      // Moved: its volume where it goes (lot CONDUITS-26).
      if (drag?.moved) guides.push(...ductGhost(points, levels, base, GHOST, { width: ductWidth(duct), height: ductHeight(duct), incline: Boolean(duct.incline) }));
      const handles = ductHandles(whole, duct, points, levels);
      const hot = drag?.index ?? point;
      handles.forEach((at, index) => {
        // Its two ends in yellow (lot CONDUITS-3): a click on one sets it, or makes the duct longer.
        const end = index === 0 || index === handles.length - 1;
        const lit = index === hot || picked.has(index) || Boolean(drag?.move?.indices.includes(index));
        cross(at, lit ? 0.22 : end ? 0.18 : 0.15, lit ? HOT : end ? DRAFT : WHITE, HANDLE_LIFT + DUCT.shell);
        probe.push(host.project(at).map(value => value.toFixed(1)).join(','));
      });
      // Not over a face about to be pulled (lot CONDUITS-17): its way out stays clear.
      if (!drag && !faceHover && points.length < 16) for (const at of ductMiddles(whole, duct, points, levels)) cross(at, 0.09, PLUS);
      // The place clicked on it (lot CONDUITS-3): an orange ball on its roof, its side drawn orange.
      if (place && !drag && points[place.side + 1]) {
        const level = levelAlong(duct, place.side, Math.abs(points[place.side]![1] - points[place.side + 1]![1]) < 1e-6 ? place.at[0] : place.at[1]);
        const roof = base + level + ductHeight(duct) + DUCT.shell;
        // With its two arrows, up and down, where a shaft may come out of it (lot CONDUITS-18).
        const ball = placeBall();
        const [x, y, z] = ball?.at ?? [place.at[0], roof + 0.04, place.at[1]];
        cross([x, y, z], ball ? 0.2 : 0.14, HOT);
        if (ball && !rising?.started) {
          const { direction } = ray(...host.project(ball.at));
          const flat = Math.hypot(direction[0]!, direction[2]!) || 1;
          const [ux, uz] = [-direction[2]! / flat * 0.09, direction[0]! / flat * 0.09];
          for (const way of [1, -1]) {
            const tip = y + way * 0.5;
            guides.push({ points: [x, y, z, x, tip, z, x - ux, tip - way * 0.13, z - uz, x, tip, z, x + ux, tip - way * 0.13, z + uz, x, tip, z], color: HOT });
          }
        }
        if (shown) shown.dataset.ductLiftBall = `${x},${y},${z}`;
        guides.push(...ductOutline([points[place.side]!, points[place.side + 1]!], [level, levels[place.side + 1] ?? level], base, ductHeight(duct), HOT, { width: ductWidth(duct), incline: Boolean(duct.incline) }));
      }
      // The whole duct's handle (lot CD-5): a larger cross with a ring of four ticks.
      const centre = ductCentre(handles);
      cross(centre, drag?.whole ? 0.3 : 0.24, drag?.whole ? HOT : MOVE, 0.25);
      if (!host.handles) guides.push({ points: [centre[0] - 0.24, centre[1], centre[2] - 0.08, centre[0] - 0.24, centre[1], centre[2] + 0.08, centre[0] + 0.24, centre[1], centre[2] - 0.08, centre[0] + 0.24, centre[1], centre[2] + 0.08,
        centre[0] - 0.08, centre[1], centre[2] - 0.24, centre[0] + 0.08, centre[1], centre[2] - 0.24, centre[0] - 0.08, centre[1], centre[2] + 0.24, centre[0] + 0.08, centre[1], centre[2] + 0.24], color: MOVE });
      centreProbe = centre.join(',');
      // Its green arrow (lot CONDUITS-5): dragged up or down, the whole duct follows. With the
      // view's three arrows (lot CONDUITS-6), they do it, on the points taken or the whole duct.
      const lift = liftOf(centre);
      if (host.gizmo) {
        const at = drag?.move ? [drag.move.centre[0] + (drag.move.axis === 'x' ? drag.move.by : 0), drag.move.centre[1] + (drag.move.axis === 'y' ? drag.move.by : 0), drag.move.centre[2] + (drag.move.axis === 'z' ? drag.move.by : 0)] as Vec3 : drag ? (drag.whole ? centre : handles[drag.index] ?? centre) : gizmoCentre()!;
        host.gizmo(at, drag?.move?.axis);
        gizmoShown = true;
        // Diagnostic: where each arrow is grabbed on screen (lot CONDUITS-6).
        const [sx, sy] = host.project(at);
        const eye = ray(sx, sy).origin;
        const length = Math.hypot(...at.map((value, k) => value - eye[k]!)) * GIZMO_SCALE * 0.7;
        if (view0()) view0()!.dataset.ductGizmo = (['x', 'y', 'z'] as const).map((axis, k) => `${axis}:${host.project(at.map((value, i) => value + (i === k ? length : 0)) as unknown as Vec3).map(value => value.toFixed(1)).join(',')}`).join(';');
        if (view0()) view0()!.dataset.ductLift = at.join(',');
      } else cross(lift, drag?.rise ? 0.24 : 0.18, drag?.rise ? HOT : LIFT);
      if (!host.gizmo) guides.push({ points: [centre[0], centre[1], centre[2], lift[0], lift[1], lift[2], lift[0] - 0.06, lift[1] - 0.08, lift[2], lift[0], lift[1] + 0.02, lift[2], lift[0] + 0.06, lift[1] - 0.08, lift[2], lift[0], lift[1] + 0.02, lift[2]], color: LIFT });
      if (view0() && !host.gizmo) view0()!.dataset.ductLift = lift.join(',');
      // While Maj lifts the point: its vertical line, from the floor of its storey to the top of the building.
      if (drag?.lifted) {
        const at = handles[drag.index]!;
        guides.push({ points: [at[0], base, at[2], at[0], base + topLevel(whole, duct.storey ?? 0) + ductHeight(duct), at[2]], color: LIFT });
      }
    }
    const held = { drawing, hover, hoverLevel, hoverWrong };
    if (!drawing && ghost?.drawing && duct) {
      drawing = ghost.drawing;
      hover = ghost.hover;
      hoverLevel = ghost.level;
      hoverWrong = undefined;
    }
    if (open && whole && drawing) {
      const base = storeyElevation(whole, drawing.storey);
      // Over another duct or a wall (CONDUITS-21, 22): how it would reach it.
      const ahead = joinHover ? { kept: drawing.points.length, points: [...joinHover.points], levels: joinHover.points.map((_, index) => (index === joinHover!.points.length - 1 ? joinHover!.level : drawing!.level)), ...(joinHover.start ? { start: joinHover.start } : {}) }
        : hover ? pointsTo(hover, hoverLevel ?? drawing.level) : undefined;
      const next = ahead && 'points' in ahead ? ahead : { kept: drawing.points.length, points: [], levels: [] };
      const shown = [...('start' in next && next.start ? [next.start] : drawing.points.slice(0, next.kept)), ...next.points];
      const levels = [...drawing.levels.slice(0, next.kept), ...next.levels];
      // A simple outline led by its points (notes 32): each at its own height.
      // Its volume, see-through (lot CONDUITS-26): always there while it is drawn, red where a click is refused.
      const wrong = hoverWrong ?? (ahead && 'reason' in ahead && hover && Math.hypot(hover[0] - drawing.points.at(-1)![0], hover[1] - drawing.points.at(-1)![1]) >= drawnWidth() ? ahead.reason : undefined);
      const size = { width: drawnWidth(), height: styleOf(drawnFrom()).height };
      guides.push(...ductGhost(shown, levels, base, wrong ? WRONG : GHOST, size));
      if (wrong && hover && !next.points.length) guides.push(...ductGhost([hover], [hoverLevel ?? drawing.level], base, WRONG, size));
      ghostText = `${shown.map(item => item.join(' ')).join(',')}|${levels.join(',')}${wrong ? '|refus' : ''}`;
      // The slope of the side being drawn (lot CONDUITS-12): its angle, or how much longer it must be.
      const readout = element.querySelector<HTMLElement>('[data-duct-draw-slope]');
      if (readout) {
        // The steepest of the sides ahead: a click may add a corner, and a landing before a wall.
        const margin = 2 * (drawnWidth() / 2 + DUCT.shell);
        const first = Math.max(0, next.kept - 1);
        const climbs = shown.slice(first + 1).map((to, index) => {
          const from = shown[first + index]!;
          return { rise: levels[first + index + 1]! - levels[first + index]!, run: Math.max(1e-6, Math.hypot(to[0] - from[0], to[1] - from[1]) - margin) };
        }).filter(item => Math.abs(item.rise) > 1e-6);
        const worst = climbs.sort((a, b) => Math.abs(b.rise) / b.run - Math.abs(a.rise) / a.run)[0];
        if (worst) {
          const { rise, run } = worst;
          const total = climbs.reduce((sum, item) => sum + item.rise, 0);
          const degrees = Math.round(Math.atan(Math.abs(rise) / run) * 180 / Math.PI);
          const grade = Math.abs(rise) / run;
          const length = (slope: number) => metres(Math.abs(total) / slope + climbs.length * margin);
          readout.hidden = false;
          readout.dataset.kind = grade > DUCT_SLIDE + 1e-6 ? 'error' : 'info';
          readout.dataset.ductDownOnly = String(downOnly(grade));
          readout.textContent = grade > DUCT_SLIDE + 1e-6
            ? `Trop raide (${degrees}°) : il faut au moins ${length(DUCT_SLIDE)} de conduit. Éloignez le point.`
            : downOnly(grade) ? `⤓ Descente seulement (${degrees}°) : R-01 y glisse et ne peut pas remonter. Pour pouvoir monter : ${length(DUCT_STEEPEST)} de conduit.`
            : `Le conduit ${total > 0 ? 'monte' : 'descend'} de ${degrees}° (${metres(Math.abs(total))}).`;
        } else readout.hidden = true;
        if (wrong) {
          readout.hidden = false;
          readout.dataset.kind = 'error';
          readout.textContent = wrong;
        }
      }
      // The next point lifted with Maj: its vertical line, from the floor to the top of the building.
      if (lifting) guides.push({ points: [lifting[0], base, lifting[1], lifting[0], base + topLevel(whole, drawing.storey) + height + DUCT.shell + HANDLE_LIFT, lifting[1]], color: LIFT });
      shown.forEach((item, index) => {
        const up = levels[index] ?? 0;
        cross([item[0], base + up + height + DUCT.shell + HANDLE_LIFT, item[1]], index >= drawing!.points.length ? 0.18 : 0.14, index >= drawing!.points.length ? HOT : DRAFT, up + height + DUCT.shell + HANDLE_LIFT);
      });
    } else if (open && whole && (duct ? ghost && !drag && !pull : hover)) {
      const [at, y] = duct ? [ghost!.hover, ghost!.y] : [hover!, hoverY];
      cross([at[0], y + 0.05, at[1]], 0.1, DRAFT);
      // Where it would begin (lot CONDUITS-26): a box as wide and high as the next duct.
      guides.push(...ductGhost([at], [startLevel], y, GHOST, { width, height }));
      ghostText = `${at.join(' ')}|${startLevel}`;
    }
    ({ drawing, hover, hoverLevel, hoverWrong } = held);
    if (open && whole && rising?.started && rising.shaft) guides.push(...shaftGuides(whole, rising.place, rising.shaft));
    if (open && whole && drawing?.from?.shaft && !drawing.from.laid) guides.push(...shaftGuides(whole, drawing.from, drawing.from.shaft));
    const lit = pull?.face ?? (!drawing && !drag && !press ? faceHover : undefined);
    const litDuct = whole && lit && whole.ducts.find(item => item.id === lit.id);
    if (open && whole && lit && litDuct) {
      // The whole duct lit, then the place a branch would leave from (CONDUITS-21).
      if (!pull?.started) guides.push(...ductGlow(whole, litDuct, HOT));
      guides.push(...faceGlow(litDuct, lit, HOT));
    }
    const aimed = open && whole && joinHover?.id ? whole.ducts.find(item => item.id === joinHover!.id) : undefined;
    if (whole && aimed) guides.push(...ductGlow(whole, aimed, MOVE));
    const spot = joinHover?.spot ?? drawing?.wall ?? (!drawing ? wallHover : undefined);
    if (open && whole && spot) {
      const { width: wide, height: high } = styleOf(drawnFrom() ?? (drag ? duct : undefined));
      for (const item of new Set([spot, ...(drawing?.wall ? [drawing.wall] : [])])) guides.push(...wallGlow(whole, item, wide, high, MOVE, WHITE));
    }
    if (shown) {
      if (spot) shown.dataset.ductWall = `${spot.axis}:${spot.line}:${spot.along}:${spot.level}`;
      else delete shown.dataset.ductWall;
      // Diagnostic: the duct shown before it is laid (« x z,…|heights »), and whether it would be refused.
      if (ghostText) shown.dataset.ductGhost = ghostText;
      else delete shown.dataset.ductGhost;
      if (joinHover?.id) shown.dataset.ductJoin = joinHover.id;
      else delete shown.dataset.ductJoin;
    }
    if (shown) {
      if (lit) shown.dataset.ductFace = `${lit.id}:${lit.kind}:${lit.index}`;
      else delete shown.dataset.ductFace;
    }
    if (open && whole && !drawing) {
      const inner = gates.guides(HOT, WHITE);
      guides.push(...inner.shapes);
      if (!pull?.started) balls.push(...inner.balls);
    }
    host.guides(guides);
    host.handles?.(balls);
    if (!gizmoShown) {
      host.gizmo?.();
      delete canvas()?.dataset.ductGizmo;
    }
    const shownCanvas = canvas();
    if (shownCanvas) {
      if (picked.size) shownCanvas.dataset.ductPicked = [...picked].sort((a, b) => a - b).join(',');
      else delete shownCanvas.dataset.ductPicked;
    }
    const view = canvas();
    if (view) {
      if (open && selected) view.dataset.ductSelected = selected;
      else delete view.dataset.ductSelected;
      view.dataset.ductDraft = String(drawing?.points.length ?? 0);
      if (probe.length) view.dataset.ductHandles = probe.join(';');
      else delete view.dataset.ductHandles;
      if (centreProbe) view.dataset.ductCentre = centreProbe;
      else delete view.dataset.ductCentre;
      // Diagnostic: the stored points of the chosen duct (« x z,… ») and their heights.
      const stored = open ? chosen() : undefined;
      if (stored) {
        view.dataset.ductShafts = (stored.openings ?? []).filter(item => item.shaft !== undefined).map(item => `${item.face}:${item.shaft}${item.to ? `>${item.to}` : ''}`).join(',');
        view.dataset.ductPoints = stored.points.map(item => item.join(' ')).join(',');
        view.dataset.ductLevels = ductLevels(stored).join(',');
        view.dataset.ductEnds = `${endKind(stored, 0)},${endKind(stored, 1)}`;
        view.dataset.ductFalls = (stored.openings ?? []).filter(item => item.face === 'bottom').map(item => `${item.side}:${item.at}${item.to ? `>${item.to}` : ''}${item.grate ? ' piège' : ''}${item.oneWay ? ` sens ${item.oneWay}` : ''}`).join(',');
        view.dataset.ductJumps = (plan()?.portals ?? []).filter(item => item.from === stored.id && item.fromEnd !== undefined).map(item => `${item.fromEnd}>${item.to}`).join(',');
        view.dataset.ductGrates = (stored.openings ?? []).filter(item => item.face === 'top').map(item => `${item.side}:${item.at}${item.grate ? '#' : ''}`).join(',');
        view.dataset.ductFans = (stored.fans ?? []).join(',');
        view.dataset.ductGates = gates.text(stored);
        view.dataset.ductSlick = (stored.slick ?? []).join(',');
        view.dataset.ductWidth = String(ductWidth(stored));
        view.dataset.ductBeltSides = (stored.beltSides ?? []).join(',');
      } else {
        delete view.dataset.ductShafts;
        delete view.dataset.ductPoints;
        delete view.dataset.ductLevels;
        delete view.dataset.ductEnds;
        delete view.dataset.ductFalls;
        delete view.dataset.ductJumps;
        delete view.dataset.ductGrates;
        delete view.dataset.ductFans;
        delete view.dataset.ductGates;
        delete view.dataset.ductSlick;
        delete view.dataset.ductWidth;
        delete view.dataset.ductBeltSides;
      }
    }
  }

  /** The style shown in the « Style » card: the chosen duct's, else the next duct's (lot CONDUITS-3). */
  function styleOf(duct: PlanDuct | undefined) {
    return duct
      ? { height: ductHeight(duct), width: ductWidth(duct), look: ductLook(duct), light: Boolean(duct.light), fill: (duct.fill ?? 'none') as DuctFill | 'none', leds: Boolean(duct.leds) }
      : { height, width, look, light, fill, leds };
  }
  /**
   * One style change (lot CONDUITS-3): on the chosen duct (its twins through a teleport follow,
   * restyleDuct), else on the next duct. The same card for both: nothing to look for twice.
   */
  function setStyle(patch: { height?: number; width?: number; look?: DuctLook; light?: boolean; fill?: DuctFill | 'none'; leds?: boolean }) {
    const duct = chosen();
    if (!duct) {
      if (patch.height !== undefined) height = patch.height;
      if (patch.width !== undefined) width = patch.width;
      if (patch.look) look = patch.look;
      if (patch.light !== undefined) light = patch.light;
      if (patch.fill) fill = patch.fill;
      if (patch.leds !== undefined) leds = patch.leds;
      refresh();
      return;
    }
    const { height: inside, width: wide, ...dress } = patch;
    edit(all => {
      const dressed = Object.keys(dress).length ? restyleDuct(all, duct.id, dress) : all;
      // Lot CONDUITS-11: another width, its shape laid again.
      if (wide !== undefined) return Math.abs(wide - ductWidth(duct)) > 1e-6 ? setDuctWidth(dressed, duct.id, wide) : { plan: dressed };
      return inside !== undefined && Math.abs(inside - ductHeight(duct)) > 1e-6 ? setDuctHeight(dressed, duct.id, inside) : { plan: dressed };
    });
    refresh();
  }
  /** The chosen duct's style on every duct of the level (« Appliquer à tous », its height apart). */
  function styleAll() {
    const duct = chosen();
    const whole = plan();
    const room = host.room();
    if (!duct || !whole || !room) return;
    const dress = { look: ductLook(duct), light: Boolean(duct.light), fill: (duct.fill ?? 'none') as DuctFill | 'none', leds: Boolean(duct.leds) };
    const next = whole.ducts.reduce((current, item) => restyleDuct(current, item.id, dress), whole);
    try {
      if (host.commitPlan(rebuiltByPlan(room, next))) say(`Style du conduit ${ductName(duct.id)} mis sur les ${whole.ducts.length} conduits du niveau (Ctrl+Z pour revenir).`, 'info');
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
    }
    refresh();
  }

  function styleCard(duct: PlanDuct | undefined) {
    const style = styleOf(duct);
    // The chosen duct's style, seldom changed, is one line that opens; the next duct's stays shown.
    const fit = DUCT_FIT_TEXT[ductFit(style.height)];
    const gauge = ductGauge(style.height);
    const [box, title] = duct
      ? [`details class="duct-style" data-duct-fold="style"${unfolded.has('style') ? ' open' : ''}`, `<summary>Style <small>${Math.round(style.height * 100)} × ${Math.round(style.width * 100)} cm · ${escape(DUCT_LOOKS[style.look].label.toLowerCase())}</small></summary>`]
      : ['section class="duct-style"', '<h4>Style des prochains conduits</h4>'];
    return `<${box} data-duct-style="${duct ? 'chosen' : 'next'}">${title}
      <div class="duct-gauges" role="group" aria-label="Gabarit">${(Object.entries(DUCT_GAUGES) as [DuctGauge, (typeof DUCT_GAUGES)[DuctGauge]][]).map(([key, item]) => `<button type="button" data-duct-gauge="${key}" aria-pressed="${gauge === key}" title="${escape(item.help)}">${escape(item.label)}</button>`).join('')}</div>
      <label class="duct-row" title="Hauteur à l’intérieur du conduit">Hauteur <select data-duct-height>${[...new Set([...DUCT_HEIGHTS, style.height])].sort((a, b) => a - b).map(value => `<option value="${value}"${Math.abs(value - style.height) < 1e-6 ? ' selected' : ''}>${Math.round(value * 100)} cm</option>`).join('')}</select></label>
      ${gauge && fit === DUCT_GAUGES[gauge].label ? '' : `<small class="duct-fit">${fit}</small>`}
      <label class="duct-row" title="Largeur à l’intérieur. Plus large, R-01 y tourne et s’y croise plus à l’aise ; un embranchement ou une téléportation relie deux conduits de même largeur">Largeur <select data-duct-width>${[...new Set([...DUCT_WIDTHS, style.width])].sort((a, b) => a - b).map(value => `<option value="${value}"${Math.abs(value - style.width) < 1e-6 ? ' selected' : ''}>${Math.round(value * 100)} cm</option>`).join('')}</select></label>
      <div class="duct-looks" role="group" aria-label="Habillage">${(Object.entries(DUCT_LOOKS) as [DuctLook, (typeof DUCT_LOOKS)[DuctLook]][]).map(([key, item]) => `<button type="button" class="duct-look" data-duct-look="${key}" aria-pressed="${key === style.look}" title="${escape(item.label)}" style="--look:${item.tint}"><i aria-hidden="true"></i><span>${escape(item.label)}</span></button>`).join('')}</div>
      <label class="duct-row">Intérieur <select data-duct-fill>${Object.entries(DUCT_FILLS).map(([key, label]) => `<option value="${key}"${key === style.fill ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select></label>
      <label class="duct-check"><input type="checkbox" data-duct-light${style.light ? ' checked' : ''}> Lumière</label>
      <label class="duct-check"><input type="checkbox" data-duct-leds${style.leds ? ' checked' : ''}> Points LED (lumière douce)</label>
      ${duct ? `<div class="duct-actions"><button type="button" data-duct-style-keep title="Les prochains conduits prendront ce style">Garder pour les prochains</button><button type="button" data-duct-style-all title="Habillage, intérieur et lumière de ce conduit sur tous ceux du niveau (pas la hauteur)">Appliquer à tous</button></div>` : ''}
    </${duct ? 'details' : 'section'}>`;
  }

  const END_KINDS = { open: 'Ouvert', hatch: 'Trappe commandée', auto: 'Trappe automatique', key: 'Trappe à clé', cap: 'Fermé' } as const;
  const END_ICONS = { open: '◯', hatch: '▮', auto: '⇆', key: '🔑', cap: '■' } as const;

  /** Lot AC-5 (docs/93): the look, the way and the colour of an end's hatch, in icons. */
  const HATCH_LOOKS = [['', '▮', 'Panneau'], ['grate', '▤', 'Grille'], ['flap', '🤖', 'Trappe robot']] as const;
  const HATCH_WAYS = [['', '↑', 'Monte'], ['down', '↓', 'Descend'], ['left', '←', 'À gauche'], ['right', '→', 'À droite']] as const;
  const hatchStyleRows = (duct: PlanDuct, end: 0 | 1) => hatchLookRows(duct.hatchStyle?.[end] ?? {}, String(end));
  /** `end`: whose look it is, an end's (0, 1) or the chosen hatch inside (`gate`). */
  function hatchLookRows(style: GateLook, end: string) {
    const row = (label: string, key: 'look' | 'slide', values: readonly (readonly [string, string, string])[]) => `<div class="duct-ends" role="group" aria-label="${label}">${values.map(([value, icon, name]) => `<button type="button" data-duct-hatch-${key}="${value}" data-duct-hatch-end="${end}" aria-pressed="${(style[key] ?? '') === value}" title="${label} : ${name}"><b aria-hidden="true">${icon}</b>${name}</button>`).join('')}</div>`;
    const tints = [['', 'D’origine'] as const, ...ROBOT_HATCH_TINTS].map(([value, name]) => `<button type="button" class="duct-tint" data-duct-hatch-tint="${value}" data-duct-hatch-end="${end}" aria-pressed="${(style.tint ?? '') === value}" title="Couleur : ${name}" aria-label="Couleur : ${name}" style="background:${value || 'linear-gradient(135deg,#d8822e 50%,#b9c2c7 50%)'}"></button>`).join('');
    const nameOf = (values: readonly (readonly [string, string, string])[], value = '') => values.find(item => item[0] === value)?.[2].toLowerCase() ?? '';
    return `<details class="duct-hatch" data-duct-fold="hatch"${unfolded.has('hatch') ? ' open' : ''}><summary>Aspect de la trappe <small>${nameOf(HATCH_LOOKS, style.look)}, ${nameOf(HATCH_WAYS, style.slide)}</small></summary>
      ${row('Aspect de la trappe', 'look', HATCH_LOOKS)}${row('Ouverture', 'slide', HATCH_WAYS)}<div class="duct-row duct-tints" role="group" aria-label="Couleur">${tints}</div></details>`;
  }
  function setHatchStyle(end: 0 | 1, key: 'look' | 'slide' | 'tint', value: string) {
    const duct = chosen();
    if (!duct) return;
    edit(all => ({ plan: { ...all, ducts: all.ducts.map(item => {
      if (item.id !== duct.id) return item;
      const styles = [{ ...item.hatchStyle?.[0] }, { ...item.hatchStyle?.[1] }] as [NonNullable<PlanDuct['hatchStyle']>[0], NonNullable<PlanDuct['hatchStyle']>[1]];
      const own = styles[end] as Record<string, string | undefined>;
      if (value) own[key] = value;
      else delete own[key];
      const next = { ...item, hatchStyle: styles };
      if (!styles.some(style => Object.keys(style).length)) delete (next as { hatchStyle?: unknown }).hatchStyle;
      return next;
    }) } }));
    refresh();
  }

  /** What the click on the chosen duct is about (lot CONDUITS-3): an end, a point, a side, or nothing yet. */
  function partCard(whole: FloorPlan, duct: PlanDuct) {
    const gate = gateChosen() ? gates.card(duct) : undefined;
    if (gate) return gate;
    const last = duct.points.length - 1;
    if (point !== undefined && (point === 0 || point === last)) {
      const end = (point === 0 ? 0 : 1) as 0 | 1;
      const joined = junctionAt(duct, end, storeyPlan(whole, duct.storey ?? 0).ducts);
      const current = endKind(duct, end);
      const kinds = (['open', 'hatch', 'auto', 'cap', 'key'] as const).filter(value => value !== 'key' || current === 'key');
      const jump = whole.portals.find(item => item.from === duct.id && item.fromEnd === end);
      return `<section class="duct-part" data-duct-part="end-${end}"><h5>${end ? 'Arrivée' : 'Départ'} du conduit · ${metres(ductLevels(duct)[point] ?? 0)} du sol</h5>
        ${joined ? `<p class="hint" data-duct-joined>Raccordé au conduit ${escape(ductName(joined.duct.id))} : R-01 passe de l’un à l’autre.</p>` : `<div class="duct-ends" role="group" aria-label="Ce bout">${kinds.map(value => `<button type="button" data-duct-end-kind="${value}" aria-pressed="${current === value && !(value === 'cap' && jump)}"><b aria-hidden="true">${END_ICONS[value]}</b>${END_KINDS[value]}</button>`).join('')}<button type="button" data-duct-end-jump="${end}" aria-pressed="${Boolean(jump) || picking?.end === end}" title="Piège : le bout est fermé, et R-01 qui y arrive ressort ailleurs, au point d’un autre conduit que vous cliquez dans la vue"><b aria-hidden="true">⇝</b>Téléporteur</button></div>
        ${current === 'hatch' && host.automate ? `<button type="button" class="duct-automate" data-duct-automate="${end}" title="Ouvre « Orchestrer » sur une réaction qui commande cette trappe">⚡ Commander la trappe</button>` : ''}
        ${current === 'hatch' || current === 'auto' || current === 'key' ? hatchStyleRows(duct, end) : ''}
        ${current === 'key' ? `<label class="duct-row">Objet <select data-duct-key="${end}" title="L’objet que R-01 pose dans le lecteur, à côté de la trappe">${keyChoices(duct.hatchKey?.[end] ?? '')}</select></label>` : ''}
        ${current === 'auto' ? '<small class="duct-fit">Elle s’ouvre quand R-01 arrive à moins d’un mètre, et se referme derrière lui.</small>' : ''}
        ${current === 'cap' ? (jump ? `<div class="duct-row" data-duct-jump="${end}"><span>Téléporte vers le conduit ${escape(ductName(jump.to))}</span><button type="button" data-duct-jump-remove="${end}" title="Retirer cette téléportation">×</button></div>` : picking?.end === end ? '<small class="duct-fit" data-duct-jump-hint>Cliquez dans la vue le point d’un autre conduit où R-01 ressort (Échap : annuler).</small>' : '') : ''}
        ${current === 'cap' ? `<label class="duct-check" title="Un ventilateur sur le dernier côté avant ce bout : il bloque R-01 ; un signal l’arrête (Orchestrer)"><input type="checkbox" data-duct-end-fan="${end}"${duct.fans?.includes(end ? last - 1 : 0) ? ' checked' : ''}> Ventilateur au fond</label>` : ''}
        ${current === 'cap' && !jump && host.addObject ? `<button type="button" class="duct-automate" data-duct-finish-level="${end}" title="Pose ici le point « Fin du niveau », invisible en jeu">⚑ Finir le niveau à ce bout</button><small class="duct-fit">R-01 qui arrive au fond du conduit finit le niveau.</small>` : ''}`}
        <label class="duct-row">Hauteur <select data-duct-point-level>${levelChoices(ductLevels(duct)[point] ?? 0)}</select></label>
        ${!joined && current !== 'cap' && (ductLevels(duct)[point] ?? 0) > 1e-6 ? `<label class="duct-check" title="Sans elle, R-01 n’entre pas par ce bout (une plateforme, une caisse peuvent l’y mener) ; il peut en sortir"><input type="checkbox" data-duct-ramp="${end}"${duct.rampless?.[end] ? '' : ' checked'}> Rampe d’accès dans la pièce</label>` : ''}
        <small class="duct-fit" data-duct-extend-hint>Cliquez au sol pour <b>prolonger</b> le conduit depuis ce bout.</small>
        <div class="duct-actions"><button type="button" data-duct-floor-point title="Remet ce bout au sol (Ctrl+clic sur sa boule)">⤓ Au sol</button><button type="button" data-duct-remove-point${duct.points.length <= 2 ? ' disabled' : ''} title="Retire ce bout : le conduit raccourcit jusqu’au point voisin (Suppr)">− Raccourcir</button></div>
      </section>`;
    }
    if (point !== undefined) {
      return `<section class="duct-part" data-duct-part="point-${point}"><h5>Point ${point + 1} · ${metres(ductLevels(duct)[point] ?? 0)} du sol</h5>
        <label class="duct-row">Hauteur <select data-duct-point-level>${levelChoices(ductLevels(duct)[point] ?? 0)}</select></label>
        <div class="duct-actions"><button type="button" data-duct-floor-point title="Remet le point au sol (Ctrl+clic sur sa boule)">⤓ Au sol</button><button type="button" data-duct-remove-point title="Retire le point (Suppr) : un point en ligne droite ; un coin se déplace">− Point</button>${creased(duct, point) ? '<button type="button" data-duct-soften title="Deux plis moitié moins marqués à la place de celui-ci : une pente moyenne entre les deux (encore une fois : plus doux)">◠ Adoucir</button>' : ''}</div>
      </section>`;
    }
    if (place) {
      const side = place.side;
      const fan = duct.fans?.includes(side) ?? false;
      const slick = duct.slick?.includes(side) ?? false;
      const levels = ductLevels(duct);
      const rise = (levels[side + 1] ?? 0) - (levels[side] ?? 0);
      const run = slopeRun(duct, side);
      const now = run > 0 ? Math.round(Math.atan(rise / run) * 180 / Math.PI) : 0;
      const steep = run > 0 && downOnly(Math.abs(rise) / run);
      const choices = [...new Set([...SLOPES, now])].sort((a, b) => b - a);
      return `<section class="duct-part" data-duct-part="side-${side}"><h5>Ici, côté ${side + 1}</h5>
        <label class="duct-row" title="La suite du conduit monte ou descend avec ce côté, en rampe lisse ; au-delà de 31°, R-01 peut seulement la descendre">Pente <select data-duct-slope="${side}">${choices.map(value => `<option value="${value}"${value === now ? ' selected' : ''}>${value === 0 ? 'à plat' : `${value > 0 ? 'monte' : 'descend'} de ${Math.abs(value)}°${Math.tan(Math.abs(value) * Math.PI / 180) > DUCT_STEEPEST + 0.01 ? ' · descente seulement' : slick ? ' (glissante)' : ''}`}</option>`).join('')}</select></label>
        ${steep ? '<small class="duct-fit" data-duct-down-only>⤓ Descente seulement : R-01 y glisse et ne peut pas remonter.</small>' : ''}
        ${duct.belt && !steep ? sideBeltRow(duct, side) : ''}
        ${Math.abs(rise) > 1e-6 && !steep ? `<label class="duct-check" title="Une rampe lisse et huilée, jamais de marches : au-delà de 20° environ, R-01 commence à monter puis glisse en arrière (cul-de-sac)"><input type="checkbox" data-duct-slick="${side}"${slick ? ' checked' : ''}> Pente glissante</label>` : ''}
        <button type="button" class="duct-automate" data-duct-here="branch" title="Un nouveau conduit raccordé à celui-ci, ici ou au plus près : cliquez ensuite où il va. On peut aussi tirer le côté du conduit dans la vue">⎇ Conduit d’ici</button>
        <div class="duct-ends" role="group" aria-label="Conduit vertical ici">
          <button type="button" data-duct-here="up" title="Une gaine droite sort du toit ; cliquez ensuite où le conduit continue en haut. On peut aussi tirer la boule orange vers le haut dans la vue, jusqu’à l’étage au-dessus"><b aria-hidden="true">↑</b>Vers le haut</button>
          <button type="button" data-duct-here="down" title="Une gaine droite sort du fond : R-01 y tombe. Jusqu’au conduit dessous, même à un autre étage, ou cliquez où le conduit continue en bas. On peut aussi tirer la boule orange vers le bas dans la vue"><b aria-hidden="true">↓</b>Vers le bas</button>
        </div>
        <div class="duct-ends" role="group" aria-label="Ajouter ici">
          <button type="button" data-duct-here="gate" title="Une trappe en travers du conduit, ici : à niveau d’accès, automatique ou commandée"><b aria-hidden="true">🔒</b>Trappe</button>
          <button type="button" data-duct-here="fall" title="Un trou au fond : R-01 tombe dans la pièce s’il y a 50 cm dessous, sinon dans le noir"><b aria-hidden="true">⇣</b>Trou (chute)</button>
          <button type="button" data-duct-here="trap" title="Une grille au fond qui cède quand R-01 roule dessus : il tombe dans la pièce dessous, sinon dans le noir"><b aria-hidden="true">▤</b>Grille piège</button>
          <button type="button" data-duct-here="grate" title="Une ouverture dans le toit, une grille d’abord (on voit à travers)"><b aria-hidden="true">▦</b>Grille</button>
          <button type="button" data-duct-here="fan" aria-pressed="${fan}" title="Un ventilateur au milieu du côté bloque le conduit ; un signal l’arrête (Orchestrer)"><b aria-hidden="true">✣</b>Ventilateur</button>
          <button type="button" data-duct-here="point" title="Un point de plus ici, à glisser ensuite"><b aria-hidden="true">＋</b>Point</button>
          ${host.addObject ? `<button type="button" data-duct-here="end" title="Invisible en jeu : R-01 qui passe ici finit le niveau"><b aria-hidden="true">⚑</b>Fin du niveau</button>
          <button type="button" data-duct-here="stop" title="Invisible en jeu : R-01 ne va pas plus loin, mais on voit le conduit continuer"><b aria-hidden="true">⊘</b>Arrêt invisible</button>` : ''}
        </div>
      </section>`;
    }
    return '<p class="hint" data-duct-part="none">Cliquez-le dans la vue pour régler un <b>bout</b>, un <b>point</b> ou un <b>endroit</b>.</p>';
  }

  /** What the chosen duct carries (holes, grates, fans, teleports), each with its × (lot CONDUITS-3). */
  function extrasCard(whole: FloorPlan, duct: PlanDuct) {
    const others = storeyPlan(whole, duct.storey ?? 0).ducts.filter(item => item.id !== duct.id);
    const rows = (duct.openings ?? []).map((opening, index) => (opening.shaft !== undefined
      ? `<div class="duct-row" data-duct-shaft="${index}"><span>Gaine vers le ${opening.face === 'top' ? 'haut' : 'bas'}, côté ${opening.side + 1}${opening.to ? ` → conduit ${escape(ductName(opening.to))}` : ` (${metres(opening.shaft)})`}</span><button type="button" data-duct-fall-remove="${index}" title="Retirer cette gaine">×</button></div>`
      : opening.face === 'bottom'
      ? `<div class="duct-row" data-duct-fall="${index}"><span>${opening.grate ? 'Grille piège' : 'Trou'}, côté ${opening.side + 1}</span><label class="duct-check" title="Une grille au fond qui cède quand R-01 roule dessus (sinon un trou ouvert)"><input type="checkbox" data-duct-trap="${index}"${opening.grate ? ' checked' : ''}> Piège</label>${opening.grate ? `<select data-duct-trap-way="${index}" title="La grille cède sous R-01 qui va dans ce sens (en marche avant comme en marche arrière) ; dans l’autre sens elle tient et il passe">${([[0, 'dans les deux sens'], [1, 'vers l’arrivée seulement'], [-1, 'vers le départ seulement']] as const).map(([value, label]) => `<option value="${value}"${(opening.oneWay ?? 0) === value ? ' selected' : ''}>${label}</option>`).join('')}</select>` : ''}<select data-duct-fall-to="${index}" title="Sans pièce dessous : le noir. Déconnexion (retour au départ) ou un conduit où R-01 ressort"><option value="">noir : déconnexion</option>${others.map(item => `<option value="${escape(item.id)}"${opening.to === item.id ? ' selected' : ''}>vers Conduit ${escape(ductName(item.id))}</option>`).join('')}</select><button type="button" data-duct-fall-remove="${index}" title="Retirer ce trou">×</button></div>`
      : `<div class="duct-row" data-duct-top="${index}"><span>Ouverture en haut, côté ${opening.side + 1}</span><label class="duct-check" title="Une grille : on voit à travers, R-01 ne passe pas"><input type="checkbox" data-duct-grate="${index}"${opening.grate ? ' checked' : ''}> Grille</label><button type="button" data-duct-fall-remove="${index}" title="Retirer cette ouverture">×</button></div>`));
    rows.push(...(duct.fans ?? []).map(side => `<div class="duct-row" data-duct-fan-row="${side}"><span>Ventilateur, côté ${side + 1}</span><button type="button" data-duct-fan-remove="${side}" title="Retirer ce ventilateur">×</button></div>`));
    rows.push(...whole.portals.filter(item => item.from === duct.id && item.fromEnd !== undefined).map(item => `<div class="duct-row" data-duct-jump="${item.fromEnd}"><span>${item.fromEnd ? 'Arrivée' : 'Départ'} → conduit ${escape(ductName(item.to))}</span><button type="button" data-duct-jump-remove="${item.fromEnd}" title="Retirer cette téléportation">×</button></div>`));
    rows.unshift(...gates.rows(duct));
    return rows.length ? `<section class="duct-extras" data-duct-extras><h5>Sur ce conduit (${rows.length})</h5>${rows.join('')}</section>` : '';
  }

  /**
   * The belt's speed on one side (lot CONDUITS-9, greg 2026-12-20 « succession d'accélérations ») :
   * the duct's, none, or its own, side after side.
   */
  function sideBeltRow(duct: PlanDuct, side: number) {
    const all = Math.abs(duct.belt ?? 0);
    const now = duct.beltSides?.[side] ?? all;
    const options: [number, string][] = [[all, `comme le conduit (${String(all).replace('.', ',')} m/s)`], [0, 'aucun sur ce côté'],
      ...[...new Set([...Object.values(DUCT_BELT_SPEEDS), BELT_BOOST])].filter(value => value !== all).map(value => [value, `${String(value).replace('.', ',')} m/s${value === BELT_BOOST ? ' (accélération)' : ''}`] as [number, string])];
    if (!options.some(([value]) => value === now)) options.push([now, `${String(now).replace('.', ',')} m/s`]);
    return `<label class="duct-row" title="Chaque côté peut aller plus vite ou plus lentement que le reste du tapis, ou ne pas en avoir : R-01 accélère ou ralentit en passant de l’un à l’autre">Tapis ici <select data-duct-side-belt="${side}">${options.map(([value, label]) => `<option value="${value}"${value === now ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select></label>`;
  }
  /**
   * Its belt (lot TAPIS-37, note 37 de greg): none, or a speed one way or the other. It goes up and
   * down with the duct and round its corners, banked.
   */
  function beltRow(duct: PlanDuct) {
    const now = duct.belt ?? 0;
    const names = { slow: 'lent', normal: 'normal', fast: 'rapide' } as const;
    const options = [['0', 'aucun'], ...([1, -1] as const).flatMap(way => (Object.keys(DUCT_BELT_SPEEDS) as (keyof typeof DUCT_BELT_SPEEDS)[])
      .map(key => [String(way * DUCT_BELT_SPEEDS[key]), `${way > 0 ? 'vers l’arrivée' : 'vers le départ'}, ${names[key]}`]))];
    if (now && !options.some(([value]) => Number(value) === now)) options.push([String(now), `${now > 0 ? 'vers l’arrivée' : 'vers le départ'}, ${Math.abs(now)} m/s`]);
    return `<label class="duct-row" title="Un tapis roulant au fond du conduit : il monte, descend et tourne avec lui, et porte R-01. Un seul ordre dans « Orchestrer » (« … · tout le tapis ») le met en marche, l’arrête ou l’inverse en entier">Tapis roulant <select data-duct-belt>${options.map(([value, label]) => `<option value="${value}"${Number(value) === now ? ' selected' : ''}>${escape(label!)}</option>`).join('')}</select></label>${now ? `<label class="duct-row" title="L’aspect de la bande (lot TAPIS-2)">Aspect du tapis <select data-duct-belt-look>${BELT_LOOKS.map(([value, label, help]) => `<option value="${value}" title="${escape(help)}"${value === (duct.beltLook ?? 'chevron') ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select></label>${beltTurnRow(duct)}` : ''}`;
  }
  /** How its belt turns at its corners (docs/223): square, curved, or leaning where the duct is high enough. */
  function beltTurnRow(duct: PlanDuct) {
    const along = duct.points.slice(1).map((point, index) => Math.abs(point[0] - duct.points[index]![0]) > 1e-6);
    if (!along.some((x, index) => index > 0 && x !== along[index - 1])) return '';
    const high = ductHeight(duct) >= DUCT_LEAN_HEIGHT - 1e-6;
    const bank = duct.beltCurve?.bank;
    const now = !duct.beltCurve ? 'square' : bank === undefined ? 'curve' : String(bank);
    const leans: [string, string][] = [['10', 'courbes, peu relevés (10°)'], ['18', 'courbes, relevés (18°)'], ['26', 'courbes, très relevés (26°)']];
    if (bank !== undefined && !leans.some(([value]) => value === now)) leans.push([now, `courbes, relevés (${now}°)`]);
    const options = [['square', 'à angle droit, bord relevé'], ['curve', 'courbes, à plat'], ...leans];
    const lowest = Math.round(DUCT_LEAN_HEIGHT * 100);
    return `<label class="duct-row" title="La bande tourne en arrondi dans les coins. Relevée, elle retient R-01 à grande vitesse : il faut un conduit d’au moins ${lowest} cm de haut. Un coin où le conduit monte reste à angle droit.">Virages du tapis <select data-duct-belt-turns>${options.map(([value, label]) => `<option value="${value}"${value === now ? ' selected' : ''}${!high && Number(value) && value !== now ? ' disabled' : ''}>${escape(label!)}</option>`).join('')}</select></label>${high ? '' : `<p class="hint" data-duct-belt-low>${bank === undefined ? 'Virages relevés' : 'Ce conduit est trop bas, ses virages restent à plat : relevés'} à partir de ${lowest} cm de haut.</p>`}`;
  }

  /** Hands the chosen duct to the inspector, once per choice: an object chosen since then keeps it. */
  function inspect() {
    const key = open && !drawing ? chosen()?.id ?? '' : '';
    if (key === inspected) return;
    inspected = key;
    host.inspect?.(key ? inspector : undefined);
  }

  function render() {
    element.hidden = !open;
    inspect();
    if (!open) return;
    // Read from the panel itself: its « toggle » event comes later than the click, and a setting
    // changed in between would fold the card again.
    for (const fold of inspector.querySelectorAll<HTMLDetailsElement>('[data-duct-fold]')) {
      if (fold.open) unfolded.add(fold.dataset.ductFold!);
      else unfolded.delete(fold.dataset.ductFold!);
    }
    const whole = plan();
    const list = ducts();
    const duct = chosen();
    const ends = duct ? ([0, 1] as const).map(end => `<button type="button" class="duct-end-pick" data-duct-pick-end="${end}" aria-pressed="${point === (end ? duct.points.length - 1 : 0)}" title="Régler ce bout">${end ? 'Arrivée' : 'Départ'} : ${endKind(duct, end) === 'cap' && whole?.portals.some(item => item.from === duct.id && item.fromEnd === end) ? 'téléporteur' : END_KINDS[endKind(duct, end)].toLowerCase()}</button>`).join('') : '';
    const head = duct && whole && !drawing ? `<section class="duct-chosen" data-duct-chosen="${duct.id}">
        <header class="duct-chosen-head"><h4>Conduit ${escape(ductName(duct.id))}</h4><button type="button" class="duct-remove" data-duct-remove title="Supprime ce conduit (Suppr ; Ctrl+Z pour revenir)">🗑</button></header>
        <p class="hint">${storeyCount(whole) > 1 ? `${escape(storeyLabel(whole, duct.storey ?? 0))} · ` : ''}${duct.points.length} points</p>
        <div class="duct-end-picks">${ends}</div>
        ${partCard(whole, duct)}
        <div class="duct-row duct-lift" title="Tout le conduit monte ou descend (Page↑ Page↓ sans point choisi, ou la flèche verte au-dessus de sa poignée)"><span>Tout le conduit à ${metres(Math.min(...ductLevels(duct)))} du sol</span><span class="duct-raise"><button type="button" data-duct-raise="-1" aria-label="Descendre le conduit">▼</button><button type="button" data-duct-raise="1" aria-label="Monter le conduit">▲</button></span></div>
        <label class="duct-check" title="Coché : entre deux points de hauteurs différentes, tout le côté penche (sol, murs et toit). Décoché : une rampe ou des marches au milieu du côté"><input type="checkbox" data-duct-incline${duct.incline ? ' checked' : ''}> Montées en pente continue</label>
        ${beltRow(duct)}
        ${extrasCard(whole, duct)}
        ${styleCard(duct)}
      </section>` : '';
    const drawingCard = drawing ? `<section class="duct-new" data-duct-drawing>
        <small class="duct-fit" data-duct-draw-level>${drawing.extend ? `Prolonge le conduit ${escape(ductName(drawing.extend.id))}. ` : ''}Point suivant à ${metres(drawing.level)} du sol</small>
        <div class="duct-row duct-draw-height"><span>Hauteur du point suivant</span><button type="button" data-duct-draw-raise="-1" title="5 cm plus bas (Page↓)">▼</button><select data-duct-draw-height>${heightOptions(drawing.storey, drawing.level, START_LEVELS, metres)}</select><button type="button" data-duct-draw-raise="1" title="5 cm plus haut (Page↑)">▲</button></div>
        <small class="duct-fit" data-duct-draw-tip><b>Maj</b> tenu : le point suivant reste sur place et <b>monte ou descend avec la souris</b> ; cliquez pour le poser.</small>
        ${whole && levelOptions(whole, drawing.storey).some(item => item.name) ? '<small class="duct-fit" data-duct-draw-floors>Pour rejoindre un autre étage : cliquez son sol, ou choisissez-le dans cette liste s’il est caché.</small>' : ''}
        <small class="duct-fit" data-duct-draw-slope hidden></small>
        <div class="duct-drawing"><button type="button" data-duct-finish${drawing.points.length < 2 && !drawing.wall ? ' disabled' : ''}>${drawing.wall && drawing.points.length < 2 ? '▭ Simple ouverture' : '✓ Terminer'}</button><button type="button" data-duct-undo-point title="Enlever le dernier point (Retour arrière)"${drawing.points.length <= (drawing.extend ? 1 : 0) ? ' disabled' : ''}>↶ Point</button><button type="button" data-duct-cancel>× Annuler</button></div>
      </section>` : '';
    element.innerHTML = `
      ${whole ? '' : '<p class="hint" data-duct-no-plan>Ce niveau n’a pas encore de plan d’étage : ouvrez « Plan » pour dessiner ses pièces, puis ses conduits ici.</p>'}
      ${head ? '<p class="duct-howto" data-duct-chosen-hint>Le conduit choisi se règle dans <b>l’inspecteur</b>. <b>Cliquez-le</b> puis cliquez plus loin : une branche en part. Échap : le lâcher et en tracer un autre.</p>' : '<p class="duct-howto" data-duct-howto title="Clics : un point chacun, double-clic pour finir. Dans le vide, le bout est fermé ; finir sur un autre conduit le raccorde."><b>Glissez</b> au sol pour un conduit droit, ou <b>cliquez</b> point par point. <b>Un mur</b> pointé montre où le conduit s’y ouvre. <b>Un conduit</b> pointé s’allume : tirez-le de côté pour une branche, ou cliquez-le puis cliquez où elle va.</p>'}
      ${drawingCard}
      <p class="route-message" role="status" data-duct-message data-kind="${messageKind}"${message ? '' : ' hidden'}>${escape(message ?? '')}</p>
      ${whole ? `<div class="duct-mouth" title="Ce que devient un bout de conduit posé sur un mur"><span>Dans un mur</span><div class="duct-ends duct-three" role="group" aria-label="Bout de conduit posé sur un mur">${(['open', 'hatch', 'auto'] as const).map(value => `<button type="button" data-duct-mouth="${value}" aria-pressed="${mouth === value}" title="${{ open: 'Une ouverture encadrée, sans trappe', hatch: 'Une trappe qu’un signal ouvre (Orchestrer)', auto: 'Une trappe qui s’ouvre quand R-01 approche' }[value]}"><b aria-hidden="true">${END_ICONS[value]}</b>${{ open: 'Ouverture', hatch: 'Trappe', auto: 'Automatique' }[value]}</button>`).join('')}</div></div>` : ''}
      ${whole && !head ? styleCard(undefined) : ''}
      ${whole && (!duct || drawing) ? `<label class="duct-row" title="Hauteur du premier point au-dessus du sol (Page↑ Page↓ pendant le tracé : le point suivant)">Départ à <select data-duct-start${drawing?.points.length ? ' disabled' : ''}>${START_LEVELS.map(value => `<option value="${value}"${Math.abs(value - startLevel) < 1e-6 ? ' selected' : ''}>${value ? `${Math.round(value * 100)} cm du sol` : 'au sol'}</option>`).join('')}</select></label>` : ''}
      ${whole && storeyCount(whole) > 1 && !duct ? `<label class="duct-row">Étage <select data-duct-storey${drawing?.points.length ? ' disabled' : ''}><option value=""${drawStorey === undefined ? ' selected' : ''}>Celui du premier clic</option>${Array.from({ length: storeyCount(whole) }, (_, index) => `<option value="${index}"${drawStorey === index ? ' selected' : ''}>${escape(storeyLabel(whole, index))}</option>`).join('')}</select></label>` : ''}
      <section class="route-list"><h4>Conduits du niveau (${list.length})</h4><ul data-duct-list>${list.length ? list.map(item => `
        <li${item.id === selected ? ' aria-current="true"' : ''}><button type="button" class="route-item" data-duct-item="${item.id}" title="Choisir ce conduit : ses points apparaissent dans la vue"><span class="route-item-name">Conduit ${escape(ductName(item.id))}${whole && storeyCount(whole) > 1 ? `<small>${escape(storeyLabel(whole, item.storey ?? 0))}</small>` : ''}</span></button><button type="button" class="route-item-remove" data-duct-item-remove="${item.id}" title="Supprimer ce conduit (Ctrl+Z pour revenir)">×</button></li>`).join('')
        : '<li class="route-empty">Aucun conduit : glissez au sol dans la vue.</li>'}</ul></section>
      <details class="route-help"><summary>? Gestes</summary><ul class="duct-gestures">
        <li>Glisser au sol (ou dans le vide) : un conduit droit, posé au lâcher.</li>
        <li>Clics au sol : un point chacun ; double-clic, Entrée ou le dernier point recliqué : terminer ; Échap : annuler.</li>
        <li>En traçant : Page↑ Page↓ pour la hauteur du point suivant, Retour arrière pour retirer le dernier.</li>
        <li>Finir sur un autre conduit : il s’y raccorde ; dans le vide, le bout est fermé.</li>
        <li>Clic sur un mur : le conduit part de là, devant ou derrière le mur ; double-clic : une simple ouverture. Finir sur un mur : il s’y ouvre.</li>
        <li>Tirer un conduit de côté, même vu de dessus : une branche ; lâchée sur un autre conduit, elle s’y raccorde.</li>
        <li>Clic sur un bout (boule jaune), puis clics au sol : le conduit se prolonge.</li>
        <li>Clic sur le conduit : trappe à niveau d’accès, trou, grille, ventilateur ou point à cet endroit. Une trappe posée se glisse le long du conduit.</li>
        <li>Glisser une boule : le point glisse à sa hauteur, ses voisins suivent (côtés droits) ; X ou Z : tenu sur cet axe ; Y ou Maj : il monte ou descend, jusqu’en haut du bâtiment.</li>
        <li>D’un sol, cliquer le sol d’une pièce d’étage ou posée en hauteur : le conduit y monte (ou y descend) et passe le mur à plat.</li>
        <li>Glisser la boule verte : tout le conduit ; un petit « + » bleu : un point de plus.</li>
        <li>Ctrl+clic sur une boule : le point revient au sol. Page↑ Page↓ : monter ou descendre le point choisi (Alt : 1 cm) ; flèches : le décaler.</li>
        <li>Suppr : retire le point choisi, sinon le conduit. Échap : lâche le conduit.</li>
      </ul></details>`;
    inspector.innerHTML = head;
    if (!host.inspect) element.append(inspector);
    const q = <T extends Element>(selector: string) => element.querySelector<T>(selector) ?? inspector.querySelector<T>(selector);
    const all = <T extends Element>(selector: string) => [...new Set([...element.querySelectorAll<T>(selector), ...inspector.querySelectorAll<T>(selector)])];
    // Style (lot CONDUITS-3): one card, on the chosen duct or the next one.
    for (const button of all<HTMLButtonElement>('[data-duct-gauge]')) button.onclick = () => setStyle({ height: DUCT_GAUGES[button.dataset.ductGauge as DuctGauge].height });
    const heightSelect = q<HTMLSelectElement>('[data-duct-height]');
    if (heightSelect) heightSelect.onchange = () => setStyle({ height: Number(heightSelect.value) });
    const widthSelect = q<HTMLSelectElement>('[data-duct-width]');
    if (widthSelect) widthSelect.onchange = () => setStyle({ width: Number(widthSelect.value) });
    for (const button of all<HTMLButtonElement>('[data-duct-look]')) button.onclick = () => setStyle({ look: button.dataset.ductLook as DuctLook });
    const fillSelect = q<HTMLSelectElement>('[data-duct-fill]');
    if (fillSelect) fillSelect.onchange = () => setStyle({ fill: fillSelect.value as DuctFill | 'none' });
    const ledsBox = q<HTMLInputElement>('[data-duct-leds]');
    if (ledsBox) ledsBox.onchange = () => setStyle({ leds: ledsBox.checked });
    const lightBox = q<HTMLInputElement>('[data-duct-light]');
    if (lightBox) lightBox.onchange = () => setStyle({ light: lightBox.checked });
    const keepButton = q<HTMLButtonElement>('[data-duct-style-keep]');
    if (keepButton && duct) keepButton.onclick = () => {
      ({ height, width, look, light, fill, leds } = styleOf(duct));
      say(`Les prochains conduits prendront le style du conduit ${ductName(duct.id)}.`, 'info');
      render();
    };
    const allButton = q<HTMLButtonElement>('[data-duct-style-all]');
    if (allButton) allButton.onclick = () => styleAll();
    const storeySelect = q<HTMLSelectElement>('[data-duct-storey]');
    if (storeySelect) storeySelect.onchange = () => {
      drawStorey = storeySelect.value === '' ? undefined : Number(storeySelect.value);
      const whole = plan();
      if (whole && drawStorey !== undefined) host.showFloors?.(storeyElevation(whole, drawStorey));
      if (drawing && !drawing.points.length) {
        drawing.storey = drawStorey ?? 0;
        if (drawStorey === undefined) delete drawing.fixed;
        else drawing.fixed = true;
      }
      refresh();
    };
    const finishButton = q<HTMLButtonElement>('[data-duct-finish]');
    if (finishButton) finishButton.onclick = () => finish();
    const undoPoint = q<HTMLButtonElement>('[data-duct-undo-point]');
    if (undoPoint) undoPoint.onclick = dropLast;
    const cancelButton = q<HTMLButtonElement>('[data-duct-cancel]');
    if (cancelButton) cancelButton.onclick = () => cancel();
    // The chosen duct, its ends, points and places.
    for (const button of all<HTMLButtonElement>('[data-duct-pick-end]')) button.onclick = () => {
      if (!duct) return;
      point = button.dataset.ductPickEnd === '1' ? duct.points.length - 1 : 0;
      place = undefined;
      refresh();
    };
    for (const button of all<HTMLButtonElement>('[data-duct-mouth]')) button.onclick = () => {
      mouth = button.dataset.ductMouth as typeof mouth;
      render();
    };
    for (const button of all<HTMLButtonElement>('[data-duct-end-kind]')) button.onclick = () => {
      if (point === undefined || !duct) return;
      const end = point === 0 ? 0 : 1;
      picking = undefined;
      if (button.dataset.ductEndKind === 'cap' && plan()?.portals.some(item => item.from === duct.id && item.fromEnd === end)) removeJump(end);
      else setEnd(end, button.dataset.ductEndKind as EndKind);
    };
    for (const button of all<HTMLButtonElement>('[data-duct-finish-level]')) button.onclick = () => {
      const room = host.room();
      const whole = plan();
      const now = chosen();
      if (room && whole && now) host.addObject?.(levelEndAtEnd(room, whole, now, Number(button.dataset.ductFinishLevel) as 0 | 1));
    };
    const floorButton = q<HTMLButtonElement>('[data-duct-floor-point]');
    if (floorButton) floorButton.onclick = () => { if (point !== undefined) toFloor(point); };
    const softenButton = q<HTMLButtonElement>('[data-duct-soften]');
    if (softenButton) softenButton.onclick = () => soften();
    const removeButton = q<HTMLButtonElement>('[data-duct-remove-point]');
    if (removeButton) removeButton.onclick = () => removePoint();
    const removeDuctButton = q<HTMLButtonElement>('[data-duct-remove]');
    if (removeDuctButton) removeDuctButton.onclick = () => removeChosen();
    for (const button of all<HTMLButtonElement>('[data-duct-item]')) button.onclick = () => select(button.dataset.ductItem);
    for (const button of all<HTMLButtonElement>('[data-duct-item-remove]')) button.onclick = () => {
      selected = button.dataset.ductItemRemove;
      removeChosen();
    };
    const levelSelect = q<HTMLSelectElement>('[data-duct-point-level]');
    if (levelSelect && point !== undefined) {
      const index = point;
      levelSelect.onchange = () => setLevel(index, Number(levelSelect.value));
    }
    for (const select of all<HTMLSelectElement>('[data-duct-slope]')) select.onchange = () => setSlope(Number(select.dataset.ductSlope), Number(select.value));
    // Lot CONDUITS-12 (greg 2026-12-20): the next point's height while drawing, in the card too.
    const drawHeight = q<HTMLSelectElement>('[data-duct-draw-height]');
    if (drawHeight && drawing) drawHeight.onchange = () => {
      setDrawLevel(Number(drawHeight.value));
      const whole = plan();
      if (whole && drawing) host.showFloors?.(storeyElevation(whole, drawing.storey) + drawing.level);
      refresh();
    };
    for (const button of all<HTMLButtonElement>('[data-duct-draw-raise]')) button.onclick = () => {
      if (!drawing) return;
      setDrawLevel(Math.round((drawing.level + Number(button.dataset.ductDrawRaise) * 0.05) * 100) / 100);
      refresh();
    };
    const startSelect = q<HTMLSelectElement>('[data-duct-start]');
    if (startSelect) startSelect.onchange = () => {
      startLevel = Number(startSelect.value);
      if (drawing && !drawing.points.length) drawing.level = startLevel;
      say(startLevel ? `Le prochain conduit part à ${metres(startLevel)} du sol.` : 'Le prochain conduit part du sol.', 'info');
      refresh();
    };
    for (const button of all<HTMLButtonElement>('[data-duct-raise]')) button.onclick = () => shiftLevels(Number(button.dataset.ductRaise) * 0.05);
    const beltSelect = q<HTMLSelectElement>('[data-duct-belt]');
    if (beltSelect) beltSelect.onchange = () => patchDuct(item => {
      const belt = Number(beltSelect.value) || undefined;
      // A first belt turns in curves (docs/223); the ones already laid keep their corners.
      return { ...item, belt, ...(belt && !item.belt ? { beltCurve: item.beltCurve ?? {} } : belt ? {} : { beltCurve: undefined }) };
    });
    const inclineBox = q<HTMLInputElement>('[data-duct-incline]');
    if (inclineBox) inclineBox.onchange = () => patchDuct(item => ({ ...item, incline: inclineBox.checked ? true : undefined }));
    for (const box of all<HTMLInputElement>('[data-duct-ramp]')) box.onchange = () => {
      const end = Number(box.dataset.ductRamp) as 0 | 1;
      patchDuct(item => {
        const rampless: [boolean, boolean] = [Boolean(item.rampless?.[0]), Boolean(item.rampless?.[1])];
        rampless[end] = !box.checked;
        return { ...item, rampless: rampless.some(Boolean) ? rampless : undefined };
      });
    };
    for (const button of all<HTMLButtonElement>('[data-duct-here]')) button.onclick = () => here(button.dataset.ductHere as DuctHere);
    for (const box of all<HTMLInputElement>('[data-duct-grate]')) box.onchange = () => setGrate(Number(box.dataset.ductGrate), box.checked);
    for (const box of all<HTMLInputElement>('[data-duct-end-fan]')) box.onchange = () => {
      if (!duct) return;
      setFan(box.dataset.ductEndFan === '1' ? duct.points.length - 2 : 0, box.checked);
    };
    const beltTurns = q<HTMLSelectElement>('[data-duct-belt-turns]');
    if (beltTurns) beltTurns.onchange = () => patchDuct(item => ({ ...item, beltCurve: beltTurns.value === 'square' ? undefined : beltTurns.value === 'curve' ? {} : { bank: Number(beltTurns.value) } }));
    const beltLook = q<HTMLSelectElement>('[data-duct-belt-look]');
    if (beltLook) beltLook.onchange = () => patchDuct(item => ({ ...item, beltLook: beltLook.value === 'chevron' ? undefined : beltLook.value as BeltLook }));
    for (const select of all<HTMLSelectElement>('[data-duct-side-belt]')) select.onchange = () => {
      const side = Number(select.dataset.ductSideBelt);
      patchDuct(item => {
        const all = Math.abs(item.belt ?? 0);
        const speeds = item.points.slice(1).map((_, index) => (index === side ? Number(select.value) : item.beltSides?.[index] ?? all));
        while (speeds.length && Math.abs(speeds.at(-1)! - all) < 1e-6) speeds.pop();
        return { ...item, beltSides: speeds.length ? speeds : undefined };
      });
    };
    for (const box of all<HTMLInputElement>('[data-duct-slick]')) box.onchange = () => {
      const side = Number(box.dataset.ductSlick);
      patchDuct(item => {
        const slick = [...new Set([...(item.slick ?? []).filter(value => value !== side), ...(box.checked ? [side] : [])])].sort((a, b) => a - b);
        return { ...item, slick: slick.length ? slick : undefined };
      });
    };
    for (const button of all<HTMLButtonElement>('[data-duct-fan-remove]')) button.onclick = () => setFan(Number(button.dataset.ductFanRemove), false);
    for (const button of all<HTMLButtonElement>('[data-duct-end-jump]')) button.onclick = () => {
      const end = Number(button.dataset.ductEndJump) as 0 | 1;
      const now = chosen();
      if (!now) return;
      if (endKind(now, end) !== 'cap') setEnd(end, 'cap');
      if (plan()?.portals.some(item => item.from === now.id && item.fromEnd === end)) return;
      picking = { what: 'teleport', end };
      say('Cliquez dans la vue le point d’un autre conduit où R-01 ressort (Échap : annuler).', 'info');
      render();
    };
    for (const box of all<HTMLInputElement>('[data-duct-trap]')) box.onchange = () => setTrap(Number(box.dataset.ductTrap), box.checked);
    for (const select of all<HTMLSelectElement>('[data-duct-trap-way]')) select.onchange = () => setTrapWay(Number(select.dataset.ductTrapWay), Number(select.value));
    for (const select of all<HTMLSelectElement>('[data-duct-fall-to]')) select.onchange = () => setFallTo(Number(select.dataset.ductFallTo), select.value);
    for (const button of all<HTMLButtonElement>('[data-duct-fall-remove]')) button.onclick = () => removeFall(Number(button.dataset.ductFallRemove));
    for (const button of all<HTMLButtonElement>('[data-duct-jump-remove]')) button.onclick = () => removeJump(Number(button.dataset.ductJumpRemove) as 0 | 1);
    for (const key of ['look', 'slide', 'tint'] as const) {
      for (const button of all<HTMLButtonElement>(`[data-duct-hatch-${key}]`)) button.onclick = () => {
        const value = button.getAttribute(`data-duct-hatch-${key}`) ?? '';
        if (button.dataset.ductHatchEnd === 'gate') gates.setLook(key, value);
        else setHatchStyle(Number(button.dataset.ductHatchEnd) as 0 | 1, key, value);
      };
    }
    gates.wire(all);
    for (const select of all<HTMLSelectElement>('[data-duct-key]')) select.onchange = () => setEnd(Number(select.dataset.ductKey) as 0 | 1, 'key', select.value);
    for (const button of all<HTMLButtonElement>('[data-duct-automate]')) button.onclick = () => {
      const current = chosen();
      const room = host.room();
      if (!current || !room) return;
      const base = `plan-duct-${current.id}-hatch-${Number(button.dataset.ductAutomate) + 1}`;
      const entity = room.entities.find(item => item.id === base || item.id === `${base}-e${current.storey ?? 0}`);
      if (entity) host.automate?.(entity.id, 'do');
    };
  }

  /** The length a side slopes over (lot CONDUITS-5): all of it but a duct's width at each point. */
  function slopeRun(duct: PlanDuct, side: number) {
    const a = duct.points[side]!;
    const b = duct.points[side + 1]!;
    return Math.max(0, Math.hypot(b[0] - a[0], b[1] - a[1]) - 2 * ductSpan(duct).OUTER);
  }
  /** One change of the chosen duct's fields (lot CONDUITS-5), checked with the plan; `undefined` fields dropped. */
  function patchDuct(make: (duct: PlanDuct) => Record<string, unknown>) {
    const duct = chosen();
    if (!duct) return;
    edit(all => {
      const ducts = all.ducts.map(item => {
        if (item.id !== duct.id) return item;
        const next = make(item);
        for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
        return next as PlanDuct;
      });
      return { plan: { ...all, ducts } };
    });
    refresh();
  }
  /** Whether heights go under the ground or over the building. */
  const outOf = (duct: PlanDuct, levels: readonly number[]) => levels.some(value => Math.abs(clampIn(duct.storey ?? 0, value) - value) > 1e-6);
  /** Every point of the chosen duct higher or lower by `delta` (lot CONDUITS-5): no climb added. */
  function shiftLevels(delta: number) {
    const duct = chosen();
    if (!duct) return;
    const levels = ductLevels(duct).map(value => Math.round((value + delta) * 1000) / 1000);
    if (outOf(duct, levels)) {
      say('Le conduit reste entre le sol et le haut du bâtiment.');
      render();
      return;
    }
    if (edit(all => layAt(all, duct, levels))) say(`Conduit à ${metres(Math.min(...levels))} du sol.`, 'info');
    refresh();
  }
  /**
   * A side of the chosen duct sloping by `degrees` (lot CONDUITS-5): the points after it go up or
   * down with it, the rest of the duct keeps its shape; its climbs become continuous slopes.
   */
  function setSlope(side: number, degrees: number) {
    const duct = chosen();
    if (!duct) return;
    const levels = ductLevels(duct);
    const wanted = Math.round(Math.tan(degrees * Math.PI / 180) * slopeRun(duct, side) * 100) / 100;
    const delta = wanted - ((levels[side + 1] ?? 0) - (levels[side] ?? 0));
    const next = levels.map((value, index) => Math.round((index > side ? value + delta : value) * 1000) / 1000);
    if (outOf(duct, next)) {
      say('Pente impossible : le conduit passerait sous le sol ou au-dessus du bâtiment. Montez d’abord le conduit (▲), ou une pente plus douce.');
      render();
      return;
    }
    if (edit(all => {
      const inclined = duct.incline ? all : { ...all, ducts: all.ducts.map(item => (item.id === duct.id ? { ...item, incline: true as const } : item)) };
      return layAt(inclined, duct, next);
    })) say(degrees ? `Côté ${side + 1} en pente de ${Math.abs(degrees)}°${Math.abs(degrees) > 31 ? ' : R-01 peut seulement la descendre' : ''}.` : `Côté ${side + 1} à plat.`, 'info');
    refresh();
  }

  /** The place clicked on the chosen duct given something (lot CONDUITS-3): a hole, a grate, a fan, a point. */
  function here(what: DuctHere) {
    const duct = chosen();
    if (!duct || !place) return;
    const at = place.at;
    if (what === 'branch' || what === 'up' || what === 'down') {
      const found = landingOn(duct, place.side, at);
      if (found && 'reason' in found) {
        say(found.reason);
        refresh();
        return;
      }
      if (found && what === 'branch') {
        // From a landing cut in the slope (lot CONDUITS-19).
        const { level, at: middle } = found;
        drawing = { storey: duct.storey ?? 0, fixed: true, points: [middle], levels: [level], level, like: duct, from: { id: duct.id, side: found.side + 1, at: middle, landing: found } };
        selected = undefined;
        place = undefined;
        hover = undefined;
        say('Cliquez où va le nouveau conduit : il part d’un palier à plat, creusé dans la pente avec lui. Double-clic ou Entrée pour finir, Échap pour annuler.', 'info');
        refresh();
        return;
      }
    }
    if (what === 'branch') {
      // A duct begun here (lot CONDUITS-17): the clicks lead it, no handle in the way.
      const level = levelAlong(duct, place.side, Math.abs(duct.points[place.side]![1] - duct.points[place.side + 1]![1]) < 1e-6 ? at[0] : at[1]);
      drawing = { storey: duct.storey ?? 0, fixed: true, points: [[at[0], at[1]]], levels: [level], level, like: duct, from: { id: duct.id, side: place.side, at } };
      selected = undefined;
      place = undefined;
      hover = undefined;
      say('Cliquez où va le nouveau conduit : il sort du mur tout droit. Double-clic ou Entrée pour finir, Échap pour annuler.', 'info');
    } else if (what === 'up' || what === 'down') {
      const spot = shaftSpot(duct, place.side, at);
      // Up a metre, or to the duct over it; down to the duct under it, else to the floor.
      if (spot) raised(spot.place, what === 'up' ? 1 : -Infinity, spot.landing);
      else say('Pas la place d’une gaine ici : choisissez une partie plus longue.');
    } else if (what === 'fall') addFall(at);
    else if (what === 'gate') gates.add(at);
    else if (what === 'trap') addFall(at, true);
    else if (what === 'grate') addGrate(at);
    else if (what === 'fan') setFan(place.side, !(duct.fans?.includes(place.side) ?? false));
    else if (what === 'end' || what === 'stop') {
      const room = host.room();
      const whole = plan();
      if (room && whole) host.addObject?.((what === 'end' ? levelEndInDuct : hiddenStopInDuct)(room, whole, duct, place.side, at));
      return;
    } else {
      const side = place.side;
      let index: number | undefined;
      if (edit(all => {
        const made = insertDuctPoint(all, duct.id, side, at);
        if ('index' in made) index = made.index;
        return made;
      }) && index !== undefined) {
        point = index;
        place = undefined;
        say('Point ajouté : glissez sa boule pour faire un coude.', 'info');
      }
    }
    refresh();
  }

  /** An opening in the chosen duct's roof, a grate at first, at a point of the plan. */
  function addGrate(at: Point) {
    const duct = chosen();
    if (!duct) return;
    const found = sideAt(duct.points, at);
    if (!found) {
      say('Cliquez sur le conduit choisi, là où l’ouvrir vers le haut.');
      return;
    }
    const openings = [...(duct.openings ?? []), { side: found.side, at: found.at, face: 'top' as const, grate: true }];
    if (edit(all => setDuctOpenings(all, duct.id, openings))) {
      picking = undefined;
      say('Grille posée dans le toit du conduit : décochez « Grille » pour une ouverture libre.', 'info');
    }
  }
  function setGrate(index: number, grate: boolean) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...(grate ? { grate: true } : {}) };
      if (!grate) delete (next as { grate?: unknown }).grate;
      return next;
    });
    edit(all => setDuctOpenings(all, duct.id, openings));
    refresh();
  }
  function setFan(side: number, on: boolean) {
    const duct = chosen();
    if (!duct) return;
    const fans = [...new Set([...(duct.fans ?? []).filter(item => item !== side), ...(on ? [side] : [])])].sort((a, b) => a - b);
    edit(all => {
      const { fans: _old, ...rest } = all.ducts.find(item => item.id === duct.id) ?? duct;
      void _old;
      return { plan: { ...all, ducts: all.ducts.map(item => item.id === duct.id ? (fans.length ? { ...rest, fans } : rest) : item) } };
    });
    refresh();
  }
  /** A hole in the chosen duct's floor at a point of the plan (lot CD-2b). */
  function addFall(at: Point, trap = false) {
    const duct = chosen();
    if (!duct) return;
    const found = sideAt(duct.points, at);
    if (!found) {
      say('Cliquez sur le conduit choisi, là où R-01 doit tomber.');
      return;
    }
    const openings = [...(duct.openings ?? []), { side: found.side, at: found.at, face: 'bottom' as const, ...(trap ? { grate: true, length: TRAP_LENGTH } : {}) }];
    if (edit(all => setDuctOpenings(all, duct.id, openings))) {
      picking = undefined;
      if (trap) say('Grille piège posée : elle cède quand R-01 roule dessus.', 'info');
      else say('Trou posé : R-01 tombe dans la pièce s’il y a 50 cm dessous, sinon dans le noir (déconnexion, ou un conduit choisi).', 'info');
    }
  }
  /** A hole made a trap grate, or a plain hole again (lot CONDUITS-8). */
  function setTrap(index: number, trap: boolean) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...(trap ? { grate: true, length: Math.max(item.length ?? 0, TRAP_LENGTH) } : {}) };
      if (!trap) {
        delete (next as { grate?: unknown }).grate;
        delete (next as { oneWay?: unknown }).oneWay;
      }
      return next;
    });
    edit(all => setDuctOpenings(all, duct.id, openings));
    refresh();
  }
  /** A trap grate that gives way both ways, or only to R-01 going toward the arrival (1) or the start (−1) (lot CONDUITS-14). */
  function setTrapWay(index: number, way: number) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, oneWay: way > 0 ? 1 as const : -1 as const };
      if (!way) delete (next as { oneWay?: unknown }).oneWay;
      return next;
    });
    edit(all => setDuctOpenings(all, duct.id, openings));
    refresh();
  }
  function setFallTo(index: number, to: string) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...(to ? { to } : {}) };
      if (!to) delete (next as { to?: unknown }).to;
      delete (next as { toAt?: unknown }).toAt;
      return next;
    });
    edit(all => setDuctOpenings(all, duct.id, openings));
    refresh();
  }
  function removeFall(index: number) {
    const duct = chosen();
    if (!duct?.openings) return;
    edit(all => setDuctOpenings(all, duct.id, duct.openings!.filter((_, at) => at !== index)));
    refresh();
  }
  /** A teleport from a closed end of the chosen duct to the point `at` of `to` (lot CD-2b, as the plan's PL-14d). */
  function addJump(end: 0 | 1, to: string, at: Point) {
    const duct = chosen();
    const whole = plan();
    if (!duct || !whole) return;
    const target = whole.ducts.find(item => item.id === to);
    if (!target || target.id === duct.id) {
      say('Cliquez sur un autre conduit : R-01 y ressort.');
      return;
    }
    const point: [number, number] = [snapTo(at[0], 0.05), snapTo(at[1], 0.05)];
    // On the whole plan: the other duct may be on another storey (PL-6b).
    if (edit(all => {
      const jump = { id: nextId('teleport', all.portals), from: duct.id, to, both: false, fromEnd: end, at: point };
      const place = portalPlacement(all.ducts, jump);
      if ('reason' in place) return { reason: `Téléportation refusée : elle ${place.reason}` };
      return { plan: { ...all, portals: [...all.portals.filter(item => !(item.from === duct.id && item.fromEnd === end)), jump] } };
    })) {
      picking = undefined;
      say(`Téléportation posée : au bout fermé, R-01 ressort dans le conduit ${ductName(to)}.`, 'info');
    }
  }
  function removeJump(end: 0 | 1) {
    const duct = chosen();
    if (!duct) return;
    edit(all => ({ plan: { ...all, portals: all.portals.filter(item => !(item.from === duct.id && item.fromEnd === end)) } }));
    refresh();
  }
  /** The heights offered (lot CONDUITS-15: the building's floors by their name among them), the value itself always. */
  function heightOptions(storey: number, value: number, usual: readonly number[] | undefined, text: (value: number) => string) {
    const whole = plan();
    const options = whole ? levelOptions(whole, storey, usual) : [];
    if (!options.some(item => Math.abs(item.level - value) < 1e-6)) options.push({ level: value });
    return options.sort((a, b) => a.level - b.level).map(({ level, name }) => `<option value="${level}"${Math.abs(level - value) < 1e-6 ? ' selected' : ''}>${text(level)}${name ? ` · ${escape(name)}` : ''}</option>`).join('');
  }
  const levelChoices = (value: number) => heightOptions(chosen()?.storey ?? 0, value, undefined, level => `${Math.round(level * 100)} cm`);
  type EndKind = 'open' | 'hatch' | 'auto' | 'key' | 'cap';
  const endKind = (duct: PlanDuct, end: 0 | 1): EndKind => (duct.capped?.[end] ? 'cap' : duct.hatch?.[end] ? (duct.hatchKey?.[end] ? 'key' : duct.hatchAuto?.[end] ? 'auto' : 'hatch') : 'open');
  /** The keys and floppies of the room (lot CD-4): what a hatch's reader may take. */
  const keyItems = () => (host.room()?.entities ?? []).filter(entity => !entity.structure && entity.mechanism?.type === 'item').map(entity => ({ id: entity.id, label: entity.label }));
  const keyChoices = (value: string) => keyItems().map(item => `<option value="${escape(item.id)}"${item.id === value ? ' selected' : ''}>${escape(item.label)}</option>`).join('');
  /** An end of the chosen duct opened, shut by a hatch (commanded or self-opening, CD-3), or closed (a dead end). */
  function setEnd(end: 0 | 1, value: EndKind, item?: string) {
    const duct = chosen();
    if (!duct) return;
    const key = value === 'key' ? (item || duct.hatchKey?.[end] || keyItems()[0]?.id || '') : '';
    if (value === 'key' && !key) {
      say('Posez d’abord une clé ou une disquette dans le niveau (Catalogue › Objets) : le lecteur de la trappe la prendra.', 'error');
      render();
      return;
    }
    const capped: [boolean, boolean] = [Boolean(duct.capped?.[0]), Boolean(duct.capped?.[1])];
    capped[end] = value === 'cap';
    const hatch: [boolean, boolean] = [Boolean(duct.hatch?.[0]), Boolean(duct.hatch?.[1])];
    hatch[end] = value === 'hatch' || value === 'auto';
    const hatchAuto: [boolean, boolean] = [Boolean(duct.hatchAuto?.[0] && hatch[0]), Boolean(duct.hatchAuto?.[1] && hatch[1])];
    hatchAuto[end] = value === 'auto';
    const hatchKey: [string, string] = [hatch[0] ? duct.hatchKey?.[0] ?? '' : '', hatch[1] ? duct.hatchKey?.[1] ?? '' : ''];
    hatchKey[end] = key;
    hatch[end] ||= value === 'key';
    edit(all => {
      let current = all;
      if (capped[0] !== Boolean(duct.capped?.[0]) || capped[1] !== Boolean(duct.capped?.[1])) {
        const made = setDuctLayout(current, duct.id, { capped });
        if ('reason' in made) return made;
        current = made.plan;
      }
      return { plan: { ...current, ducts: current.ducts.map(item => {
        if (item.id !== duct.id) return item;
        const next = { ...item, hatch, hatchAuto, hatchKey };
        if (!hatchKey.some(Boolean)) delete (next as { hatchKey?: unknown }).hatchKey;
        if (!hatch.some(Boolean)) delete (next as { hatch?: unknown }).hatch;
        if (!hatchAuto.some(Boolean)) delete (next as { hatchAuto?: unknown }).hatchAuto;
        if (!capped.some(Boolean)) delete (next as { capped?: unknown }).capped;
        return next;
      }) } };
    }, value === 'auto' || value === 'key' ? `plan-duct-${duct.id}-hatch-${end + 1}` : undefined);
    refresh();
  }

  function refresh() {
    ghost = undefined;
    if (selected && !chosen()) {
      selected = undefined;
      point = undefined;
    }
    render();
    drawGuides();
  }

  function select(id: string | undefined) {
    if (id !== selected) gates.choose(undefined);
    selected = id;
    point = undefined;
    picked = new Set();
    place = undefined;
    drawing = undefined;
    picking = undefined;
    if (id) say(undefined);
    refresh();
  }

  function setLevel(index: number, level: number) {
    const duct = chosen();
    if (!duct) return;
    const levels = ductLevels(duct).map((value, at) => (at === index ? clampIn(duct.storey ?? 0, level) : value));
    if (edit(all => layAt(all, duct, levels))) say(undefined);
    refresh();
  }
  /** A point back on the floor it stands over: its storey's, or the one of the room upstairs it is in. */
  function toFloor(index: number) {
    const whole = plan();
    const duct = chosen();
    if (!whole || !duct) return;
    setLevel(index, floorUnder(whole, duct.storey ?? 0, duct.points[index]!, ductLevels(duct)[index] ?? 0));
  }

  /** The chosen duct taken out of the plan (lot CD-6), on the whole building (teleports between storeys too). */
  function removeChosen() {
    const duct = chosen();
    const whole = plan();
    const room = host.room();
    if (!duct || !whole || !room) return;
    try {
      if (!host.commitPlan(withoutLostGates(rebuiltByPlan(room, removeDuct(whole, duct.id))))) return;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      render();
      return;
    }
    selected = undefined;
    point = undefined;
    say(`Conduit ${ductName(duct.id)} supprimé (Ctrl+Z pour revenir).`, 'info');
    refresh();
  }

  /** Whether point `index` of a duct is a crease between two sides in a straight line climbing differently (lot CONDUITS-7b). */
  function creased(duct: PlanDuct, index: number) {
    const [a, p, b] = [duct.points[index - 1], duct.points[index], duct.points[index + 1]];
    if (!a || !p || !b) return false;
    const axis = Math.abs(a[1] - p[1]) < 1e-6 && Math.abs(p[1] - b[1]) < 1e-6 ? 0 : Math.abs(a[0] - p[0]) < 1e-6 && Math.abs(p[0] - b[0]) < 1e-6 ? 1 : undefined;
    if (axis === undefined) return false;
    const levels = ductLevels(duct);
    const grade = (from: number, to: number) => (levels[to]! - levels[from]!) / Math.max(1e-6, Math.abs(duct.points[to]![axis] - duct.points[from]![axis]));
    return Math.abs(grade(index - 1, index) - grade(index, index + 1)) >= 0.02;
  }
  /** The crease at the chosen point softened (lot CONDUITS-7b). */
  function soften() {
    const duct = chosen();
    if (!duct || point === undefined) return;
    const index = point;
    if (edit(all => softenDuctPoint(all, duct.id, index))) {
      point = undefined;
      say('Pli adouci : deux plis plus doux à la place. Recommencez sur l’un d’eux pour adoucir encore.', 'info');
    }
    refresh();
  }
  function removePoint() {
    const duct = chosen();
    if (!duct || point === undefined) return;
    const index = point;
    if (edit(all => removeDuctPoint(all, duct.id, index))) point = undefined;
    refresh();
  }

  /** The last point of the duct being drawn taken back; the end a duct is made longer from stays (lot CONDUITS-3). */
  function dropLast() {
    if (!drawing || drawing.points.length <= (drawing.extend || drawing.from ? 1 : 0)) return;
    // The points this click had raised are level again.
    if (drawing.flat?.count === drawing.points.length) {
      const { points, levels, level } = drawing.flat;
      drawing.points = [...points, points.at(-1)!];
      drawing.levels = [...levels, drawing.level];
      drawing.level = level;
      delete drawing.flat;
    }
    drawing.points.pop();
    // Back at the height of the point before, unless another was chosen for the next one.
    if (Math.abs(drawing.level - drawing.levels.pop()!) < 1e-6) drawing.level = drawing.levels.at(-1) ?? drawing.level;
    say(undefined);
    refresh();
  }

  function finish() {
    // Only a place of a wall (CONDUITS-22): the wall opened there, no duct.
    if (drawing?.wall && drawing.points.length === 1) {
      openWall(drawing.wall);
      return;
    }
    // Nothing led on from a shaft (lot CONDUITS-18): it stays open, when it can.
    if (drawing?.from?.shaft && drawing.points.length < 2) {
      cancel();
      return;
    }
    if (!drawing || drawing.points.length < 2) return;
    const { storey, points, extend, mouths } = drawing;
    // Lot CONDUITS-3: a duct made longer from its end keeps its id, ends and what it carries.
    if (extend) {
      const added = points.slice(1);
      const levels = drawing.levels.slice(1);
      const done = edit(all => extendDuct(withDuctStorey(all, extend.id, storey), extend.id, extend.end, added, levels));
      if (done) {
        drawing = undefined;
        selected = extend.id;
        if (mouths?.[1] && mouth !== 'open') setEnd(extend.end, mouth);
        const now = chosen();
        point = now ? (extend.end ? now.points.length - 1 : 0) : undefined;
        place = undefined;
        say(mouths?.[1] ? WALL_WORDS[mouth] : 'Conduit prolongé : cliquez encore au sol pour continuer, Échap pour lâcher.', 'info');
      }
      refresh();
      return;
    }
    const before = new Set(ducts().map(item => item.id));
    let reason: string | undefined;
    // A branch pulled out of a duct (lot EXTRUDE-1) takes its style: a junction joins two ducts of one width.
    const like = drawing.like;
    const shafted = Boolean(drawing.from?.shaft);
    const style = styleOf(like);
    const next = edit(now => {
      // Its landing in the slope it leaves (lot CONDUITS-19), laid with it.
      const landing = drawing!.from?.landing && layLanding(now, drawing!.from.landing);
      if (landing && 'reason' in landing) return landing;
      const all = landing ? landing.plan : now;
      const levels = drawing!.levels.some(value => Math.abs(value) > 1e-6) ? [...drawing!.levels] : undefined;
      const from = drawing!.from;
      if (from?.shaft) return leadShaft(all, from.id, from.shaft.opening, points, drawing!.levels, { look: style.look, light: style.light, width: style.width, incline: true, rampless: [true, true] },
        { incline: true, rampless: [true, true], ...(style.fill !== 'none' ? { fill: style.fill } : {}), ...(style.leds ? { leds: true as const } : {}) }, storey);
      const made = interpretDuct(all, points, undefined, style.height, 0, { look: style.look, light: style.light, width: style.width, incline: true, rampless: [true, true], storey, ...(levels ? { levels } : {}) });
      // Lot CONDUITS-2: its insides.
      // Lot CONDUITS-5: its climbs are continuous slopes (greg 2026-12-19: no ramp in the middle by default).
      const extra = { incline: true as const, rampless: [true, true] as [boolean, boolean], ...(style.fill !== 'none' ? { fill: style.fill } : {}), ...(style.leds ? { leds: true as const } : {}), ...mouthFields(mouths) };
      if (made.kind === 'duct') return { plan: extra ? { ...made.plan, ducts: made.plan.ducts.map(item => (before.has(item.id) ? item : { ...item, ...extra })) } : made.plan };
      reason = made.kind === 'invalid' ? made.reason : 'Conduit impossible ainsi.';
      return { reason };
    });
    if (next) {
      drawing = undefined;
      selected = next.ducts.find(item => !before.has(item.id))?.id;
      // Laid on a wall: that end chosen, its hatch and its look at hand.
      point = mouths?.[1] ? points.length - 1 : mouths?.[0] ? 0 : undefined;
      place = undefined;
      say(mouths?.some(Boolean) ? WALL_WORDS[mouth] : shafted ? `Conduit posé au bout de la gaine du conduit ${ductName(like!.id)}.` : like ? `Branche posée, raccordée au conduit ${ductName(like.id)} : tirez encore une face pour continuer.` : 'Conduit posé : cliquez un bout pour le fermer, l’équiper d’une trappe ou le prolonger ; un endroit du conduit pour un trou ou une grille.', 'info');
    } else if (reason) say(points.length > 2 ? `${reason} Retour arrière enlève le dernier point.` : reason);
    refresh();
  }

  const WALL_WORDS = {
    open: 'Ouverture posée dans le mur : l’inspecteur la change en trappe, avec son aspect. Glissez sa boule jaune sur le mur pour la déplacer.',
    hatch: 'Trappe posée dans le mur : son aspect, son sens et ce qui la commande sont dans l’inspecteur. Glissez sa boule jaune sur le mur pour la déplacer.',
    auto: 'Trappe automatique posée dans le mur : elle s’ouvre quand R-01 approche. Son aspect est dans l’inspecteur.',
  } as const;
  /** The ends a duct laid on walls opens with (CONDUITS-22), as chosen before the click. */
  function mouthFields(mouths: [boolean, boolean] | undefined) {
    if (!mouths?.some(Boolean) || mouth === 'open') return {};
    return { hatch: [mouths[0], mouths[1]] as [boolean, boolean], ...(mouth === 'auto' ? { hatchAuto: [mouths[0], mouths[1]] as [boolean, boolean] } : {}) };
  }
  /** A plain opening through a wall at the place clicked (CONDUITS-22): a low passage of the plan, with a robot flap when hatches are chosen. */
  function openWall(spot: WallSpot) {
    drawing = undefined;
    hover = undefined;
    if (spot.level > 0.005) say('Une simple ouverture se pose au ras du sol. À cette hauteur, menez un conduit : cliquez où il va, d’un côté ou de l’autre du mur.');
    else if (!spot.rooms.every(Boolean)) say('Pas de pièce derrière ce mur : menez-y un conduit, ou choisissez un mur entre deux pièces.');
    else {
      const at: Point = spot.axis === 'x' ? [spot.along, spot.line] : [spot.line, spot.along];
      if (edit(all => {
        const made = interpretStroke(storeyPlan(all, spot.storey), at, at, { step: 0, reach: 0.2, click: 0.1, opening: 'crawl', width: styleOf(undefined).width, ...(mouth === 'open' ? {} : { look: 'flap' as const }) });
        if (made.kind === 'opening') return { plan: withStorey(all, spot.storey, made.plan) };
        return { reason: made.kind === 'invalid' ? made.reason : 'Ouverture impossible ici : choisissez un autre endroit du mur.' };
      })) say(`Ouverture basse posée dans le mur${mouth === 'open' ? '' : ', avec une trappe robot'} : l’outil « Portes et trappes » la règle et la déplace.`, 'info');
    }
    refresh();
  }

  function cancel() {
    // A duct begun on another one: that one is chosen again.
    if (drawing?.from) selected = drawing.from.id;
    drawing = undefined;
    hover = undefined;
    joinHover = undefined;
    hoverWrong = undefined;
    say(undefined);
    refresh();
  }

  /** The duct a click in the view falls on (its shell, hatch, ramp…), if any, and where in the plan. */
  function ductUnder(x: number, y: number): { id: string; at: Point } | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const hit = surfaceHit(host.surfaces(), origin, direction);
    const found = hit ? planElementOf(whole, hit.entity) : undefined;
    return found?.kind === 'duct' && hit ? { id: found.id, at: [hit.at[0], hit.at[2]] } : undefined;
  }

  /** The face of a duct under a client point that a pull makes longer or branches (lot EXTRUDE-1). */
  function faceAt(x: number, y: number): DuctFace | undefined {
    const whole = plan();
    if (!whole || !whole.ducts.length) return undefined;
    const { origin, direction } = ray(x, y);
    const hit = surfaceHit(host.surfaces(), origin, direction);
    const found = hit ? planElementOf(whole, hit.entity) : undefined;
    const under = hit ? { id: found?.kind === 'duct' ? found.id : '', hit: hit.at, distance: hit.distance } : undefined;
    const face = ductFaceAt(whole, origin, direction, under, step(), selected);
    if (face) return openFace(whole, face);
    // From above (CONDUITS-21): its roof, or its inside under a hidden roof, lights it too.
    const duct = ductUnder(x, y);
    const spot = duct ? placeOn(duct.id, duct.at) : roofPlace(x, y);
    const id = duct?.id ?? selected;
    return spot && id ? placeFace(whole, id, spot.side, spot.at, undefined, step()) : undefined;
  }
  /** The place of a wall shown in the view under a client point (CONDUITS-22), for the duct being drawn or the next one. */
  function wallAt(x: number, y: number, duct: PlanDuct | undefined = drawnFrom(), from?: { at: Point; level: number }): WallSpot | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const hit = surfaceHit(host.surfaces(), origin, direction);
    if (!hit || (hit.entity.structure !== 'wall' && hit.entity.structure !== 'lintel') || planElementOf(whole, hit.entity)?.kind !== 'wall') return undefined;
    const last = drawing?.wall && drawing.points.length === 1 ? undefined : drawing?.points.at(-1);
    if (drawing && last) {
      // A duct being drawn meets a wall at its own height; pointed at higher, the wall lets the click
      // through to the floor behind it (another room, the void outside), and lower, the next point is
      // in the air in front of it.
      const up = hit.at[1] - storeyElevation(whole, drawing.storey) - drawing.level;
      if (up < -WALL_REACH || up > styleOf(duct).height + WALL_REACH) return undefined;
    }
    return wallSpot(whole, hit, { ...(duct ? spotSize(duct) : { width: styleOf(undefined).width, height: styleOf(undefined).height }), grid: step(), from: from ?? (last ? { at: last, level: drawing!.levels.at(-1)! } : undefined) });
  }
  /** What the duct being drawn reaches under a client point: another duct (CONDUITS-4), or a wall (CONDUITS-22). */
  function joinAt(x: number, y: number): DuctJoin | { reason: string } | undefined {
    const whole = plan();
    if (!drawing?.points.length || !whole) return undefined;
    const { storey } = drawing;
    const target = ductAt(x, y, storey);
    const other = target && target.id !== drawing.extend?.id && !(target.id === drawing.from?.id && drawing.points.length === 1) ? withLandingOf(drawing.from?.landing)?.ducts.find(item => item.id === target.id && (item.storey ?? 0) === storey) : undefined;
    const spot = other && target ? sideAt(other.points, target.at, ductSpan(other).OUTER + 0.12) : undefined;
    if (other && target && spot) {
      const reached = joinTo(other, spot.side, target.at);
      if (!reached && pull) return undefined;
      if (!reached) return { reason: `Raccord impossible ici : arrivez sur le conduit ${ductName(other.id)} par le travers, sur une partie à plat.` };
      // At the other's height there (lot CONDUITS-15): the last side climbs to it.
      const [a, b, tip] = [other.points[reached.side]!, other.points[reached.side + 1]!, reached.points.at(-1)!];
      const level = levelAlong(other, reached.side, Math.abs(a[1] - b[1]) < 1e-6 ? tip[0] : tip[1]);
      // Too far up or down for the way there (lot CONDUITS-26): drawn or pulled over it, it passes above.
      const way = { points: [...(reached.start ? [reached.start] : drawing.points), ...reached.points], levels: [...drawing.levels, ...reached.points.map((_, index) => (index === reached.points.length - 1 ? level : drawing!.level))], incline: true as const, width: drawnWidth() };
      const steep = way.points.slice(1).some((_, side) => {
        const climb = sideClimb(way, side);
        return climb && (climb.end - climb.start < 1e-6 || climbGrade(climb) > (pull ? DUCT_STEEPEST : DUCT_SLIDE) + 1e-6);
      });
      if (steep && (pull || drawing.level > level)) return undefined;
      if (steep) return { reason: `Trop près du conduit ${ductName(other.id)} pour y monter : il est ${metres(level - drawing.level)} plus haut. Partez de plus loin, ou montez d’abord le point suivant (Page↑).` };
      return { id: other.id, points: reached.points, level, ...(reached.start ? { start: reached.start } : {}) };
    }
    const wall = target ? undefined : wallAt(x, y);
    if (!wall) return undefined;
    // Out of a duct's side first: its first side is led by the floor.
    if (drawing.from && drawing.points.length === 1) return undefined;
    const reached = reachWall(drawing.points, wall, drawnWidth(), drawing.points.length === 1 ? drawing.wall : undefined);
    if ('reason' in reached) return reached;
    const up = storeyElevation(whole, wall.storey) - storeyElevation(whole, storey);
    return { spot: wall, points: reached.added, level: Math.round((wall.level + up) * 1000) / 1000, ...(reached.start ? { start: reached.start } : {}) };
  }
  /** The duct being drawn led there and laid; refused, it goes on as it was. */
  function join(to: DuctJoin) {
    if (!drawing) return;
    const now = drawing;
    const begun = now.points[0]!;
    if (to.start) now.points[0] = to.start;
    now.points.push(...to.points.map(([x, z]) => [x, z] as [number, number]));
    now.levels.push(...to.points.map((_, index) => (index === to.points.length - 1 ? to.level : now.level)));
    const before = now.mouths;
    now.mouths = [Boolean(now.wall), Boolean(to.spot)];
    joinHover = undefined;
    finish();
    if (!drawing) {
      if (to.id) say(`Raccordé au conduit ${ductName(to.id)} : R-01 passe de l’un à l’autre.`, 'info');
    } else {
      now.points.splice(-to.points.length);
      now.levels.splice(-to.points.length);
      now.points[0] = begun;
      if (before) now.mouths = before;
      else delete now.mouths;
    }
    refresh();
  }
  /**
   * How the duct being drawn reaches a side of another one (lots CONDUITS-4, CONDUITS-17): that side,
   * or the one after or before it when it has no place left (a click on a corner, near an end).
   */
  function joinTo(other: PlanDuct, clicked: number, at: Point): { side: number; points: [number, number][]; start?: [number, number] } | undefined {
    const whole = withLandingOf(drawing?.from?.landing);
    const last = drawing?.points.at(-1);
    if (!whole || !drawing || !last) return undefined;
    const out = drawing.points.length === 1 ? drawing.from : undefined;
    for (const side of [clicked, clicked - 1, clicked + 1]) {
      const [a, b] = [other.points[side], other.points[side + 1]];
      if (!a || !b) continue;
      const k = Math.abs(a[1] - b[1]) < 1e-6 ? 1 : 0;
      const way = last[k] > a[k] ? 1 : -1;
      const spots = spotsOn(whole, other.id, side, way);
      if (!out) {
        const points = joinPoints(last, [a, b], at, spots);
        if (points) return { side, points };
        continue;
      }
      // Straight from the wall of one duct to the other's: the first side out of the first one.
      const along = nearestSpot(spots, at[1 - k]!);
      if (along === undefined) continue;
      const tip: [number, number] = k ? [along, a[1]] : [a[0], along];
      const left = leavePoints(whole, out.id, out.side, out.at, tip);
      if ('reason' in left) continue;
      const before = left.added.at(-2) ?? left.start;
      const end = left.added.at(-1)!;
      // It arrives across that side, where it can be joined.
      if (Math.abs(before[1 - k]! - end[1 - k]!) < 1e-6 && spots.some(([from, to]) => end[1 - k]! >= from - 1e-6 && end[1 - k]! <= to + 1e-6)) return { side, points: left.added, start: left.start };
    }
    return undefined;
  }
  /** The ball of the place clicked on a duct, and where a shaft may come out there (lot CONDUITS-18). */
  function placeBall(): { spot: ShaftPlace; at: Vec3; landing?: DuctLanding | undefined } | undefined {
    const whole = plan();
    const duct = chosen();
    const found = place && !drawing && whole && duct && shaftSpot(duct, place.side, place.at);
    return whole && duct && found ? { spot: found.place, landing: found.landing, at: [found.place.at[0], ductBase(whole, duct) + found.place.roof + 0.04, found.place.at[1]] } : undefined;
  }
  /** Where a shaft may stand near a place of a duct: on a slope, on the landing it will have (lot CONDUITS-19). */
  function shaftSpot(duct: PlanDuct, side: number, at: Point): { place: ShaftPlace; landing?: DuctLanding } | undefined {
    const landing = landingOn(duct, side, at);
    if (landing && 'reason' in landing) return undefined;
    const found = landing ? shaftPlace(withLanding(duct, landing), landing.side + 1, landing.at) : shaftPlace(duct, side, at);
    return found && { place: found, ...(landing ? { landing } : {}) };
  }
  /** That ball under a client point: dragged up or down, a shaft comes out of the duct. */
  function liftAt(x: number, y: number): { place: ShaftPlace; landing?: DuctLanding | undefined } | undefined {
    const ball = placeBall();
    if (!ball) return undefined;
    const [bx, by] = host.project(ball.at);
    return Math.hypot(bx - x, by - y) <= GRAB ? { place: ball.spot, landing: ball.landing } : undefined;
  }
  /** How high the pointer aims on the vertical line of a place. */
  function heightAt(spot: ShaftPlace, x: number, y: number): number | undefined {
    const whole = plan();
    const duct = whole?.ducts.find(item => item.id === spot.id);
    if (!whole || !duct) return undefined;
    const { origin, direction } = ray(x, y);
    const base = ductBase(whole, duct) + spot.roof;
    const hit = rayAxis(origin as Vec3, direction as Vec3, [spot.at[0], base, spot.at[1]], 'y');
    return hit && hit.t;
  }
  /** A shaft shown before it is laid: its edges, and its end. */
  function shaftGuides(whole: FloorPlan, spot: { id: string; at: Point }, shaft: PulledShaft): Guide[] {
    const duct = whole.ducts.find(item => item.id === spot.id);
    if (!duct) return [];
    const { OUTER } = ductSpan(duct);
    const base = ductBase(whole, duct);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [spot.at[0] + x! * OUTER, spot.at[1] + z! * OUTER] as const);
    const points = corners.flatMap(([x, z], index) => {
      const [nx, nz] = corners[(index + 1) % 4]!;
      return [x, base + shaft.low, z, x, base + shaft.high, z, ...[shaft.low, shaft.high].flatMap(y => [x, base + y, z, nx, base + y, nz])];
    });
    const color = shaft.opening.to ? MOVE : HOT;
    const sides = corners.flatMap(([x, z], index) => {
      const [nx, nz] = corners[(index + 1) % 4]!;
      const [low, high] = [base + shaft.low, base + shaft.high];
      return [x, low, z, nx, low, nz, nx, high, nz, x, low, z, nx, high, nz, x, high, z];
    });
    return [{ points, color }, { points: sides, color, fill: true }];
  }
  /** That ball pulled up or down and let go (lot CONDUITS-18): its shaft, and the duct led on from its end by the next clicks. */
  function raised(spot: ShaftPlace, by: number, landing?: DuctLanding) {
    const whole = withLandingOf(landing);
    const duct = whole?.ducts.find(item => item.id === spot.id);
    const shaft = whole && pulledShaft(whole, spot, by);
    if (!whole || !duct || !shaft) {
      say(by < 0 ? 'Pas la place vers le bas : le conduit est trop près du sol. Montez-le d’abord, ou tirez vers le haut.' : 'Tirez plus loin.');
      refresh();
      return;
    }
    const joined = shaft.opening.to;
    const laid = shaft.stands ? Boolean(edit(all => {
      const made = landing ? layLanding(all, landing) : { plan: all };
      return 'reason' in made ? made : layShaft(made.plan, duct.id, shaft.opening);
    })) : false;
    if (shaft.stands && !laid) {
      refresh();
      return;
    }
    place = undefined;
    point = undefined;
    if (joined) {
      selected = duct.id;
      say(`Gaine posée : elle rejoint le conduit ${ductName(joined)}. R-01 y tombe, il n’y remonte pas.`, 'info');
    } else {
      // From the storey its end is in (lot CONDUITS-19).
      const { storey, level } = storeyAt(whole, duct.storey ?? 0, shaft.level);
      drawing = { storey, fixed: true, points: [[spot.at[0], spot.at[1]]], levels: [level], level, like: duct, from: { id: duct.id, side: spot.side, at: spot.at, shaft, laid, ...(landing && !laid ? { landing } : {}) } };
      selected = undefined;
      hover = undefined;
      say(laid ? 'Gaine posée. Cliquez où le conduit continue, ou Échap pour la laisser ouverte.' : 'Cliquez où le conduit continue en bas : la gaine y mène. Échap pour annuler.', 'info');
    }
    refresh();
  }
  /** A pull let go (lot EXTRUDE-1): the end made longer, or the branch laid, joined to the duct. */
  function pulled(face: DuctFace, length: number) {
    const whole = plan();
    const duct = whole?.ducts.find(item => item.id === face.id);
    if (!whole || !duct) return;
    const storey = duct.storey ?? 0;
    if (face.kind === 'end') {
      if (length < DUCT.width - 1e-6) {
        say('Tirez plus loin : 60 cm au moins pour allonger le conduit.');
        refresh();
        return;
      }
      drawing = { storey, fixed: true, points: [face.anchor, pullTarget(face, length)], levels: [face.level, face.level], level: face.level, extend: { id: duct.id, end: face.index as 0 | 1 } };
      finish();
      if (drawing) drawing = undefined;
      refresh();
      return;
    }
    const points = branchPoints(whole, face, length);
    if (!points) {
      const landing = landingOn(duct, face.index, face.anchor);
      say(landing && 'reason' in landing ? landing.reason : length < branchReach(duct) - 1e-6
        ? `Tirez plus loin : la branche sort du mur à ${metres(branchReach(duct))} du milieu du conduit.`
        : 'Branche impossible sur ce côté : pas de partie à plat assez longue pour elle.');
      refresh();
      return;
    }
    drawing = { storey, fixed: true, points, levels: points.map(() => face.level), level: face.level, like: duct, ...(face.landing ? { from: { id: duct.id, side: face.index + 1, at: face.anchor, landing: face.landing } } : {}) };
    finish();
    if (drawing) drawing = undefined;
    refresh();
  }

  /**
   * Where a client point meets the roof of `duct`, side by side at its heights (lot CONDUITS-3):
   * the point of the plan and how far along the ray (to keep the nearest of several ducts).
   */
  function roofHit(duct: PlanDuct, x: number, y: number): { at: Point; far: number } | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const levels = ductLevels(duct);
    for (let side = 0; side < duct.points.length - 1; side++) {
      const roof = ductBase(whole, duct) + Math.max(levels[side] ?? 0, levels[side + 1] ?? 0) + ductHeight(duct) + DUCT.shell;
      const at = onLevel(origin, direction, roof, 0.01);
      if (at && sideAt([duct.points[side]!, duct.points[side + 1]!], at)) return { at, far: (roof - origin[1]) / direction[1] };
    }
    return undefined;
  }
  /** The place of the chosen duct's roof under a client point (lot CONDUITS-3). */
  function roofPlace(x: number, y: number): { side: number; at: Point } | undefined {
    const duct = chosen();
    const hit = duct && roofHit(duct, x, y);
    return duct && hit ? placeOn(duct.id, hit.at) : undefined;
  }
  /** The duct under a client point, its surfaces first, else the nearest roof of the storey (lot CONDUITS-4). */
  function ductAt(x: number, y: number, storey: number): { id: string; at: Point } | undefined {
    const found = ductUnder(x, y);
    if (found) return found;
    let best: { id: string; at: Point; far: number } | undefined;
    for (const duct of ducts()) {
      if ((duct.storey ?? 0) !== storey) continue;
      const hit = roofHit(duct, x, y);
      if (hit && (!best || hit.far < best.far)) best = { id: duct.id, ...hit };
    }
    return best && { id: best.id, at: best.at };
  }

  /** The side of the chosen duct under a point of the plan (lot CONDUITS-3), its shell included. */
  function placeOn(id: string, at: Point): { side: number; at: Point } | undefined {
    const duct = ducts().find(item => item.id === id);
    const found = duct && sideAt(duct.points, at, ductSpan(duct).OUTER + 0.12);
    if (!duct || !found) return undefined;
    const a = duct.points[found.side]!;
    const b = duct.points[found.side + 1]!;
    // On the side's middle line, where the click was along it.
    const alongX = Math.abs(a[1] - b[1]) < 1e-6;
    return { side: found.side, at: alongX ? [snapTo(at[0], 0.05), a[1]] : [a[0], snapTo(at[1], 0.05)] };
  }

  return {
    element,
    get open() { return open; },
    get selected() { return selected; },
    /** The tool's part of the « Outils » side is shown (or hidden): its points show in the view with it. */
    setOpen(on: boolean) {
      if (open === on) return;
      open = on;
      if (!on) {
        drawing = undefined;
        press = undefined;
        drag = undefined;
        hover = undefined;
        faceHover = wallHover = joinHover = undefined;
        host.guides([]);
        host.handles?.([]);
      }
      refresh();
    },
    select,
    /** An object was chosen elsewhere: the inspector is its own, no duct stays chosen. */
    unchoose() {
      if (!open) selected = undefined;
      if (!inspected) return;
      inspected = '';
      host.inspect?.(undefined);
      select(undefined);
    },
    roomChanged() {
      if (open && !drag) refresh();
    },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey) return false;
      if (drawing) {
        if (event.detail >= 2 && (drawing.points.length >= 2 || drawing.wall)) {
          finish();
          return true;
        }
        // Another duct clicked (lot CONDUITS-4), or a wall (CONDUITS-22): the tracing ends square on it.
        const reached = lifting ? undefined : joinAt(event.clientX, event.clientY);
        if (reached) {
          if ('reason' in reached) {
            say(reached.reason);
            refresh();
          } else join(reached);
          return true;
        }
        const found = lifting ? { at: lifting, storey: drawing.storey, level: drawing.level } : floorAt(event.clientX, event.clientY);
        if (!found) {
          say('Cliquez sur le sol d’une pièce, ou dehors.');
          refresh();
          return true;
        }
        if (!drawing.points.length && !drawing.fixed) drawing.storey = found.storey;
        const ahead = pointsTo(found.at, found.level);
        // Refused at once: what is already drawn stays one that can be laid (docs/190).
        if ('reason' in ahead) {
          say(ahead.reason);
          refresh();
          return true;
        }
        const added = ahead.points;
        // The last point clicked again (lot CD-7): the duct is done, as with Entrée.
        if (!added.length) {
          if (drawing.points.length >= 2) finish();
          return true;
        }
        const kept = drawing.extend ? (ducts().find(item => item.id === drawing!.extend!.id)?.points.length ?? 1) - 1 : 0;
        if (kept + drawing.points.length + added.length > 16) {
          say('Un conduit a au plus 16 points : Entrée pour le terminer.');
          refresh();
          return true;
        }
        lay(ahead);
        if (drawing.wall) drawing.mouths = [true, false];
        say(drawing.points.length < 2 ? 'Cliquez le point suivant : les coins se posent à angle droit. Page↑ Page↓ : monter ou descendre le point suivant.' : 'Entrée ou double-clic pour terminer, Échap pour annuler. Page↑ Page↓ : hauteur du point suivant.', 'info');
        refresh();
        return true;
      }
      if (picking && chosen()) {
        const end = picking.end;
        const { origin, direction } = ray(event.clientX, event.clientY);
        const target = ductUnder(event.clientX, event.clientY);
        const hit = surfaceHit(host.surfaces(), origin, direction);
        if (target && hit) addJump(end, target.id, [hit.at[0], hit.at[2]]);
        else say('Cliquez sur un autre conduit : R-01 y ressort.');
        refresh();
        return true;
      }
      // A hatch inside a duct (lot CONDUITS-23): chosen, and dragged along it.
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey && gates.down(event)) {
        faceHover = undefined;
        return true;
      }
      const { grabbed, face } = under(event.clientX, event.clientY);
      const duct = chosen();
      if (grabbed && duct) {
        if (grabbed.gizmo) {
          event.target.setPointerCapture(event.pointerId);
          const centre = gizmoCentre()!;
          const { origin, direction } = ray(event.clientX, event.clientY);
          const from = rayAxis(origin as Vec3, direction as Vec3, centre, grabbed.gizmo)?.t ?? 0;
          drag = { pointer: event.pointerId, index: -1, move: { axis: grabbed.gizmo, centre, from, by: 0, indices: taken(), x: event.clientX, y: event.clientY }, start: [centre[0], centre[2]], lifted: false, moved: false };
          say(undefined);
          refresh();
          return true;
        }
        // Maj + clic on a point (lot CONDUITS-6): taken with the others, or let go; the arrows move them together.
        if (event.shiftKey && grabbed.insert === undefined && !grabbed.whole && !grabbed.rise) {
          if (point !== undefined && point !== grabbed.index) picked.add(point);
          if (picked.has(grabbed.index)) picked.delete(grabbed.index);
          else picked.add(grabbed.index);
          point = undefined;
          place = undefined;
          say(picked.size ? `${picked.size} point(s) pris : les flèches les déplacent ensemble, Échap les lâche.` : undefined, 'info');
          refresh();
          return true;
        }
        if (grabbed.rise) {
          event.target.setPointerCapture(event.pointerId);
          const centre = ductCentre(ductHandles(plan()!, duct));
          const { origin, direction } = ray(event.clientX, event.clientY);
          const from = alongAxis(origin, direction, centre, 1, 0.05) ?? centre[1];
          drag = { pointer: event.pointerId, index: -1, whole: true, rise: { from, by: 0 }, start: [centre[0], centre[2]], lifted: true, moved: false };
          point = undefined;
          place = undefined;
          say('Glissez vers le haut ou le bas : tout le conduit suit.', 'info');
          refresh();
          return true;
        }
        if (grabbed.whole) {
          event.target.setPointerCapture(event.pointerId);
          const centre = ductCentre(ductHandles(plan()!, duct));
          drag = { pointer: event.pointerId, index: -1, whole: true, start: [snapTo(centre[0], step()), snapTo(centre[2], step())], lifted: false, moved: false };
          point = undefined;
          say(undefined);
          refresh();
          return true;
        }
        // Ctrl+clic on a cross: the point back on the floor.
        if ((event.ctrlKey || event.metaKey) && grabbed.insert === undefined) {
          point = grabbed.index;
          place = undefined;
          toFloor(grabbed.index);
          return true;
        }
        event.target.setPointerCapture(event.pointerId);
        const start: Point = grabbed.insert === undefined ? duct.points[grabbed.index]! : (() => {
          const a = duct.points[grabbed.insert]!;
          const b = duct.points[grabbed.insert + 1]!;
          return [snapTo((a[0] + b[0]) / 2, step()), snapTo((a[1] + b[1]) / 2, step())] as Point;
        })();
        drag = { pointer: event.pointerId, index: grabbed.index, ...(grabbed.insert !== undefined ? { insert: grabbed.insert } : {}), start, lifted: false, moved: false };
        point = grabbed.index;
        picked = new Set();
        place = undefined;
        say(undefined);
        refresh();
        return true;
      }
      // A face of a duct pressed (lot EXTRUDE-1): pulled, it makes the duct longer or branches it;
      // released in place, the click below.
      if (face && !event.shiftKey) {
        event.target.setPointerCapture(event.pointerId);
        pull = { pointer: event.pointerId, x: event.clientX, y: event.clientY, face, started: false, length: 0, ...(face.free ? { from: { side: face.index, at: face.anchor } } : {}) };
        return true;
      }
      // The ball of the place clicked (lot CONDUITS-18): dragged up or down, a shaft comes out there.
      const spot = event.shiftKey ? undefined : liftAt(event.clientX, event.clientY);
      const from = spot && heightAt(spot.place, event.clientX, event.clientY);
      if (spot && from !== undefined) {
        event.target.setPointerCapture(event.pointerId);
        rising = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ...spot, from, started: false };
        return true;
      }
      return clickDuct(event.clientX, event.clientY, event.shiftKey) ?? startDrawing(event, event.target);
    },
    pointerMove(event: PointerEvent): boolean {
      if (!open) return false;
      if (gates.move(event)) {
        showMessage();
        drawGuides();
        return true;
      }
      if (rising && event.pointerId === rising.pointer) {
        if (!rising.started && Math.hypot(event.clientX - rising.x, event.clientY - rising.y) > 6) {
          rising.started = true;
          say('Tirez vers le haut ou vers le bas : une gaine sort du conduit. Lâchez pour la poser.', 'info');
          refresh();
        }
        const height = rising.started ? heightAt(rising.place, event.clientX, event.clientY) : undefined;
        const whole = withLandingOf(rising.landing);
        if (whole && height !== undefined) {
          rising.shaft = pulledShaft(whole, rising.place, Math.round((height - rising.from) / 0.05) * 0.05);
          const shown = canvas();
          if (shown) shown.dataset.ductLifted = rising.shaft ? `${rising.shaft.opening.face}:${rising.shaft.opening.shaft}${rising.shaft.opening.to ? `>${rising.shaft.opening.to}` : ''}` : '';
          drawGuides();
        }
        return true;
      }
      if (pull && event.pointerId === pull.pointer) {
        if (!pull.started && Math.hypot(event.clientX - pull.x, event.clientY - pull.y) > 6) {
          pull.started = true;
          say(pull.face.kind === 'end' ? 'Tirez : le conduit s’allonge. Lâchez pour le poser.' : 'Tirez : une branche sort du conduit. Lâchez pour la poser.', 'info');
          refresh();
        }
        const duct = ducts().find(item => item.id === pull!.face.id);
        if (pull.started && duct) {
          const { origin, direction } = ray(event.clientX, event.clientY);
          // From above (CONDUITS-21): the branch goes to the side the pointer is on.
          if (pull.from) {
            const middle = onLevel(origin, direction, pull.face.base + pull.face.level + ductHeight(duct) / 2, 0.01);
            const next = middle && placeFace(plan()!, duct.id, pull.from.side, pull.from.at, middle, step());
            if (next) pull.face = next;
          }
          const length = pullLength(pull.face, duct, origin, direction, step());
          if (length !== undefined) pull.length = length;
          const face = pull.face;
          const begun = { storey: duct.storey ?? 0, fixed: true, points: [[face.anchor[0], face.anchor[1]] as [number, number]], levels: [face.level], level: face.level, ...(face.kind === 'end' ? { extend: { id: duct.id, end: face.index as 0 | 1 } } : { like: duct }) };
          // Let go over another duct (CONDUITS-21), or a wall for an end: it reaches it.
          drawing = face.kind === 'end' ? begun : { ...begun, from: { id: duct.id, side: face.landing ? face.index + 1 : face.index, at: face.anchor, ...(face.landing ? { landing: face.landing } : {}) } };
          const reached = joinAt(event.clientX, event.clientY);
          joinHover = reached && 'points' in reached ? reached : undefined;
          pull.join = joinHover && drawing;
          drawing = joinHover ? drawing : begun;
          hoverWrong = undefined;
          hoverLevel = undefined;
          hover = !joinHover && pull.length > 1e-6 ? pullTarget(face, pull.length) : undefined;
          const shown = canvas();
          if (shown) shown.dataset.ductPull = String(pull.length);
          drawGuides();
        }
        return true;
      }
      // A face of a duct under the pointer, lit (lot EXTRUDE-1): pressed and pulled, it grows.
      if (!event.buttons && !drawing) joinHover = undefined;
      if (!event.buttons && !drawing && !drag && !press && !picking && !rising) {
        const gate = gates.under(event.clientX, event.clientY);
        if (gates.hover(gate)) drawGuides();
        const face = gate ? undefined : under(event.clientX, event.clientY).face;
        const key = (item?: DuctFace) => (item ? `${item.id}:${item.kind}:${item.index}:${item.anchor.join(',')}` : '');
        if (key(face) !== key(faceHover)) {
          faceHover = face;
          drawGuides();
        }
      } else if (faceHover && (drawing || drag || press)) faceHover = undefined;
      return moveRest(event);
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (gates.up(event, keep)) return true;
      if (rising && event.pointerId === rising.pointer) {
        const done = rising;
        rising = undefined;
        delete canvas()?.dataset.ductLifted;
        const height = keep && done.started ? heightAt(done.place, event.clientX, event.clientY) : undefined;
        if (height !== undefined) raised(done.place, Math.round((height - done.from) / 0.05) * 0.05, done.landing);
        else refresh();
        return true;
      }
      if (pull && event.pointerId === pull.pointer) {
        const done = pull;
        pull = undefined;
        faceHover = undefined;
        drawing = undefined;
        hover = undefined;
        delete canvas()?.dataset.ductPull;
        if (!keep) {
          refresh();
          return true;
        }
        const reached = joinHover;
        joinHover = undefined;
        if (done.started && done.join && reached) {
          drawing = done.join;
          join(reached);
          if (drawing) {
            drawing = undefined;
            selected = done.face.id;
            refresh();
          }
        } else if (done.started) pulled(done.face, done.length);
        else {
          // Pressed and released in place: a click on the duct (its end's opening: that end).
          const clicked = clickDuct(done.x, done.y, false);
          if (!clicked && done.face.kind === 'end') {
            const duct = ducts().find(item => item.id === done.face.id);
            if (duct) {
              if (duct.id !== selected) select(duct.id);
              point = done.face.index ? duct.points.length - 1 : 0;
              place = undefined;
              refresh();
            }
          }
        }
        return true;
      }
      return upRest(event, keep);
    },
    keyDown,
  };

  /** A click on a duct (lot CONDUITS-3): chosen, and the place clicked offers a hole, a grate, a fan or a point there. */
  function clickDuct(x: number, y: number, shift: boolean): boolean | undefined {
      const under = ductUnder(x, y);
      if (under) {
        if (under.id !== selected) select(under.id);
        point = undefined;
        place = placeOn(under.id, under.at);
        say(undefined);
        refresh();
        return true;
      }
      // The chosen duct's roof clicked where the view found no surface of it (cut away, seen
      // through): the same place on it.
      const roofed = roofPlace(x, y);
      if (roofed) {
        point = undefined;
        place = roofed;
        say(undefined);
        refresh();
        return true;
      }
      void shift;
      return undefined;
  }

  /** A drawing out of the end chosen (it makes the duct longer), or of the place clicked on it (a branch, lot CONDUITS-26); not begun yet. */
  function fromHere(): NonNullable<typeof drawing> | undefined {
    const whole = plan();
    const duct = chosen();
    if (!whole || !duct) return undefined;
    const storey = duct.storey ?? 0;
    if (point === 0 || point === duct.points.length - 1) {
      const from = duct.points[point]!;
      const level = ductLevels(duct)[point] ?? 0;
      return { storey, fixed: true, points: [[from[0], from[1]]], levels: [level], level, extend: { id: duct.id, end: point === 0 ? 0 : 1 } };
    }
    const face = place && point === undefined ? placeFace(whole, duct.id, place.side, place.at, undefined, step()) : undefined;
    if (!face) return undefined;
    return { storey, fixed: true, points: [[face.anchor[0], face.anchor[1]]], levels: [face.level], level: face.level, like: duct, from: { id: duct.id, side: face.landing ? face.index + 1 : face.index, at: face.anchor, ...(face.landing ? { landing: face.landing } : {}) } };
  }
  /** That drawing under a client point, before the click. */
  function ghostAt(x: number, y: number): typeof ghost {
    const led = fromHere();
    // An arrow in front of the floor (the duct's own stand there): clicked in place, it is the floor.
    const { grabbed } = under(x, y);
    if ((grabbed && !(led && grabbed.gizmo)) || ductUnder(x, y)) return undefined;
    drawing = led;
    const aimed = floorAt(x, y);
    drawing = undefined;
    return aimed && { drawing: led, hover: aimed.at, level: aimed.level, y: storeyElevation(plan()!, aimed.storey) + (led ? 0 : aimed.level) };
  }
  /** The floor pressed (lots CONDUITS-3, CD-7): the chosen end made longer, or a new duct begun. */
  function startDrawing(event: PointerEvent, target: HTMLCanvasElement): boolean {
      // An end chosen (lot CONDUITS-3): the floor clicked makes the duct longer from it.
      const current = chosen();
      const last = current ? current.points.length - 1 : -1;
      const led = picking || event.shiftKey ? undefined : fromHere();
      const wall = picking || event.shiftKey ? undefined : wallAt(event.clientX, event.clientY, current && (point === 0 || point === last) ? current : undefined);
      // A place of it chosen (lot CONDUITS-26): the floor clicked leads a branch out of it, at its height.
      if (led && (led.extend || !wall)) {
        const found = floorAt(event.clientX, event.clientY);
        if (!found) return false;
        drawing = led;
        if (wall) {
          const reached = joinAt(event.clientX, event.clientY);
          if (reached && 'points' in reached) join(reached);
          else {
            if (reached) say(reached.reason);
            drawing = undefined;
            refresh();
          }
          return true;
        }
        // Aimed again now that it is drawn from that end: a floor upstairs may be under the pointer.
        const aimed = floorAt(event.clientX, event.clientY) ?? found;
        const ahead = pointsTo(aimed.at, aimed.level);
        hover = undefined;
        if ('points' in ahead) lay(ahead);
        else if (led.from) {
          drawing = undefined;
          say(ahead.reason);
          drawGuides();
          return true;
        }
        if (led.from) selected = undefined;
        if ('reason' in ahead) say(ahead.reason);
        else say('Cliquez la suite du conduit ; double-clic, Entrée ou le dernier point recliqué pour finir, Échap pour annuler.', 'info');
        refresh();
        return true;
      }
      // Lot CD-7: the floor (or the void around the rooms) pressed lays a new duct at once, no
      // button first; Maj + clic keeps sliding the view.
      if (picking || event.shiftKey) return false;
      // A wall (CONDUITS-22): the duct begins there, through it; the next click says on which side it goes.
      if (wall) {
        target.setPointerCapture(event.pointerId);
        selected = undefined;
        point = undefined;
        drawing = { storey: wall.storey, fixed: true, points: [wall.axis === 'x' ? [wall.along, wall.line] : [wall.line, wall.along]], levels: [wall.level], level: wall.level, wall };
        press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, straight: false };
        hover = undefined;
        wallHover = undefined;
        say(`Départ dans le mur, ${spotWords(wall)}. Cliquez où va le conduit, devant ou derrière ce mur ; double-clic ou Entrée : une simple ouverture.`, 'info');
        refresh();
        return true;
      }
      const found = floorAt(event.clientX, event.clientY);
      if (!found) return false;
      target.setPointerCapture(event.pointerId);
      selected = undefined;
      point = undefined;
      const storey = drawStorey ?? found.storey;
      drawing = { storey, ...(drawStorey !== undefined ? { fixed: true } : {}), points: [found.at], levels: [found.level + startLevel], level: found.level + startLevel };
      press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, straight: false };
      hover = undefined;
      say('Glissez pour un conduit droit, ou lâchez et cliquez les points suivants.', 'info');
      refresh();
      return true;
  }
  /** An end of a duct dragged over a wall square to its last side: where it goes on that wall, and its height there. */
  function slideOnWall(whole: FloorPlan, duct: PlanDuct, index: number, x: number, y: number): { at: Point; level: number; spot: WallSpot } | undefined {
    const last = duct.points.length - 1;
    if (index !== 0 && index !== last) return undefined;
    const next = duct.points[index ? last - 1 : 1]!;
    const own = duct.points[index]!;
    const spot = wallAt(x, y, duct, { at: next, level: ductLevels(duct)[index ? last - 1 : 1]! });
    const k = spot?.axis === 'x' ? 1 : 0;
    // Its last side goes across that wall.
    if (!spot || Math.abs(own[1 - k]! - next[1 - k]!) > 1e-6) return undefined;
    const reached = reachWall([[...next]], spot, ductWidth(duct));
    if ('reason' in reached) return undefined;
    const end = reached.added.at(-1)!;
    const up = storeyElevation(whole, spot.storey) - storeyElevation(whole, duct.storey ?? 0);
    return { at: end, level: clampIn(duct.storey ?? 0, spot.level + up), spot };
  }
  function moveRest(event: PointerEvent): boolean {
      if (!open) return false;
      // Lot CD-7: the press dragged is a straight duct, along the axis the pointer follows most.
      if (press && event.pointerId === press.pointer && drawing) {
        if (!press.straight && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) press.straight = true;
        if (press.straight) {
          // Over another duct or a wall: it reaches it.
          const reached = joinAt(event.clientX, event.clientY);
          joinHover = reached && 'points' in reached && reached.spot !== drawing.wall ? reached : undefined;
          const whole = plan();
          const { origin, direction } = ray(event.clientX, event.clientY);
          const start = drawing.points[0]!;
          const aimed = floorAt(event.clientX, event.clientY);
          const at = aimed?.level === drawing.level ? whole && onLevel(origin, direction, storeyElevation(whole, drawing.storey), step()) : aimed?.at;
          hoverLevel = aimed?.level;
          if (drawing.wall) hover = aimed?.at;
          else if (at) hover = Math.abs(at[0] - start[0]) >= Math.abs(at[1] - start[1]) ? [at[0], start[1]] : [start[0], at[1]];
          drawGuides();
        }
        return true;
      }
      const whole = plan();
      const duct = chosen();
      if (drag && event.pointerId === drag.pointer && whole && duct) {
        const { origin, direction } = ray(event.clientX, event.clientY);
        if (drag.move) {
          const hit = rayAxis(origin as Vec3, direction as Vec3, drag.move.centre, drag.move.axis);
          if (hit) {
            const grain = drag.move.axis === 'y' ? 0.05 : step();
            let by = Math.round((hit.t - drag.move.from) / grain) * grain;
            if (drag.move.axis === 'y') {
              // Kept between the ground and the top of the building.
              const levels = ductLevels(duct);
              const moving = drag.move.indices.length ? drag.move.indices.map(index => levels[index] ?? 0) : levels;
              by = Math.min(topLevel(whole, duct.storey ?? 0) - Math.max(...moving), Math.max(-storeyElevation(whole, duct.storey ?? 0) - Math.min(...moving), by));
            }
            drag.move.by = Math.round(by * 1000) / 1000;
            drag.moved = true;
          }
          drawGuides();
          return true;
        }
        if (drag.rise) {
          const centre = ductCentre(ductHandles(whole, duct));
          const value = alongAxis(origin, direction, centre, 1, 0.05);
          if (value !== undefined) {
            const floor = Math.min(...ductLevels(duct));
            const top = Math.max(...ductLevels(duct));
            // Kept between the ground and the top of the building, on a 5 cm step.
            drag.rise.by = Math.round(Math.min(topLevel(whole, duct.storey ?? 0) - top, Math.max(-storeyElevation(whole, duct.storey ?? 0) - floor, value - drag.rise.from)) * 20) / 20;
            drag.moved = true;
          }
          drawGuides();
          return true;
        }
        if (drag.whole) {
          const centre = ductCentre(ductHandles(whole, duct));
          const level = onLevel(origin, direction, centre[1], step());
          if (level) {
            drag.to = level;
            drag.moved = true;
          }
          drawGuides();
          return true;
        }
        const { points, levels } = shownShape(duct);
        const handle = ductHandles(whole, duct, points, levels)[drag.index]!;
        const lift = ductBase(whole, duct) + ductHeight(duct) + DUCT.shell + HANDLE_LIFT;
        if (event.shiftKey || drag.lock === 1) {
          const value = alongAxis(origin, direction, handle, 1, 0.05);
          if (value !== undefined) {
            drag.level = clampIn(duct.storey ?? 0, value - lift);
            drag.lifted = drag.moved = true;
          }
        } else {
          drag.lifted = false;
          // One of its ends over a wall (CONDUITS-22): it slides on it, brought onto what is there.
          const slid = drag.insert === undefined && drag.lock === undefined ? slideOnWall(whole, duct, drag.index, event.clientX, event.clientY) : undefined;
          wallHover = slid?.spot;
          if (slid) {
            drag.to = slid.at;
            drag.level = slid.level;
            drag.slid = true;
            drag.moved = true;
            drawGuides();
            return true;
          }
          if (drag.level !== undefined && drag.slid) delete drag.level;
          const level = onLevel(origin, direction, handle[1], step());
          if (level) {
            // X or Z pressed while dragging (lot POINTS-1): the point keeps its other coordinate.
            const from = drag.insert === undefined ? duct.points[drag.index]! : drag.start;
            drag.to = drag.lock === 0 ? [level[0], from[1]] : drag.lock === 2 ? [from[0], level[1]] : level;
            drag.moved = true;
          }
        }
        drawGuides();
        return true;
      }
      // Drawing with Maj held (greg 2026-12-20): the next point stays where it is and rises or goes
      // down with the pointer, along its vertical line.
      if (drawing && event.shiftKey && !event.buttons) {
        const whole = plan();
        hoverLevel = undefined;
        const at = lifting ?? hover ?? floorAt(event.clientX, event.clientY)?.at;
        if (whole && at) {
          lifting = at;
          hover = at;
          const base = storeyElevation(whole, drawing.storey);
          const { origin, direction } = ray(event.clientX, event.clientY);
          const hit = rayAxis(origin as Vec3, direction as Vec3, [at[0], base, at[1]], 'y');
          if (hit) {
            const level = clampIn(drawing.storey, Math.round((hit.t - height - DUCT.shell - HANDLE_LIFT) / 0.05) * 0.05);
            if (Math.abs(level - drawing.level) > 1e-6) {
              setDrawLevel(level);
              refresh();
            } else drawGuides();
          }
          return true;
        }
      }
      if (lifting && !event.shiftKey) lifting = undefined;
      // A duct chosen: a wall still takes an end, its own when one is chosen (CONDUITS-22).
      if (!drawing && selected && !picking && !event.buttons) {
        const last = (duct?.points.length ?? 0) - 1;
        const next = faceHover ? undefined : wallAt(event.clientX, event.clientY, point === 0 || point === last ? duct : undefined);
        const led = next || faceHover ? undefined : ghostAt(event.clientX, event.clientY);
        if (JSON.stringify(next) !== JSON.stringify(wallHover) || String(led?.hover) !== String(ghost?.hover)) {
          wallHover = next;
          ghost = led;
          drawGuides();
        }
      }
      // Drawing, or ready to (lot CD-7: nothing chosen), the cross follows the pointer.
      if ((drawing || (!selected && !picking)) && !event.buttons) {
        const before = hover;
        const level = hoverLevel;
        // Over another duct or a wall (CONDUITS-21, 22): lit, with the way there.
        const keyOf = () => JSON.stringify([joinHover?.id, joinHover?.points, joinHover?.level, wallHover, hoverWrong]);
        const was = keyOf();
        const reached = drawing ? joinAt(event.clientX, event.clientY) : undefined;
        joinHover = reached && 'points' in reached ? reached : undefined;
        hoverWrong = reached && 'reason' in reached ? reached.reason : undefined;
        wallHover = drawing || faceHover ? undefined : wallAt(event.clientX, event.clientY);
        const found = joinHover || wallHover || faceHover ? undefined : floorAt(event.clientX, event.clientY);
        if (was !== keyOf()) drawGuides();
        hover = found?.at;
        hoverLevel = found?.level;
        hoverY = found && !drawing ? storeyElevation(plan()!, found.storey) + found.level : 0;
        if (hover?.[0] !== before?.[0] || hover?.[1] !== before?.[1] || hoverLevel !== level) drawGuides();
      }
      return false;
  }
  function upRest(event: PointerEvent, keep: boolean): boolean {
      if (press && event.pointerId === press.pointer) {
        const done = press;
        press = undefined;
        if (!keep) {
          cancel();
          return true;
        }
        const start = drawing?.points[0];
        if (done.straight && drawing && joinHover) {
          const reached = joinHover;
          hover = undefined;
          join(reached);
          if (drawing) {
            drawing = undefined;
            refresh();
          }
          return true;
        }
        // Dragged far enough: the straight duct is laid at once (one undo step).
        if (done.straight && drawing && start && hover && Math.hypot(hover[0] - start[0], hover[1] - start[1]) >= DUCT.width - 1e-6) {
          const straight = drawing.wall ? leaveWall(drawing.wall, hover, drawnWidth(), true) : undefined;
          const ahead = straight && 'start' in straight ? { kept: 1, points: straight.added, levels: [drawing.level], start: straight.start } : pointsTo(hover, hoverLevel ?? drawing.level);
          if (drawing.wall) drawing.mouths = [true, false];
          lay('points' in ahead ? ahead : { kept: drawing.points.length, points: [[hover[0], hover[1]]], levels: [drawing.level] });
          hover = undefined;
          finish();
          // Refused (its reason shown): nothing half-drawn stays behind.
          if (drawing) {
            drawing = undefined;
            refresh();
          }
          return true;
        }
        hover = undefined;
        if (drawing?.wall && !done.straight) {
          refresh();
          return true;
        }
        say(done.straight ? 'Trop court pour un conduit : cliquez le point suivant, ou glissez plus loin.' : 'Cliquez le point suivant : les coins se posent à angle droit. Double-clic ou Entrée pour finir, Échap pour annuler.', done.straight ? 'error' : 'info');
        refresh();
        return true;
      }
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      wallHover = undefined;
      const duct = chosen();
      // An arrow pressed but not dragged (lot CONDUITS-6): a click on the duct under it after all.
      if (keep && duct && done.move && !done.moved) {
        const under = ductUnder(done.move.x, done.move.y) ?? roofPlace(done.move.x, done.move.y);
        if (under) {
          if ('id' in under && under.id !== selected) select(under.id);
          point = undefined;
          place = 'id' in under ? placeOn(under.id, under.at) : under;
          say(undefined);
        } else if (fromHere() && event.target instanceof HTMLCanvasElement) {
          startDrawing(event, event.target);
          return true;
        }
        refresh();
        return true;
      }
      if (!keep || !duct || (!done.moved && done.insert === undefined)) {
        refresh();
        return true;
      }
      if (done.move) {
        const { axis, by, indices } = done.move;
        if (Math.abs(by) < 1e-6) refresh();
        else if (!indices.length && axis === 'y') shiftLevels(by);
        else if (!indices.length) {
          edit(all => moveDuct(all, duct.id, axis === 'x' ? by : 0, axis === 'z' ? by : 0));
          refresh();
        } else {
          const shape = movedGroup(duct.points, ductLevels(duct), indices, axis, by);
          edit(all => layAt(all, duct, shape.levels, shape.points));
          refresh();
        }
        return true;
      }
      if (done.rise) {
        if (Math.abs(done.rise.by) > 1e-6) shiftLevels(done.rise.by);
        else refresh();
        return true;
      }
      if (done.whole) {
        const [dx, dz] = done.to ? [done.to[0] - done.start[0], done.to[1] - done.start[1]] : [0, 0];
        if (Math.abs(dx) > 1e-6 || Math.abs(dz) > 1e-6) edit(all => moveDuct(all, duct.id, dx, dz));
        refresh();
        return true;
      }
      const ok = edit(all => {
        let current = all;
        let index = done.index;
        if (done.insert !== undefined) {
          const added = insertDuctPoint(current, duct.id, done.insert, done.start);
          if ('reason' in added) return added;
          current = added.plan;
          index = added.index;
        }
        if (done.to && (done.to[0] !== done.start[0] || done.to[1] !== done.start[1])) {
          const moved = moveDuctPoint(current, duct.id, index, done.to);
          if ('reason' in moved) return moved;
          current = moved.plan;
        }
        if (done.level !== undefined) {
          const now = current.ducts.find(item => item.id === duct.id)!;
          const levels = ductLevels(now).map((value, at) => (at === index ? done.level! : value));
          const lifted = layAt(current, now, levels);
          if ('reason' in lifted) return lifted;
          current = lifted.plan;
        }
        return { plan: current };
      });
      if (!ok && done.insert !== undefined) {
        point = undefined;
        // No room for a point there, and none pulled: a click on that place of the duct (lot CONDUITS-17).
        if (!done.moved) {
          place = placeOn(duct.id, done.start);
          say(undefined);
        }
      }
      refresh();
      return true;
  }
  function keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      const key = event.key.toLowerCase();
      if (drawing) {
        if (key === 'enter') finish();
        else if (key === 'escape') cancel();
        else if (key === 'backspace') {
          dropLast();
        } else {
          // Page↑ / Page↓: the next point higher or lower (lot CONDUITS-1, the Lab's keys of points).
          const nudge = nudgeOf(event);
          if (!nudge || nudge.axis !== 1) return false;
          setDrawLevel(drawing.level + nudge.delta);
          say(`Point suivant à ${metres(drawing.level)} du sol.`, 'info');
          refresh();
        }
        return true;
      }
      // X, Y or Z while dragging a point (lot POINTS-1): it is held on that axis (again: free).
      const lock = drag && !drag.whole && !event.ctrlKey && !event.metaKey ? lockOf(key) : undefined;
      if (drag && lock !== undefined) {
        drag.lock = toggledLock(drag.lock, lock);
        say(drag.lock === undefined ? undefined : `Point tenu sur l’axe ${AXIS_NAMES[drag.lock]} (${AXIS_NAMES[drag.lock]} encore : libre).`, 'info');
        drawGuides();
        return true;
      }
      // Page↑ / Page↓: the chosen point up or down 5 cm (Alt: 1 cm), seen from above too; arrows: X and Z.
      const duct = chosen();
      const nudge = nudgeOf(event);
      if (duct && point !== undefined && nudge && !drag && !event.ctrlKey && !event.metaKey) {
        const index = point;
        if (nudge.axis === 1) {
          setLevel(index, (ductLevels(duct)[index] ?? 0) + nudge.delta);
          return true;
        }
        {
          const from = duct.points[index]!;
          const to: Point = nudge.axis === 0 ? [Math.round((from[0] + nudge.delta) * 1000) / 1000, from[1]] : [from[0], Math.round((from[1] + nudge.delta) * 1000) / 1000];
          edit(all => moveDuctPoint(all, duct.id, index, to));
          refresh();
          return true;
        }
      }
      // No point chosen: Page↑ / Page↓ lift or lower the whole duct (lot CONDUITS-5).
      if (duct && point === undefined && nudge?.axis === 1 && !drag && !event.ctrlKey && !event.metaKey) {
        shiftLevels(nudge.delta);
        return true;
      }
      if (selected && point !== undefined && (key === 'delete' || key === 'backspace')) {
        removePoint();
        return true;
      }
      if (gateChosen() && (key === 'delete' || key === 'backspace')) return gates.removeChosen();
      // No point chosen: Suppr takes the whole duct out (lot CD-6).
      if (selected && point === undefined && key === 'delete') {
        removeChosen();
        return true;
      }
      if (picking && key === 'escape') {
        picking = undefined;
        say(undefined);
        refresh();
        return true;
      }
      // Échap lets the end, point or place go first, then the duct (lot CONDUITS-3).
      if (selected && key === 'escape' && (point !== undefined || place || picked.size || gateChosen())) {
        gates.choose(undefined);
        point = undefined;
        picked = new Set();
        place = undefined;
        say(undefined);
        refresh();
        return true;
      }
      if (selected && key === 'escape') {
        select(undefined);
        return true;
      }
      return false;
  }

}
