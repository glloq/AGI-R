/**
 * « Pièces », a tool of « Outils › Architecture » (lot PIECES-1, note 19 of greg, 2026-12-16): the
 * rooms of the floor plan created, reshaped and moved in the 3D view, where the author sees them.
 * Same data (`floorPlan`) and same operations as the plan's window (floor-plan-ops.ts,
 * floor-plan.ts), so the plan keeps showing and editing everything (q. 840: its editing stays until
 * this tool does it all).
 *
 * - « Choisir » : a click on a floor chooses its room; dragging the floor moves the room (its doors,
 *   pillars, lamps go with it), dragging a wall moves that wall (both rooms grow or shrink), dragging
 *   a pillar moves it. Nothing is rebuilt while dragging: an outline shows where it goes; the room is
 *   rebuilt once on release (one step of undo).
 * - « Nouvelle pièce » : a drag on the ground draws a rectangle (the plan's pen: from inside a room
 *   outwards it grows, from outside into it it is notched, wall to wall it is split).
 * - « Pilier » : a click in a room adds a pillar.
 */
import { FLOOR_ZONE, newFloorZone } from '../content/floor-zones';
import { partLengths } from '../content/wall-openings';
import { mountOpenings } from './wall-openings-panel';
import type { Entity, FloorPlan, Room } from '../content/room';
import { parsedPlan } from '../content/parsed-plan';
import { numberedName } from '../content/numbered-name';
import { OPENING_DEFAULTS, type PillarShape } from '../content/floor-plan-data';
import { floorPlanSchema } from '../content/room';
import { partitionHeight, rebuiltByPlan, checkFloorPlan, movePillar, planSegments, roomAt, MAX_ELEVATION, MAX_ROOM_HEIGHT, ROOM_ELEVATIONS, ROOM_HEIGHTS, ROOM_RAISES, roomHeight, roomRaise, isLeaf, leadsNowhere, restyleDoor, roomRects, wallAt, withRoomHeight, withRoomRaise, type WallRun } from '../content/floor-plan';
import { addStoreyOnTop, glueRoomMove, MAX_STOREYS, nearCorner, planOutline, rectBetween, wallPreview, removeTopStorey, removeWall, roomBeside, snapToWalls, wallRooms, type CoreWay, type RoomLink } from '../content/rooms-in-view';
import { planElementOf, type PlanElement } from '../content/floor-plan-element';
import { planFromShell, withFloorPlan } from '../content/plan-from-shell';
import { stackRoom } from '../content/room-stack';
import { movedPart, roomLevelsNote, roomTopStorey, setRoomCeiling, setRoomElevation, setStoreyHeight, storeyAtHeight } from '../content/room-levels';
import { roomFloorY } from '../content/room-rects';
import { storeyOfEntity, storeyOfView } from '../content/storey-view';
import { editStairs, movePartition, moveStairs, partitionOfEntity, removePartition, removeStairs, setStairsType, stairsOfEntity, turnStairs, type PlanStairs } from '../content/stairs-in-view';
import { interpretPartition, interpretPolygon, interpretStroke, nextId } from '../content/floor-plan-ops';
import { OPENING_NEEDS_LEAF, openingCommanded, openingPart, openingThrough, planDoorOf, withoutOpening } from '../content/plan-openings';
import { nextCorner } from '../content/plan-rects';
import { stairsShape, storeyCount, storeyElevation, storeyHeight, storeyLabel, storeyPlan, tallRoomOf, withStorey } from '../content/floor-plan-storeys';
import { hatchProblems } from '../content/floor-plan-hatches';
import { addLift, DOOR_TIME, liftFrom, servedStoreys } from '../content/floor-plan-lifts';
import { addWell, voidProblems } from '../content/floor-plan-voids';
import { addCore, CORE_KINDS, coreNeedsIn, coreRectAt, coreSpot, coreTops, coreWays, fitsIn, isShaft, nextDirection, overlapsRooms, planCores, removeCore, setCoreTop, setCoreTwoWay, wayInto, type Climber, type CoreKind, type Direction } from '../content/stair-cores';
import { pickHit } from '../runtime/editor-pick';
import { mountRoomCard } from './room-tool-card';
import { mountRoomParts } from './room-tool-parts';
import { mountRoomVolume } from './room-tool-volume';
import { copyRoom } from '../content/room-copy';
import { addToPan, type WallScope } from './wall-card';
import { mountViewMarks } from './view-marks';
import { openingSpot, panAt, panRooms } from '../content/wall-pans';
import { movePile, movePileWall, pileLabel, pileOf, removePile, resizePile, setSharedOpening, setVolume, sharedOpenings, volumeOf, withoutRoom, withPileLook } from '../content/room-pile';
import { mountLevelPart } from './room-tool-level';

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };
type Rect = { readonly x: number; readonly z: number; readonly width: number; readonly depth: number };

export interface RoomHost {
  /** Says a refusal over the view too, where the author is clicking (docs/190). */
  refused?(text: string): void;
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  grid(): number;
  guides(segments: readonly Guide[]): void;
  project(point: Vec3): readonly [number, number];
  /** The handles drawn as balls over everything (the Lab's 3D points, lot POINTS-1). */
  handles?(list: readonly { readonly at: Vec3; readonly color: readonly [number, number, number]; readonly size: number }[]): void;
  /** Hides these objects in the editor while the tool works (the storeys above the one drawn on, the objects); [] shows them again. */
  hide?(ids: readonly string[]): void;
  /** Brings the camera's pivot to this height (PIECES-4: the storey chosen), where it was in X and Z. */
  viewHeight?(y: number): void;
  /** The height of the camera's pivot: the storey the author looks at (PIECES-26). */
  pivotHeight?(): number | undefined;
  /** Keeps the floors of the storey at this height in sight, the camera where it is (PIECES-26). */
  showFloors?(y: number): void;
  /** Whether the view draws this object: what its own controls hide or cut away lets the click through (PIECES-26). */
  shown?(id: string): boolean;
  /** Whether the storey at that height is shown (« Étage seul »). */
  inSight?(y: number): boolean;
  /** Brings this place into the view, from as far as it takes to see it whole, never nearer (PIECES-25) unless `near` asks to fill the view with it. */
  viewWhole?(centre: Vec3, radius: number, near?: boolean): void;
  /** Chooses an object in the view and the inspector (PIECES-21: every setting of an opening). */
  select?(id: string): void;
  /** Shows what the tool has chosen in the inspector, in place of the level's summary; nothing: gives the inspector back (FINITION-1). */
  inspect?(settings: HTMLElement | undefined): void;
}

export type RoomMode = 'pick' | 'room' | 'shape' | 'partition' | 'pillar' | 'zone' | 'stairs' | 'hatch' | 'well' | 'lift' | 'core';
/**
 * What the tool shows (CONSTRUIRE-4, ESC-1): « Pièces » shapes rooms, walls, pillars, holes; « Escaliers
 * et ascenseurs » the ways between storeys (stair cores over several storeys, stairs, lifts).
 */
export type RoomSection = 'rooms' | 'climb';
const CLIMB_MODES: readonly RoomMode[] = ['pick', 'core', 'stairs', 'lift'];
const ROOM_MODES: readonly RoomMode[] = ['pick', 'room', 'shape', 'partition', 'pillar', 'zone', 'hatch', 'well'];
/** One line under the tool, the rest on hover. */
const SHORT_HELP: Record<RoomSection, string> = {
  rooms: 'Dans la vue : cliquez une pièce pour la choisir, glissez son sol ou un mur.',
  climb: 'Une cage collée au mur d’une pièce relie les étages choisis.',
};
const HELP: Record<RoomSection, string> = {
  rooms: 'Les pièces du niveau dans la vue : cliquez un sol pour choisir sa pièce, glissez le sol pour la déplacer, glissez un mur pour l’avancer ou le reculer, glissez un pilier pour le déplacer.',
  climb: 'Relier les étages : une cage d’escalier, à tapis roulant ou d’ascenseur se colle au mur d’une pièce et monte sur tous les étages choisis (une pièce à chaque étage, reliée aux pièces voisines) ; un escalier ou un ascenseur simple relie un étage au suivant.',
};

const CHOSEN = [0.95, 0.76, 0.19] as const;
const DRAFT = [0.3, 0.85, 0.55] as const;
const BAD = [0.95, 0.3, 0.25] as const;
const LIFT = 0.03;
const EPS = 1e-6;
const PILLAR = 0.3;
/** Pixels around the chosen room's handle that still grab it. */
const GRAB = 16;
const HANDLE = [0.3, 0.9, 0.55] as const;
/** The height handle of the chosen room (PIECES-5): a blue ball at the middle of its ceiling. */
const HEIGHT_HANDLE = [0.35, 0.65, 1] as const;
/** The handle that sets the chosen room higher or lower (PIECES-23): an orange ball on the edge of its floor. */
const ELEVATION_HANDLE = [1, 0.6, 0.2] as const;
/** The floor outline and corners of the storey drawn on (PIECES-17). */
const OUTLINE = [0.45, 0.8, 1] as const;
/** At most this many corner balls (the view draws 64 handles). */
const CORNERS = 56;
const LINKS: readonly (readonly [RoomLink, string])[] = [['none', 'Murs pleins'], ['passage', 'Passage'], ['door', 'Porte']];
/** Kinds of stairs (lots ES-1 to ES-3): the humanoid's, the robot's, the tank's stairwells. */
const STAIR_KINDS = [['human', 'Marches humaines (humanoïde seul)'], ['robot', 'Marches du robot (tous les modes)'], ['spiral', 'Cage du tank en spirale'], ['switchback', 'Cage du tank en lacets']] as const;
const SIDE_KINDS = [['auto', 'auto'], ['none', 'rien'], ['rail', 'rambarde'], ['wall', 'mur']].map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const metres = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
/** Steps of the drawing grid (0: the view's own step). */
const ROOM_GRIDS: readonly (readonly [number, string])[] = [[0, 'celle de la vue'], [1, '1 m'], [0.5, '50 cm'], [0.25, '25 cm'], [0.1, '10 cm']];
const GRID_KEY = 'agi-r-room-grid';
const storedGrid = () => {
  try { return localStorage.getItem(GRID_KEY) ?? ''; } catch { return ''; }
};
const snapTo = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);
const fixed = (value: number) => Math.round(value * 1000) / 1000;

/** The outline of rectangles at a height: four sides each. */
export function rectOutline(rects: readonly Rect[], y: number, color: Guide['color']): Guide[] {
  return rects.map(item => {
    const [x0, z0, x1, z1] = [item.x, item.z, item.x + item.width, item.z + item.depth];
    return { color, points: [x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0] };
  });
}

/**
 * The way into a shaft about to be laid (docs/252), at the height `y`: its opening in the wall, a thick
 * stroke, and an arrow through it both ways, for it is the way in and out on every storey.
 */
function wayMarks(way: CoreWay, direction: Direction, y: number): number[] {
  const sign = direction[0] === '+' ? 1 : -1;
  const half = way.width / 2;
  // `inwards` from the wall, `across` along it, from the middle of the opening.
  const at = (inwards: number, across: number) => (way.axis === 'z' ? [way.x + sign * inwards, y, way.z + across] : [way.x + across, y, way.z + sign * inwards]);
  const line = (a: number, b: number, c: number, d: number) => [...at(a, b), ...at(c, d)];
  const head = half * 0.6;
  return [
    ...[-0.05, 0, 0.05].flatMap(depth => line(depth, -half, depth, half)), ...line(-0.6, 0, 0.6, 0),
    ...line(0.6, 0, 0.6 - head, head), ...line(0.6, 0, 0.6 - head, -head), ...line(-0.6, 0, head - 0.6, head), ...line(-0.6, 0, head - 0.6, -head),
  ];
}

/** A new plan only when it adds no problem to the plan's check: else the problem it adds. */
export function checked(before: FloorPlan, after: FloorPlan): { plan: FloorPlan } | { reason: string } {
  const old = new Set(checkFloorPlan({ ...before, stairs: [] }));
  const added = checkFloorPlan({ ...after, stairs: [] }).filter(issue => !old.has(issue));
  return added.length ? { reason: added[0]! } : { plan: after };
}

/** Removes a room of a storey's plan, with its pillars, interior walls and lamps (as the plan's « Suppr »). */
export function removeRoom(plan: FloorPlan, roomId: string): { plan: FloorPlan } | { reason: string } {
  const gone = plan.rooms.find(item => item.id === roomId);
  if (!gone) return { reason: 'Cette pièce n’existe plus.' };
  if (plan.rooms.length < 2) return { reason: 'Un étage garde au moins une pièce.' };
  return { plan: floorPlanSchema.parse(withoutRoom(plan, roomId)) };
}

/**
 * Adds a floor hatch at (x, z) of storey `storey` of the whole plan (lot PIECES-2): down to the
 * storey below; refused on the ground storey, outside a room or over no room.
 */
export function addHatch(plan: FloorPlan, storey: number, x: number, z: number): { plan: FloorPlan; id: string } | { reason: string } {
  if (storey < 1) return { reason: 'Une trappe de sol mène à l’étage du dessous : posez-la à un étage.' };
  const hatches = plan.hatches ?? [];
  const id = nextId('trappe', hatches);
  const next = floorPlanSchema.parse({ ...plan, hatches: [...hatches, { id, storey, x: fixed(x), z: fixed(z) }] });
  const issue = hatchProblems(next).find(item => item.startsWith(`${numberedName('Trappe', id)} :`));
  return issue ? { reason: issue } : { plan: next, id };
}

/**
 * Stairs up to the storey above (note 22, as the plan's stairs tool PL-6a): in the room clicked,
 * along its longer side, rising towards its middle, 1 m wide. Refused on the top storey, outside a
 * room, or where the plan's check finds a problem with them.
 */
export function addStairs(whole: FloorPlan, storey: number, storeyOnly: FloorPlan, x: number, z: number, steps: 'human' | 'robot' = 'human', towards?: Direction): { plan: FloorPlan; id: string } | { reason: string } {
  if (storey + 1 >= storeyCount(whole)) return { reason: 'Escalier : ajoutez d’abord un étage au-dessus (bouton « ＋ Étage » en haut de l’outil).' };
  const direction = towards ?? autoDirection(storeyOnly, x, z);
  if (!direction) return { reason: 'Escalier : cliquez dans une pièce.' };
  const id = nextId('escalier', [...whole.stairs, ...storeyOnly.stairs]);
  const next = floorPlanSchema.parse({ ...storeyOnly, stairs: [...storeyOnly.stairs, { id, x: fixed(x), z: fixed(z), direction, width: 1, steps }] });
  const issue = checkFloorPlan(withStorey(whole, storey, next)).find(problem => problem.startsWith('Escalier'));
  return issue ? { reason: issue } : { plan: next, id };
}

/** The way stairs laid at a point climb when the author did not turn them: along the room, away from its nearer end. */
export function autoDirection(storeyOnly: FloorPlan, x: number, z: number): Direction | undefined {
  const inside = roomAt(storeyOnly, x, z);
  if (!inside) return undefined;
  const alongX = inside.width >= inside.depth;
  const centre = alongX ? inside.x + inside.width / 2 : inside.z + inside.depth / 2;
  return alongX ? (x <= centre ? '+x' : '-x') : (z <= centre ? '+z' : '-z');
}
/**
 * What reaches the storey above, laid from the top one (CONTROLE-1): that storey is added with it, over
 * the room clicked, in one step of undo, as « Cage d’escalier » already does; nothing when it is refused.
 */
export function withStoreyAbove<T extends { plan: FloorPlan }>(whole: FloorPlan, storey: number, x: number, z: number, lay: (whole: FloorPlan) => T | { reason: string }): T | { reason: string } {
  const under = storey + 1 < storeyCount(whole) ? undefined : roomAt(storeyPlan(whole, storey), x, z);
  if (!under) return lay(whole);
  const up = addStoreyOnTop(whole, under.id);
  return 'reason' in up ? up : lay(up.plan);
}
/** Simple stairs laid in the whole plan, its storey above added when missing. */
export function addStairsUp(whole: FloorPlan, storey: number, x: number, z: number, steps: 'human' | 'robot' = 'human', towards?: Direction): { plan: FloorPlan; id: string } | { reason: string } {
  return withStoreyAbove(whole, storey, x, z, all => {
    const made = addStairs(all, storey, storeyPlan(all, storey), x, z, steps, towards);
    return 'reason' in made ? made : { plan: withStorey(all, storey, made.plan), id: made.id };
  });
}
/**
 * Where simple stairs go for a click (CONTROLE-1): there and along their room, else the nearest place
 * and way the plan takes, up to 2.5 m back; a click near the middle was refused with room enough
 * beside. `towards`: the way the author turned them, kept. Nothing fits: the click itself, said refused.
 */
export function stairsSpot(whole: FloorPlan, storey: number, x: number, z: number, steps: 'human' | 'robot' = 'human', towards?: Direction): { x: number; z: number; direction: Direction } | undefined {
  const along = autoDirection(storeyPlan(whole, storey), x, z);
  if (!along) return undefined;
  const ways = towards ? [towards] : [along, ...(['+x', '-x', '+z', '-z'] as const).filter(way => way !== along)];
  // The storey above, when it has to come with them, is the same for every try.
  const under = storey + 1 < storeyCount(whole) ? undefined : roomAt(storeyPlan(whole, storey), x, z);
  const up = under ? addStoreyOnTop(whole, under.id) : undefined;
  const all = up && 'plan' in up ? up.plan : whole;
  for (let back = 0; back <= 2.5; back += 0.5) for (const direction of ways) {
    const shift = direction[0] === '+' ? -back : back;
    const spot = { x: fixed(direction[1] === 'x' ? x + shift : x), z: fixed(direction[1] === 'z' ? z + shift : z), direction };
    if ('id' in addStairs(all, storey, storeyPlan(all, storey), spot.x, spot.z, steps, direction)) return spot;
  }
  return { x, z, direction: ways[0]! };
}
const DIRECTION_NAMES: Record<Direction, string> = { '+x': 'vers l’est', '-x': 'vers l’ouest', '+z': 'vers le sud', '-z': 'vers le nord' };

/**
 * An interior wall dragged straight in a room (note 22): along X or Z, whichever the drag follows
 * most. Wall to wall it cuts the room in two (as the plan's walls tool).
 */
export function addPartition(storeyOnly: FloorPlan, from: Point, to: Point): { plan: FloorPlan; id: string; split: boolean } | { reason: string } {
  const end: Point = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? [to[0], from[1]] : [from[0], to[1]];
  if (Math.hypot(end[0] - from[0], end[1] - from[1]) < 0.3) return { reason: 'Cloison : glissez au moins 30 cm dans une pièce.' };
  const made = interpretPartition(storeyOnly, [from, end]);
  if (made.kind === 'interior') return { plan: made.plan, id: made.id, split: false };
  if (made.kind === 'split') return { plan: made.plan, id: made.id, split: true };
  return { reason: made.kind === 'invalid' ? made.reason : 'Cloison impossible ici.' };
}

/** Adds a square pillar of `size` m at (x, z) of a storey's plan, refused outside a room. */
export function addPillar(plan: FloorPlan, x: number, z: number, size = PILLAR, shape?: PillarShape): { plan: FloorPlan; id: string } | { reason: string } {
  if (!roomAt(plan, x, z)) return { reason: 'Un pilier se pose dans une pièce.' };
  const id = nextId('pilier', plan.pillars);
  const made = checked(plan, floorPlanSchema.parse({ ...plan, pillars: [...plan.pillars, { id, x: fixed(x), z: fixed(z), size, ...(shape && shape !== 'square' ? { shape } : {}) }] }));
  return 'reason' in made ? made : { plan: made.plan, id };
}

