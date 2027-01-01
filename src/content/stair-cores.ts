import { FACE, firstWay, seatedCage, settledCores } from './core-doors';
import { CAGE, HUMAN_CAGE } from './floor-plan-cages';
import { checkFloorPlan, doorPlacement, leadsNowhere, mayLeadNowhere } from './floor-plan';
import { HUMAN_STEP, STAIRS_SLOPE, storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from './floor-plan-storeys';
import { nextId, roomOfRects } from './floor-plan-ops';
import { intersection, type Rect } from './plan-rects';
import { linkRoom, linkWay, planOutline, removeTopStorey, withLandingDoors, type CoreWay, type RoomLink } from './rooms-in-view';
import { floorPlanSchema, MAX_STOREY, type FloorPlan } from './room';

/**
 * Stair cores (lot ESC-1, greg 2026-12-18: « une pièce spécifique en hauteur qui permet de relier
 * facilement les étages qu'on veut utiliser […] escaliers avec palier entre étages, escaliers autour
 * d'une pièce carrée, un énorme escalier droit, version humain ou robot, un ascenseur »), pure.
 * A core is a room « Cage d'escalier » stacked on every storey from `from` to `to` (missing
 * storeys added), joined to the rooms it touches, and what climbs inside it from storey to storey:
 * - `landing`: flights to and fro with a landing between storeys (a switchback stairwell, 2 flights);
 * - `around`: flights round a square core (a spiral stairwell, one turn a storey);
 * - `straight`: one straight flight a storey, side by side to and fro when it climbs several (scissors);
 * - `lift`: one lift from the bottom storey to the top one;
 * - `belt`: the flights of `landing` as moving belts, the tank's only (docs/252).
 * `landing`, `around` and `belt` are set as a lift is (docs/252, greg 2027-01-01: « comme avec un
 * ascenseur […] une entrée du même côté »): a shaft of their size against the outside of a room, one
 * way in and out on that wall, in the same place on every storey.
 * `human` gives human steps (17 cm, a 1 m lane, the humanoid alone climbs them) or a lift of
 * 2 m; `robot` the tank's steps (every mode) or a lift of 1,8 m (lot ASC-3, greg: « agrandir l'intérieur
 * de l'ascenseur »: the cabin's leaves slide apart behind its front, twice the doorway). Everything is the plan's own
 * rooms, stairs and lifts, tagged with the core's id (`core`): nothing new to build or walk on.
 */
export type CoreKind = 'landing' | 'around' | 'straight' | 'lift' | 'belt';
/** The stairwells in their own shaft, entered from the same side on every storey. */
export const isShaft = (kind: CoreKind): kind is 'landing' | 'around' | 'belt' => kind === 'landing' || kind === 'around' || kind === 'belt';
export type Climber = 'human' | 'robot';
export interface CoreSpec {
  readonly kind: CoreKind;
  readonly climber: Climber;
  readonly from: number;
  readonly to: number;
  /** The footprint drawn on the ground. */
  readonly rect: Rect;
  readonly link: RoomLink;
  /** Which way it climbs from its way in (ESC-2: turned with the wheel); absent, along its longer side towards +X or +Z. */
  readonly direction?: Direction;
}

export const CORE_KINDS: Record<CoreKind, string> = { landing: 'Escalier à paliers', around: 'Escalier autour d’un noyau carré', straight: 'Grand escalier droit', lift: 'Ascenseur', belt: 'Cage à tapis roulant' };
const round = (value: number) => Math.round(value * 1000) / 1000;
/** Space kept free in front of a stairwell's way in, and from the room's walls. */
const APPROACH = 1.2;
const MARGIN = 0.12;
const LIFT = { human: 2, robot: 1.8 } as const;
/** A lift of humans, of a core made now or before lot ASC-3 (1,4 m then). */
const humanLift = (width: number) => [LIFT.human, 1.4].some(size => Math.abs(width - size) < 0.05);

export type Direction = '+x' | '-x' | '+z' | '-z';
/** The next direction a quarter turn on (the wheel, ESC-2). */
export const nextDirection = (direction: Direction, step = 1): Direction => {
  const order: Direction[] = ['+x', '+z', '-x', '-z'];
  return order[(order.indexOf(direction) + step + 4) % 4]!;
};

/** How a stairwell of this kind climbs: one U-turn or one turn a storey, its way out over its way in. */
const cageSpec = (kind: 'landing' | 'around' | 'belt', climber: Climber, direction: Direction) => ({
  direction, steps: kind === 'around' ? 'spiral' as const : 'switchback' as const, turns: 1, shaft: true as const,
  ...(kind === 'belt' ? { belt: true as const, twoWay: true as const } : {}), ...(climber === 'human' ? { climber: 'human' as const } : {}),
});

/** The stairwell a pair of storeys gets in a shaft of that footprint, against its walls (docs/252), and the size it needs. */
function cageIn(rect: Rect, kind: 'landing' | 'around' | 'belt', climber: Climber, rise: number, towards?: Direction) {
  const direction: Direction = towards ?? (rect.width >= rect.depth ? '+x' : '+z');
  const spec = cageSpec(kind, climber, direction);
  const { x, z, shape: { inside } } = seatedCage(rect, spec, rise);
  const alongX = direction[1] === 'x';
  const [length, across] = alongX ? [inside.width, inside.depth] : [inside.depth, inside.width];
  const need = { length: round(length + 2 * FACE), across: round(across + 2 * FACE) };
  return { fits: fitsIn(rect, need, direction), need, stairs: { ...spec, x, z } };
}

/** The same in a plan (docs/252): its storeys already there may be higher than a new one, the highest gives the size. */
export function coreNeedsIn(plan: FloorPlan, kind: CoreKind, climber: Climber, from: number, to: number): { length: number; across: number } {
  const sizes = Array.from({ length: Math.max(1, to - from) }, (_, index) => coreNeeds(kind, climber, from + index < storeyCount(plan) ? storeyElevation(plan, from + index + 1) - storeyElevation(plan, from + index) : undefined, to - from));
  return { length: Math.max(...sizes.map(size => size.length)), across: Math.max(...sizes.map(size => size.across)) };
}

/** What a core of this kind needs as a footprint (m), for the author. */
export function coreNeeds(kind: CoreKind, climber: Climber, rise = 2.76, flights = 1): { length: number; across: number } {
  // Lot ASC-1: the shaft holds the cabin, no more (its buttons and lamps are outside, on the landings).
  if (kind === 'lift') return { length: round(LIFT[climber] + 2 * MARGIN), across: round(LIFT[climber] + 2 * MARGIN) };
  if (kind === 'straight') {
    const run = climber === 'human' ? Math.ceil(rise / HUMAN_STEP.riser - 1e-6) * HUMAN_STEP.tread : Math.ceil(rise / STAIRS_SLOPE / 0.05 - 1e-6) * 0.05;
    // Several storeys: two lanes side by side (scissors), 80 cm each at least.
    return { length: round(run + 2 * APPROACH * 0.75), across: round(flights > 1 ? 2 * (0.8 + 2 * MARGIN) : 0.8 + 2 * MARGIN) };
  }
  return cageIn({ x: 0, z: 0, width: 100, depth: 50 }, kind, climber, rise).need;
}

/** The cores of a plan: their ids, kind and storeys, read from what they tagged. */
export function planCores(plan: FloorPlan): { id: string; kind: CoreKind; climber: Climber; from: number; to: number; rooms: string[] }[] {
  const ids = [...new Set(plan.rooms.flatMap(room => (room.core ? [room.core] : [])))];
  return ids.map(id => {
    const rooms = plan.rooms.filter(room => room.core === id);
    const storeys = rooms.map(room => room.storey ?? 0);
    const stairs = plan.stairs.filter(item => item.core === id);
    const lift = plan.lifts?.find(item => item.core === id);
    const first = stairs[0];
    const kind: CoreKind = lift ? 'lift' : first?.steps === 'switchback' ? (first.belt ? 'belt' : 'landing') : first?.steps === 'spiral' ? 'around' : 'straight';
    const climber: Climber = lift ? (humanLift(lift.width ?? 1.2) ? 'human' : 'robot') : first?.climber === 'human' || first?.steps === 'human' ? 'human' : 'robot';
    return { id, kind, climber, from: Math.min(...storeys), to: Math.max(...storeys), rooms: rooms.map(room => room.id) };
  });
}

/** A core taken away with its rooms, stairs and lift (the openings into its rooms go with them). */
export function removeCore(plan: FloorPlan, id: string): FloorPlan {
  const rooms = new Set(plan.rooms.filter(room => room.core === id).map(room => room.id));
  let next: FloorPlan = { ...plan, rooms: plan.rooms.filter(room => !rooms.has(room.id)), stairs: plan.stairs.filter(item => item.core !== id) };
  const lifts = (plan.lifts ?? []).filter(item => item.core !== id);
  next = { ...next, lifts };
  if (!lifts.length) delete (next as { lifts?: unknown }).lifts;
  return withoutTheirOpenings(next, plan, rooms);
}

/** `next`, `plan` less some rooms: the openings into them and the storeys left empty on top go too. */
function withoutTheirOpenings(next: FloorPlan, plan: FloorPlan, rooms: ReadonlySet<string>): FloorPlan {
  // Openings left on a wall that no longer parts two rooms go with the core's rooms.
  const storeys = new Set(plan.rooms.filter(room => rooms.has(room.id)).map(room => room.storey ?? 0));
  for (const storey of storeys) {
    const own = storeyPlan(next, storey);
    const doors = own.doors.filter(door => doorPlacement(own, door) && (mayLeadNowhere(door) || !leadsNowhere(own, door)));
    if (doors.length !== own.doors.length) next = withStorey(next, storey, floorPlanSchema.parse({ ...own, doors }));
  }
  // The storeys left empty on top (added for the core) go with it.
  next = floorPlanSchema.parse(next);
  while (storeyCount(next) > 1 && !next.rooms.some(room => (room.storey ?? 0) === storeyCount(next) - 1)) {
    const less = removeTopStorey(next);
    if ('reason' in less) break;
    next = less.plan;
  }
  return next;
}

/**
 * A stairwell in its shaft climbing up to another storey once laid (docs/252, greg 2027-01-01: « permettre
 * de monter sur plus de 1 étage »): what is there stays (opening slid, finishes, two-way belt), the storeys
 * above get the same room, flight and opening, or lose theirs; or why not.
 */
export function setCoreTop(whole: FloorPlan, id: string, to: number): { plan: FloorPlan } | { reason: string } {
  const core = planCores(whole).find(item => item.id === id);
  const flights = whole.stairs.filter(item => item.core === id && item.shaft);
  if (!core || !flights.length) return { reason: 'Cette cage garde ses étages : supprimez-la et reposez-la.' };
  const name = CORE_KINDS[core.kind];
  if (to <= core.from) return { reason: `${name} : il faut au moins deux étages à relier.` };
  if (to > MAX_STOREY) return { reason: `${name} : ${MAX_STOREY + 1} étages au plus (rez-de-chaussée compris).` };
  let plan = floorPlanSchema.parse(settledCores(whole));
  if (to < core.to) {
    const gone = new Set(plan.rooms.filter(room => room.core === id && (room.storey ?? 0) > to).map(room => room.id));
    plan = withoutTheirOpenings({ ...plan, rooms: plan.rooms.filter(room => !gone.has(room.id)), stairs: plan.stairs.filter(item => item.core !== id || (item.storey ?? 0) < to) }, plan, gone);
  } else if (to > core.to) {
    const count = storeyCount(plan);
    if (to >= count) plan = floorPlanSchema.parse({ ...plan, storeys: [...plan.storeys!, ...Array.from({ length: to + 1 - count }, (_, index) => ({ label: `Étage ${count + index}` }))] });
    const model = plan.rooms.find(room => room.core === id && (room.storey ?? 0) === core.to)!;
    const rect = { x: model.x, z: model.z, width: model.width, depth: model.depth };
    const way = coreWays(plan).get(id)!;
    // Openings as the one it has: a door where there is a door.
    const link = plan.doors.some(door => door.kind === 'door' && Math.abs(door.x - way.x) < 0.02 && Math.abs(door.z - way.z) < 0.02) ? 'door' : 'passage';
    for (let storey = core.to + 1; storey <= to; storey++) {
      const own = storeyPlan(plan, storey);
      if (own.rooms.some(room => overlapsRect(room, rect))) return { reason: `${name} : une pièce de ${storeyLabel(plan, storey)} occupe la place au-dessus de la cage ; déplacez-la d’abord.` };
      const { storey: _storey, open: _open, raise: _raise, ...kept } = model;
      void [_storey, _open, _raise];
      const made = roomOfRects(own, [rect], kept as FloorPlan['rooms'][number]);
      if (made.kind !== 'room') return { reason: made.kind === 'invalid' ? made.reason : `${name} : pièce impossible ici.` };
      const tagged = floorPlanSchema.parse({ ...made.plan, rooms: made.plan.rooms.map(room => (room.id === made.id ? { ...room, label: coreRoomLabel(plan, core.kind, storey), core: id } : room)) });
      plan = withStorey(plan, storey, linkWay(tagged, way, link, made.id).plan);
    }
    const stairs = [...plan.stairs];
    const top = flights.reduce((a, b) => ((b.storey ?? 0) > (a.storey ?? 0) ? b : a));
    const last = stairs.find(item => item.id === top.id)!;
    for (let storey = core.to; storey < to; storey++) {
      const rise = storeyElevation(plan, storey + 1) - storeyElevation(plan, storey);
      const cage = cageIn(rect, core.kind as 'landing', core.climber, rise, last.direction);
      if (!cage.fits) return { reason: `${name} : ${storeyLabel(plan, storey)} est plus haut, il faudrait une cage de ${metres(cage.need.length)} × ${metres(cage.need.across)} m ; supprimez-la et reposez-la.` };
      const { x, z } = seatedCage(rect, last, rise);
      stairs.push({ ...last, id: nextId('escalier', stairs), storey, x, z });
    }
    plan = floorPlanSchema.parse({ ...plan, stairs });
  }
  const before = new Set(checkFloorPlan(whole));
  const added = checkFloorPlan(plan).find(problem => !before.has(problem));
  return added ? { reason: `${name} : ${added}` } : { plan };
}

/** The storeys a core from `from` may climb to, in words; those the level lacks say so. */
export const coreTops = (plan: FloorPlan, from: number): [storey: number, label: string][] => Array.from({ length: MAX_STOREY - from }, (_, index) => from + 1 + index)
  .map(storey => [storey, storey < storeyCount(plan) ? storeyLabel(plan, storey) : `Étage ${storey} (ajouté)`]);

const metres = (value: number) => String(value).replace('.', ',');
const coreRoomLabel = (plan: FloorPlan, kind: CoreKind, storey: number) => `${kind === 'lift' ? 'Ascenseur' : 'Cage d’escalier'} (${storeyLabel(plan, storey).toLowerCase()})`.slice(0, 40);
/** Whether a room stands on a rectangle, touching it not being enough. */
const overlapsRect = (room: FloorPlan['rooms'][number], rect: Rect) => [room, ...(room.parts ?? []).map(part => ({ ...room, ...part }))].some(part => {
  const common = intersection(part, rect);
  return common !== undefined && common.width > 1e-3 && common.depth > 1e-3;
});

/**
 * A core laid over a rectangle drawn on the ground of storey `from` (the tool « Escaliers et
 * ascenseurs »): its rooms, its flights or lift, the storeys it needs; or why not.
 */
export function addCore(whole: FloorPlan, spec: CoreSpec): { plan: FloorPlan; id: string } | { reason: string } {
  const from = Math.max(0, Math.min(spec.from, spec.to));
  const to = Math.max(spec.from, spec.to);
  if (to === from) return { reason: 'Cage d’escalier : choisissez au moins deux étages à relier.' };
  if (to > MAX_STOREY) return { reason: `Cage d’escalier : ${MAX_STOREY + 1} étages au plus (rez-de-chaussée compris).` };
  const name = CORE_KINDS[spec.kind];
  let plan = floorPlanSchema.parse(whole);
  // The belt is a smooth slope: the tank's own.
  const climber: Climber = spec.kind === 'belt' ? 'robot' : spec.climber;
  // The storeys it needs on top, each empty but for the core's room.
  const labels = plan.storeys ?? [{ label: storeyLabel(plan, 0) }];
  const count = storeyCount(plan);
  if (to >= count) plan = floorPlanSchema.parse({ ...plan, storeys: [...labels, ...Array.from({ length: to + 1 - count }, (_, index) => ({ label: `Étage ${count + index}` }))] });
  const drawn = { x: round(spec.rect.x), z: round(spec.rect.z), width: round(spec.rect.width), depth: round(spec.rect.depth) };
  const direction: Direction = spec.direction ?? (drawn.width >= drawn.depth ? '+x' : '+z');
  // A shaft is no larger than its stairwell: what was drawn beyond stays outside.
  const needs = isShaft(spec.kind) ? coreNeedsIn(plan, spec.kind, climber, from, to) : undefined;
  if (needs && !fitsIn(drawn, needs, direction)) return { reason: `${name}${spec.kind === 'belt' ? '' : ` (${climber === 'human' ? 'humain' : 'robot'})`} : il faut au moins ${String(needs.length).replace('.', ',')} × ${String(needs.across).replace('.', ',')} m, l’entrée sur le petit côté.` };
  const rect = needs ? shaftIn(drawn, needs, direction) : drawn;
  const id = nextId('cage', [...new Set([...plan.rooms, ...plan.stairs, ...(plan.lifts ?? [])].flatMap(item => (item.core ? [item.core] : [])))].map(item => ({ id: item })));
  // Its room on every storey: the same footprint, apart from the rooms already there; an empty
  // storey takes the finishes of the core's room below.
  let model: FloorPlan['rooms'][number] | undefined;
  for (let storey = from; storey <= to; storey++) {
    const own = storeyPlan(plan, storey);
    if (own.rooms.some(room => overlapsRect(room, rect))) return { reason: `${name} : le rectangle empiète sur une pièce de ${storeyLabel(plan, storey)} ; tracez-le à côté des pièces.` };
    model ??= own.rooms[0] ?? plan.rooms[0];
    const kept = model && (Object.fromEntries(Object.entries(model).filter(([key]) => key !== 'storey' && key !== 'open' && key !== 'core')) as FloorPlan['rooms'][number]);
    // A lift's shaft (lot ASC-1) is lit by a flat panel: nothing hangs in the cabin's way.
    const clean = kept && spec.kind === 'lift' ? { ...kept, fixtures: { kind: 'glow' } } as FloorPlan['rooms'][number] : kept;
    const made = roomOfRects(own, [rect], clean);
    if (made.kind !== 'room') return { reason: made.kind === 'invalid' ? made.reason : `${name} : pièce impossible ici.` };
    const tagged = floorPlanSchema.parse({ ...made.plan, rooms: made.plan.rooms.map(room => room.id === made.id ? { ...room, label: coreRoomLabel(plan, spec.kind, storey), core: id } : room) });
    const linked = needs ? linkWay(tagged, wayInto(rect, spec.kind as 'landing', climber, direction), spec.link, made.id)
      : linkRoom(tagged, made.id, spec.kind === 'lift' && spec.link !== 'none' ? 'door' : spec.link);
    // Lot ASC-1: into a lift, lift doors (two sliding leaves) that open only when the cabin is there.
    plan = withStorey(plan, storey, spec.kind === 'lift' ? withLandingDoors(tagged, linked.plan) : linked.plan);
  }
  // What climbs in it.
  if (spec.kind === 'lift') {
    const size = LIFT[spec.climber];
    if (rect.width < size + 2 * MARGIN || rect.depth < size + 2 * MARGIN) return { reason: `${name} : il faut au moins ${String(round(size + 2 * MARGIN)).replace('.', ',')} m de côté.` };
    const lifts = plan.lifts ?? [];
    plan = floorPlanSchema.parse({ ...plan, lifts: [...lifts, { id: nextId('ascenseur', lifts), storey: to, ...(to - 1 !== from ? { from } : {}), x: round(rect.x + rect.width / 2), z: round(rect.z + rect.depth / 2), width: size, depth: size, mode: 'auto', core: id }] });
  } else {
    const stairs = [...plan.stairs];
    for (let storey = from; storey < to; storey++) {
      const rise = storeyElevation(plan, storey + 1) - storeyElevation(plan, storey);
      const stairsId = nextId('escalier', stairs);
      if (spec.kind === 'straight') {
        const alongX = spec.direction ? spec.direction[1] === 'x' : rect.width >= rect.depth;
        const backwards = spec.direction?.[0] === '-';
        const several = to - from > 1;
        const across = alongX ? rect.depth : rect.width;
        // Several storeys: two lanes side by side, up one way then the other (scissors).
        const width = round(Math.min(4, Math.max(0.8, (several ? across / 2 : across) - 2 * MARGIN)));
        const lane = several ? storey - from : 0;
        const forth = (lane % 2 === 0) !== backwards;
        const middleAcross = several ? (alongX ? rect.z : rect.x) + across / 4 + (lane % 2) * across / 2 : (alongX ? rect.z : rect.x) + across / 2;
        const start = alongX ? (forth ? rect.x + APPROACH * 0.75 : rect.x + rect.width - APPROACH * 0.75) : (forth ? rect.z + APPROACH * 0.75 : rect.z + rect.depth - APPROACH * 0.75);
        const direction = `${forth ? '+' : '-'}${alongX ? 'x' : 'z'}` as Direction;
        stairs.push({ id: stairsId, ...(storey ? { storey } : {}), x: round(alongX ? start : middleAcross), z: round(alongX ? middleAcross : start), direction, width, steps: spec.climber === 'human' ? 'human' : 'robot', core: id } as FloorPlan['stairs'][number]);
      } else {
        const cage = cageIn(rect, spec.kind, climber, rise, direction);
        if (!cage.fits) return { reason: `${name} : pas la place.` };
        stairs.push({ id: stairsId, ...(storey ? { storey } : {}), ...cage.stairs, width: 1, core: id } as FloorPlan['stairs'][number]);
      }
    }
    plan = floorPlanSchema.parse({ ...plan, stairs });
  }
  const before = new Set(checkFloorPlan(whole));
  const added = checkFloorPlan(plan).find(problem => !before.has(problem));
  return added ? { reason: `${name} : ${added}` } : { plan, id };
}

export { CAGE, HUMAN_CAGE };

/** The same plan with a core's belts going both ways or up only (docs/252). */
export const setCoreTwoWay = (plan: FloorPlan, id: string, twoWay: boolean): FloorPlan => floorPlanSchema.parse({
  ...plan, stairs: plan.stairs.map(item => {
    if (item.core !== id || !item.belt) return item;
    const { twoWay: _was, ...rest } = item;
    void _was;
    return twoWay ? { ...rest, twoWay } : rest;
  }),
});

/** Whether a rectangle drawn holds a shaft entered along `direction`. */
export const fitsIn = (rect: Rect, need: { length: number; across: number }, direction: Direction) => {
  const [length, across] = direction[1] === 'x' ? [rect.width, rect.depth] : [rect.depth, rect.width];
  return length >= need.length - 1e-6 && across >= need.across - 1e-6;
};
/** The shaft in it: of the size it needs, its front on the side it is entered by, in the middle of it. */
function shaftIn(rect: Rect, need: { length: number; across: number }, direction: Direction): Rect {
  const forward = direction[0] === '+';
  return direction[1] === 'x'
    ? { x: forward ? rect.x : round(rect.x + rect.width - need.length), z: round(rect.z + (rect.depth - need.across) / 2), width: need.length, depth: need.across }
    : { x: round(rect.x + (rect.width - need.across) / 2), z: forward ? rect.z : round(rect.z + rect.depth - need.length), width: need.across, depth: need.length };
}

/** The way into a shaft laid over `rect`: its middle on the wall, and its width. */
export const wayInto = (rect: Rect, kind: 'landing' | 'around' | 'belt', climber: Climber, direction: Direction): CoreWay => firstWay(rect, cageSpec(kind, climber, direction));

/** The ways into the shafts of a plan, by core: a room drawn later against one opens there, on any storey. */
export function coreWays(plan: FloorPlan): ReadonlyMap<string, CoreWay> {
  const ways = new Map<string, CoreWay>();
  for (const stairs of plan.stairs) {
    if (!stairs.shaft || stairs.core === undefined || ways.has(stairs.core)) continue;
    const room = plan.rooms.find(item => item.core === stairs.core);
    if (!room) continue;
    // Where the author slid it on another storey (docs/252), else in the middle of the landing.
    const storeys = new Set(plan.rooms.filter(item => item.core === stairs.core).map(item => item.storey ?? 0));
    const first = firstWay(room, stairs);
    const line = first.axis === 'x' ? 'z' : 'x';
    const laid = plan.doors.find(door => storeys.has(door.storey ?? 0) && Math.abs(door[line] - first[line]) < 1e-3
      && door[first.axis] > room[first.axis] && door[first.axis] < room[first.axis] + (first.axis === 'x' ? room.width : room.depth));
    ways.set(stairs.core, laid ? { ...first, [first.axis]: laid[first.axis], width: laid.width } : first);
  }
  return ways;
}

export interface CoreSpot {
  readonly rect: Rect;
  readonly direction: Direction;
  /** Whether its way in gives onto a room. */
  readonly open: boolean;
  /** Whether its storeys already there have the place for it. */
  readonly free: boolean;
}
/** How far from a wall the pointer still sets a shaft against it (m, beyond the shaft's own depth). */
const NEAR_WALL = 1;

/**
 * Where a stairwell goes for a point under the pointer (docs/252), as a lift does: against the outside
 * of the nearest wall, turned by itself so that its way in gives onto that room; `direction` keeps to
 * the walls it would be entered from that way (the wheel). Far from any wall, it is laid under the
 * pointer and waits for a room. A place taken on a storey it goes through is left for the next nearest.
 */
export function coreSpot(whole: FloorPlan, spec: Pick<CoreSpec, 'kind' | 'climber' | 'from' | 'to'>, point: readonly [number, number], direction?: Direction): CoreSpot {
  const plan = storeyPlan(whole, spec.from);
  const need = coreNeedsIn(whole, spec.kind, spec.climber, spec.from, spec.to);
  const storeys = Array.from({ length: Math.min(spec.to, storeyCount(whole) - 1) - spec.from + 1 }, (_, index) => storeyPlan(whole, spec.from + index));
  const free = (rect: Rect) => !storeys.some(storey => overlapsRooms(storey, rect));
  let best: (CoreSpot & { score: number }) | undefined;
  for (const side of planOutline(plan).sides) {
    const alongX = side.axis === 'x';
    const length = side.to - side.from;
    const middle = point[alongX ? 0 : 1] - need.across / 2;
    const along = round(length >= need.across ? Math.min(Math.max(Math.round(middle * 20) / 20, side.from), side.to - need.across) : (side.from + side.to - need.across) / 2);
    for (const sign of [1, -1] as const) {
      const towards = `${sign > 0 ? '+' : '-'}${alongX ? 'z' : 'x'}` as Direction;
      if (direction && direction !== towards) continue;
      const across = round(sign > 0 ? side.line : side.line - need.length);
      const rect = alongX ? { x: along, z: across, width: need.across, depth: need.length } : { x: across, z: along, width: need.length, depth: need.across };
      if (overlapsRooms(plan, rect)) continue;
      const way = isShaft(spec.kind) ? wayInto(rect, spec.kind, spec.climber, towards) : undefined;
      const lane = way?.[alongX ? 'x' : 'z'] ?? 0;
      if (way && (lane - way.width / 2 < side.from - 1e-6 || lane + way.width / 2 > side.to + 1e-6)) continue;
      const gap = Math.hypot(Math.max(rect.x - point[0], 0, point[0] - rect.x - rect.width), Math.max(rect.z - point[1], 0, point[1] - rect.z - rect.depth));
      const inside = plan.rooms.some(room => [room, ...(room.parts ?? [])].some(part => point[0] >= part.x && point[0] <= part.x + part.width && point[1] >= part.z && point[1] <= part.z + part.depth));
      if (gap > NEAR_WALL && !inside) continue;
      const open = free(rect);
      // The nearest front; one whose storeys above are taken only when no other will do.
      const score = gap + Math.abs(point[alongX ? 1 : 0] - side.line) / 100 + (open ? 0 : 1000);
      if (!best || score < best.score) best = { rect, direction: towards, open: true, free: open, score };
    }
  }
  if (best) return { rect: best.rect, direction: best.direction, open: best.open, free: best.free };
  const towards = direction ?? '+x';
  const [width, depth] = towards[1] === 'x' ? [need.length, need.across] : [need.across, need.length];
  const rect = { x: round(Math.round((point[0] - width / 2) * 20) / 20), z: round(Math.round((point[1] - depth / 2) * 20) / 20), width, depth };
  return { rect, direction: towards, open: false, free: free(rect) };
}

/**
 * Where a core of the size it needs goes for a point under the pointer (ESC-2: laid with one click,
 * seen before): centred on it, turned by `direction`, then slid against the nearest walls of the
 * storey within `reach` (outside the rooms, sharing their wall: no wall more than needed). Over a
 * room, it goes to the other side of its nearest wall.
 */
export function coreRectAt(plan: FloorPlan, point: readonly [number, number], need: { length: number; across: number }, direction: Direction, reach = 0.8): Rect {
  const alongX = direction[1] === 'x';
  const [width, depth] = alongX ? [need.length, need.across] : [need.across, need.length];
  let rect = { x: round(point[0] - width / 2), z: round(point[1] - depth / 2), width, depth };
  const sides = planOutline(plan).sides;
  // The shortest slide that puts a side of the rectangle on a wall facing it (overlapping along it).
  const slide = (axis: 'x' | 'z') => {
    const [low, size, from, span] = axis === 'x' ? [rect.x, rect.width, rect.z, rect.depth] : [rect.z, rect.depth, rect.x, rect.width];
    let best: number | undefined;
    for (const side of sides) {
      if (side.axis === axis) continue; // a wall across this axis stands on a line of this axis
      if (side.to <= from + 1e-6 || side.from >= from + span - 1e-6) continue;
      for (const edge of [low, low + size]) {
        const shift = side.line - edge;
        if (Math.abs(shift) <= reach && (best === undefined || Math.abs(shift) < Math.abs(best))) best = shift;
      }
    }
    return best ?? 0;
  };
  rect = { ...rect, x: round(rect.x + slide('x')) };
  rect = { ...rect, z: round(rect.z + slide('z')) };
  return overlapsRooms(plan, rect) ? outsideRect(plan, point, width, depth) ?? rect : rect;
}

/**
 * LIENS-12 (docs/140): a click inside a room, near its wall or not, lays the core on the other side
 * of the nearest wall that has the place for it, instead of refusing it.
 */
function outsideRect(plan: FloorPlan, point: readonly [number, number], width: number, depth: number): Rect | undefined {
  let best: { rect: Rect; far: number } | undefined;
  for (const side of planOutline(plan).sides) {
    const alongX = side.axis === 'x';
    const [span, thick] = alongX ? [width, depth] : [depth, width];
    const middle = point[alongX ? 0 : 1] - span / 2;
    // Along the wall: under the pointer, kept within the wall when it is long enough.
    const along = side.to - side.from >= span ? Math.min(Math.max(middle, side.from), side.to - span) : (side.from + side.to - span) / 2;
    for (const across of [side.line - thick, side.line]) {
      const rect = alongX ? { x: round(along), z: round(across), width, depth } : { x: round(across), z: round(along), width, depth };
      const far = Math.hypot(rect.x + width / 2 - point[0], rect.z + depth / 2 - point[1]);
      if ((!best || far < best.far) && !overlapsRooms(plan, rect)) best = { rect, far };
    }
  }
  return best?.rect;
}

/** Whether a rectangle overlaps a room of a storey's plan. */
export function overlapsRooms(plan: FloorPlan, rect: Rect): boolean {
  return plan.rooms.some(room => [room, ...(room.parts ?? [])].some(part => {
    const common = intersection(part, rect);
    return !!common && common.width > 1e-3 && common.depth > 1e-3;
  }));
}