export function mountRoomTool(stage: HTMLElement, host: RoomHost) {
  let open = false;
  let mode: RoomMode = 'pick';
  let selected: string | undefined;
  let storey = 0;
  /** Where the next room drawn beside another one is set (PIECES-23). */
  let newElevation = 0;
  /** The room whose storey alone the gestures take, not its pile (PIECES-25). */
  let aloneFor: string | undefined;
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** A drag: what it moves, the height of its plane, where it started and where it is now. */
  let drag: { pointer: number; what: 'room' | 'wall' | 'pillar' | 'draw' | 'height' | 'elevation' | 'stairs' | 'partition'; id?: string; run?: WallRun; y: number; start: Point; to: Point; moved: boolean; height?: number; door?: { id: string; storey: number } } | undefined;
  /** Stairs or an interior wall chosen in the view (PIECES-7): set in the panel, dragged to move. */
  let chosenStairs: string | undefined;
  let chosenPartition: string | undefined;
  /** The pillar and the wall chosen in the view (PIECES-10). */
  let chosenPillar: string | undefined;
  let chosenWall: WallRun | undefined;
  /** Where along it the author clicked, whether its pan or its whole line moves, and the side whose covering is set (PIECES-27). */
  let wallAlong = 0;
  let wallScope: WallScope = 'pan';
  let wallSide: string | undefined;
  /** A lift, a hole or a hatch of the plan (CONTROLE-1), « lift ascenseur-1 »: set in the inspector like the rest. */
  let chosenPart: string | undefined;
  /** What was just laid: chosen at the next refresh. */
  const choosePart = (kind: 'lift' | 'well' | 'hatch', id: string | undefined) => { chosenPart = id && `${kind} ${id}`; };
  /** The opening chosen in the view (PIECES-21). */
  let chosenDoor: string | undefined;
  /** The corners of a room drawn angle by angle (PIECES-11), and the next one under the pointer. */
  let path: Point[] | undefined;
  let pathHover: Point | undefined;
  /** The corner under the pointer while drawing (PIECES-17): a stroke starting or ending near it snaps on it. */
  let hover: Point | undefined;
  /** Where the dragged wall's rooms go (PIECES-18), for the line last seen. */
  let preview: { line: number; rects: Rect[]; ok: boolean } | undefined;
  /** The type of the next stairs laid (PIECES-7). */
  let newSteps: NonNullable<PlanStairs['steps']> = 'human';
  /** How a room drawn against another is joined to it (PIECES-6). */
  let link: RoomLink = 'none';
  /** The same for a stair core or a lift: open by default, it is a way through (PIECES-21). */
  let coreLink: RoomLink = 'passage';
  let section: RoomSection = 'rooms';
  /** The next stair core drawn (ESC-1): its kind, who climbs it, the storey it goes up to. */
  const core: { kind: CoreKind; climber: Climber; to: number; direction: Direction; turned?: boolean } = { kind: 'landing', climber: 'robot', to: 1, direction: '+x' };
  /** The way the next simple stairs climb (ESC-2, turned with the wheel); undefined: along their room. */
  let stairDirection: Direction | undefined;
  /** What a click would lay, seen before (ESC-2): its footprint, its way up, whether the plan takes it. */
  let hoverShape: { rect: Rect; direction: Direction; ok: boolean; /** A stairwell in its shaft (docs/252): its way in, onto a room or not yet. */ way?: CoreWay; open?: boolean } | undefined;
  let lastHover: Point | undefined;
  /** Where the pointer is on the screen, for what is said beside it; the last click on a floor, for a double click (PIECES-28). */
  let pointer: Point | undefined;
  let lastClick: { room: string; time: number } | undefined;
  /** The objects hidden for the storey shaped (PIECES-4), by a key of the room's entities and the storey. */
  let hiddenKey = '';
  /** What the tool hides: the objects, and the storeys above while something is drawn or laid. The rest is the view bar's (PIECES-26). */
  const layers = { objects: false, above: true };
  let hiddenIds = new Set<string>();
  /** The storey the view was last seen on, and the one whose floors the view was asked to keep (PIECES-26). */
  let viewed: number | undefined;
  let floorsAt: number | undefined;

  const element = document.createElement('div');
  element.className = 'room-side';
  element.dataset.roomSide = '';
  element.hidden = true;
  element.innerHTML = `
    <p class="route-equipment-help" data-room-help></p>
    <div class="room-actions" role="group" aria-label="Action de la souris">
      <button type="button" class="room-pick" data-room-mode="pick" title="Choisir, déplacer une pièce, un mur ou un pilier">✥ Choisir et modifier</button>
      <div class="room-modes" role="group" aria-label="Tracer" data-room-group="draw" data-room-section="rooms"><b>Tracer</b>
      <button type="button" data-room-mode="room" data-room-section="rooms" title="Glisser sur le sol : une pièce, murs pleins par défaut (depuis une pièce vers l’extérieur : elle s’agrandit ; d’un mur au mur d’en face : une cloison)">▭ Pièce</button>
      <button type="button" data-room-mode="shape" data-room-section="rooms" title="Clic à chaque angle sur le sol : une pièce de toute forme (en L, en U…) ; le premier point ou Entrée la ferme, Retour arrière retire le dernier angle">⌐ Pièce libre</button>
      <button type="button" data-room-mode="partition" data-room-section="rooms" title="Glisser dans une pièce : une cloison droite (d’un mur au mur d’en face : la pièce est coupée en deux). Cliquer sans glisser : un mur en ligne brisée, angle par angle (Entrée ou le dernier angle pour finir)">┃ Cloison</button>
      <button type="button" data-room-mode="pillar" data-room-section="rooms" title="Un clic dans une pièce : un pilier de 30 cm">▪ Pilier</button>
      </div>
      <div class="room-modes room-modes-3" role="group" aria-label="Dans le sol" data-room-group="floor" data-room-section="rooms"><b>Dans le sol</b>
      <button type="button" data-room-mode="zone" data-room-section="rooms" title="Glisser sur le sol d’une pièce : un tapis, une piste, une pelouse, avec sa matière, sa couleur et une bordure au choix">▨ Zone</button>
      <button type="button" data-room-mode="hatch" data-room-section="rooms" title="Un clic dans une pièce d’un étage : une trappe de sol vers la pièce du dessous">⊡ Trappe</button>
      <button type="button" data-room-mode="well" data-room-section="rooms" title="Un clic dans une pièce d’étage : un trou ouvert dans le sol (2 × 2 m, plus petit s’il le faut), garde-corps compris ; R-01 qui y passe tombe à l’étage du dessous">◫ Trémie</button>
      </div>
      <div class="room-free" role="group" aria-label="Relier les étages" data-room-group="climb" data-room-section="climb">
      <button type="button" data-room-mode="core" data-room-section="climb" title="Un clic près du mur d’une pièce : la cage se colle dehors, son entrée du même côté à chaque étage">▥ Cage d’escalier</button>
      <button type="button" data-room-mode="core" data-room-core-preset="belt" data-room-section="climb" title="Un clic près du mur d’une pièce : la même cage avec des tapis roulants, qui portent R-01 vers le haut ou vers le bas selon d’où il vient">⇗ Cage à tapis roulant</button>
      <button type="button" data-room-mode="core" data-room-core-preset="lift" data-room-section="climb" title="Un clic sur le sol près d’un mur : un ascenseur dans sa gaine, sur tous les étages choisis, avec un bouton d’appel à chaque étage et un panneau d’étages dans la cabine">⇅ Ascenseur à étages</button>
      <button type="button" data-room-mode="stairs" data-room-section="climb" title="Un clic dans une pièce : un escalier vers l’étage du dessus">▤ Escalier simple</button>
      <button type="button" data-room-mode="lift" data-room-section="climb" title="Un clic dans une pièce : une plateforme d’ascenseur vers l’étage du dessus, sans gaine (le tank replié la prend aussi)">⇕ Ascenseur dans une pièce</button>
      </div>
    </div>
    <div class="room-options" data-room-options hidden>
    <label class="room-link" data-room-stairs-new-box hidden>Escalier à poser : <select data-room-stairs-new>${STAIR_KINDS.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
    <section class="room-chosen" data-room-core-box hidden>
      <h4 data-room-core-title>Cage d’escalier sur plusieurs étages</h4>
      <label data-room-core-kind-box>Type <select data-room-core-kind>${Object.entries(CORE_KINDS).filter(([value]) => value !== 'lift' && value !== 'belt').map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
      <label data-room-core-climber-box>Pour <select data-room-core-climber><option value="robot">le robot (marches du tank, ascenseur de 1,8 m)</option><option value="human">un humain (marches de 17 cm, ascenseur de 2 m)</option></select></label>
      <label title="Le nombre d’étages que la cage relie ; il se change encore une fois la cage posée.">Monte jusqu’à <select data-room-core-to></select></label>
      <p class="room-size" data-room-core-need></p>
    </section>
    <label class="room-link" data-room-link-box hidden>Pièce collée à une autre : <select data-room-link>${LINKS.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
    <label class="room-link" data-room-new-elevation-box hidden title="Pour une pièce tracée à côté d’une autre : son sol à cette hauteur, son passage en haut du mur de l’autre pièce. Aucun étage à créer.">La poser à : <select data-room-new-elevation>${ROOM_ELEVATIONS.map(value => `<option value="${value}">${value ? `${metres(value)} m de haut` : 'au sol'}</option>`).join('')}</select></label>
    <label class="room-link" data-room-grid-box title="Pas des angles, murs et cloisons tracés. « Celle de la vue » suit le pas réglé au-dessus de la vue.">Grille du tracé <select data-room-grid>${ROOM_GRIDS.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
    <label class="room-check" data-room-above-box title="Pour voir le sol de l’étage où l’on trace. Avec « Choisir », tout le niveau reste montré et se modifie"><input type="checkbox" data-room-layer="above" checked> Cacher les étages du dessus</label>
    </div>
    <p class="route-message" data-room-message hidden></p>
    <div class="room-storeys" role="group" aria-label="Étages" data-room-storeys></div>
    <section class="room-chosen" data-room-core-chosen hidden>
      <h4 data-room-core-chosen-title>Cage d’escalier choisie</h4>
      <label>Monte jusqu’à <select data-room-core-top></select></label>
      <p class="room-size">Les étages qui manquent sont ajoutés ; un étage retiré garde ses autres pièces.</p>
    </section>
    <section class="room-chosen" data-room-chosen hidden>
      <h4>Pièce choisie</h4>
      <label>Nom <input type="text" maxlength="40" data-room-name></label>
      <p class="room-size" data-room-size></p>
      <div data-room-scope-slot></div>
      <div data-room-card-head></div>
      <details class="room-card-part" data-room-openings-part><summary data-room-openings-sum></summary><div data-room-openings-slot></div></details>
      <details class="room-card-part room-measures" data-room-measures><summary title="Dans la vue, la boule bleue règle le plafond, la boule orange pose la pièce plus haut ou plus bas." data-room-measures-sum></summary>
      <div data-room-volume-slot></div>
      <label>Hauteur (m) <span class="room-height-pair"><select data-room-height aria-label="Hauteurs proposées">${ROOM_HEIGHTS.map(value => `<option value="${value}">${String(value).replace('.', ',')}</option>`).join('')}</select>
        <input type="number" min="2" max="${MAX_ROOM_HEIGHT}" step="0.1" inputmode="decimal" aria-label="Hauteur sous plafond (m)" title="Hauteur libre, de 2 à ${MAX_ROOM_HEIGHT} m" data-room-height-value></span></label>
      <label title="Toute la pièce (sol, murs, plafond) est posée à cette hauteur au-dessus du sol de l’étage : ses passages donnent en haut du mur des pièces voisines. Aucun étage à créer.">Posée à (m) <span class="room-height-pair"><select data-room-elevation aria-label="Hauteurs de pose proposées">${ROOM_ELEVATIONS.map(value => `<option value="${value}">${value ? metres(value) : 'au sol'}</option>`).join('')}</select>
        <input type="number" min="0" max="${MAX_ELEVATION}" step="0.1" inputmode="decimal" aria-label="Pièce posée à (m)" data-room-elevation-value></span></label>
      <label>Sol surélevé <select data-room-raise>${ROOM_RAISES.map(value => `<option value="${value}">${value ? `${Math.round(value * 100)} cm` : 'non'}</option>`).join('')}</select></label>
      <label class="room-check" data-room-open-box title="Pas de sol : le sol de la pièce et le plafond de la pièce du dessous disparaissent. Des pièces ouvertes empilées sur chaque étage font un seul volume haut, relié aux pièces voisines de chaque étage."><input type="checkbox" data-room-open> Vide sur l’étage du dessous</label>
      <div class="room-free"><button type="button" data-room-height-all title="Donner cette hauteur à toutes les pièces de l’étage">Même hauteur pour tout l’étage</button></div>
      <label>Largeur (m) <input type="number" min="1" max="60" step="0.05" inputmode="decimal" data-room-width title="Côté est-ouest : le mur est avance ou recule (une pièce collée suit)"></label>
      <label>Profondeur (m) <input type="number" min="1" max="60" step="0.05" inputmode="decimal" data-room-depth title="Côté nord-sud : le mur sud avance ou recule (une pièce collée suit)"></label>
      <label>Position (m) <span class="room-height-pair"><input type="number" step="0.05" inputmode="decimal" aria-label="Position x (m)" title="Coin nord-ouest, x : la pièce se déplace avec ses portes, piliers et lampes" data-room-x><input type="number" step="0.05" inputmode="decimal" aria-label="Position z (m)" title="Coin nord-ouest, z" data-room-z></span></label>
      </details>
      <div data-room-card-slot></div>
      <div class="room-free"><button type="button" data-room-duplicate title="La même pièce collée à côté : style, hauteur, piliers, cloisons et lampes, sans les meubles (Ctrl+D)">Dupliquer</button><button type="button" data-room-remove title="Supprimer la pièce, ses piliers, cloisons et lampes (Suppr)">Supprimer la pièce</button></div>
    </section>
    <section class="room-chosen" data-room-stairs-box hidden>
      <h4 data-room-stairs-title>Escalier choisi</h4>
      <p class="room-size" data-room-stairs-where></p>
      <label>Type <select data-room-stairs-kind>${STAIR_KINDS.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
      <label data-room-stairs-only>Largeur (m) <input type="number" min="0.8" max="2" step="0.1" data-room-stairs-width></label>
      <label data-room-stairs-only>Dessous <select data-room-stairs-under><option value="full">plein</option><option value="open">ouvert (R-01 passe dessous)</option><option value="closet">placard à porte basse</option></select></label>
      <label data-room-stairs-only>Côté gauche <select data-room-stairs-side="0">${SIDE_KINDS}</select></label>
      <label data-room-stairs-only>Côté droit <select data-room-stairs-side="1">${SIDE_KINDS}</select></label>
      <label data-room-cage-only>Tours <select data-room-stairs-turns>${[1, 2, 3, 4].map(count => `<option value="${count}">${count}</option>`).join('')}</select></label>
      <label data-room-cage-only>Tourne <select data-room-stairs-hand><option value="left">à gauche</option><option value="right">à droite</option></select></label>
      <label class="room-check" data-room-cage-only><input type="checkbox" data-room-stairs-belt> Tapis roulant</label>
      <label class="room-check" data-room-stairs-two-way-box title="Les tapis partent dans le sens où R-01 arrive. Décoché : ils ne font que monter."><input type="checkbox" data-room-stairs-two-way> Dans les deux sens (monte et descend)</label>
      <p class="room-size" data-room-stairs-hint></p>
      <div class="room-free"><button type="button" data-room-stairs-turn title="Tourner d’un quart de tour (le sens suivant qui tient dans la pièce)">↻ Quart de tour</button><button type="button" data-room-stairs-remove title="Supprimer l’escalier (Suppr)">Supprimer</button></div>
    </section>
    <section class="room-chosen" data-room-partition-box hidden>
      <h4>Cloison choisie</h4>
      <p class="room-size">Glissez-la dans la vue pour la déplacer.</p>
      <div data-room-openings></div>
      <div class="room-free"><button type="button" data-room-partition-remove title="Supprimer la cloison (Suppr)">Supprimer la cloison</button></div>
    </section>
    <section class="route-list" data-room-list-box><h4 data-room-title></h4><ul data-room-list></ul></section>
    <details class="room-card-part" data-room-display><summary>Affichage et hauteur de l’étage</summary>
    <label class="room-check" title="Cacher dans la vue (rien n’est retiré du niveau). Plafonds, murs et étage seul : les boutons au-dessus de la vue, comme partout dans Construire"><input type="checkbox" data-room-layer="objects"> Cacher les objets</label>
    <label class="room-link" data-room-storey-height-box title="Où se pose l’étage du dessus. Vide : la hauteur de la pièce la plus haute (automatique). Fixée : une pièce plus basse garde son plafond bas, une pièce plus haute traverse l’étage du dessus (rien au-dessus d’elle).">Hauteur de l’étage (m) <input type="number" min="2" max="8" step="0.1" inputmode="decimal" data-room-storey-height></label>
    </details>
    <section class="route-list" data-room-cores-box hidden><h4>Cages d’escalier</h4><ul data-room-cores></ul></section>
    <section class="route-list" data-room-parts-box hidden><h4 data-room-parts-title></h4><ul data-room-parts></ul></section>
    <section class="room-chosen" data-room-lifts-box hidden><h4>Ascenseur choisi</h4><div class="room-part-sheet" data-room-lifts></div></section>
    <section class="room-chosen" data-room-wells-box hidden><h4>Trémie choisie</h4><p class="room-size">Un trou ouvert dans le sol : R-01 qui y passe tombe à l’étage du dessous.</p><div class="room-part-sheet" data-room-wells></div></section>
    <section class="room-chosen" data-room-hatches-box hidden><h4>Trappe choisie</h4><p class="room-size">Elle s’ouvre quand R-01 reste 1 s dessus et le laisse tomber à l’étage du dessous.</p><div class="room-part-sheet" data-room-hatches></div></section>`;
  // What is chosen is set in the inspector, like any object (docs/103 § 1); the tool keeps what creates.
  const inspector = document.createElement('div');
  inspector.className = 'room-side';
  inspector.dataset.roomInspector = '';
  for (const box of element.querySelectorAll('[data-room-core-chosen], [data-room-chosen], [data-room-stairs-box], [data-room-partition-box], [data-room-lifts-box], [data-room-wells-box], [data-room-hatches-box]')) inspector.append(box);
  if (!host.inspect) element.append(inspector);
  /** What the inspector shows (« room piece-2 »), so that it changes only with the choice. */
  let inspected = '';
  const q = <T extends Element>(selector: string) => (element.querySelector<T>(selector) ?? inspector.querySelector<T>(selector))!;
  // The rest of the chosen room (PIECES-9): style in pictures, surfaces, lamps, light, skirting, network.
  const card = mountRoomCard({
    drawZone: () => element.querySelector<HTMLButtonElement>('[data-room-mode="zone"]')!.click(),
    level: () => host.room(),
    commit: room => host.commitPlan(room),
    say(text, kind) { say(text, kind); refresh(); },
    edit(make, done) {
      // The look of a pile is one look, unless its storey alone is asked for.
      const id = selected;
      const ok = editWhole(whole => {
        const next = withStorey(whole, storey, floorPlanSchema.parse(make(storeyPlan(whole, storey))));
        return { plan: id && !alone() ? withPileLook(whole, next, id) : next };
      });
      if (ok && done) say(done, 'info');
      refresh();
      return ok;
    },
  });
  q<HTMLElement>('[data-room-card-head]').replaceWith(card.head);
  q<HTMLElement>('[data-room-card-slot]').replaceWith(card.element);
  // The chosen room on its storeys (PIECES-25), in the inspector and over the room in the view.
  const volume = mountRoomVolume(stage, {
    project: host.project,
    setVolume(kind, count) {
      const id = selected;
      let made: ReturnType<typeof setVolume> | undefined;
      if (id && editWhole(whole => (made = setVolume(whole, id, kind, count))) && made && 'plan' in made) {
        const { plan: after, id: first } = made;
        const now = volumeOf(after, first);
        const from = after.rooms.find(item => item.id === first)?.storey ?? storey;
        // A pile: on its last storey, the one just added and the only one not under another (ETAGES-VUS-1).
        selected = now.kind === 'pile' ? pileOf(after, first).at(-1)! : first;
        storey = after.rooms.find(item => item.id === selected)?.storey ?? storey;
        // Its storeys and the rooms they open onto, all in sight.
        const base = after.rooms.find(item => item.id === selected)!;
        const rects = [base, ...sharedOpenings(after, made.id).flatMap(side => after.rooms.filter(item => item.id === side.id))].flatMap(item => roomRects(item));
        const [x0, x1, z0, z1] = [Math.min(...rects.map(item => item.x)), Math.max(...rects.map(item => item.x + item.width)), Math.min(...rects.map(item => item.z)), Math.max(...rects.map(item => item.z + item.depth))];
        const [y0, y1] = [storeyElevation(after, from), storeyElevation(after, from + now.count - 1) + 2.8];
        const at = now.kind === 'tall' ? (y0 + y1) / 2 : storeyElevation(after, storey);
        host.viewWhole?.([(x0 + x1) / 2, at, (z0 + z1) / 2], Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2);
        const words = { one: 'Pièce sur un seul étage.', tall: `Pièce haute de ${now.count} étages, d’un seul volume.`, pile: `Pièce empilée sur ${now.count} étages.` }[now.kind];
        say(`${words}${stackWords({ ...made, low: [] })}${made.lowered.length ? ` ${made.lowered.map(name => `« ${name} »`).join(' et ')} redescend aussi.` : ''}${closedWords(made.closed)}`, 'info');
      }
      refresh();
    },
    setAlone(value) {
      aloneFor = value ? selected : undefined;
      say(value ? 'Les gestes ne changent que cet étage.' : 'Les gestes changent toute la pile.', 'info');
      refresh();
    },
    open(side, storeys, kind) {
      const id = selected;
      let made: ReturnType<typeof setSharedOpening> | undefined;
      if (id && editWhole(whole => (made = setSharedOpening(whole, id, side, storeys, kind))) && made && 'plan' in made) {
        const other = made.plan.rooms.find(item => item.id === side);
        const what = kind === 'none' ? 'Mur plein' : kind === 'door' ? 'Porte' : 'Passage';
        say(`${what} vers « ${other ? pileLabel(other) : side} »${storeys.length > 1 ? ` à ${storeys.length} étages` : ` à « ${storeyLabel(made.plan, storeys[0]!)} »`}.${made.raised ? ` « ${made.raised} » monte jusque-là.` : ''}${kind === 'none' ? '' : ' Pour le déplacer ou changer de modèle : Outils › Architecture › Portes et trappes.'}`, 'info');
      }
      refresh();
    },
  });
  q<HTMLElement>('[data-room-volume-slot]').replaceWith(volume.element);
  q<HTMLElement>('[data-room-openings-slot]').replaceWith(volume.openings);
  q<HTMLElement>('[data-room-scope-slot]').replaceWith(volume.scope);
  // Pillars laid with a shape and side, a pillar or a wall chosen and set (PIECES-10).
  const parts = mountRoomParts({
    edit(make, done) {
      const ok = edit(make);
      if (ok && done) say(done, 'info');
      refresh();
      return ok;
    },
    removePillar: () => dropPillar(),
    wall: {
      level: () => host.room(),
      edit(make, done) {
        const ok = edit(make);
        if (ok) say(`${done} (Ctrl+Z pour revenir).`, 'info');
        refresh();
        return ok;
      },
      editRoom(id, make, done) {
        // The upper part of a tall room is that room; the look of a pile is one look.
        const ok = editWhole(whole => {
          const base = tallRoomOf(whole, id)?.id ?? id;
          return { plan: withPileLook(whole, floorPlanSchema.parse({ ...whole, rooms: whole.rooms.map(item => item.id === base ? make(item) : item) }), base) };
        });
        if (ok) say(`${done.replace(/\.$/, '')}.`, 'info');
        refresh();
        return ok;
      },
      place(wall, line) {
        if (moveChosenWall(wall, fixed(line))) say('Mur placé : les deux côtés suivent.', 'info');
        refresh();
      },
      remove: () => dropWall(),
      choose(door) { chooseDoor({ id: door, storey }); refresh(); },
      refuse(reason) { say(reason); refresh(); },
      setScope(scope) { wallScope = scope; refresh(); },
      setSide(room) { wallSide = room; refresh(); },
    },
    openingKind(kind) {
      const id = chosenDoor;
      const room = host.room();
      if (!id || !room) return;
      const leaf = kind === 'door' || kind === 'sliding';
      if (!leaf && openingCommanded(room, id)) say(OPENING_NEEDS_LEAF);
      else if (edit(sp => checked(sp, floorPlanSchema.parse(restyleDoor(sp, id, { kind, motion: kind === 'door' ? 'swing' : kind === 'sliding' ? 'slide' : undefined }))))) say('Type de l’ouverture changé (Ctrl+Z pour revenir).', 'info');
      refresh();
    },
    openingWidth(width) {
      const id = chosenDoor;
      if (id && edit(sp => checked(sp, { ...sp, doors: sp.doors.map(item => item.id === id ? { ...item, width } : item) }))) say(`Largeur de l’ouverture : ${metres(width)} m.`, 'info');
      refresh();
    },
    removeOpening: () => dropDoor(),
    ...(host.select ? { openingSettings() {
      const part = chosenDoor && openingPart(host.room()?.entities ?? [], chosenDoor);
      if (part) host.select!(part);
    } } : {}),
  });
  q<HTMLElement>('[data-room-stairs-new-box]').after(parts.newBox);
  const marks = mountViewMarks(stage, host.project);
  const tip = document.createElement('div');
  tip.className = 'room-tip';
  tip.dataset.roomTip = '';
  tip.hidden = true;
  stage.append(tip);
  const wallPlus = document.createElement('button');
  wallPlus.type = 'button';
  wallPlus.className = 'room-plus';
  wallPlus.textContent = '+';
  wallPlus.title = wallPlus.ariaLabel = 'Ouvrir ce mur ici : un passage';
  wallPlus.dataset.wallPlus = '';
  wallPlus.onclick = () => {
    const sp = level();
    const pan = chosenWall && sp ? panAt(sp, chosenWall, wallAlong) : undefined;
    if (pan) addToPan({ edit(make, done) {
      const ok = edit(make);
      if (ok) say(`${done} (Ctrl+Z pour revenir). Porte, modèle et largeur : dans sa fiche.`, 'info');
      refresh();
      return ok;
    } }, { pan, along: wallAlong }, 'passage');
  };
  // The whole level (PIECES-12): style of every room, their lights, default height, walls, models.
  const levelPart = mountLevelPart({
    whole: () => plan(),
    editStorey(make, done) {
      const ok = edit(sp => ({ plan: floorPlanSchema.parse(make(sp)) }));
      if (ok) say(done, 'info');
      refresh();
      return ok;
    },
    editWhole(make, done) {
      const ok = editWhole(all => ({ plan: floorPlanSchema.parse(make(all)) }));
      if (ok) {
        // A model replaces the building: back to its ground floor, nothing chosen.
        if (storey >= storeyCount(plan()!)) storey = 0;
        say(done, 'info');
      }
      refresh();
      return ok;
    },
  });
  element.append(levelPart.element);
  q<HTMLElement>('[data-room-partition-box]').before(parts.pillarBox, parts.wallBox, parts.openingBox);

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? parsedPlan(current) : undefined;
  };
  // The drawing grid (plan 2D's « Grille », now here): the view's step, or one chosen, kept for next time.
  let grid = Number(storedGrid()) || 0;
  const step = () => Math.max(0.05, grid || host.grid());
  const level = () => {
    const whole = plan();
    return whole ? storeyPlan(whole, storey) : undefined;
  };
  const chosenRoom = () => level()?.rooms.find(item => item.id === selected);
  /** « Cet étage »: the storey chosen only; the whole pile otherwise (PIECES-25). */
  const alone = () => aloneFor !== undefined && aloneFor === selected;
  const closedWords = (closed: number) => (closed ? ` ${closed > 1 ? `${closed} ouvertures qui ne menaient plus nulle part sont retirées` : 'L’ouverture qui ne menait plus nulle part est retirée'} (Ctrl+Z pour revenir).` : '');
  /** A change of the chosen room and its pile, said with the openings it closed. */
  function editPile(make: (whole: FloorPlan) => { plan: FloorPlan; closed: number } | { reason: string }, done: string): boolean {
    let closed = 0;
    if (!editWhole(whole => {
      const made = make(whole);
      if ('closed' in made) closed = made.closed;
      return made;
    })) return false;
    say(`${done}${closedWords(closed)}`, 'info');
    return true;
  }
  /** The wall the gestures move: the pan clicked, or its whole line (PIECES-27). */
  function movedWall(run: WallRun, scope = wallScope): WallRun {
    const sp = level();
    const pan = scope === 'pan' && sp ? panAt(sp, run, wallAlong) : undefined;
    return pan ? { axis: pan.axis, line: pan.line, from: pan.from, to: pan.to } : run;
  }
  /** That wall on another line, still chosen there. */
  function moveChosenWall(wall: WallRun, line: number, done = 'Mur déplacé : les deux côtés suivent.'): boolean {
    if (!editPile(whole => movePileWall(whole, storey, wall, line, aloneWall(wall)), done)) return false;
    chosenWall = { ...wall, line };
    return true;
  }
  const canvas = () => stage.querySelector('canvas');

  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
    if (text && kind === 'error') host.refused?.(text);
  }
  /** A line shown while dragging (size, height), without rebuilding the panel. */
  function note(text: string) {
    const line = q<HTMLElement>('[data-room-message]');
    line.hidden = false;
    line.textContent = text;
    line.dataset.kind = 'info';
    beside(text);
  }
  /** The same beside the pointer, where the author looks (PIECES-28); nothing takes it away. */
  function beside(text: string | undefined) {
    tip.hidden = !text || !pointer;
    if (!text || !pointer) return;
    tip.textContent = text;
    const box = stage.getBoundingClientRect();
    // On the other side of the pointer near the edges: the view would cut it off.
    const [x, y] = [pointer[0] - box.left, pointer[1] - box.top];
    const left = x + 24 + tip.offsetWidth > box.width ? x - 12 - tip.offsetWidth : x + 16;
    const top = y + 26 + tip.offsetHeight > box.height ? y - 12 - tip.offsetHeight : y + 18;
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  /** A level without floor plan (an old file): its walls become a room the tool shapes, in one step of undo. */
  function giveRooms() {
    const room = host.room();
    if (!room) return;
    try {
      if (host.commitPlan(withFloorPlan(room))) say('Les pièces de ce niveau se règlent maintenant ici (Ctrl+Z pour revenir).', 'info');
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
    }
  }

  /** A storey's plan operation, the room rebuilt and recorded (one step of undo). */
  function edit(make: (storeyOnly: FloorPlan) => { plan: FloorPlan } | { reason: string }): boolean {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) {
      if (room) giveRooms();
      return false;
    }
    let made: { plan: FloorPlan } | { reason: string };
    try {
      made = make(storeyPlan(whole, storey));
    } catch (error) {
      made = { reason: error instanceof Error ? error.message : String(error) };
    }
    if ('reason' in made) {
      say(made.reason);
      return false;
    }
    const moved = movedPart(whole, storey, made.plan);
    if (moved) {
      say(moved);
      return false;
    }
    try {
      if (!host.commitPlan(rebuiltByPlan(room, withStorey(whole, storey, made.plan)))) return false;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return false;
    }
    return true;
  }

  /** A change of the whole plan (floor hatches join two storeys), the room rebuilt and recorded. */
  function editWhole(make: (whole: FloorPlan) => { plan: FloorPlan } | { reason: string }): boolean {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) return false;
    const made = make(whole);
    if ('reason' in made) {
      say(made.reason);
      return false;
    }
    try {
      return host.commitPlan(rebuiltByPlan(room, made.plan));
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  /** The openings of the chosen interior wall (question 3192). */
  const openings = mountOpenings({
    room: () => host.room(),
    wall() {
      const whole = plan(), wall = whole?.partitions.find(item => item.id === chosenPartition);
      return whole && wall ? { lengths: partLengths(wall.points), height: partitionHeight(whole, wall.id), openings: wall.openings ?? [] } : undefined;
    },
    commit(list, gate) {
      const whole = plan(), room = host.room();
      if (!whole || !room) return false;
      const partitions = whole.partitions.map(({ openings: old, ...wall }) => (wall.id === chosenPartition ? { ...wall, ...(list.length ? { openings: [...list] } : {}) } : { ...wall, ...(old ? { openings: old } : {}) }));
      try {
        return host.commitPlan(rebuiltByPlan(gate ? { ...room, entities: [...room.entities, gate] } : room, { ...whole, partitions }));
      } catch (error) {
        say(error instanceof Error ? error.message : String(error));
        return false;
      }
    },
    say: text => say(text),
  });
  q('[data-room-openings]').append(openings.element);

  function ray(x: number, y: number) {
    return host.ray(x, y) as { origin: Vec3; direction: Vec3 };
  }
  /** Where the pointer's ray meets the horizontal plane at `y`. */
  function onPlane(x: number, y: number, height: number): Point | undefined {
    const { origin, direction } = ray(x, y);
    if (Math.abs(direction[1]) < EPS) return undefined;
    const t = (height - origin[1]) / direction[1];
    if (t <= 0) return undefined;
    return [origin[0] + direction[0] * t, origin[2] + direction[2] * t];
  }
  /** The floor, wall or pillar of the plan under the pointer, and the storey it stands on. */
  function hitAt(x: number, y: number): { entity: Entity; point: Vec3; storey: number } | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const { origin, direction } = ray(x, y);
    // What is not drawn (hidden by the tool or by the view's own controls) lets the click through.
    const parts = room.entities.filter(entity => !hiddenIds.has(entity.id) && host.shown?.(entity.id) !== false && (entity.structure === 'wall' || entity.structure === 'door' || entity.structure === 'lintel' || entity.structure === 'pillar' || entity.structure === 'floor'));
    const hit = pickHit({ entities: parts }, origin as [number, number, number], direction as [number, number, number]);
    if (!hit) return undefined;
    let found = 0;
    for (let next = 1; next < storeyCount(whole); next++) if (hit.point[1] >= storeyElevation(whole, next) - 0.01) found = next;
    return { entity: hit.entity, point: hit.point, storey: found };
  }

  /** The chosen room's handle (moved with the drag): at the middle of its main rectangle, 40 cm up. */
  function handleAt(): Vec3 | undefined {
    const whole = plan();
    const room = chosenRoom();
    if (!whole || !room) return undefined;
    const [dx, dz] = drag?.what === 'room' && drag.moved ? delta(drag) : [0, 0];
    return [room.x + room.width / 2 + dx, storeyElevation(whole, storey) + roomFloorY(room) + 0.4, room.z + room.depth / 2 + dz];
  }
  /** The ground footprint of what a stairs or an interior wall built (PIECES-7), and its floor height. */
  function footprint(kind: 'stairs' | 'partition', id: string): { rect: Rect; y: number } | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const parts = room.entities.filter(entity => kind === 'stairs' ? stairsOfEntity(whole, entity.id)?.id === id : partitionOfEntity(whole, entity.id) === id);
    if (!parts.length) return undefined;
    const [x0, z0, x1, z1, y] = parts.reduce((box, entity) => [Math.min(box[0], entity.position[0] - entity.size[0] / 2), Math.min(box[1], entity.position[2] - entity.size[2] / 2),
      Math.max(box[2], entity.position[0] + entity.size[0] / 2), Math.max(box[3], entity.position[2] + entity.size[2] / 2), Math.min(box[4], entity.position[1] - entity.size[1] / 2)], [Infinity, Infinity, -Infinity, -Infinity, Infinity]);
    return { rect: { x: x0, z: z0, width: x1 - x0, depth: z1 - z0 }, y: Math.max(0, y!) };
  }
  /** The chosen room's height handle (PIECES-5): at the middle of its ceiling, a little to the side of the move handle. */
  function heightHandleAt(): Vec3 | undefined {
    const whole = plan();
    const room = chosenRoom();
    if (!whole || !room || (drag?.what === 'room' && drag.moved)) return undefined;
    const height = drag?.what === 'height' && drag.height !== undefined ? drag.height : roomHeight(storeyPlan(whole, storey), room);
    return [room.x + room.width / 2, storeyElevation(whole, storey) + placeOf(room) + height - 0.15, room.z + room.depth / 2];
  }
  /** Where the chosen room is set over its storey, while its handle is dragged too. */
  const placeOf = (room: FloorPlan['rooms'][number]) => (drag?.what === 'elevation' && drag.height !== undefined ? drag.height : room.elevation ?? 0);
  /** The handle that sets the chosen room in the air (PIECES-23): on the south edge of its floor. */
  function elevationHandleAt(): Vec3 | undefined {
    const whole = plan();
    const room = chosenRoom();
    if (!whole || !room || room.open || room.core || (drag?.what === 'room' && drag.moved)) return undefined;
    return [room.x + room.width / 2, storeyElevation(whole, storey) + placeOf(room) + 0.15, room.z + room.depth - 0.3];
  }
  /** The height under the pointer, the height handle dragged in the vertical plane that faces the camera. */
  function heightAt(x: number, y: number, through: Vec3): number | undefined {
    const { origin, direction } = ray(x, y);
    // The ray starts at the camera: the plane faces it.
    const eye = origin;
    let [nx, nz] = [eye[0] - through[0], eye[2] - through[2]];
    const length = Math.hypot(nx, nz);
    if (length < EPS) return undefined;
    [nx, nz] = [nx / length, nz / length];
    const denominator = direction[0] * nx + direction[2] * nz;
    if (Math.abs(denominator) < EPS) return undefined;
    const t = ((through[0] - origin[0]) * nx + (through[2] - origin[2]) * nz) / denominator;
    return t > 0 ? origin[1] + direction[1] * t : undefined;
  }
  function guides() {
    const whole = plan();
    const handle = open ? handleAt() : undefined;
    const lift = open ? heightHandleAt() : undefined;
    const place = open ? elevationHandleAt() : undefined;
    const sp = whole && storeyPlan(whole, storey);
    const base = whole ? storeyElevation(whole, storey) + LIFT : 0;
    // Drawing rooms or walls, or moving a wall (PIECES-17): the storey's floor outline and its corners,
    // at its floor, so the author sees where (and on which storey) the stroke lands.
    const outline = open && sp && (drawing() || drag?.what === 'wall') ? planOutline(sp) : undefined;
    const balls = (outline?.corners ?? []).slice(0, CORNERS).map(([x, z]) => ({ at: [x, base, z] as Vec3, color: hover && x === hover[0] && z === hover[1] ? DRAFT : OUTLINE, size: hover && x === hover[0] && z === hover[1] ? 0.16 : 0.08 }));
    host.handles?.([...balls, ...(handle ? [{ at: handle, color: HANDLE, size: 0.22 }] : []), ...(lift ? [{ at: lift, color: HEIGHT_HANDLE, size: 0.2 }] : []), ...(place ? [{ at: place, color: ELEVATION_HANDLE, size: 0.2 }] : [])]);
    const view = canvas();
    if (view) {
      view.dataset.roomCorners = outline ? String(outline.corners.length) : '';
      view.dataset.roomSnap = hover ? `${hover[0]} ${hover[1]}` : '';
      view.dataset.roomWallPreview = preview && drag?.what === 'wall' ? `${preview.line} ${preview.ok ? 'ok' : 'refus'}` : '';
      view.dataset.roomPreview = hoverShape && !drag && open ? `${hoverShape.direction} ${hoverShape.ok ? 'ok' : 'refus'}${hoverShape.way ? hoverShape.open ? ' entrée' : ' fermée' : ''}` : '';
    }
    if (!open || !whole || !sp) {
      host.guides([]);
      return;
    }
    const out: Guide[] = [];
    if (outline) {
      const points: number[] = [];
      for (const side of outline.sides) points.push(...(side.axis === 'x' ? [side.from, base, side.line, side.to, base, side.line] : [side.line, base, side.from, side.line, base, side.to]));
      out.push({ color: OUTLINE, points });
    }
    const room = chosenRoom();
    // The floors of the whole pile, unless its storey alone is taken.
    const floors = (room && !alone() ? pileOf(whole, room.id) : [undefined]).map(id => ({ y: id === undefined ? base : storeyElevation(whole, whole.rooms.find(item => item.id === id)?.storey ?? 0) + LIFT }));
    if (drag?.what === 'room' && room && drag.moved) {
      const [dx, dz] = delta(drag);
      for (const { y } of floors) out.push(...rectOutline(roomRects(room).map(item => ({ ...item, x: item.x + dx, z: item.z + dz })), y, DRAFT));
    }
    if (room) for (const { y } of floors) out.push(...rectOutline(roomRects(room), y + (room.elevation ?? 0), CHOSEN));
    // The wall chosen (PIECES-26): its whole run framed, so that the author sees which wall the card sets.
    if (chosenWall && !(drag?.what === 'wall' && drag.moved)) {
      const { axis, line, from, to } = movedWall(chosenWall);
      // The rest of its line, on the floor: what « Toute la ligne » would take along.
      out.push({ color: OUTLINE, points: axis === 'x' ? [chosenWall.from, base, line, chosenWall.to, base, line] : [line, base, chosenWall.from, line, base, chosenWall.to] });
      const top = base + roomHeight(sp) - LIFT;
      const at = (along: number, y: number) => (axis === 'x' ? [along, y, line] : [line, y, along]);
      out.push({ color: CHOSEN, points: [...at(from, base), ...at(to, base), ...at(from, top), ...at(to, top), ...at(from, base), ...at(from, top), ...at(to, base), ...at(to, top)] });
    }
    if (path?.length) {
      const corners = pathHover ? [...path, pathHover] : path;
      const points: number[] = [];
      for (let index = 1; index < corners.length; index++) points.push(corners[index - 1]![0], base, corners[index - 1]![1], corners[index]![0], base, corners[index]![1]);
      // A small cross on the first corner: clicking it closes the room (a wall ends on its last one).
      const [fx, fz] = mode === 'shape' ? path[0]! : path.at(-1)!;
      points.push(fx - 0.15, base, fz, fx + 0.15, base, fz, fx, base, fz - 0.15, fx, base, fz + 0.15);
      out.push({ color: DRAFT, points });
    }
    for (const [kind, id] of [['stairs', chosenStairs], ['partition', chosenPartition]] as const) {
      const box = id ? footprint(kind, id) : undefined;
      if (!box) continue;
      out.push(...rectOutline([box.rect], box.y + LIFT, CHOSEN));
      if (drag?.what === kind && drag.moved) {
        const [dx, dz] = delta(drag);
        out.push(...rectOutline([{ ...box.rect, x: box.rect.x + dx, z: box.rect.z + dz }], box.y + LIFT, DRAFT));
      }
    }
    if ((drag?.what === 'height' || drag?.what === 'elevation') && room && drag.height !== undefined) {
      // The ceiling where it goes, and its four corners down to its floor (which goes too when the room is set higher).
      const base = storeyElevation(whole, storey) + LIFT + placeOf(room);
      const top = base - LIFT + (drag.what === 'height' ? drag.height : roomHeight(sp, room));
      out.push(...rectOutline(roomRects(room), top, DRAFT), ...(drag.what === 'elevation' ? rectOutline(roomRects(room), base, DRAFT) : []));
      const [x0, z0, x1, z1] = [room.x, room.z, room.x + room.width, room.z + room.depth];
      out.push({ color: DRAFT, points: [x0, base, z0, x0, top, z0, x1, base, z0, x1, top, z0, x1, base, z1, x1, top, z1, x0, base, z1, x0, top, z1] });
    }
    if (drag?.what === 'wall' && drag.run && drag.moved) {
      // PIECES-18: the wall where it goes as a full frame (floor, top, both ends, a cross), the rooms
      // it reshapes as they will be, green when the plan takes it, red when not.
      const line = wallLine(drag);
      const { run } = drag;
      if (!preview || preview.line !== line) preview = { line, rects: wallPreview(sp, run, line).rects, ok: 'plan' in movePileWall(whole, storey, run, line, aloneWall(run)) };
      const color = preview.ok ? DRAFT : BAD;
      const top = base + roomHeight(sp) - LIFT;
      const at = (along: number, y: number) => (run.axis === 'x' ? [along, y, line] : [line, y, along]);
      out.push({ color, points: [...at(run.from, base), ...at(run.to, base), ...at(run.from, top), ...at(run.to, top), ...at(run.from, base), ...at(run.from, top), ...at(run.to, base), ...at(run.to, top), ...at(run.from, base), ...at(run.to, top), ...at(run.to, base), ...at(run.from, top)] });
      out.push(...rectOutline(preview.rects, base + LIFT, color));
      // Where it was, on the floor.
      out.push({ color: CHOSEN, points: run.axis === 'x' ? [run.from, base, run.line, run.to, base, run.line] : [run.line, base, run.from, run.line, base, run.to] });
    }
    if (drag?.what === 'pillar' && drag.moved) {
      const [x, z] = snapped(drag.to);
      out.push(...rectOutline([{ x: x - PILLAR / 2, z: z - PILLAR / 2, width: PILLAR, depth: PILLAR }], drag.y + LIFT, DRAFT));
    }
    if (drag?.what === 'draw' && drag.moved && mode === 'partition') {
      const [a, b] = [snapped(drag.start), snapped(drag.to)];
      const end = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [b[0], a[1]] : [a[0], b[1]];
      const top = base + roomHeight(sp) - LIFT;
      out.push({ color: DRAFT, points: [a[0], base + LIFT, a[1], end[0]!, base + LIFT, end[1]!, a[0], top, a[1], end[0]!, top, end[1]!, a[0], base + LIFT, a[1], a[0], top, a[1], end[0]!, base + LIFT, end[1]!, end[0]!, top, end[1]!] });
    } else if (drag?.what === 'draw' && drag.moved) {
      const rect = draftRect(sp, drag);
      // A stair core (ESC-1): red while too small for its stairs or lift.
      const need = mode === 'zone' ? { length: FLOOR_ZONE.least, across: FLOOR_ZONE.least } : mode === 'core' ? coreNeed() : { length: 1, across: 1 };
      const fits = Math.max(rect.width, rect.depth) >= need.length - EPS && Math.min(rect.width, rect.depth) >= need.across - EPS;
      out.push(...rectOutline([rect], base, fits ? DRAFT : BAD));
    }
    // ESC-2: the stairs or core under the pointer, with an arrow the way it climbs.
    if (hoverShape && !drag && (mode === 'stairs' || mode === 'core')) {
      const { rect, direction, ok } = hoverShape;
      const color = ok ? DRAFT : BAD;
      out.push(...rectOutline([rect], base, color));
      const [cx, cz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
      const alongX = direction[1] === 'x';
      const sign = direction[0] === '+' ? 1 : -1;
      const half = (alongX ? rect.width : rect.depth) * 0.35;
      const wing = Math.min(0.35, half / 2);
      const at = (along: number, across: number): number[] => (alongX ? [cx + sign * along, base, cz + across] : [cx + across, base, cz + sign * along]);
      // A shaft (docs/252): its way in on the wall, where it will open on every storey, and who comes in by it.
      if (hoverShape.way) out.push({ color: hoverShape.open ? CHOSEN : BAD, points: wayMarks(hoverShape.way, direction, base) });
      else out.push({ color, points: [...at(-half, 0), ...at(half, 0), ...at(half, 0), ...at(half - wing, wing), ...at(half, 0), ...at(half - wing, -wing)] });
    }
    host.guides(out);
  }

  /** The rectangle of a « Nouvelle pièce » drag: set against the walls near its sides when drawn from outside the rooms (PIECES-6). */
  function draftRect(sp: FloorPlan, current: NonNullable<typeof drag>) {
    return roomAt(sp, current.start[0], current.start[1]) ? rectBetween(current.start, current.to, step()) : snapToWalls(sp, rectBetween(current.start, current.to), 0.45, step()).rect;
  }
  const snapped = (point: Point): Point => [fixed(snapTo(point[0], step())), fixed(snapTo(point[1], step()))];
  const drawing = () => mode === 'room' || mode === 'zone' || mode === 'shape' || mode === 'partition' || mode === 'core';
  /** What a click at this ground point would lay (ESC-2): simple stairs or a stair core, seen before. */
  let spotTimer: number | undefined;
  let spotFound: { key: string; room: unknown; spot: ReturnType<typeof stairsSpot> } | undefined;
  const coreNeed = () => coreNeedsIn(plan()!, core.kind, core.climber, storey, core.to);
  /** Where a click lays the next core: a stairwell turns by itself towards the room (docs/252), unless the wheel says which way. */
  function spotAt(whole: FloorPlan, sp: FloorPlan, at: Point): NonNullable<typeof hoverShape> {
    if (core.kind === 'lift') {
      const rect = coreRectAt(sp, at, coreNeed(), core.direction);
      return { rect, direction: core.direction, ok: !overlapsRooms(sp, rect) };
    }
    const spot = coreSpot(whole, { ...core, from: storey }, at, core.turned ? core.direction : undefined);
    return { rect: spot.rect, direction: spot.direction, ok: spot.free, open: spot.open, ...(isShaft(core.kind) ? { way: wayInto(spot.rect, core.kind, core.climber, spot.direction) } : {}) };
  }
  /** The way a shaft drawn as a rectangle is entered: from the room it touches, else along its longer side. */
  function drawnWay(whole: FloorPlan, rect: Rect): Direction {
    const long: Direction = `${core.direction[0]}${rect.width >= rect.depth ? 'x' : 'z'}` as Direction;
    if (core.kind === 'lift' || !isShaft(core.kind)) return long;
    const need = coreNeed();
    const middle: Point = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
    const ways = (core.turned ? [core.direction] : ['+x', '-x', '+z', '-z'] as const).filter(way => fitsIn(rect, need, way));
    return ways.find(way => {
      const spot = coreSpot(whole, { ...core, from: storey }, middle, way);
      const front = (item: Rect) => (way === '+x' ? item.x : way === '-x' ? item.x + item.width : way === '+z' ? item.z : item.z + item.depth);
      return spot.open && Math.abs(front(spot.rect) - front(rect)) < 0.01;
    }) ?? ways[0] ?? long;
  }
  function previewAt(at: Point): typeof hoverShape {
    const whole = plan();
    const sp = level();
    if (!whole || !sp) return undefined;
    if (mode === 'core') {
      return spotAt(whole, sp, at);
    }
    if (mode !== 'stairs') return undefined;
    const [px, pz] = [fixed(snapTo(at[0], step() / 2)), fixed(snapTo(at[1], step() / 2))];
    const steps = newSteps === 'robot' ? 'robot' : 'human';
    // The same place: what was found stands, not looked for again at each move of the pointer.
    const key = `${storey} ${px} ${pz} ${steps} ${stairDirection ?? ''}`;
    const found = spotFound?.key === key && spotFound.room === host.room() ? spotFound.spot : undefined;
    const { x, z, direction } = found ?? { x: px, z: pz, direction: stairDirection ?? autoDirection(sp, px, pz) ?? '+x' as const };
    const cage = newSteps === 'spiral' || newSteps === 'switchback';
    const shape = stairsShape(whole, { id: 'apercu', ...(storey ? { storey } : {}), x, z, direction, width: 1, steps: cage ? newSteps : steps, ...(cage ? { turns: 2 } : {}) } as FloorPlan['stairs'][number]);
    const ok = 'id' in addStairsUp(whole, storey, x, z, steps, direction);
    // Refused there: the nearest place that fits is looked for once the pointer rests (up to 0.2 s in a large plan).
    window.clearTimeout(spotTimer);
    if (!ok && !found && roomAt(sp, px, pz)) spotTimer = window.setTimeout(() => {
      if (!open || drag || mode !== 'stairs' || lastHover !== at) return;
      spotFound = { key, room: host.room(), spot: stairsSpot(whole, storey, px, pz, steps, stairDirection) };
      hoverShape = previewAt(at);
      guides();
    }, 120);
    return { rect: shape.rect, direction, ok };
  }
  /** The corner of the storey's rooms near a ground point (PIECES-17), within a step or 30 cm. */
  function cornerNear(point: Point): Point | undefined {
    const sp = level();
    return sp ? nearCorner(planOutline(sp).corners, point, Math.max(0.3, step() * 0.75)) : undefined;
  }
  function delta(current: NonNullable<typeof drag>): Point {
    const sp = current.what === 'room' ? level() : undefined;
    if (sp && current.id) {
      const free: Point = [current.to[0] - current.start[0], current.to[1] - current.start[1]];
      const near = glueRoomMove(sp, current.id, free, step());
      if (near.glued) return near.shift;
    }
    return [fixed(snapTo(current.to[0] - current.start[0], step())), fixed(snapTo(current.to[1] - current.start[1], step()))];
  }
  /** Whether a wall dragged is that of the room set storey by storey. */
  const aloneWall = (run: WallRun) => { const sp = level(); return aloneFor !== undefined && sp !== undefined && wallRooms(sp, run).includes(aloneFor); };
  function wallLine(current: NonNullable<typeof drag>) {
    const run = current.run!;
    const moved = run.axis === 'x' ? current.to[1] - current.start[1] : current.to[0] - current.start[0];
    return fixed(snapTo(run.line + moved, step()));
  }

  /** The highest storey in sight while drawing: the one drawn on, or the top of the room chosen (PIECES-25). */
  function topShown(whole: FloorPlan): number {
    if (mode === 'pick' || !layers.above) return storeyCount(whole) - 1;
    const chosen = alone() ? undefined : whole.rooms.find(item => item.id === selected);
    return chosen ? Math.max(storey, roomTopStorey(whole, chosen), ...pileOf(whole, chosen.id).map(id => whole.rooms.find(item => item.id === id)?.storey ?? 0)) : storey;
  }
  /**
   * What the tool hides in the editor. Opening it hides nothing (PIECES-26, greg 2027-01-01): every storey
   * is chosen and changed from the view as it was. Only drawing takes the storeys above away, over the floor drawn on.
   */
  function hideWhileDrawing(whole: FloorPlan | undefined) {
    const room = host.room();
    const shown = whole ? topShown(whole) : 0;
    const key = open && whole && room && (shown < storeyCount(whole) - 1 || layers.objects)
      ? `${shown}|${layers.objects}|${room.entities.length}|${room.entities[0]?.id ?? ''}|${room.entities.at(-1)?.id ?? ''}` : '';
    if (key === hiddenKey) return;
    hiddenKey = key;
    if (!key || !whole || !room) hiddenIds = new Set();
    else {
      const elevations = Array.from({ length: storeyCount(whole) }, (_, index) => storeyElevation(whole, index));
      hiddenIds = new Set(room.entities.filter(entity => storeyOfEntity(elevations, entity) > shown || (layers.objects && !entity.structure)).map(entity => entity.id));
    }
    host.hide?.([...hiddenIds]);
    element.dataset.roomHidden = String(hiddenIds.size);
  }
  /** The storey the camera turns in (« Hauteur de la caméra », « Étage seul »). */
  function storeyInView(whole: FloorPlan): number | undefined {
    const y = host.pivotHeight?.();
    return y === undefined ? undefined : storeyOfView(Array.from({ length: storeyCount(whole) }, (_, index) => storeyElevation(whole, index)), y, viewed);
  }
  /** The view went to another storey: the tool works on it, unless something is chosen or being drawn. */
  let following: number | undefined;
  stage.addEventListener('edit-pivot', () => {
    if (!open) return;
    following ??= requestAnimationFrame(() => {
      following = undefined;
      const whole = open ? plan() : undefined;
      const now = whole && storeyInView(whole);
      if (now === undefined || now === viewed) return;
      viewed = now;
      if (now === storey || drag || path || inspected) return;
      storey = now;
      refresh();
    });
  });

  /** Hands what is chosen to the inspector, once per choice: an object chosen since then keeps it. */
  function inspect() {
    const key = !open ? '' : selected ? `room ${selected}` : chosenStairs ? `stairs ${chosenStairs}` : chosenPartition ? `partition ${chosenPartition}`
      : chosenPillar ? `pillar ${chosenPillar}` : chosenDoor ? `door ${chosenDoor}` : chosenWall ? 'wall' : chosenPart ?? '';
    if (key === inspected) return;
    inspected = key;
    host.inspect?.(key ? inspector : undefined);
  }

  /** The upper part of a tall room (PIECES-23) is that room: chosen there, set from its own storey. */
  function chooseWhole() {
    const whole = plan();
    const base = whole && selected ? tallRoomOf(whole, selected) : undefined;
    if (!base) return;
    selected = base.id;
    storey = base.storey ?? 0;
  }

  /** One thing of the plan at a time (CONTROLE-1): the last chosen, else its card came above the others'. */
  let seen: readonly unknown[] = [];
  function oneChosen() {
    const now = [selected, chosenStairs, chosenPartition, chosenPillar, chosenDoor, chosenWall, chosenPart];
    const last = now.findIndex((item, index) => item !== undefined && item !== seen[index]);
    if (last >= 0 && now.filter(item => item !== undefined).length > 1) {
      if (last !== 0) selected = undefined;
      if (last !== 1) chosenStairs = undefined;
      if (last !== 2) chosenPartition = undefined;
      if (last !== 3) chosenPillar = undefined;
      if (last !== 4) chosenDoor = undefined;
      if (last !== 5) chosenWall = undefined;
      if (last !== 6) chosenPart = undefined;
    }
  }

  /** The field being typed in is left alone; once entered (« change »), it shows what the plan keeps, refused or not. */
  let entered: EventTarget | null = null;
  const typing = (field: Element) => document.activeElement === field && entered !== field;
  for (const box of [element, inspector]) {
    box.addEventListener('change', event => { entered = event.target; }, true);
    box.addEventListener('change', () => { entered = null; });
  }

  function refresh() {
    beside(undefined);
    if (!open) return;
    oneChosen();
    chooseWhole();
    const whole = plan();
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-room-mode]')) {
      // The two buttons of the core mode (ESC-5): the stairwell, the lift with floors.
      const pressed = button.dataset.roomMode === mode && (mode !== 'core' || (button.dataset.roomCorePreset ?? '') === (core.kind === 'lift' || core.kind === 'belt' ? core.kind : ''));
      button.setAttribute('aria-pressed', String(pressed));
      button.hidden = button.dataset.roomSection !== undefined && button.dataset.roomSection !== section;
    }
    for (const group of element.querySelectorAll<HTMLElement>('[data-room-group]')) group.hidden = group.dataset.roomSection !== section;
    // What the stroke about to be drawn takes, right under its button (PIECES-30).
    const options = q<HTMLElement>('[data-room-options]');
    const under = element.querySelector(`[data-room-mode="${mode}"]`)?.closest('[data-room-group]');
    options.hidden = !under;
    if (under && under.nextElementSibling !== options) under.after(options);
    q<HTMLElement>('[data-room-grid-box]').hidden = mode !== 'room' && mode !== 'shape' && mode !== 'partition' && mode !== 'zone';
    q<HTMLElement>('[data-room-help]').textContent = SHORT_HELP[section];
    q<HTMLElement>('[data-room-help]').title = HELP[section];
    const count = whole ? storeyCount(whole) : 1;
    if (storey >= count) storey = count - 1;
    // The storeys, always shown (PIECES-4): one button each, then add one on top, remove the top one.
    const bar = q<HTMLElement>('[data-room-storeys]');
    bar.hidden = !whole;
    if (whole) {
      const names = Array.from({ length: count }, (_, index) => storeyLabel(whole, index));
      bar.innerHTML = `<span class="room-storeys-title">Étage</span>${names.map((name, index) => `<button type="button" data-room-storey-pick="${index}" aria-pressed="${index === storey}" title="Travailler sur « ${escape(name)} » (la vue y va ; « Étage seul », au-dessus de la vue, cache les autres)">${escape(index ? name : 'RDC')}</button>`).join('')}`
        + (count < MAX_STOREYS ? '<button type="button" data-room-storey-add title="Ajouter un étage au-dessus : sa première pièce reprend la pièce choisie (ou la plus grande) de l’étage du dessous">＋ Étage</button>' : '')
        + (count > 1 && storey === count - 1 ? `<button type="button" data-room-storey-remove title="Retirer « ${escape(names[count - 1]!)} » avec ses pièces (Ctrl+Z pour revenir)">Retirer l’étage</button>` : '');
      for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-room-storey-pick]')) button.onclick = () => {
        storey = Number(button.dataset.roomStoreyPick);
        selected = undefined;
        say(undefined);
        host.viewHeight?.(storeyElevation(whole, storey));
        refresh();
      };
      const add = bar.querySelector<HTMLButtonElement>('[data-room-storey-add]');
      if (add) add.onclick = () => {
        // The top storey is there already, crossed by a tall room only (PIECES-24): the room chosen goes in it.
        const top = storeyPlan(whole, count - 1).rooms.every(item => tallRoomOf(whole, item.id));
        const under = top ? whole.rooms.filter(item => (item.storey ?? 0) === count - 2 && roomTopStorey(whole, item) === count - 2 && !item.core) : [];
        if (top && !under.length) {
          storey = count - 1;
          say(`« ${storeyLabel(whole, storey)} » est déjà là, vide : tracez-y une pièce contre la grande, elle donnera dessus.`, 'info');
          host.viewHeight?.(storeyElevation(whole, storey));
          return refresh();
        }
        if (top) return pile((under.find(item => item.id === selected) ?? under[0]!).id);
        const model = selected;
        let made: ReturnType<typeof addStoreyOnTop> | undefined;
        if (editWhole(all => (made = addStoreyOnTop(all, model)))) {
          if (made && 'plan' in made) {
            storey = made.storey;
            selected = made.room;
            host.viewHeight?.(storeyElevation(made.plan, storey));
          }
          say('Étage ajouté au-dessus : sa première pièce reprend celle du dessous. Glissez ses murs, tracez d’autres pièces, puis posez un escalier ou une trappe pour y monter.', 'info');
        }
        refresh();
      };
      const remove = bar.querySelector<HTMLButtonElement>('[data-room-storey-remove]');
      if (remove) remove.onclick = () => {
        if (editWhole(removeTopStorey)) {
          selected = undefined;
          say('Étage retiré (Ctrl+Z pour revenir).', 'info');
        }
        refresh();
      };
    }
    // The storey's own height (PIECES-19): empty = its tallest room.
    q<HTMLElement>('[data-room-storey-height-box]').hidden = !whole || section !== 'rooms';
    if (whole) {
      const field = q<HTMLInputElement>('[data-room-storey-height]');
      const fixed = whole.storeys?.[storey]?.height;
      if (!typing(field)) field.value = fixed === undefined ? '' : String(fixed);
      field.placeholder = `auto (${metres(storeyHeight(whole, storey))})`;
    }
    q<HTMLElement>('[data-room-link-box]').hidden = mode !== 'room' && mode !== 'core';
    q<HTMLElement>('[data-room-new-elevation-box]').hidden = mode !== 'room';
    q<HTMLSelectElement>('[data-room-new-elevation]').value = String(newElevation);
    // The next stair core (ESC-1): from the storey of the bar up to the one chosen.
    q<HTMLElement>('[data-room-core-box]').hidden = mode !== 'core';
    if (mode === 'core' && whole) {
      if (core.to <= storey) core.to = storey + 1;
      if (core.to > MAX_STOREYS - 1) core.to = MAX_STOREYS - 1;
      const to = q<HTMLSelectElement>('[data-room-core-to]');
      to.innerHTML = topOptions(whole, storey);
      to.value = String(core.to);
      const lift = core.kind === 'lift';
      const belt = core.kind === 'belt';
      if (!lift && !belt) q<HTMLSelectElement>('[data-room-core-kind]').value = core.kind;
      q<HTMLElement>('[data-room-core-kind-box]').hidden = lift || belt;
      // The belt is the tank's: nobody else to choose.
      q<HTMLElement>('[data-room-core-climber-box]').hidden = belt;
      q<HTMLElement>('[data-room-core-title]').textContent = lift ? 'Ascenseur sur plusieurs étages' : belt ? 'Cage à tapis roulant sur plusieurs étages' : 'Cage d’escalier sur plusieurs étages';
      q<HTMLSelectElement>('[data-room-core-climber]').value = core.climber;
      const need = coreNeed();
      q<HTMLElement>('[data-room-core-need]').textContent = lift
        ? `Cliquez sur le sol de « ${storeyLabel(whole, storey)} », près du mur d’une pièce : une gaine de ${metres(need.length)} × ${metres(need.across)} m se place de l’autre côté du mur, son ascenseur dessert chaque étage jusqu’à « ${core.to < count ? storeyLabel(whole, core.to) : `Étage ${core.to}`} » (étages ajoutés s’il le faut), un bouton d’appel à chaque palier. Les étages desservis et les faux étages du panneau se règlent ensuite dans la liste des ascenseurs.`
        : `Cliquez près du mur d’une pièce de « ${storeyLabel(whole, storey)} » : une cage de ${metres(need.length)} × ${metres(need.across)} m se colle dehors (molette : choisir le mur). ${belt ? 'Ses tapis portent R-01 vers le haut ou vers le bas, selon d’où il vient. ' : ''}${core.kind === 'straight' ? 'Un escalier droit arrive au bout opposé à son départ : pour sortir toujours du même côté, prenez un escalier à paliers.' : 'On y entre et on en sort du même côté, au même endroit à chaque étage.'} Elle monte jusqu’à « ${core.to < count ? storeyLabel(whole, core.to) : `Étage ${core.to}`} » (étages ajoutés s’il le faut).`;
    }
    q<HTMLSelectElement>('[data-room-link]').value = mode === 'core' ? coreLink : link;
    hideWhileDrawing(whole);
    // The floors of the storey worked on stay in sight with the ceilings hidden, wherever it was chosen from.
    const floors = whole && storeyElevation(whole, storey);
    if (floors !== undefined && floors !== floorsAt) host.showFloors?.(floorsAt = floors);
    const note = q<HTMLElement>('[data-room-message]');
    note.hidden = !message;
    note.textContent = message ?? '';
    note.dataset.kind = messageKind;
    const sp = level();
    const room = chosenRoom();
    if (!room) selected = undefined;
    const box = q<HTMLElement>('[data-room-chosen]');
    box.hidden = !room;
    q<HTMLElement>('[data-room-stairs-new-box]').hidden = mode !== 'stairs';
    q<HTMLSelectElement>('[data-room-stairs-new]').value = newSteps;
    const stairs = whole?.stairs.find(item => item.id === chosenStairs);
    if (!stairs) chosenStairs = undefined;
    if (chosenPartition && !whole?.partitions.some(item => item.id === chosenPartition)) chosenPartition = undefined;
    q<HTMLElement>('[data-room-partition-box]').hidden = !chosenPartition;
    openings.refresh();
    q<HTMLElement>('[data-room-stairs-box]').hidden = !stairs;
    if (stairs && whole) {
      const cage = stairs.steps === 'spiral' || stairs.steps === 'switchback';
      q<HTMLElement>('[data-room-stairs-title]').textContent = cage ? 'Cage d’escalier du tank choisie' : 'Escalier choisi';
      const from = stairs.storey ?? 0;
      q<HTMLElement>('[data-room-stairs-where]').textContent = `De « ${storeyLabel(whole, from)} » à « ${storeyLabel(whole, from + 1)} »`;
      q<HTMLSelectElement>('[data-room-stairs-kind]').value = stairs.steps ?? 'robot';
      for (const item of inspector.querySelectorAll<HTMLElement>('[data-room-stairs-only]')) item.hidden = cage;
      for (const item of inspector.querySelectorAll<HTMLElement>('[data-room-cage-only]')) item.hidden = !cage;
      const width = q<HTMLInputElement>('[data-room-stairs-width]');
      if (!typing(width)) width.value = String(stairs.width);
      q<HTMLSelectElement>('[data-room-stairs-under]').value = stairs.closet ? 'closet' : stairs.open ? 'open' : 'full';
      for (const pick of inspector.querySelectorAll<HTMLSelectElement>('[data-room-stairs-side]')) pick.value = stairs.sides?.[Number(pick.dataset.roomStairsSide)] ?? 'auto';
      q<HTMLSelectElement>('[data-room-stairs-turns]').value = String(stairs.turns ?? 2);
      q<HTMLSelectElement>('[data-room-stairs-hand]').value = stairs.hand ?? 'left';
      q<HTMLInputElement>('[data-room-stairs-belt]').checked = stairs.belt === true;
      q<HTMLElement>('[data-room-stairs-two-way-box]').hidden = !cage || !stairs.belt;
      q<HTMLInputElement>('[data-room-stairs-two-way]').checked = stairs.twoWay === true;
      // A stairwell in its shaft (docs/252) keeps its size and its front, the same on every storey: one taken apart would not meet the others.
      for (const key of ['kind', 'turns', 'hand', 'belt']) q<HTMLElement>(`[data-room-stairs-${key}]`).closest('label')!.hidden = Boolean(stairs.shaft) || (key !== 'kind' && !cage);
      q<HTMLElement>('[data-room-stairs-turn]').hidden = Boolean(stairs.shaft);
      q<HTMLElement>('[data-room-stairs-hint]').textContent = stairs.shaft ? 'Cage collée à son mur, la même à chaque étage. Glissez son ouverture dans la vue, sur ce mur ou un autre : l’escalier se tourne vers elle, à tous les étages. Pour changer de type, supprimez la cage et reposez-la.' : 'Glissez l’escalier dans la vue pour le déplacer.';
    }
    if (room && sp) {
      const name = q<HTMLInputElement>('[data-room-name]');
      if (!typing(name)) name.value = room.label;
      const height = q<HTMLSelectElement>('[data-room-height]');
      const value = roomHeight(sp, room);
      if (![...height.options].some(option => Number(option.value) === value)) height.insertAdjacentHTML('beforeend', `<option value="${value}">${String(value).replace('.', ',')}</option>`);
      height.value = String(value);
      const exact = q<HTMLInputElement>('[data-room-height-value]');
      if (!typing(exact)) exact.value = String(value);
      const place = q<HTMLSelectElement>('[data-room-elevation]');
      const at = room.elevation ?? 0;
      if (![...place.options].some(option => Number(option.value) === at)) place.insertAdjacentHTML('beforeend', `<option value="${at}">${metres(at)}</option>`);
      place.value = String(at);
      const placed = q<HTMLInputElement>('[data-room-elevation-value]');
      if (!typing(placed)) placed.value = String(at);
      const raise = q<HTMLSelectElement>('[data-room-raise]');
      const lifted = roomRaise(room);
      if (![...raise.options].some(option => Math.abs(Number(option.value) - lifted) < EPS)) raise.insertAdjacentHTML('beforeend', `<option value="${lifted}">${Math.round(lifted * 100)} cm</option>`);
      raise.value = String([...raise.options].find(option => Math.abs(Number(option.value) - lifted) < EPS)!.value);
      const area = roomRects(room).reduce((sum, item) => sum + item.width * item.depth, 0);
      q<HTMLElement>('[data-room-open-box]').hidden = storey === 0;
      q<HTMLInputElement>('[data-room-open]').checked = room.open === true;
      for (const [key, value] of [['width', room.width], ['depth', room.depth], ['x', room.x], ['z', room.z]] as const) {
        const field = q<HTMLInputElement>(`[data-room-${key}]`);
        if (!typing(field)) field.value = String(value);
      }
      const levels = roomLevelsNote(whole!, whole!.rooms.find(item => item.id === room.id) ?? room);
      q<HTMLElement>('[data-room-size]').textContent = `${String(room.width).replace('.', ',')} × ${String(room.depth).replace('.', ',')} m${room.parts?.length ? ` et ${room.parts.length === 1 ? 'une autre partie' : `${room.parts.length} autres parties`}` : ''} · ${String(Math.round(area * 10) / 10).replace('.', ',')} m²${levels ? ` · ${levels}` : ''}`;
    }
    volume.show(whole, room && whole!.rooms.some(item => item.id === room.id) ? room.id : undefined, alone(), section === 'rooms' && (mode === 'pick' || mode === 'room') && !drag);
    const piled = room && whole && !alone() ? pileOf(whole, room.id).length : 1;
    q<HTMLButtonElement>('[data-room-remove]').textContent = piled > 1 ? `Supprimer la pile (${piled} étages)` : room && whole && pileOf(whole, room.id).length > 1 ? 'Supprimer cet étage de la pile' : 'Supprimer la pièce';
    if (room && sp) {
      // What each fold holds, said on its line (PIECES-29).
      const doors = new Map(planSegments(sp).flatMap(item => (item.door && (item.before?.id === room.id || item.after?.id === room.id) ? [[item.door.id, item.door] as const] : [])));
      const leaves = [...doors.values()].filter(isLeaf).length;
      const count = (many: number, one: string, more: string) => (many ? [`${many} ${many > 1 ? more : one}`] : []);
      q<HTMLElement>('[data-room-openings-sum]').textContent = `Ouvertures : ${[...count(doors.size - leaves, 'passage', 'passages'), ...count(leaves, 'porte', 'portes')].join(', ') || 'aucune'}`;
      const { count: storeys } = volumeOf(whole!, room.id);
      q<HTMLElement>('[data-room-measures-sum]').textContent = `Étages, hauteur, taille : ${storeys > 1 ? `${storeys} étages` : '1 étage'}, ${metres(roomHeight(sp, room))} m`;
      q<HTMLElement>('[data-room-openings-part]').hidden = !volume.openings.childElementCount;
    }
    card.show(room && sp ? sp : undefined, room && sp ? room : undefined);
    levelPart.show();
    levelPart.element.hidden = section !== 'rooms';
    q<HTMLElement>('[data-room-list-box]').hidden = section !== 'rooms';
    // How high the stairwell climbs (docs/252), whether its flight, its room or one of its walls was clicked.
    const chosenRooms = selected ? [selected] : sp && chosenWall ? wallRooms(sp, chosenWall) : [];
    const chosenCore = stairs?.core ?? whole?.rooms.find(item => item.core && chosenRooms.includes(item.id))?.core;
    const climbing = whole && whole.stairs.some(item => item.shaft && item.core === chosenCore) ? planCores(whole).find(item => item.id === chosenCore) : undefined;
    q<HTMLElement>('[data-room-core-chosen]').hidden = !climbing;
    if (climbing) {
      q<HTMLElement>('[data-room-core-chosen-title]').textContent = `${CORE_KINDS[climbing.kind]} (depuis « ${storeyLabel(whole!, climbing.from)} »)`;
      const top = q<HTMLSelectElement>('[data-room-core-top]');
      top.innerHTML = topOptions(whole!, climbing.from);
      top.value = String(climbing.to);
      top.onchange = () => setTop(climbing.id, Number(top.value));
    }
    // The stair cores of the level (ESC-1), each removed with its rooms.
    const cores = whole ? planCores(whole) : [];
    q<HTMLElement>('[data-room-cores-box]').hidden = section !== 'climb' || !cores.length;
    const coreList = q<HTMLUListElement>('[data-room-cores]');
    coreList.innerHTML = cores.map(item => `<li class="room-hatch room-core-row"><span>${escape(CORE_KINDS[item.kind])} <small>${item.climber === 'human' ? 'humain' : 'robot'} · depuis ${escape(storeyLabel(whole!, item.from))}</small></span>
      <button type="button" data-room-core-remove="${escape(item.id)}" title="Retirer la cage, ses pièces, ses escaliers ou son ascenseur (Ctrl+Z pour revenir)">Retirer</button>
      ${whole!.stairs.some(stairs => stairs.core === item.id && stairs.shaft) ? `<label>Monte jusqu’à <select data-room-core-list-top="${escape(item.id)}">${topOptions(whole!, item.from, item.to)}</select></label>` : `<small>jusqu’à ${escape(storeyLabel(whole!, item.to))}</small>`}
      ${item.kind === 'belt' ? `<label class="room-check" title="Les tapis partent dans le sens où R-01 arrive. Décoché : ils ne font que monter."><input type="checkbox" data-room-core-two-way="${escape(item.id)}"${whole!.stairs.some(stairs => stairs.core === item.id && stairs.twoWay) ? ' checked' : ''}> Monte et descend</label>` : ''}</li>`).join('');
    for (const box of coreList.querySelectorAll<HTMLInputElement>('[data-room-core-two-way]')) box.onchange = () => {
      if (editWhole(all => ({ plan: setCoreTwoWay(all, box.dataset.roomCoreTwoWay!, box.checked) }))) say(box.checked ? 'Tapis dans les deux sens : ils partent du côté où R-01 arrive.' : 'Tapis vers le haut seulement.', 'info');
      refresh();
    };
    for (const pick of coreList.querySelectorAll<HTMLSelectElement>('[data-room-core-list-top]')) pick.onchange = () => setTop(pick.dataset.roomCoreListTop!, Number(pick.value));
    for (const button of coreList.querySelectorAll<HTMLButtonElement>('[data-room-core-remove]')) button.onclick = () => {
      const id = button.dataset.roomCoreRemove!;
      if (editWhole(all => ({ plan: removeCore(all, id) }))) {
        selected = undefined;
        say('Cage d’escalier retirée avec ses pièces (Ctrl+Z pour revenir).', 'info');
      }
      refresh();
    };
    if (chosenPillar && !sp?.pillars.some(item => item.id === chosenPillar)) chosenPillar = undefined;
    if (chosenWall && sp) {
      const run = chosenWall;
      wallAlong = Math.min(run.to - 0.01, Math.max(run.from + 0.01, wallAlong));
      chosenWall = run.axis === 'x' ? wallAt(sp, wallAlong, run.line, 0.05) : wallAt(sp, run.line, wallAlong, 0.05);
    }
    seen = [selected, chosenStairs, chosenPartition, chosenPillar, chosenDoor, chosenWall, chosenPart];
    parts.setNewVisible(mode === 'pillar');
    const opening = chosenDoor ? sp?.doors.find(item => item.id === chosenDoor) : undefined;
    if (!opening) chosenDoor = undefined;
    parts.showOpening(opening, Boolean(sp && opening && leadsNowhere(sp, opening)), Boolean(opening && host.select && openingPart(host.room()?.entities ?? [], opening.id)));
    parts.showPillar(sp, chosenPillar);
const pan = chosenWall && sp ? panAt(sp, chosenWall, wallAlong) : undefined;
    parts.showWall(chosenWall && pan ? { run: chosenWall, pan, scope: wallScope, along: wallAlong, side: wallSide } : undefined);
    // A « + » where the wall was clicked opens it there, a solid wall only: the card adds the next ones.
    const spot = pan && !pan.doors.length && panRooms(pan).length === 2 && mode === 'pick' && !drag ? openingSpot(pan, wallAlong, OPENING_DEFAULTS.passage.width) : undefined;
    marks.set(spot === undefined || !pan || !whole ? [] : [{ node: wallPlus, at: pan.axis === 'x' ? [spot, storeyElevation(whole, storey) + 1.2, pan.line] : [pan.line, storeyElevation(whole, storey) + 1.2, spot] }]);
    const rooms = sp?.rooms ?? [];
    q<HTMLElement>('[data-room-title]').textContent = `Pièces ${whole && storeyCount(whole) > 1 ? `de « ${storeyLabel(whole, storey)} »` : 'de l’étage'} (${rooms.length})`;
    const list = q<HTMLUListElement>('[data-room-list]');
    list.innerHTML = whole ? rooms.map(item => `<li><button type="button" class="route-item" data-room-item="${escape(item.id)}" aria-pressed="${item.id === selected}"><span class="route-item-name">${escape(item.label)}${whole && tallRoomOf(whole, item.id) ? ' (haut)' : ''}<small>${String(item.width).replace('.', ',')} × ${String(item.depth).replace('.', ',')} m</small></span></button></li>`).join('')
      : '<li class="route-empty">Cliquez dans la vue : les murs du niveau deviennent des pièces modifiables.</li>';
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-room-item]')) button.onclick = () => {
      selected = button.dataset.roomItem;
      chosenDoor = undefined;
      chosenStairs = undefined;
      chosenPartition = undefined;
      chosenPillar = undefined;
      chosenWall = undefined;
      chosenPart = undefined;
      say(undefined);
      refresh();
    };
    // Lifts, holes and hatches: named in the tool, the one chosen set in the inspector (CONTROLE-1).
    const named = [
      ...(whole?.lifts ?? []).map(item => ({ key: `lift ${item.id}`, climb: true, name: numberedName('Ascenseur', item.id), where: `${storeyLabel(whole!, liftFrom(item))} ↔ ${storeyLabel(whole!, item.storey)}` })),
      ...(whole?.wells ?? []).map(item => ({ key: `well ${item.id}`, climb: false, name: numberedName('Trémie', item.id), where: storeyLabel(whole!, item.storey) })),
      ...(whole?.hatches ?? []).map(item => ({ key: `hatch ${item.id}`, climb: false, name: numberedName('Trappe', item.id), where: storeyLabel(whole!, item.storey) })),
    ];
    if (!named.some(item => item.key === chosenPart)) chosenPart = undefined;
    const listed = named.filter(item => item.climb === (section === 'climb'));
    q<HTMLElement>('[data-room-parts-box]').hidden = !listed.length;
    q<HTMLElement>('[data-room-parts-title]').textContent = section === 'climb' ? `Ascenseurs entre étages (${listed.length})` : `Trémies et trappes de sol (${listed.length})`;
    q<HTMLElement>('[data-room-parts]').innerHTML = listed.map(item => `<li><button type="button" class="route-item" data-room-part="${escape(item.key)}" aria-pressed="${item.key === chosenPart}"><span class="route-item-name">${escape(item.name)}<small>${escape(item.where)}</small></span></button></li>`).join('');
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-room-part]')) button.onclick = () => {
      chosenPart = button.dataset.roomPart;
      say(undefined);
      refresh();
    };
    // The lifts between storeys (PIECES-8): how each moves, removed.
    const lifts = (whole?.lifts ?? []).filter(item => chosenPart === `lift ${item.id}`);
    q<HTMLElement>('[data-room-lifts-box]').hidden = !lifts.length;
    const liftList = q<HTMLElement>('[data-room-lifts]');
    liftList.innerHTML = lifts.map(item => {
      // ESC-3: the storeys it stops at on its way (checked: served), the floors of its panel out of reach.
      const between = Array.from({ length: Math.max(0, item.storey - liftFrom(item) - 1) }, (_, index) => liftFrom(item) + 1 + index);
      const served = new Set(servedStoreys(item));
      return `<p class="room-size">${escape(numberedName('Ascenseur', item.id))} · ${escape(storeyLabel(whole!, liftFrom(item)))} ↔ ${escape(storeyLabel(whole!, item.storey))}</p>
      <label>Mouvement <select data-room-lift-mode="${escape(item.id)}"><option value="cycle">va-et-vient</option><option value="auto">à la demande</option></select></label>
      <p class="room-size">${item.mode === 'auto' ? 'Part quand R-01 est dessus ; un bouton d’appel à chaque étage, un panneau d’étages.' : 'Monte et descend sans arrêt.'}</p>
      ${between.length ? `<div class="room-lift-stops"><span>Arrêts</span>${between.map(storey => `<label class="room-check"><input type="checkbox" data-room-lift-stop="${escape(item.id)}" value="${storey}"${served.has(storey) ? ' checked' : ''}> ${escape(storeyLabel(whole!, storey))}</label>`).join('')}</div>` : ''}
      <label title="Étages affichés sur son panneau mais jamais desservis : le bâtiment paraît plus grand. Séparés par des virgules, 8 au plus, du bas vers le haut ; « -1 », « Sous-sol » se rangent sous les étages desservis, les autres au-dessus.">Faux étages <input type="text" maxlength="140" placeholder="-2, -1, Toit" data-room-lift-fake="${escape(item.id)}" value="${escape((item.fake ?? []).join(', '))}"></label>
      ${item.core && item.mode === 'auto' ? `<label title="Bas des parois de la cabine, jusqu’à 1 m">Habillage <select data-room-lift-trim="${escape(item.id)}">${(['wood', 'metal', 'plastic'] as const).map(trim => `<option value="${trim}"${(item.trim ?? 'wood') === trim ? ' selected' : ''}>${{ wood: 'bois', metal: 'métal', plastic: 'plastique noir' }[trim]}</option>`).join('')}</select></label>
      <label title="Les portes se referment seules après ce temps ; un appel à l’étage les rouvre, jamais sur R-01">Portes ouvertes (s) <input type="number" min="2" max="60" step="1" value="${item.doorTime ?? DOOR_TIME}" data-room-lift-door-time="${escape(item.id)}"></label>` : ''}
      <div class="room-free"><button type="button" data-room-lift-remove="${escape(item.id)}" title="Supprimer l’ascenseur (Suppr)">Supprimer l’ascenseur</button></div>`;
    }).join('');
    const liftEdit = (id: string | undefined, patch: (item: NonNullable<FloorPlan['lifts']>[number]) => NonNullable<FloorPlan['lifts']>[number], done: string) => {
      if (id && editWhole(all => checked(all, floorPlanSchema.parse({ ...all, lifts: (all.lifts ?? []).map(item => (item.id === id ? patch(item) : item)) })))) say(done, 'info');
      refresh();
    };
    for (const box of liftList.querySelectorAll<HTMLInputElement>('[data-room-lift-stop]')) box.onchange = () => {
      const id = box.dataset.roomLiftStop;
      const boxes = [...liftList.querySelectorAll<HTMLInputElement>('[data-room-lift-stop]')].filter(other => other.dataset.roomLiftStop === id);
      const stops = boxes.filter(other => other.checked).map(other => Number(other.value));
      liftEdit(id, item => {
        const next: typeof item = { ...item, stops };
        if (stops.length === boxes.length) delete next.stops;
        return next;
      }, stops.length ? `Ascenseur : il s’arrête à ${stops.map(storey => storeyLabel(plan()!, storey)).join(', ')}, en bas et en haut.` : 'Ascenseur : il ne s’arrête qu’en bas et en haut.');
    };
    for (const input of liftList.querySelectorAll<HTMLInputElement>('[data-room-lift-fake]')) input.onchange = () => {
      const fake = [...new Set(input.value.split(',').map(item => item.trim().slice(0, 16)).filter(Boolean))].slice(0, 8);
      liftEdit(input.dataset.roomLiftFake, item => {
        const next: typeof item = { ...item, fake };
        if (!fake.length) delete next.fake;
        return next;
      }, fake.length ? `Panneau : ${fake.length} faux étage(s) (« accès refusé »).` : 'Panneau sans faux étage.');
    };
    for (const pick of liftList.querySelectorAll<HTMLSelectElement>('[data-room-lift-mode]')) {
      const id = pick.dataset.roomLiftMode;
      pick.value = lifts.find(item => item.id === id)?.mode ?? 'cycle';
      pick.onchange = () => {
        const mode = pick.value === 'auto' ? 'auto' : undefined;
        editWhole(all => ({ plan: floorPlanSchema.parse({ ...all, lifts: (all.lifts ?? []).map(item => {
          if (item.id !== id) return item;
          const next = { ...item, mode };
          if (!mode) delete next.mode;
          return next;
        }) }) }));
        refresh();
      };
    }
    // ASC-3: the cabin of a lift of a core, its trim and how long its doors stay open.
    for (const pick of liftList.querySelectorAll<HTMLSelectElement>('[data-room-lift-trim]')) pick.onchange = () => {
      const trim = pick.value as 'wood' | 'metal' | 'plastic';
      liftEdit(pick.dataset.roomLiftTrim, item => {
        const next: typeof item = { ...item, trim };
        if (trim === 'wood') delete next.trim;
        return next;
      }, `Cabine habillée de ${pick.selectedOptions[0]?.textContent ?? trim} jusqu’à 1 m.`);
    };
    for (const input of liftList.querySelectorAll<HTMLInputElement>('[data-room-lift-door-time]')) input.onchange = () => {
      const value = Math.round(Math.min(60, Math.max(2, Number(input.value) || DOOR_TIME)));
      liftEdit(input.dataset.roomLiftDoorTime, item => {
        const next: typeof item = { ...item, doorTime: value };
        if (value === DOOR_TIME) delete next.doorTime;
        return next;
      }, `Portes de l’ascenseur : elles se referment après ${value} s.`);
    };
    for (const button of liftList.querySelectorAll<HTMLButtonElement>('[data-room-lift-remove]')) button.onclick = () => {
      const id = button.dataset.roomLiftRemove;
      if (editWhole(all => {
        const rest = (all.lifts ?? []).filter(item => item.id !== id);
        const next: Record<string, unknown> = { ...all, lifts: rest };
        if (!rest.length) delete next.lifts;
        return { plan: floorPlanSchema.parse(next) };
      })) say('Ascenseur retiré (Ctrl+Z pour revenir).', 'info');
      refresh();
    };
    // The holes in the floors (PIECES-15): size, guard rail, removed.
    const wells = (whole?.wells ?? []).filter(item => chosenPart === `well ${item.id}`);
    q<HTMLElement>('[data-room-wells-box]').hidden = !wells.length;
    const wellList = q<HTMLElement>('[data-room-wells]');
    wellList.innerHTML = wells.map(item => `<p class="room-size">${escape(numberedName('Trémie', item.id))} · ${escape(storeyLabel(whole!, item.storey))}</p>
      <label>Largeur (m) <input type="number" min="0.6" max="12" step="0.1" value="${item.width}" data-room-well-width="${escape(item.id)}"></label>
      <label>Profondeur (m) <input type="number" min="0.6" max="12" step="0.1" value="${item.depth}" data-room-well-depth="${escape(item.id)}"></label>
      <label class="room-check" title="Garde-corps d’1 m autour du trou"><input type="checkbox" data-room-well-rail="${escape(item.id)}"${item.rail ? ' checked' : ''}> Garde-corps</label>
      <div class="room-free"><button type="button" data-room-well-remove="${escape(item.id)}" title="Refermer le sol (Suppr)">Supprimer la trémie</button></div>`).join('');
    const wellEdit = (id: string | undefined, patch: (item: (typeof wells)[number]) => (typeof wells)[number] | undefined, done: string) => {
      if (id && editWhole(all => {
        const rest = (all.wells ?? []).flatMap(item => (item.id === id ? patch(item) ?? [] : [item]));
        const next: Record<string, unknown> = { ...all, wells: rest };
        if (!rest.length) delete next.wells;
        const parsed = floorPlanSchema.parse(next);
        const issue = checkFloorPlan(parsed).find(problem => problem.startsWith(numberedName('Trémie', id)));
        return issue ? { reason: issue } : { plan: parsed };
      })) say(done, 'info');
      refresh();
    };
    for (const input of wellList.querySelectorAll<HTMLInputElement>('[data-room-well-width], [data-room-well-depth]')) input.onchange = () => {
      const key = input.dataset.roomWellWidth !== undefined ? 'width' : 'depth';
      const value = Math.min(12, Math.max(0.6, Number(input.value.replace(',', '.'))));
      if (Number.isFinite(value)) wellEdit(input.dataset.roomWellWidth ?? input.dataset.roomWellDepth, item => ({ ...item, [key]: value }), `Trémie : ${key === 'width' ? 'largeur' : 'profondeur'} ${metres(value)} m.`);
    };
    for (const box of wellList.querySelectorAll<HTMLInputElement>('[data-room-well-rail]')) box.onchange = () => wellEdit(box.dataset.roomWellRail, item => {
      const next = { ...item, rail: box.checked ? true as const : undefined };
      if (!box.checked) delete next.rail;
      return next;
    }, box.checked ? 'Garde-corps posé autour de la trémie.' : 'Garde-corps retiré : attention à la chute.');
    for (const button of wellList.querySelectorAll<HTMLButtonElement>('[data-room-well-remove]')) button.onclick = () => wellEdit(button.dataset.roomWellRemove, () => undefined, 'Trémie retirée : le sol est refermé (Ctrl+Z pour revenir).');
    // The floor hatches of the plan (PIECES-2), each with its way out.
    const hatches = (whole?.hatches ?? []).filter(item => chosenPart === `hatch ${item.id}`);
    q<HTMLElement>('[data-room-hatches-box]').hidden = !hatches.length;
    const hatchList = q<HTMLElement>('[data-room-hatches]');
    hatchList.innerHTML = hatches.map(item => `<p class="room-size">${escape(numberedName('Trappe', item.id))} · ${escape(storeyLabel(whole!, item.storey))} · x ${metres(item.x)} m, z ${metres(item.z)} m</p>
      <div class="room-free"><button type="button" data-room-hatch-remove="${escape(item.id)}" title="Supprimer la trappe (Suppr)">Supprimer la trappe</button></div>`).join('');
    for (const button of hatchList.querySelectorAll<HTMLButtonElement>('[data-room-hatch-remove]')) button.onclick = () => {
      const id = button.dataset.roomHatchRemove;
      if (editWhole(whole => ({ plan: floorPlanSchema.parse({ ...whole, hatches: (whole.hatches ?? []).filter(item => item.id !== id) }) }))) say('Trappe retirée (Ctrl+Z pour revenir).', 'info');
      refresh();
    };
    const view = canvas();
    if (view) {
      view.dataset.roomTool = open ? mode : '';
      view.dataset.roomSelected = selected ?? '';
      view.dataset.roomChosenOpening = open ? chosenDoor ?? '' : '';
      // The corners of the room drawn angle by angle (PIECES-11): « x z;x z… ».
      view.dataset.roomPath = open && path ? path.map(item => `${item[0]} ${item[1]}`).join(';') : '';
      // The storey's rooms for tests: « id x z largeur profondeur » (main rectangle).
      view.dataset.roomStorey = open ? String(storey) : '';
      view.dataset.roomFloor = open && whole ? String(storeyElevation(whole, storey)) : '';
      view.dataset.roomChosenStairs = open && stairs ? `${stairs.id} ${stairs.direction} ${stairs.steps ?? 'robot'} ${stairs.width} ${stairs.x} ${stairs.z}` : '';
      view.dataset.roomChosenPartition = open ? chosenPartition ?? '' : '';
      view.dataset.roomHeights = open && sp ? rooms.map(item => `${item.id} ${roomHeight(sp, item)} ${roomRaise(item)}${item.elevation ? ` ${item.elevation}` : ''}`).join(';') : '';
      view.dataset.roomBoxes = open ? rooms.map(item => `${item.id} ${item.x} ${item.z} ${item.width} ${item.depth}`).join(';') : '';
      view.dataset.roomPillars = open ? (sp?.pillars ?? []).map(item => `${item.id} ${item.x} ${item.z}`).join(';') : '';
      view.dataset.roomPartitions = open ? (sp?.partitions ?? []).map(item => item.id).join(';') : '';
      view.dataset.roomStairs = open ? (whole?.stairs ?? []).map(item => `${item.id} ${item.storey ?? 0}`).join(';') : '';
      view.dataset.roomLifts = open ? (whole?.lifts ?? []).map(item => `${item.id} ${item.storey} ${item.x} ${item.z} ${item.mode ?? 'cycle'}`).join(';') : '';
      view.dataset.roomWells = open ? (whole?.wells ?? []).map(item => `${item.id} ${item.storey} ${item.x} ${item.z} ${item.width} ${item.depth}${item.rail ? ' rail' : ''}`).join(';') : '';
      view.dataset.roomCores = open ? cores.map(item => `${item.id} ${item.kind} ${item.climber} ${item.from} ${item.to}`).join(';') : '';
      view.dataset.roomHatches = open ? (whole?.hatches ?? []).map(item => `${item.id} ${item.storey} ${item.x} ${item.z}`).join(';') : '';
    }
    inspect();
    guides();
  }

  // The storey's height (PIECES-19), fixed or back to automatic.
  for (const box of element.querySelectorAll<HTMLInputElement>('[data-room-layer]')) box.onchange = () => {
    layers[box.dataset.roomLayer as keyof typeof layers] = box.checked;
    refresh();
  };
  const gridPick = q<HTMLSelectElement>('[data-room-grid]');
  gridPick.value = String(ROOM_GRIDS.some(([value]) => value === grid) ? grid : 0);
  grid = Number(gridPick.value);
  gridPick.onchange = () => {
    grid = Number(gridPick.value);
    try { localStorage.setItem(GRID_KEY, String(grid)); } catch { /* private browsing: kept for this session */ }
    say(grid ? `Tracé sur une grille de ${grid >= 1 ? `${grid} m` : `${Math.round(grid * 100)} cm`}.` : 'Tracé sur la grille de la vue.', 'info');
    refresh();
  };
  q<HTMLInputElement>('[data-room-storey-height]').onchange = event => {
    const text = (event.target as HTMLInputElement).value.trim().replace(',', '.');
    const value = text ? Math.round(Math.min(8, Math.max(2, Number(text))) * 100) / 100 : undefined;
    if (value !== undefined && !Number.isFinite(value)) return refresh();
    const level = storey;
    if (editWhole(all => setStoreyHeight(all, level, value))) say(value === undefined ? 'Hauteur de l’étage automatique : celle de sa pièce la plus haute.' : `Hauteur de l’étage : ${metres(value)} m. L’étage du dessus se pose là ; une pièce plus haute le traverse.`, 'info');
    refresh();
  };
  // ESC-2: the wheel over the view turns the simple stairs or the core about to be laid (not the camera).
  window.addEventListener('wheel', event => {
    if (!open || drag || (mode !== 'stairs' && mode !== 'core') || !(event.target instanceof HTMLCanvasElement) || !stage.contains(event.target) || event.ctrlKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const step = event.deltaY > 0 ? 1 : -1;
    if (mode === 'core') {
      const shown = core.kind === 'lift' ? undefined : hoverShape;
      core.direction = nextDirection(shown?.direction ?? core.direction, step);
      core.turned = true;
      // The next wall the pointer is near, not a place away from any room (docs/252).
      if (shown?.open && lastHover) for (let quarter = 0; quarter < 3 && !previewAt(lastHover)?.open; quarter++) core.direction = nextDirection(core.direction, step);
    }
    else {
      const sp = level();
      const from = stairDirection ?? hoverShape?.direction ?? (lastHover && sp ? autoDirection(sp, lastHover[0], lastHover[1]) : undefined) ?? '+x';
      stairDirection = nextDirection(from, step);
    }
    const direction = mode === 'core' ? core.direction : stairDirection!;
    hoverShape = lastHover ? previewAt(lastHover) : undefined;
    note(mode === 'core' && core.kind !== 'lift' ? `Entrée de la cage : on y va ${DIRECTION_NAMES[direction]} (molette : un autre mur).` : `Sens de montée : ${DIRECTION_NAMES[direction]} (molette pour tourner).`);
    guides();
  }, { capture: true, passive: false });
  // The next stair core (ESC-1).
  q<HTMLSelectElement>('[data-room-core-kind]').onchange = event => { core.kind = (event.target as HTMLSelectElement).value as CoreKind; refresh(); };
  q<HTMLSelectElement>('[data-room-core-climber]').onchange = event => { core.climber = (event.target as HTMLSelectElement).value as Climber; refresh(); };
  q<HTMLSelectElement>('[data-room-core-to]').onchange = event => { core.to = Number((event.target as HTMLSelectElement).value); refresh(); };
  for (const button of element.querySelectorAll<HTMLButtonElement>('[data-room-mode]')) button.onclick = () => {
    mode = button.dataset.roomMode as RoomMode;
    if (mode === 'core') {
      const preset = button.dataset.roomCorePreset;
      if (preset === 'lift' || preset === 'belt') core.kind = preset;
      else if (core.kind === 'lift' || core.kind === 'belt') core.kind = 'landing';
      core.turned = false;
    }
    path = undefined;
    pathHover = undefined;
    hoverShape = undefined;
    // Something else is about to be drawn: the wall, door or pillar chosen before no longer fills the inspector (PIECES-26).
    if (mode !== 'pick') {
      chosenStairs = chosenPartition = chosenPillar = chosenDoor = chosenPart = undefined;
      chosenWall = undefined;
    }
    say(mode === 'core' && core.kind === 'lift' ? 'Cliquez sur le sol, près du mur d’une pièce : l’ascenseur (sa gaine vue avant le clic) dessert cet étage jusqu’à celui choisi ci-dessous, un bouton d’appel à chaque étage, un panneau d’étages dans la cabine. Molette : tourner la porte.'
      : mode === 'core' ? 'Cliquez près du mur d’une pièce : la cage se colle dehors, son entrée (en jaune) vers la pièce, et monte jusqu’à l’étage choisi ci-dessous. Molette : choisir un autre mur.' : mode === 'shape' ? 'Cliquez chaque angle de la pièce sur le sol, hors des pièces ; le premier angle ou Entrée la ferme.' : mode === 'room' ? 'Glissez sur le sol de la vue : le rectangle devient une pièce (au moins 1 m de côté).' : mode === 'pillar' ? 'Cliquez dans une pièce : un pilier s’y pose.'
      : mode === 'hatch' ? 'Cliquez dans une pièce d’un étage : une trappe s’y pose, elle s’ouvre quand R-01 reste dessus et le laisse tomber dans la pièce du dessous.'
        : mode === 'zone' ? 'Glissez sur le sol d’une pièce : la zone prend ce rectangle.'
        : mode === 'partition' ? 'Glissez dans une pièce : une cloison droite ; d’un mur au mur d’en face, la pièce est coupée en deux. Ou cliquez angle par angle : un mur en ligne brisée (Entrée pour finir).'
          : mode === 'well' ? 'Cliquez dans une pièce d’étage : un trou ouvert s’y perce dans le sol, garde-corps autour ; R-01 qui y passe tombe à l’étage du dessous.'
          : mode === 'lift' ? 'Cliquez dans une pièce : un ascenseur de 1,2 × 1,2 m y monte à l’étage du dessus, ajouté s’il manque (depuis le dernier de plusieurs étages : il descend). Le tank replié le prend aussi.'
          : mode === 'stairs' ? 'Cliquez dans une pièce : un escalier y monte vers l’étage du dessus (ajouté s’il manque), tel qu’il se voit sous le pointeur. Molette : le tourner.' : undefined, 'info');
    refresh();
  };
  /** The storeys a stairwell from `from` may climb to, as options. */
  function topOptions(whole: FloorPlan, from: number, chosen?: number): string {
    return coreTops(whole, from).map(([storey, label]) => `<option value="${storey}"${storey === chosen ? ' selected' : ''}>${escape(label)}</option>`).join('');
  }
  /** A stairwell already laid, up to another storey (docs/252). */
  function setTop(id: string, to: number) {
    if (editWhole(all => setCoreTop(all, id, to))) say(`La cage monte jusqu’à « ${storeyLabel(plan()!, to)} » (Ctrl+Z pour revenir).`, 'info');
    refresh();
  }
  /** A change of the chosen stairs, the room rebuilt (one step of undo). */
  function stairsEdit(make: (whole: FloorPlan, id: string) => { plan: FloorPlan } | { reason: string }, done?: string) {
    const id = chosenStairs;
    if (id && editWhole(whole => make(whole, id)) && done) say(done, 'info');
    refresh();
  }
  q<HTMLSelectElement>('[data-room-stairs-new]').onchange = event => {
    newSteps = (event.target as HTMLSelectElement).value as typeof newSteps;
    refresh();
  };
  q<HTMLSelectElement>('[data-room-stairs-kind]').onchange = event => stairsEdit((whole, id) => setStairsType(whole, id, (event.target as HTMLSelectElement).value as typeof newSteps), 'Type d’escalier changé.');
  q<HTMLInputElement>('[data-room-stairs-width]').onchange = event => {
    const value = Number((event.target as HTMLInputElement).value.replace(',', '.'));
    if (Number.isFinite(value)) stairsEdit((whole, id) => editStairs(whole, id, { width: Math.min(2, Math.max(0.8, value)) }), `Largeur : ${metres(Math.min(2, Math.max(0.8, value)))} m.`);
  };
  q<HTMLSelectElement>('[data-room-stairs-under]').onchange = event => {
    const value = (event.target as HTMLSelectElement).value;
    stairsEdit((whole, id) => editStairs(whole, id, { open: value === 'open' ? true : undefined, closet: value === 'closet' ? true : undefined }));
  };
  for (const pick of inspector.querySelectorAll<HTMLSelectElement>('[data-room-stairs-side]')) pick.onchange = () => stairsEdit((whole, id) => {
    const stairs = whole.stairs.find(item => item.id === id)!;
    const sides = [stairs.sides?.[0] ?? 'auto', stairs.sides?.[1] ?? 'auto'] as NonNullable<PlanStairs['sides']>;
    sides[Number(pick.dataset.roomStairsSide) as 0 | 1] = pick.value as NonNullable<PlanStairs['sides']>[0];
    return editStairs(whole, id, { sides: sides.every(value => value === 'auto') ? undefined : sides });
  });
  q<HTMLSelectElement>('[data-room-stairs-turns]').onchange = event => stairsEdit((whole, id) => editStairs(whole, id, { turns: Number((event.target as HTMLSelectElement).value) }));
  q<HTMLSelectElement>('[data-room-stairs-hand]').onchange = event => stairsEdit((whole, id) => editStairs(whole, id, { hand: (event.target as HTMLSelectElement).value as 'left' | 'right' }));
  q<HTMLInputElement>('[data-room-stairs-belt]').onchange = event => stairsEdit((whole, id) => editStairs(whole, id, { belt: (event.target as HTMLInputElement).checked ? true : undefined, ...((event.target as HTMLInputElement).checked ? {} : { twoWay: undefined }) }));
  q<HTMLInputElement>('[data-room-stairs-two-way]').onchange = event => {
    const both = (event.target as HTMLInputElement).checked;
    stairsEdit((whole, id) => { const core = whole.stairs.find(item => item.id === id)?.core; return core ? { plan: setCoreTwoWay(whole, core, both) } : editStairs(whole, id, { twoWay: both ? true : undefined }); });
  };
  q<HTMLButtonElement>('[data-room-stairs-turn]').onclick = () => stairsEdit(turnStairs, 'Escalier tourné d’un quart de tour.');
  const dropStairs = () => {
    // A flight of a shaft (docs/252) goes with its whole stairwell: the other storeys' would lead nowhere.
    const drop = (whole: FloorPlan, id: string) => { const shaft = whole.stairs.find(item => item.id === id && item.shaft)?.core; return shaft ? { plan: removeCore(whole, shaft) } : removeStairs(whole, id); };
    if (chosenStairs && editWhole(whole => drop(whole, chosenStairs!))) {
      chosenStairs = undefined;
      say('Escalier supprimé (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  };
  const dropPartition = () => {
    if (chosenPartition && editWhole(whole => removePartition(whole, chosenPartition!))) {
      chosenPartition = undefined;
      chosenPillar = undefined;
      chosenWall = undefined;
      chosenPart = undefined;
      say('Cloison supprimée (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  };
  /** The next corner of the room drawn angle by angle: on the grid, square to the one before. */
  function shapeCorner(at: Point): Point {
    const point = cornerNear(at) ?? snapped(at);
    const last = path?.at(-1);
    return last ? nextCorner(last, point) : point;
  }
  /** Ends the room drawn angle by angle (PIECES-11): a room of any shape, or why not. */
  function closeShape() {
    const corners = path;
    path = undefined;
    pathHover = undefined;
    if (!corners || corners.length < 3) {
      say('Une pièce libre a au moins trois angles : cliquez chaque angle sur le sol, puis le premier ou Entrée.');
      refresh();
      return;
    }
    let made: string | undefined;
    if (edit(sp => {
      const result = interpretPolygon(sp, corners, {});
      if (result.kind === 'invalid') return { reason: result.reason };
      if (result.kind !== 'room') return { reason: 'Tracez la pièce hors des pièces existantes.' };
      made = result.id;
      return { plan: result.plan };
    })) {
      selected = made;
      say('Pièce libre créée : réglez-la dans l’inspecteur, ou tracez la suivante.', 'info');
    }
    refresh();
  }
  /** Ends the interior wall drawn corner by corner (plan 2D's broken line, now in the view). */
  function closePartition() {
    const corners = path;
    path = undefined;
    pathHover = undefined;
    if (!corners || corners.length < 2) {
      say('Mur en ligne brisée abandonné : cliquez au moins deux points.', 'info');
      refresh();
      return;
    }
    let split = false;
    if (edit(sp => {
      const made = interpretPartition(sp, corners);
      if (made.kind === 'interior' || made.kind === 'split') {
        split = made.kind === 'split';
        return { plan: made.plan };
      }
      return { reason: made.kind === 'invalid' ? made.reason : 'Mur impossible ici.' };
    })) say(split ? 'Pièce coupée par le mur.' : 'Mur intérieur posé.', 'info');
    refresh();
  }
  function dropPillar() {
    const id = chosenPillar;
    if (id && edit(sp => ({ plan: floorPlanSchema.parse({ ...sp, pillars: sp.pillars.filter(item => item.id !== id) }) }))) {
      chosenPillar = undefined;
      say('Pilier supprimé (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  }
  /** An opening chosen by a click (PIECES-21): its card, nothing else chosen. */
  function chooseDoor(found: { id: string; storey: number }) {
    storey = found.storey;
    chosenDoor = found.id;
    selected = chosenStairs = chosenPartition = chosenPillar = undefined;
    chosenWall = undefined;
    chosenPart = undefined;
    say('Ouverture choisie : changez-la ou supprimez-la dans l’inspecteur.', 'info');
  }
  function dropDoor() {
    const id = chosenDoor;
    if (!id) return;
    if (edit(sp => ({ plan: withoutOpening(sp, id) }))) {
      chosenDoor = undefined;
      say('Ouverture supprimée : le mur est plein (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  }
  /** The opening under the pointer: one of its parts, or its hole nearer than anything solid. */
  function openingUnder(x: number, y: number): { id: string; storey: number } | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const hit = hitAt(x, y);
    const solid = hit ? Math.hypot(...hit.point.map((value, axis) => value - origin[axis]!)) : Infinity;
    const hole = openingThrough(whole, origin, direction, level => level <= topShown(whole) && host.inSight?.(storeyElevation(whole, level)) !== false);
    if (hole && hole.distance * Math.hypot(...direction) < solid) return { id: hole.door, storey: hole.storey };
    const door = hit && planDoorOf(whole, hit.entity.id);
    return door ? { id: door.id, storey: door.storey ?? 0 } : undefined;
  }
  function dropWall() {
    const run = chosenWall;
    let kept: string | undefined;
    if (run && edit(sp => {
      const made = removeWall(sp, panAt(sp, run, wallAlong) ?? run);
      if ('room' in made) kept = made.room;
      return made;
    })) {
      chosenWall = undefined;
      chosenPart = undefined;
      selected = kept;
      say('Mur supprimé : ses deux pièces n’en font plus qu’une (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  }
  q<HTMLButtonElement>('[data-room-stairs-remove]').onclick = dropStairs;
  q<HTMLButtonElement>('[data-room-partition-remove]').onclick = dropPartition;
  q<HTMLSelectElement>('[data-room-link]').onchange = event => {
    const value = (event.target as HTMLSelectElement).value as RoomLink;
    if (mode === 'core') coreLink = value;
    else link = value;
    refresh();
  };
  /** The chosen room whole in the view, as near as it takes (PIECES-28). */
  function frameRoom() {
    const whole = plan();
    const room = chosenRoom();
    if (!whole || !room) return;
    const rects = roomRects(room);
    const [x0, x1] = [Math.min(...rects.map(item => item.x)), Math.max(...rects.map(item => item.x + item.width))];
    const [z0, z1] = [Math.min(...rects.map(item => item.z)), Math.max(...rects.map(item => item.z + item.depth))];
    const height = roomHeight(storeyPlan(whole, storey), room);
    host.viewWhole?.([(x0 + x1) / 2, storeyElevation(whole, storey) + (room.elevation ?? 0) + height / 2, (z0 + z1) / 2], Math.hypot(x1 - x0, height, z1 - z0) / 2, true);
  }
  function duplicate() {
    const id = selected;
    let made: string | undefined;
    if (id && editWhole(whole => {
      const result = copyRoom(whole, id, alone());
      if ('id' in result) made = result.id;
      return result;
    })) {
      selected = made;
      say(`Pièce dupliquée : « ${chosenRoom()?.label ?? ''} », murs pleins, sans ses meubles (Ctrl+Z pour revenir).`, 'info');
    }
    refresh();
  }
  q<HTMLButtonElement>('[data-room-duplicate]').onclick = duplicate;
  /** The chosen room given a ceiling height (PIECES-5), within 2 to 24 m, 1.2 m at least over its floor. */
  function setHeight(value: number) {
    const id = selected;
    if (!id || !Number.isFinite(value)) return refresh();
    if (editWhole(all => setRoomCeiling(all, id, value))) say(`Hauteur sous plafond : ${metres(chosenRoom() ? roomHeight(level()!, chosenRoom()!) : value)} m.`, 'info');
    refresh();
  }
  /** The chosen room set in the air (PIECES-23), the rooms it opens onto high enough. */
  function setElevation(value: number) {
    const id = selected;
    if (!id || !Number.isFinite(value)) return refresh();
    let raised: string[] = [];
    let lifted: number | undefined;
    if (editWhole(all => {
      const made = setRoomElevation(all, id, value);
      if ('raised' in made) ({ raised, lifted } = made);
      return made;
    })) say(`${value > 0 ? `Pièce posée à ${metres(chosenRoom()?.elevation ?? value)} m : ses passages s’ouvrent à cette hauteur.` : 'Pièce posée au sol de l’étage.'}${raisedWords(raised, lifted)}`, 'info');
    refresh();
  }
  const raisedWords = (raised: readonly string[], lifted?: number) => [
    raised.length ? ` Plafond de ${raised.map(name => `« ${name} »`).join(' et ')} monté pour laisser voir l’ouverture.` : '',
    lifted ? ` Son étage passe à ${metres(lifted)} m de haut pour laisser la place ; ce qui est au-dessus monte d’autant.` : '',
  ].join('');
  q<HTMLInputElement>('[data-room-elevation-value]').onchange = event => setElevation(Number((event.target as HTMLInputElement).value.replace(',', '.')));
  q<HTMLSelectElement>('[data-room-elevation]').onchange = event => setElevation(Number((event.target as HTMLSelectElement).value));
  q<HTMLSelectElement>('[data-room-new-elevation]').onchange = event => {
    newElevation = Number((event.target as HTMLSelectElement).value);
    say(newElevation ? `La prochaine pièce tracée à côté d’une autre se pose à ${metres(newElevation)} m.` : undefined, 'info');
    refresh();
  };
  /** What piling a room up did, in words: its openings, the rooms that went up, those that did not. */
  const stackWords = (made: { opened: number; raised: readonly string[]; low: readonly string[] }) => [
    made.opened ? ` ${made.opened > 1 ? `${made.opened} ouvertures répétées` : 'Ouverture répétée'} en haut.` : '',
    made.raised.length ? ` ${made.raised.map(name => `« ${name} »`).join(' et ')} monte aussi haut : tous les étages donnent dessus.` : '',
    made.low.length ? ` ${made.low.map(name => `« ${name} »`).join(' et ')} s’arrête plus bas : un « + » sur leur mur l’ouvre sur les étages.` : '',
  ].join('');
  function pile(id: string) {
    let made: ReturnType<typeof stackRoom> | undefined;
    if (editWhole(all => (made = stackRoom(all, id, 2))) && made && 'plan' in made) {
      const above = made.rooms.at(-1);
      storey = made.plan.rooms.find(item => item.id === above)?.storey ?? storey;
      selected = above;
      host.viewHeight?.(storeyElevation(made.plan, storey));
      say(`Même pièce posée à « ${storeyLabel(made.plan, storey)} ».${stackWords(made)}`, 'info');
    }
    refresh();
  }
  q<HTMLInputElement>('[data-room-height-value]').onchange = event => setHeight(Number((event.target as HTMLInputElement).value.replace(',', '.')));
  q<HTMLSelectElement>('[data-room-raise]').onchange = event => {
    const value = Number((event.target as HTMLSelectElement).value);
    const id = selected;
    if (id && edit(sp => checked(sp, floorPlanSchema.parse({ ...sp, rooms: sp.rooms.map(item => item.id === id ? withRoomRaise(sp, item, value) : item) })))) {
      // Out of a stairwell or a lift, the way up is sunk into the raised floor when the author asks for it; without it R-01 goes down, never back up.
      const shafts = level() ? planSegments(level()!).filter(({ door, before, after }) => door && (before?.id === id ? after : after?.id === id ? before : undefined)?.core !== undefined) : [];
      const bare = shafts.some(({ door }) => !door!.climb);
      say(value ? `Sol surélevé de ${Math.round(value * 100)} cm. Marches ou rampe devant une ouverture : en option, dans ses réglages.${bare ? ' Attention : une cage ou un ascenseur y donne sans marches, R-01 y descend sans pouvoir remonter. Pour l’y faire remonter, choisissez sa porte et cochez « Marches jusqu’à l’ouverture ».' : shafts.length ? ' Devant la cage ou l’ascenseur, le passage est creusé dans le sol.' : ''}` : 'Sol remis au niveau de l’étage.', 'info');
    }
    refresh();
  };
  q<HTMLButtonElement>('[data-room-height-all]').onclick = () => {
    const sp = level();
    const room = chosenRoom();
    if (!sp || !room) return;
    const value = roomHeight(sp, room);
    if (edit(storeyOnly => checked(storeyOnly, floorPlanSchema.parse({ ...storeyOnly, rooms: storeyOnly.rooms.map(item => withRoomHeight(storeyOnly, item, value)) })))) say(`Toutes les pièces de l’étage à ${metres(value)} m sous plafond.`, 'info');
    refresh();
  };
  q<HTMLInputElement>('[data-room-name]').onchange = event => {
    const label = (event.target as HTMLInputElement).value.trim().slice(0, 40);
    const id = selected;
    if (!label || !id) return refresh();
    edit(sp => ({ plan: floorPlanSchema.parse({ ...sp, rooms: sp.rooms.map(item => item.id === id ? { ...item, label } : item) }) }));
    refresh();
  };
  // A room open onto the storey below (PIECES-14): checked on the whole plan (it needs rooms under it).
  q<HTMLInputElement>('[data-room-open]').onchange = event => {
    const id = selected;
    const open = (event.target as HTMLInputElement).checked;
    if (id && editWhole(all => {
      const next = floorPlanSchema.parse({ ...all, rooms: all.rooms.map(item => {
        if (item.id !== id) return item;
        const changed = { ...item, open: open ? true as const : undefined };
        if (!open) delete changed.open;
        return changed;
      }) });
      const issue = voidProblems(next).find(problem => !voidProblems(all).includes(problem));
      return issue ? { reason: issue } : { plan: next };
    })) say(open ? 'Pièce ouverte sur l’étage du dessous : son sol et le plafond du dessous ont disparu.' : 'Pièce refermée : son sol revient.', 'info');
    refresh();
  };
  // Size and place in figures (PIECES-13).
  const figure = (key: string) => Number(q<HTMLInputElement>(`[data-room-${key}]`).value.replace(',', '.'));
  for (const key of ['width', 'depth'] as const) q<HTMLInputElement>(`[data-room-${key}]`).onchange = () => {
    const id = selected;
    const value = fixed(figure(key));
    if (id && Number.isFinite(value)) editPile(whole => resizePile(whole, id, { [key]: value }, alone()), `${key === 'width' ? 'Largeur' : 'Profondeur'} : ${metres(value)} m.`);
    refresh();
  };
  for (const key of ['x', 'z'] as const) q<HTMLInputElement>(`[data-room-${key}]`).onchange = () => {
    const id = selected;
    const value = fixed(figure(key));
    const room = chosenRoom();
    if (id && room && Number.isFinite(value)) editPile(whole => movePile(whole, id, key === 'x' ? value - room.x : 0, key === 'z' ? value - room.z : 0, alone()), 'Pièce déplacée avec ses portes, piliers et lampes.');
    refresh();
  };
  q<HTMLSelectElement>('[data-room-height]').onchange = event => setHeight(Number((event.target as HTMLSelectElement).value));
  q<HTMLButtonElement>('[data-room-remove]').onclick = () => {
    const id = selected;
    if (!id) return;
    const count = alone() ? 1 : pileOf(plan()!, id).length;
    if (editPile(whole => removePile(whole, id, alone()), `${count > 1 ? `Pile supprimée, ${count} étages` : 'Pièce supprimée'} (Ctrl+Z pour revenir).`)) selected = undefined;
    refresh();
  };

  /** Ends a drag: the change is made once, the room rebuilt (one step of undo). */
  function finish(done: NonNullable<typeof drag>) {
    // A click on an opening, no drag (PIECES-21): that opening, not its wall nor the floor behind.
    if (done.door && !done.moved) return chooseDoor(done.door);
    if (done.what === 'draw' && mode === 'core') {
      const sp = level();
      if (!sp) return;
      // A click: the size it needs, where the preview showed it; a drag: the rectangle drawn, climbing
      // along its longer side the way chosen.
      const whole = plan()!;
      const spot = done.moved ? undefined : spotAt(whole, sp, done.start);
      const rect = spot?.rect ?? draftRect(sp, done);
      const direction = spot?.direction ?? drawnWay(whole, rect);
      const spec = { kind: core.kind, climber: core.climber, to: core.to, direction, from: storey, rect, link: coreLink };
      let made: string | undefined;
      if (editWhole(all => {
        const result = addCore(all, spec);
        if ('id' in result) made = result.id;
        return result;
      })) {
        const room = plan()?.rooms.find(item => item.core === made && (item.storey ?? 0) === storey);
        selected = room?.id;
        const level = plan()!;
        const ids = new Set(level.rooms.filter(item => item.core === made).map(item => item.id));
        const shut = !isShaft(spec.kind) || coreLink === 'none' ? [] : Array.from({ length: spec.to - storey + 1 }, (_, index) => storey + index)
          .filter(index => !planSegments(storeyPlan(level, index)).some(item => item.door && ((item.before && ids.has(item.before.id)) || (item.after && ids.has(item.after.id)))));
        if (isShaft(spec.kind)) say(`${CORE_KINDS[spec.kind]} posé${spec.kind === 'belt' ? 'e' : ''} de « ${storeyLabel(level, storey)} » à « ${storeyLabel(level, spec.to)} », entrée du même côté à chaque étage.${shut.length ? ` Pas encore d’entrée à ${shut.map(index => `« ${storeyLabel(level, index)} »`).join(', ')} : aucune pièce en face. Tracez-en une contre la cage, elle s’ouvrira dessus.` : ''}`, 'info');
        else say(`${CORE_KINDS[spec.kind]} (${spec.climber === 'human' ? 'humain' : 'robot'}) créé de « ${storeyLabel(plan()!, storey)} » à « ${storeyLabel(plan()!, spec.to)} » : une ${spec.kind === 'lift' ? 'gaine d’ascenseur' : 'pièce « Cage d’escalier »'} à chaque étage, reliée aux pièces qu’elle touche.`, 'info');
      }
      return;
    }
    if (done.what === 'draw' && mode === 'zone') {
      const sp = level(), rect = rectBetween(done.start, done.to, step()), room = sp && roomAt(sp, done.start[0], done.start[1]);
      if (!room) return say('Commencez la zone sur le sol d’une pièce.');
      if (rect.width < FLOOR_ZONE.least || rect.depth < FLOOR_ZONE.least) return say('Glissez un rectangle sur le sol : la zone prend cette taille.');
      if ((room.floorZones?.length ?? 0) >= FLOOR_ZONE.most) return say(`Une pièce a au plus ${FLOOR_ZONE.most} zones de sol.`);
      if (edit(plan => ({ plan: { ...plan, rooms: plan.rooms.map(item => (item.id === room.id ? { ...item, floorZones: [...item.floorZones ?? [], newFloorZone(item, rect)] } : item)) } }))) {
        selected = room.id;
        card.open('floor-zones');
        say('Zone de sol posée : matière, couleur et bordure dans l’inspecteur, ou tracez la suivante.', 'info');
      }
      return;
    }
    if (done.what === 'draw' && mode === 'partition') {
      const [a, b] = [snapped(done.start), snapped(done.to)];
      // A click (no drag): the first corner of a wall in a broken line, ended by Entrée or its last corner.
      if (!path && Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) {
        path = [a];
        say('Mur en ligne brisée : cliquez chaque angle, puis le dernier à nouveau ou Entrée. Retour arrière retire un angle.', 'info');
        return;
      }
      let split = false;
      const before = new Set(plan()?.partitions.map(item => item.id));
      if (edit(sp => {
        const made = addPartition(sp, a, b);
        if ('plan' in made) split = made.split;
        return made;
      })) {
        // Chosen at once, as a pillar is: its settings are in the inspector.
        chosenPartition = plan()?.partitions.find(item => !before.has(item.id))?.id;
        if (chosenPartition) selected = undefined;
        say(split ? 'Pièce coupée en deux par la cloison.' : 'Cloison posée : avec « Choisir », glissez-la pour la déplacer ou retirez-la dans l’inspecteur.', 'info');
      }
      return;
    }
    if ((done.what === 'stairs' || done.what === 'partition') && done.id) {
      if (!done.moved) return;
      const [dx, dz] = delta(done);
      if (Math.abs(dx) < EPS && Math.abs(dz) < EPS) return;
      const id = done.id;
      if (done.what === 'stairs') {
        if (editWhole(whole => {
          const stairs = whole.stairs.find(item => item.id === id);
          return stairs ? moveStairs(whole, id, stairs.x + dx, stairs.z + dz) : { reason: 'Cet escalier n’existe plus.' };
        })) say('Escalier déplacé.', 'info');
      } else if (editWhole(whole => movePartition(whole, id, dx, dz))) say('Cloison déplacée.', 'info');
      return;
    }
    if (done.what === 'height' && done.id) {
      if (done.moved && done.height !== undefined) setHeight(done.height);
      return;
    }
    if (done.what === 'elevation' && done.id) {
      if (done.moved && done.height !== undefined) setElevation(done.height);
      return;
    }
    if (done.what === 'draw') {
      const [a, b] = [done.start, done.to];
      // From outside the rooms (PIECES-6): a room set against the walls near it, joined to the rooms it touches.
      // Set as high as a storey above, it is a room of that storey.
      const placed = plan() ? storeyAtHeight(plan()!, storey, newElevation) : { storey, elevation: newElevation };
      const storeyOnly = plan() ? storeyPlan(plan()!, placed.storey) : undefined;
      const beside = storeyOnly ? roomBeside(storeyOnly, a, b, step(), link, new Set((plan()?.lifts ?? []).flatMap(item => (item.core ? [item.core] : []))), coreWays(plan()!)) : undefined;
      if (beside && 'reason' in beside) return say(beside.reason);
      if (beside) {
        let raised: string[] = [];
        let lifted: number | undefined;
        if (newElevation ? editWhole(all => {
          // Drawn, joined and set in the air in one step (PIECES-23).
          const drawn = withStorey(all, placed.storey, beside.plan);
          const id = drawn.rooms.at(-1)!.id;
          const made = setRoomElevation(drawn, id, placed.elevation);
          if ('raised' in made) ({ raised, lifted } = made);
          return made;
        }) : edit(() => ({ plan: beside.plan }))) {
          selected = newElevation ? plan()!.rooms.at(-1)!.id : beside.id;
          const upstairs = placed.storey !== storey ? storeyLabel(plan()!, placed.storey) : undefined;
          storey = placed.storey;
          const joined = beside.linked.length ? ` et reliée par ${link === 'door' ? 'une porte' : 'un passage'} à ${beside.linked.length > 1 ? `${beside.linked.length} pièces` : `« ${storeyOnly!.rooms.find(item => item.id === beside.linked[0])?.label ?? beside.linked[0]} »`}` : '';
          const cores = beside.cores.map(id => `« ${storeyOnly!.rooms.find(item => item.id === id)?.label ?? id} »`).join(' et ');
          say(`Pièce créée${joined || (link === 'none' ? ', murs pleins' : '')}${cores ? `, ouverte sur ${cores}` : ''} (${metres(beside.rect.width)} × ${metres(beside.rect.depth)} m)${upstairs ? `, à « ${upstairs} »${placed.elevation ? `, posée à ${metres(placed.elevation)} m` : ''}` : newElevation ? `, posée à ${metres(newElevation)} m` : ''}${beside.refused ? ` ; passage refusé : ${beside.refused.replace(/\.$/, '')}` : ''}.${raisedWords(raised, lifted)} Réglez-la dans l’inspecteur, ou tracez la suivante.`, beside.refused ? 'error' : 'info');
        }
        return;
      }
      const result = (sp: FloorPlan) => interpretStroke(sp, a, b, { step: step(), reach: 0.3, click: 0.3, opening: 'passage', width: 0.9 });
      const sp = level();
      if (!sp) return;
      const made = result(sp);
      if (made.kind === 'invalid') return say(made.reason);
      if (made.kind !== 'room' && made.kind !== 'grow' && made.kind !== 'notch' && made.kind !== 'partition') return say('Glissez un rectangle d’au moins 1 m sur le sol.');
      if (edit(() => ({ plan: made.plan }))) {
        selected = made.kind === 'room' || made.kind === 'partition' ? made.id : made.room;
        const words = { room: 'Pièce créée', grow: 'Pièce agrandie', notch: 'Pièce entaillée', partition: 'Pièce coupée en deux' } as const;
        say(`${words[made.kind]} : réglez-la dans l’inspecteur, ou tracez la suivante.`, 'info');
      }
      return;
    }
    if (!done.moved) return;
    if (done.what === 'room' && done.id) {
      const [dx, dz] = delta(done);
      if (Math.abs(dx) < EPS && Math.abs(dz) < EPS) return;
      const id = done.id;
      const before = level();
      const glued = before !== undefined && glueRoomMove(before, id, [dx, dz], 0, 1e-3).glued;
      editPile(whole => movePile(whole, id, dx, dz, alone()), glued ? 'Pièce collée à sa voisine : ouvrez-la d’un « + » sur leur mur.' : 'Pièce déplacée avec ses portes, piliers et lampes.');
    } else if (done.what === 'wall' && done.run) {
      const line = wallLine(done);
      const run = done.run;
      if (Math.abs(line - run.line) < EPS) return;
      moveChosenWall(run, line, run.to - run.from < (chosenWall ? chosenWall.to - chosenWall.from : 0) - EPS ? 'Ce pan de mur est déplacé, le reste de la ligne reste (Maj en glissant : toute la ligne).' : 'Mur déplacé : les deux côtés suivent.');
    } else if (done.what === 'pillar' && done.id) {
      const [x, z] = snapped(done.to);
      const id = done.id;
      edit(sp => roomAt(sp, x, z) ? checked(sp, movePillar(sp, id, x, z)) : { reason: 'Un pilier reste dans une pièce.' });
    }
  }

  return {
    element,
    setOpen(value: boolean) {
      if (open === value) return;
      open = value;
      element.hidden = !value;
      drag = undefined;
      path = undefined;
      pathHover = undefined;
      if (!value) {
        host.guides([]);
        host.handles?.([]);
        const view = canvas();
        if (view) view.dataset.roomTool = '';
        hiddenKey = '';
        hiddenIds = new Set();
        element.dataset.roomHidden = '0';
        host.hide?.([]);
        viewed = floorsAt = undefined;
        volume.show(undefined, undefined, false, false);
        marks.set([]);
        inspect();
      }
      // An old level, or a model: the walls it has become a room as soon as the tool is taken.
      const room = value ? host.room() : undefined;
      if (room && !plan() && planFromShell(room)) giveRooms();
      // It starts on the storey the author is looking at (PIECES-26), not always the ground floor.
      const whole = value ? plan() : undefined;
      if (whole) storey = viewed = storeyInView(whole) ?? Math.min(storey, storeyCount(whole) - 1);
      refresh();
    },
    /** An object was chosen elsewhere: the inspector is its own, nothing of the plan stays chosen. */
    unchoose() {
      if (!inspected) return;
      inspected = '';
      selected = chosenStairs = chosenPartition = chosenPillar = chosenDoor = undefined;
      chosenWall = undefined;
      chosenPart = undefined;
      host.inspect?.(undefined);
      refresh();
    },
    get open() { return open; },
    /** « Pièces » or « Escaliers et ascenseurs » (CONSTRUIRE-4): the modes and lists of the one shown. */
    setSection(value: RoomSection) {
      if (section === value) return;
      section = value;
      if (!(value === 'climb' ? CLIMB_MODES : ROOM_MODES).includes(mode)) mode = 'pick';
      path = undefined;
      message = undefined;
      refresh();
    },
    get section() { return section; },
    /** « Étage seul »: the tool works on the storey the view shows. */
    showStorey(value: number) {
      const whole = plan();
      if (value === storey || !whole || value >= storeyCount(whole)) return;
      storey = value;
      selected = undefined;
      drag = undefined;
      refresh();
    },
    get mode() { return mode; },
    get selected() { return selected; },
    roomChanged() { refresh(); },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey || event.shiftKey || event.ctrlKey) return false;
      const whole = plan();
      if (!whole) {
        giveRooms();
        refresh();
        return true;
      }
      const start = (what: NonNullable<typeof drag>['what'], at: Point, y: number, extra: Partial<NonNullable<typeof drag>> = {}) => {
        const door = mode === 'pick' || mode === 'room' ? openingUnder(event.clientX, event.clientY) : undefined;
        drag = { pointer: event.pointerId, what, y, start: at, to: at, moved: false, ...(door ? { door } : {}), ...extra };
        chosenDoor = undefined;
        (event.target as HTMLCanvasElement).setPointerCapture?.(event.pointerId);
      };
      // The chosen room's height handle (PIECES-5), then its move handle: they show over the walls. The
      // height one answers while drawing rooms too; the clicks of the pillar, stairs and hatch modes stay theirs.
      const lift = mode === 'pick' || mode === 'room' || mode === 'partition' ? heightHandleAt() : undefined;
      if (lift && selected) {
        const [sx, sy] = host.project(lift);
        if (Math.hypot(sx - event.clientX, sy - event.clientY) <= GRAB) {
          start('height', [0, 0], lift[1], { id: selected, height: roomHeight(storeyPlan(whole, storey), chosenRoom()!) });
          say('Glissez vers le haut ou le bas : la hauteur sous plafond suit (pas de 10 cm).', 'info');
          refresh();
          return true;
        }
      }
      const place = mode === 'pick' || mode === 'room' ? elevationHandleAt() : undefined;
      if (place && selected) {
        const [sx, sy] = host.project(place);
        if (Math.hypot(sx - event.clientX, sy - event.clientY) <= GRAB) {
          start('elevation', [place[0], place[2]], place[1], { id: selected, height: chosenRoom()?.elevation ?? 0 });
          say('Glissez vers le haut ou le bas : toute la pièce se pose à cette hauteur (pas de 10 cm).', 'info');
          refresh();
          return true;
        }
      }
      const handle = mode === 'pick' ? handleAt() : undefined;
      if (handle && selected) {
        const [sx, sy] = host.project(handle);
        if (Math.hypot(sx - event.clientX, sy - event.clientY) <= GRAB) {
          const at = onPlane(event.clientX, event.clientY, handle[1]);
          if (at) {
            start('room', at, handle[1], { id: selected });
            refresh();
            return true;
          }
        }
      }
      if (mode === 'partition' && path) {
        const at = onPlane(event.clientX, event.clientY, storeyElevation(whole, storey));
        if (!at) return true;
        const corner = shapeCorner(at);
        const last = path.at(-1)!;
        if (Math.hypot(corner[0] - last[0], corner[1] - last[1]) < Math.max(0.2, step() * 0.75)) closePartition();
        else {
          path.push(corner);
          if (path.length >= 16) closePartition();
          else say('Cliquez l’angle suivant ; le dernier à nouveau (croix) ou Entrée pour finir le mur.', 'info');
          refresh();
        }
        return true;
      }
      if (mode === 'shape') {
        const at = onPlane(event.clientX, event.clientY, storeyElevation(whole, storey));
        if (!at) return true;
        const corner = shapeCorner(at);
        const first = path?.[0];
        if (first && path!.length >= 3 && Math.hypot(corner[0] - first[0], corner[1] - first[1]) < Math.max(0.2, step() * 0.75)) closeShape();
        else {
          if (!path) path = [];
          const last = path.at(-1);
          if (!last || Math.hypot(corner[0] - last[0], corner[1] - last[1]) > EPS) path.push(corner);
          say(path.length < 3 ? 'Cliquez l’angle suivant.' : 'Cliquez l’angle suivant, le premier (croix) ou Entrée pour fermer la pièce.', 'info');
          refresh();
        }
        return true;
      }
      if (mode === 'room' || mode === 'zone' || mode === 'pillar' || mode === 'hatch' || mode === 'well' || mode === 'partition' || mode === 'stairs' || mode === 'lift' || mode === 'core') {
        // The storey of the bar (PIECES-4): a click over a storey seen below draws on the one shaped.
        const y = storeyElevation(whole, storey);
        const at = onPlane(event.clientX, event.clientY, y);
        if (!at) return true;
        if (mode === 'lift') {
          const [x, z] = snapped(at);
          const level = storey;
          const add = (all: FloorPlan) => addLift(all, level, x, z, used => nextId('ascenseur', used));
          // From the top storey a lift goes down; with one storey only, the one above comes with it.
          const alone = storeyCount(whole) < 2;
          if (editWhole(all => (alone ? withStoreyAbove(all, level, x, z, add) : add(all)))) {
            choosePart('lift', plan()?.lifts?.at(-1)?.id);
            say(`Ascenseur posé${alone ? `, avec « ${storeyLabel(plan()!, 1)} » au-dessus` : ''} : il va et vient entre les deux étages. Réglez-le dans l’inspecteur.`, 'info');
          }
          refresh();
          return true;
        }
        if (mode === 'well') {
          const [x, z] = snapped(at);
          const level = storey;
          if (editWhole(all => addWell(all, level, x, z, nextId('tremie', all.wells ?? [])))) {
            choosePart('well', plan()?.wells?.at(-1)?.id);
            say('Trémie posée : le sol est ouvert sur l’étage du dessous, garde-corps autour. Réglez-la dans l’inspecteur.', 'info');
          }
          refresh();
          return true;
        }
        if (mode === 'hatch') {
          const [x, z] = snapped(at);
          const level = storey;
          if (editWhole(whole => addHatch(whole, level, x, z))) {
            choosePart('hatch', plan()?.hatches?.at(-1)?.id);
            say('Trappe posée : R-01 qui reste 1 s dessus tombe à l’étage du dessous.', 'info');
          }
          refresh();
          return true;
        }
        if (mode === 'stairs') {
          const [px, pz] = [fixed(snapTo(at[0], step() / 2)), fixed(snapTo(at[1], step() / 2))];
          const spot = stairsSpot(whole, storey, px, pz, newSteps === 'robot' ? 'robot' : 'human', stairDirection);
          const { x, z } = spot ?? { x: px, z: pz };
          const level = storey;
          const count = storeyCount(whole);
          let made: string | undefined;
          const cage = newSteps === 'spiral' || newSteps === 'switchback';
          if (editWhole(all => {
            const result = addStairsUp(all, level, x, z, newSteps === 'robot' ? 'robot' : 'human', spot?.direction ?? stairDirection);
            if ('id' in result) made = result.id;
            return result;
          })) {
            // A stairwell of the tank is set from stairs laid there (it needs room before its way in).
            const laid = made && plan()?.stairs.find(item => item.x === x && item.z === z && (item.storey ?? 0) === level);
            if (laid && cage && !editWhole(whole => setStairsType(whole, laid.id, newSteps))) say(`Cage du tank refusée ici (${message ?? 'pas la place'}) : posé en marches humaines.`);
            else {
              const now = plan()!, above = storeyCount(now) > count ? `« ${storeyLabel(now, count)} », ajouté au-dessus` : 'l’étage du dessus';
              say(cage ? `Cage du tank posée : elle monte à ${above}. Réglez-la dans l’inspecteur.` : `Escalier posé : il monte à ${above}. Réglez-le dans l’inspecteur, glissez-le pour le déplacer.`, 'info');
            }
            if (laid) {
              chosenStairs = laid.id;
              chosenPartition = undefined;
              chosenPillar = undefined;
              chosenWall = undefined;
              chosenPart = undefined;
              selected = undefined;
            }
          }
          refresh();
          return true;
        }
        if (mode === 'pillar') {
          const [x, z] = snapped(at);
          let made: string | undefined;
          if (edit(sp => {
            const result = addPillar(sp, x, z, parts.next.size, parts.next.shape);
            if ('id' in result) made = result.id;
            return result;
          })) {
            chosenPillar = made;
            selected = undefined;
            say('Pilier posé : réglez-le dans l’inspecteur, glissez-le avec « Choisir ».', 'info');
          }
          refresh();
          return true;
        }
        start('draw', cornerNear(at) ?? at, y);
        say(undefined);
        refresh();
        return true;
      }
      const hit = hitAt(event.clientX, event.clientY);
      if (!hit) {
        // Nothing solid behind the hole of an opening: it is what was clicked.
        const door = openingUnder(event.clientX, event.clientY);
        if (door) {
          chooseDoor(door);
          refresh();
          return true;
        }
        chosenDoor = undefined;
        selected = undefined;
        say(undefined);
        refresh();
        return false;
      }
      storey = hit.storey;
      const sp = storeyPlan(whole, storey);
      const at: Point = [hit.point[0], hit.point[2]];
      // Stairs and interior walls (PIECES-7): chosen, set in the panel, dragged to move.
      const steps = stairsOfEntity(whole, hit.entity.id);
      const inner = steps ? undefined : partitionOfEntity(whole, hit.entity.id);
      if (steps || inner) {
        chosenStairs = steps?.id;
        chosenPartition = inner;
        selected = undefined;
        say(undefined);
        start(steps ? 'stairs' : 'partition', at, hit.point[1], { id: steps?.id ?? inner! });
        refresh();
        return true;
      }
      const before = chosenWall;
      chosenStairs = undefined;
      chosenPartition = undefined;
      chosenPillar = undefined;
      chosenWall = undefined;
      chosenPart = undefined;
      const made = planElementOf(whole, hit.entity);
      if (made?.kind === 'lift' || made?.kind === 'hatch') {
        choosePart(made.kind, made.id);
        selected = undefined;
        say(undefined);
        refresh();
        return true;
      }
      if (hit.entity.structure === 'pillar') {
        const id = hit.entity.id.replace(/^plan-pillar-/, '');
        if (sp.pillars.some(item => item.id === id)) {
          chosenPillar = id;
          selected = undefined;
          start('pillar', at, hit.point[1], { id });
          refresh();
          return true;
        }
      }
      if (hit.entity.structure === 'wall' || hit.entity.structure === 'door' || hit.entity.structure === 'lintel') {
        const run = wallAt(sp, at[0], at[1], 0.35);
        if (run) {
          const along = run.axis === 'x' ? at[0] : at[1];
          // Another wall: its own pan, seen from the side the author looks at it.
          const same = before && before.axis === run.axis && Math.abs(before.line - run.line) < EPS && panAt(sp, run, along)?.from === panAt(sp, run, wallAlong)?.from;
          if (!same) {
            wallScope = 'pan';
            const eye = ray(event.clientX, event.clientY).origin;
            const pan = panAt(sp, run, along);
            wallSide = (eye[run.axis === 'x' ? 2 : 0] < run.line ? pan?.before ?? pan?.after : pan?.after ?? pan?.before)?.id;
          }
          chosenWall = run;
          wallAlong = along;
          selected = undefined;
          start('wall', at, hit.point[1], { run: movedWall(run) });
          say('Glissez pour avancer ou reculer ce mur, « + » pour l’ouvrir ; le reste est dans sa fiche.', 'info');
          refresh();
          return true;
        }
      }
      const room = roomAt(sp, at[0], at[1]);
      if (!room) {
        selected = undefined;
        refresh();
        return false;
      }
      selected = room.id;
      if (tallRoomOf(whole, room.id)) {
        // The upper part of a tall room (PIECES-23): the room itself, on its own storey.
        say(`« ${room.label} » monte depuis « ${storeyLabel(whole, tallRoomOf(whole, room.id)!.storey ?? 0)} » : ses réglages sont là.`, 'info');
        refresh();
        return true;
      }
      start('room', at, hit.point[1], { id: room.id });
      say(undefined);
      refresh();
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      pointer = [event.clientX, event.clientY];
      if (!drag && open && (mode === 'stairs' || mode === 'core')) {
        const whole = plan();
        const at = whole ? onPlane(event.clientX, event.clientY, storeyElevation(whole, storey)) : undefined;
        lastHover = at;
        hoverShape = at ? previewAt(at) : undefined;
        guides();
        if (mode === 'stairs') return false;
      }
      if (!drag && open && drawing()) {
        const whole = plan();
        const at = whole ? onPlane(event.clientX, event.clientY, storeyElevation(whole, storey)) : undefined;
        const near = at && cornerNear(at);
        if (near?.[0] !== hover?.[0] || near?.[1] !== hover?.[1]) {
          hover = near;
          if (!((mode === 'shape' || mode === 'partition') && path?.length)) guides();
        }
      }
      if (!drag && open && (mode === 'shape' || mode === 'partition') && path?.length) {
        const whole = plan();
        const at = whole ? onPlane(event.clientX, event.clientY, storeyElevation(whole, storey)) : undefined;
        if (at) {
          pathHover = shapeCorner(at);
          const last = path.at(-1)!;
          beside(`${metres(Math.hypot(pathHover[0] - last[0], pathHover[1] - last[1]))} m`);
          guides();
        }
        return false;
      }
      if (!drag || event.pointerId !== drag.pointer) return false;
      if (drag.what === 'elevation') {
        const whole = plan();
        const room = chosenRoom();
        if (!whole || !room) return true;
        const y = heightAt(event.clientX, event.clientY, [drag.start[0], drag.y, drag.start[1]]);
        if (y !== undefined) {
          const next = Math.round(Math.min(MAX_ELEVATION, Math.max(0, y - 0.15 - storeyElevation(whole, storey))) * 10) / 10;
          if (next !== drag.height) drag.moved = true;
          drag.height = next;
          note(next ? `Pièce posée à ${metres(next)} m` : 'Pièce posée au sol');
        }
        guides();
        return true;
      }
      if (drag.what === 'height') {
        const whole = plan();
        const room = chosenRoom();
        if (!whole || !room) return true;
        const floor = storeyElevation(whole, storey) + (room.elevation ?? 0);
        const through: Vec3 = [room.x + room.width / 2, drag.y, room.z + room.depth / 2];
        const y = heightAt(event.clientX, event.clientY, through);
        if (y !== undefined) {
          const least = Math.max(2, roomRaise(room) + 1.2);
          const next = Math.round(Math.min(MAX_ROOM_HEIGHT, Math.max(least, y + 0.15 - floor)) * 10) / 10;
          if (next !== drag.height) drag.moved = true;
          drag.height = next;
          note(`Hauteur sous plafond : ${metres(next)} m`);
        }
        guides();
        return true;
      }
      // Maj held: the whole line of the wall goes (PIECES-27).
      if (drag.what === 'wall' && chosenWall) {
        const wanted = movedWall(chosenWall, event.shiftKey ? 'line' : wallScope);
        if (wanted.from !== drag.run!.from || wanted.to !== drag.run!.to) preview = undefined;
        drag.run = wanted;
      }
      const at = onPlane(event.clientX, event.clientY, drag.y);
      if (at) {
        // A stroke ending near a corner of the storey ends on it (PIECES-17).
        const near = drag.what === 'draw' ? cornerNear(at) : undefined;
        hover = near;
        drag.to = near ?? at;
        if (Math.hypot(at[0] - drag.start[0], at[1] - drag.start[1]) > Math.min(0.1, step() / 2)) drag.moved = true;
        // The size while drawing, the wall's new place while dragging it (PIECES-6).
        const sp = level();
        if (drag.what === 'draw' && drag.moved && mode === 'core' && sp) {
          const rect = draftRect(sp, drag);
          const need = coreNeed();
          note(`${metres(rect.width)} × ${metres(rect.depth)} m (il faut ${metres(need.length)} × ${metres(need.across)} m)`);
        } else if (drag.what === 'draw' && drag.moved && mode === 'room' && sp) {
          const rect = draftRect(sp, drag);
          note(`${metres(rect.width)} × ${metres(rect.depth)} m${roomAt(sp, drag.start[0], drag.start[1]) ? ' (agrandit la pièce)' : ''}`);
        } else if (drag.what === 'draw' && drag.moved && mode === 'zone') {
          const rect = rectBetween(drag.start, drag.to, step());
          note(`${metres(rect.width)} × ${metres(rect.depth)} m`);
        } else if (drag.what === 'draw' && drag.moved && mode === 'partition') {
          const [a, b] = [snapped(drag.start), snapped(drag.to)];
          note(`${metres(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))} m`);
        } else if (drag.what === 'wall' && drag.moved) {
          const run = drag.run!;
          note(`${run.to - run.from < chosenWall!.to - chosenWall!.from - EPS ? 'Ce pan' : 'Mur'} déplacé de ${metres(Math.abs(wallLine(drag) - run.line))} m`);
        } else if (drag.what === 'room' && drag.moved) {
          const [dx, dz] = delta(drag);
          note(`Déplacée de ${metres(Math.hypot(dx, dz))} m`);
        }
      }
      guides();
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      preview = undefined;
      hover = undefined;
      if (keep) finish(done);
      // Two clicks on a floor: its room fills the view (PIECES-28).
      const clicked = keep && !done.moved && mode === 'pick' && !done.door ? selected : undefined;
      const again = clicked !== undefined && lastClick?.room === clicked && event.timeStamp - lastClick.time < 450;
      lastClick = clicked === undefined || again ? undefined : { room: clicked, time: event.timeStamp };
      refresh();
      if (again) frameRoom();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      if (path && (mode === 'shape' || mode === 'partition') && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
        if (event.key === 'Enter') {
          if (mode === 'shape') closeShape();
          else closePartition();
          return true;
        }
        if (event.key === 'Backspace' || event.key === 'Delete') {
          path.pop();
          if (!path.length) path = undefined;
          refresh();
          return true;
        }
        if (event.key === 'Escape') {
          path = undefined;
          pathHover = undefined;
          say(mode === 'shape' ? 'Pièce libre abandonnée.' : 'Mur abandonné.', 'info');
          refresh();
          return true;
        }
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'd' && !drag && selected) {
        if (!event.repeat) duplicate();
        return true;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !drag && selected && !event.repeat && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
        q<HTMLButtonElement>('[data-room-remove]').click();
        return true;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !drag && (chosenStairs || chosenPartition || chosenPillar || chosenWall || chosenPart || chosenDoor) && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
        if (chosenDoor) dropDoor();
        else if (chosenStairs) dropStairs();
        else if (chosenPartition) dropPartition();
        else if (chosenPillar) dropPillar();
        else if (chosenPart) inspector.querySelector<HTMLButtonElement>('[data-room-lift-remove], [data-room-well-remove], [data-room-hatch-remove]')?.click();
        else dropWall();
        return true;
      }
      if (event.key === 'Escape' && (drag || mode !== 'pick' || selected || chosenStairs || chosenPartition || chosenPillar || chosenWall || chosenPart || chosenDoor)) {
        if (drag) drag = undefined;
        else if (mode !== 'pick') mode = 'pick';
        else {
          selected = undefined;
          chosenStairs = undefined;
          chosenPartition = undefined;
          chosenPillar = undefined;
          chosenWall = undefined;
          chosenPart = undefined;
          chosenDoor = undefined;
        }
        say(undefined);
        refresh();
        return true;
      }
      return false;
    },
    /** For tests: chooses a room by its id. */
    choose(id: string | undefined) {
      selected = id;
      refresh();
    },
    /** From the inspector (« Modifier dans l’outil Pièces »): what was clicked in the view, chosen here, at the height `y`. */
    show(element: PlanElement, y: number) {
      const whole = plan();
      if (!whole) return;
      const own = element.kind === 'room' ? whole.rooms.find(item => item.id === element.id)
        : element.kind === 'pillar' ? whole.pillars.find(item => item.id === element.id)
          : element.kind === 'partition' ? whole.partitions.find(item => item.id === element.id)
            : element.kind === 'stairs' ? whole.stairs.find(item => item.id === element.id) : element.kind === 'door' ? whole.doors.find(item => item.id === element.id) : element.kind === 'hatch' ? whole.hatches?.find(item => item.id === element.id) : undefined;
      storey = own?.storey ?? 0;
      if (!own) for (let next = 1; next < storeyCount(whole); next++) if (y >= storeyElevation(whole, next) - 0.01) storey = next;
      mode = 'pick';
      selected = element.kind === 'room' ? element.id : undefined;
      chosenPillar = element.kind === 'pillar' ? element.id : undefined;
      chosenPartition = element.kind === 'partition' ? element.id : undefined;
      chosenWall = element.kind === 'wall' ? element.run : undefined;
      if (element.kind === 'wall') {
        wallAlong = element.along;
        wallScope = 'pan';
      }
      chosenStairs = element.kind === 'stairs' ? element.id : undefined;
      choosePart(element.kind === 'hatch' ? 'hatch' : 'lift', element.kind === 'lift' || element.kind === 'hatch' ? element.id : undefined);
      chosenDoor = element.kind === 'door' ? element.id : undefined;
      say(undefined);
      refresh();
    },
  };
}
