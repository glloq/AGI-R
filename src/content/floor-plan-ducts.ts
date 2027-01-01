import { climbConveyor, ductBeltEntities, sideBelt, underOneCommand } from './duct-belt';
import { ductLedEntities } from './duct-fill';
import { intersection, normalize, subtractAll, type Point, type Rect } from './plan-rects';
import { ductName } from './duct-name';
import { FRAME_SIZES, frameFor } from './opening-frame';
import type { Entity, FloorPlan } from './room';
import { ductBend, DUCT_SLOPE_LEAD } from './room-rects';

/**
 * Ventilation ducts of the floor plan (PL-10, docs/57 § 2.2), pure: a low tunnel on the floor,
 * drawn corner by corner along X or Z, that goes from room to room through low passages. This
 * module checks a duct and builds it (two side walls and a roof, as boxes), with the volume that
 * holds the robot view inside, and the hatches that shut its ends.
 * It knows nothing of rooms: floor-plan.ts gives it what it needs (no import cycle).
 */

export type PlanDuct = FloorPlan['ducts'][number];
type Side = { readonly from: Point; readonly to: Point; readonly axis: 'x' | 'z' };

/**
 * Inside of a duct (m): high enough for R-01 in the compact mode (0.28 m), too low for it standing
 * (0.38 m): the player folds it up to get in (docs/57 § 2.2, decision of 2026-12-08).
 */
export const DUCT = { width: 0.6, height: 0.34, shell: 0.05 } as const;
/**
 * Inside heights offered for a duct (PL-10c): any value from 0.23 to 1.5 m may be typed. R-01
 * folded up (0.28 m) needs 0.30, standing (0.38 m) 0.45.
 */
export const DUCT_HEIGHTS = [0.23, DUCT.height, 0.45, 0.6, 0.8, 1, 1.5] as const;
export const DUCT_HEIGHT_RANGE = { min: 0.23, max: 1.5 } as const;
/** What R-01 does in a duct of that inside height. */
export const ductFit = (height: number) => height < 0.3 ? 'closed' as const : height < 0.45 ? 'folded' as const : 'standing' as const;
/** A typed inside height (cm) as metres, within the range. */
export const clampDuctHeight = (centimetres: number) => Math.round(Math.min(DUCT_HEIGHT_RANGE.max * 100, Math.max(DUCT_HEIGHT_RANGE.min * 100, Number.isFinite(centimetres) ? centimetres : DUCT.height * 100))) / 100;
/** What the author reads of that fit. */
export const DUCT_FIT_TEXT = { closed: 'R-01 n’y entre pas', folded: 'R-01 replié', standing: 'R-01 debout' } as const;
/** Looks of a duct's shell (PL-10c): a metal each, from the surface materials. */
/** A face finish of a duct: a procedural material, its tint, and the size of its pattern. */
interface DuctFinish { readonly material: string; readonly tint: string; readonly scale?: number }
/**
 * Looks of a duct's shell (PL-10c, redone in PL-16 after greg's feedback « ça doit ressembler à
 * un conduit, métal ou pierre au choix »): sheet metal with seams and a tread plate underfoot, or
 * masonry; walls, roof and floor each their own finish, metal kept dull enough to stay lit inside.
 */
export const DUCT_LOOKS = {
  alu: { label: 'Alu brossé', tint: '#a3acb1', metal: true, wall: { material: 'duct-sheet', tint: '#b4bcc0', scale: 1.2 }, roof: { material: 'plaster', tint: '#eef2f4', scale: 0.6 }, floor: { material: 'tread-plate', tint: '#8f989e', scale: 0.6 } },
  galva: { label: 'Tôle galvanisée', tint: '#a9b2b7', metal: true, wall: { material: 'duct-sheet', tint: '#cdd5da', scale: 1.2 }, roof: { material: 'plaster', tint: '#f2f5f7', scale: 0.6 }, floor: { material: 'tread-plate', tint: '#9aa3a8', scale: 0.6 } },
  painted: { label: 'Tôle peinte', tint: '#4f6f7f', metal: true, wall: { material: 'duct-sheet', tint: '#7fa9be', scale: 1.2 }, roof: { material: 'plaster', tint: '#d5e6ee', scale: 0.6 }, floor: { material: 'rubber-floor', tint: '#3d4b52', scale: 0.6 } },
  inox: { label: 'Inox', tint: '#d3d9dc', metal: true, wall: { material: 'brushed-metal', tint: '#d7dde0', scale: 0.4 }, roof: { material: 'plaster', tint: '#f4f7f8', scale: 0.6 }, floor: { material: 'grating', tint: '#a8b0b4', scale: 0.6 } },
  rust: { label: 'Métal rouillé', tint: '#9a6a4a', metal: true, wall: { material: 'rust', tint: '#a8724f', scale: 0.5 }, roof: { material: 'plaster', tint: '#e6b896', scale: 0.6 }, floor: { material: 'tread-plate', tint: '#7a5640', scale: 0.6 } },
  stone: { label: 'Pierre', tint: '#9a9286', metal: false, wall: { material: 'stone', tint: '#a39b8f', scale: 0.5 }, roof: { material: 'stone', tint: '#ece4d8', scale: 0.6 }, floor: { material: 'concrete', tint: '#857e74', scale: 0.6 } },
  brick: { label: 'Brique', tint: '#a0634b', metal: false, wall: { material: 'brick', tint: '#d9c8bd', scale: 0.5 }, roof: { material: 'concrete', tint: '#ece6de', scale: 0.6 }, floor: { material: 'concrete', tint: '#7d776f', scale: 0.6 } },
} as const satisfies Record<string, { label: string; tint: string; metal: boolean; wall: DuctFinish; roof: DuctFinish; floor: DuctFinish }>;
export type DuctLook = keyof typeof DUCT_LOOKS;
export const ductLook = (duct: { readonly look?: DuctLook | undefined }): DuctLook => duct.look ?? 'alu';
/** A duct's inside height. */
export const ductHeight = (duct: { readonly height?: number }) => duct.height ?? DUCT.height;
/** The heights a duct may be laid at (PL-10b-2): on the floor, or raised on a slab up to 1 m. */
export const DUCT_ELEVATIONS = [0, 0.25, 0.5, 0.75, 1] as const;
/** Height of a duct's inside floor above the room's floor (m). */
export const ductElevation = (duct: { readonly elevation?: number }) => duct.elevation ?? 0;
/**
 * The way up to a raised duct's mouths: a ramp up to 30 cm (the steepest the robot drives up,
 * 30 cm a metre), stairs above (50 cm a metre, risers of 6 cm at most).
 */
export const DUCT_CLIMB = { ramp: 0.3, rampSlope: 0.3, stairsSlope: 0.5 } as const;
const EPS = 1e-6;
const round = (value: number) => Math.round(value * 1000) / 1000;
const HALF = DUCT.width / 2;
export const OUTER = HALF + DUCT.shell;
/** Thickness of a raised duct's floor (greg 2026-12-20: no support under it, it hangs), m. */
export const DUCT_SLAB = 0.05;
/** Inside widths offered for a duct (lot CONDUITS-11, greg 2026-12-20 « plusieurs tailles »), m. */
export const DUCT_WIDTHS = [0.5, 0.6, 0.8, 1, 1.2] as const;
/** A duct's inside width (lot CONDUITS-11): its own, or the usual 60 cm. */
export const ductWidth = (duct: object) => (duct as { readonly width?: number | undefined }).width ?? DUCT.width;
/** A duct's half inside width, its half outside width and its inside width (lot CONDUITS-11). */
export const ductSpan = (duct: object) => {
  const WIDTH = ductWidth(duct);
  return { HALF: WIDTH / 2, OUTER: WIDTH / 2 + DUCT.shell, WIDTH };
};

/** What a duct needs to know of its plan: which room a point is in, and the walls with their openings. */
export interface DuctSurroundings {
  readonly inRoom: (x: number, z: number, y?: number) => boolean;
  /**
   * Walls and openings (from `planSegments`), with the low passage of each opening, and the heights
   * they stand between over the floor of the duct's storey (lot CONDUITS-15: those of the storeys above
   * too); `clear`: from that height, a duct passes over the opening and its leaf, through the lintel.
   */
  readonly walls: readonly { readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly crawl: boolean; readonly height?: number; readonly door?: string; readonly doorId?: string; readonly bottom?: number; readonly top?: number; readonly clear?: number }[];
  readonly thickness: number;
  /** What a duct may not cross: pillars, interior walls. */
  readonly obstacles: readonly (Rect & { readonly low?: number; readonly high?: number })[];
  /** Height of the room's floor at a point (PL-10b-3b, a raised floor), of the room upstairs when `y` is in it; absent, 0 everywhere. */
  readonly raiseAt?: (x: number, z: number, y?: number) => number;
  /** The floor of a room of a storey above that holds the height `y` (lot CONDUITS-15), or nothing. */
  readonly upperFloor?: (x: number, z: number, y: number) => number | undefined;
  /** The ceilings, and the floors of the storeys above (lot CONDUITS-15): a duct never goes through them. */
  readonly slabs?: readonly { readonly rect: Rect; readonly low: number; readonly high: number; readonly kind: 'floor' | 'ceiling'; readonly room: string }[];
  /** Every duct of the plan (PL-14c): a branch joins another's side. */
  readonly ducts?: readonly PlanDuct[];
  /** The ducts of the other storeys (lot CONDUITS-19), their heights from the floor of this one: a shaft may lead to them. */
  readonly others?: readonly StoreyDuct[];
  /** The whole building seen from this storey, under it too (lot CONDUITS-19): what a shaft goes through; `room`: the room standing at a point. */
  readonly tower?: Pick<DuctSurroundings, 'walls' | 'obstacles'> & {
    readonly slabs: NonNullable<DuctSurroundings['slabs']>;
    readonly room: (x: number, z: number, y: number) => { readonly floor: number; readonly label: string } | undefined;
  };
  /** One storey taken out of its building: a shaft to another storey is checked with the whole. */
  readonly alone?: boolean;
  /** Holes of a duct's roof by duct id (PL-6c): where a duct of the storey above falls into it. */
  readonly roofHoles?: Readonly<Record<string, readonly Rect[]>>;
  /** Whether a room of the storey below lies under a rectangle (PL-21): an opening of the floor falls into it. */
  readonly below?: (rect: Rect) => boolean;
}

/** A duct seen from another storey: its levels are measured from that one's floor, `base` is its own storey's. */
export type StoreyDuct = PlanDuct & { readonly base?: number };
const baseOf = (duct: StoreyDuct) => duct.base ?? 0;

/** How far from a self-opening hatch R-01 opens it (lot CD-3, réponse 385): a metre. */
export const HATCH_APPROACH = 1;
/** The wires of the self-opening hatches of a plan's ducts (lot CD-3): each approach volume drives its leaf. */
export const autoHatchLinks = (ducts: readonly PlanDuct[]) => ducts.flatMap(duct => ([0, 1] as const)
  .filter(end => duct.hatch?.[end] && duct.hatchAuto?.[end] && !duct.hatchKey?.[end])
  .map(end => ({ from: `plan-duct-${duct.id}-approach-${end + 1}`, to: `plan-duct-${duct.id}-hatch-${end + 1}` })));

/** How far before a trap grate R-01 sets it swinging (lot CONDUITS-8, m). */
const TRAP_AHEAD = 0.25;
/** A trap grate's length as laid by the tool (lot CONDUITS-8): R-01 cannot roll across it. */
export const TRAP_LENGTH = 1;

/** How long a one-way trap grate stays open once R-01 went by its sensor (lot CONDUITS-14, s). */
const TRAP_OPEN = 2;
/** Length of a one-way trap grate's sensor before the grate, past `TRAP_AHEAD` (lot CONDUITS-14, m). */
const TRAP_SENSOR = 0.35;
/** The way along its axis (+1 or −1) R-01 must go for a one-way trap grate to give way, or nothing (both ways). */
const trapWay = (place: OpeningPlace): 1 | -1 | undefined => place.opening.oneWay ? (place.way * place.opening.oneWay) as 1 | -1 : undefined;

/**
 * The wires of the trap grates of a plan's ducts (lot CONDUITS-8): R-01 on the grate opens it; a
 * one-way grate (CONDUITS-14) through its pulse timer.
 */
export const trapGrateLinks = (ducts: readonly PlanDuct[]) => ducts.flatMap(duct => (duct.openings ?? []).flatMap((opening, index) => {
  if (opening.face !== 'bottom' || !opening.grate) return [];
  const key = `plan-duct-${duct.id}-opening-${index + 1}`;
  return opening.oneWay
    ? [{ from: `${key}-sensor`, to: `${key}-timer` }, { from: `${key}-timer`, to: `${key}-trap` }]
    : [{ from: `${key}-sensor`, to: `${key}-trap` }];
}));

/** The wires of the hatches opened by an object (lot CD-4): each reader drives its leaf. */
export const keyHatchLinks = (ducts: readonly PlanDuct[]) => ducts.flatMap(duct => ([0, 1] as const)
  .filter(end => duct.hatch?.[end] && duct.hatchKey?.[end])
  .map(end => ({ from: `plan-duct-${duct.id}-reader-${end + 1}`, to: `plan-duct-${duct.id}-hatch-${end + 1}` })));
/** The wires of the hatches inside the ducts that open as R-01 comes (lot CONDUITS-23). */
export const gateLinks = (ducts: readonly PlanDuct[]) => ducts.flatMap(duct => (duct.hatches ?? [])
  .filter(item => item.opens === 'auto')
  .map(item => ({ from: gateId(duct.id, item.n, 'gatezone'), to: gateId(duct.id, item.n) })));
/** A part of a hatch inside a duct (lot CONDUITS-23): its leaf, the volume R-01 comes in, or its casing. */
export const gateId = (duct: string, n: number, part: 'gate' | 'gatezone' | 'gatebox' = 'gate') => `plan-duct-${duct}-${part}-${n}`;
/** Whether a structure entity is the volume before a hatch inside a duct: a reaction reads it, wired or not. */
export const isGateZone = (id: string) => /^plan-duct-.+-gatezone-\d+$/.test(id);

/** Whether a structure entity is the reader of a hatch opened by an object (lot CD-4). */
export const isHatchReader = (id: string) => /^plan-duct-.+-reader-\d+$/.test(id);

/** Open length before the stairs of a way out through the floor: R-01's length, and a little more. */
const EXIT_CLEAR = 0.4;
/** Thickness of the metal plate inside a duct on the ground (PL-10c), climbed like a threshold. */
const PLATE = 0.01;
/** Thickness of a raised floor over a duct that runs under it (PL-10b-3b). */
export const DUCT_DECK = 0.05;
/** Top of a duct's roof above the ground. */
export const ductTop = (duct: { readonly height?: number; readonly elevation?: number }) => round(ductElevation(duct) + ductHeight(duct) + DUCT.shell);
/** Highest inside floor of a duct over the floor of its storey (lot CONDUITS-15, the schema's), m. */
export const MAX_DUCT_LEVEL = 20;
/** The low heights offered for a point of a duct (PL-14a); a tall building adds its own (`ductLevelChoices`). */
export const DUCT_LEVELS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
type Levelled = Pick<PlanDuct, 'points' | 'elevation' | 'levels'> & { readonly width?: number | undefined; readonly incline?: true | undefined; readonly slick?: readonly number[] | undefined };
/** Height of a duct's inside floor at each of its points (PL-14a): its `levels`, or its elevation. */
export const ductLevels = (duct: Levelled) => duct.points.map((_, index) => duct.levels?.[index] ?? ductElevation(duct));
/** Whether a duct climbs or goes down somewhere (PL-14a). */
export const ductClimbs = (duct: Levelled) => new Set(ductLevels(duct).map(round)).size > 1;

/**
 * Where a side of a duct climbs (PL-14a): in its middle, a ramp up to 30 cm (30 cm a metre) or
 * stairs (50 cm a metre), as wide as its inside; `start` and `end` along its axis (increasing).
 */
export interface SideClimb {
  readonly index: number;
  readonly start: number;
  readonly end: number;
  readonly low: number;
  readonly high: number;
  readonly stairs: boolean;
  /** Way along the axis towards the higher end. */
  readonly up: 1 | -1;
  readonly rect: Rect;
  /**
   * Where its roof stands at the higher height: the climb and R-01's length on each side of it,
   * so that R-01 climbing never meets the lower roof's edge.
   */
  readonly shell: readonly [number, number];
  /** A continuous slope over the whole side (lot CONDUITS-5): walls and roof slope with it. */
  readonly incline?: true;
}

/** Id of a piece of a duct's roof (CONDUITS-13c): the editor hides it with the ceilings. */
export const ductRoofId = (id: string, count: number) => `plan-duct-${id}-roof-${count}`;
/** Whether an entity is a piece of a duct's roof (see {@link ductRoofId}). */
export const isDuctRoof = (id: string) => /^plan-duct-.+-roof-\d+$/.test(id);

/** A piece of a side with a slope (CONDUITS-5, CONDUITS-13): the heights of its floor and of its roof at its near and far ends. */
type Lean = { readonly floor: readonly [number, number]; readonly roof: readonly [number, number] };
/** Heights along a slanted piece: `[place, height]`, from end to end. */
type Profile = readonly (readonly [number, number])[];

/** The steepest slope of a duct's climb (lot CONDUITS-5): its ramp up to 30 cm a metre, steps up to 60. */
export const DUCT_STEEPEST = 0.6;
/** The steepest slope R-01 may only go down (lot CONDUITS-17, greg 2026-12-28): 3 m a metre, 72°. */
export const DUCT_SLIDE = 3;
/** Whether a slope is too steep to be climbed (lot CONDUITS-17): slippery by itself, R-01 only goes down it. */
export const downOnly = (grade: number) => grade > DUCT_STEEPEST + EPS;
/**
 * How much wider than the inside a wall's hole is on each side (CONDUITS-24): the casing's edge then
 * stands just clear of the inside; in it, it caught R-01 coming along a side of the duct.
 */
const MOUTH_EDGE = FRAME_SIZES.crawl.lining + 0.001;
/** Length before the low end of a continuous slope where its roof is raised (lot CONDUITS-5): R-01 folded, end to end. */
const SLOPE_LEAD = DUCT_SLOPE_LEAD;
/** R-01 folded on a slope stands at the height of its upper end: its whole length and a little more, and the height it needs (m). */
const FOLDED = { reach: SLOPE_LEAD + 0.05, height: 0.3 } as const;
/** The slope of a climb (rise over run), 0 when flat. */
export const climbGrade = (climb: Pick<SideClimb, 'start' | 'end' | 'low' | 'high'>) => (climb.high - climb.low) / Math.max(EPS, climb.end - climb.start);

/**
 * The roof over a side of a duct with continuous slopes (CONDUITS-20): the places where it bends
 * (increasing axis) with its height there, those of the slopes that follow in a straight line
 * included. The inside keeps its height, measured square to the floor, all along (`ductBend`).
 */
function roofLine(duct: Levelled, index: number, height: number) {
  const axis = ductSides(duct)[index]!.axis;
  const climbs = [index - 1, index, index + 1].flatMap(at => {
    const climb = ductSides(duct)[at]?.axis === axis ? sideClimb(duct, at) : undefined;
    return climb?.incline ? [climb] : [];
  }).sort((a, b) => a.start - b.start);
  const run = (climb: SideClimb | undefined) => (climb ? climb.end - climb.start : Infinity);
  const level = (climb: SideClimb, end: 'start' | 'end') => ((end === 'end') === climb.up > 0 ? climb.high : climb.low);
  const bends = climbs.flatMap((climb, at) => {
    const own = climb.up * climbGrade(climb);
    const [before, after] = [climbs[at - 1], climbs[at + 1]];
    const meets = before !== undefined && Math.abs(before.end - climb.start) < EPS;
    const goesOn = after !== undefined && Math.abs(after.start - climb.end) < EPS;
    const bend = (along: number, floor: number, a: number, b: number, shortest: number): [number, number] => {
      const { shift, lift } = ductBend(a, b, height, shortest);
      return [round(along + shift), round(floor + lift)];
    };
    return [
      bend(climb.start, level(climb, 'start'), meets ? before.up * climbGrade(before) : 0, own, meets ? Math.min(run(before), run(climb)) : run(climb)),
      ...(goesOn ? [] : [bend(climb.end, level(climb, 'end'), own, 0, run(climb))]),
    ];
  });
  const at = (along: number) => {
    const next = bends.findIndex(bend => bend[0] >= along);
    if (next <= 0) return (next ? bends.at(-1)! : bends[0]!)[1];
    const [from, to] = [bends[next - 1]!, bends[next]!];
    return round(from[1] + (to[1] - from[1]) * (along - from[0]) / Math.max(EPS, to[0] - from[0]));
  };
  // The most it stands, upright, over the usual inside height.
  const over = height * (Math.hypot(1, Math.max(0, ...climbs.map(climbGrade))) - 1);
  // Where R-01, folded, still stands on the flat with its front on a slope: nothing solid over it.
  const leads = climbs.map(climb => (climb.up > 0 ? [climb.start - FOLDED.reach, climb.start] : [climb.end, climb.end + FOLDED.reach]) as [number, number]);
  return { bends, at, over, leads };
}

/** Where the ceiling over a side bends, `[along, height]` by increasing axis: none on the flat (CONDUITS-32). */
export const ductRoofBends = (duct: Levelled & { readonly height?: number }, index: number) => roofLine(duct, index, ductHeight(duct)).bends;

/** Height of the underside of a duct's roof at a place along a side, from its storey's floor (CONDUITS-21). */
export function ductRoofAt(duct: Levelled & { readonly height?: number }, index: number, along: number): number {
  const climb = sideClimb(duct, index);
  if (climb?.incline) return roofLine(duct, index, ductHeight(duct)).at(along);
  // A ramp in the middle of its side stands under a roof at its higher end.
  const over = climb && along > climb.shell[0] - EPS && along < climb.shell[1] + EPS;
  return round((over ? climb.high : levelAlong(duct, index, along)) + ductHeight(duct));
}

export function sideClimb(duct: Levelled, index: number): SideClimb | undefined {
  const { HALF, OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  const side = sides[index]!;
  const levels = ductLevels(duct);
  const [a, b] = [levels[index]!, levels[index + 1]!];
  if (Math.abs(a - b) < EPS) return undefined;
  const [low, high] = [Math.min(a, b), Math.max(a, b)];
  const [from, to] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const up = (Math.sign(to - from) * (b > a ? 1 : -1)) as 1 | -1;
  const across = side.axis === 'x' ? side.from[1] : side.from[0];
  const slick = duct.slick?.includes(index) ?? false;
  const rectOf = (start: number, end: number) => side.axis === 'x'
    ? { x: start, z: round(across - HALF), width: round(end - start), depth: round(HALF * 2) }
    : { x: round(across - HALF), z: start, width: round(HALF * 2), depth: round(end - start) };
  // A continuous slope (lot CONDUITS-5): the whole side but a duct's width at each point; its roof
  // follows it, so no roof stands higher around it.
  if (duct.incline) {
    // Lot CONDUITS-7 (greg 2026-12-20, « transition entre d'autres pentes »): where the side runs on
    // straight into another slope, no landing between them: the two slopes meet at the point.
    const slopes = (other: number) => sides[other] !== undefined && sides[other]!.axis === side.axis && Math.abs(levels[other]! - levels[other + 1]!) > EPS;
    // Its low end after a corner (greg 2026-12-22 « ça bloque le robot au changement d'angle »): the
    // corner's square keeps its flat roof, so the slope starts R-01's length further, the roof raised
    // over that length on the side itself, where it can be.
    const corner = (other: number) => sides[other] !== undefined && sides[other]!.axis !== side.axis;
    const [fromMargin, toMargin] = [
      slopes(index - 1) ? 0 : OUTER + (a < b && corner(index - 1) ? SLOPE_LEAD : 0),
      slopes(index + 1) ? 0 : OUTER + (b < a && corner(index + 1) ? SLOPE_LEAD : 0),
    ];
    const [lowMargin, highMargin] = from <= to ? [fromMargin, toMargin] : [toMargin, fromMargin];
    const [start, end] = [round(Math.min(from, to) + lowMargin), round(Math.max(from, to) - highMargin)];
    // Never steps (greg 2026-12-20 « pas besoin d'escaliers dans un conduit, tout reste plat »): a
    // smooth ramp up to 60 cm a metre, open underneath (no block under it); slippery or not.
    const stairs = false;
    return { index, start, end, low, high, stairs, up, rect: rectOf(start, end), shell: [start, end], incline: true };
  }
  const steep = high - low > DUCT_CLIMB.ramp + EPS;
  const stairs = steep && !slick;
  const run = Math.ceil((high - low) / (steep ? DUCT_CLIMB.stairsSlope : DUCT_CLIMB.rampSlope) / 0.05 - EPS) * 0.05;
  const middle = (from + to) / 2;
  const [start, end] = [round(middle - run / 2), round(middle + run / 2)];
  return { index, start, end, low, high, stairs, up, rect: rectOf(start, end), shell: [round(start - EXIT_CLEAR), round(end + EXIT_CLEAR)] };
}

/** Height of a duct's inside floor at a point along a side, out of its climb (PL-14a). */
export function levelAlong(duct: Levelled, index: number, along: number): number {
  const levels = ductLevels(duct);
  const climb = sideClimb(duct, index);
  if (!climb) return levels[index]!;
  const side = ductSides(duct)[index]!;
  const from = side.axis === 'x' ? side.from[0] : side.from[1];
  // On a continuous slope (lot CONDUITS-5): its height there.
  if (climb.incline && along > climb.start - EPS && along < climb.end + EPS) {
    const grade = climbGrade(climb);
    return round(climb.up > 0 ? climb.low + (along - climb.start) * grade : climb.high - (along - climb.start) * grade);
  }
  // On the side of `from` before the climb, of `to` after it.
  const before = Math.sign(along - (climb.start + climb.end) / 2) !== Math.sign((side.axis === 'x' ? side.to[0] : side.to[1]) - from);
  return before ? levels[index]! : levels[index + 1]!;
}

/**
 * How a duct ends (PL-10b-3b), from the floor of the room around its end: a mouth (the floor at or
 * under its inside floor: a ramp or stairs up from that floor when it is lower), a way out through
 * a raised floor over it (stairs inside the duct up to that floor, through an opening of the floor
 * that a floor hatch may shut), or buried (a floor between its inside and its roof).
 */
export interface DuctEnd {
  readonly end: 0 | 1;
  readonly point: Point;
  readonly axis: 'x' | 'z';
  /** Way along the duct towards the end. */
  readonly way: 1 | -1;
  /** Floor of the room there. */
  readonly floor: number;
  readonly kind: 'mouth' | 'floor' | 'buried' | 'junction' | 'cap';
  /** A branch's end on the side of another duct (PL-14c): that duct and side. */
  readonly parent?: { readonly duct: PlanDuct; readonly side: number };
  /**
   * A way out through the floor: its stairs inside the duct (inside width); the opening of the
   * floor and roof over them, longer by EXIT_CLEAR so that R-01 climbing is never under the roof's
   * edge; that opening with the duct's walls.
   */
  readonly exit?: { readonly rect: Rect; readonly open: Rect; readonly outer: Rect; readonly run: number };
}

/** Whether a duct runs flat `reach` on each side of a place of one of its sides, on through the points in a straight line. */
function flatAround(duct: Levelled, index: number, along: number, reach: number): boolean {
  const sides = ductSides(duct);
  return [index - 1, index, index + 1].every(at => {
    if (!sides[at] || sides[at]!.axis !== sides[index]!.axis) return true;
    const climb = sideClimb(duct, at);
    return !climb || climb.shell[0] > along + reach - EPS || climb.shell[1] < along - reach + EPS;
  });
}

/**
 * Where a branch may join a side of a duct (lot CONDUITS-17, greg 2026-12-28 « ça bloque aussi
 * l'ajout d'un conduit sur un côté proche de la fin »): the stretches of that side, along its axis,
 * for a branch leaving it towards `way` across. Up to a point in a straight line and up to a corner;
 * a shell away from its end; clear of the slopes, of the fan and of what already stands on that wall.
 */
export function joinSpots(duct: PlanDuct, index: number, way: 1 | -1, ducts: readonly PlanDuct[]): [number, number][] {
  const { OUTER, WIDTH } = ductSpan(duct);
  const sides = ductSides(duct);
  const side = sides[index];
  if (!side) return [];
  const k = side.axis === 'x' ? 0 : 1;
  const across = 1 - k as 0 | 1;
  const margin = (end: 0 | 1) => {
    const next = sides[end ? index + 1 : index - 1];
    if (!next) return junctionAt(duct, end, ducts) ? 2 * OUTER : OUTER;
    if (next.axis === side.axis) return 0;
    // Round the corner, on the side the duct turns to, the branch would run into it.
    return (end ? 1 : -1) * direction(next) === way ? 2 * OUTER : 0;
  };
  const [a, b] = [side.from[k], side.to[k]];
  const [low, high] = a < b ? [a + margin(0), b - margin(1)] : [b + margin(1), a - margin(0)];
  const closed: [number, number][] = [];
  sides.forEach((other, at) => {
    const climb = Math.abs(at - index) <= 1 && other.axis === side.axis ? sideClimb(duct, at) : undefined;
    // Before the foot of a slope its roof is already higher than a branch's.
    if (climb) closed.push([climb.shell[0] - OUTER - (climb.incline && climb.up > 0 ? SLOPE_LEAD : 0), climb.shell[1] + OUTER + (climb.incline && climb.up < 0 ? SLOPE_LEAD : 0)]);
  });
  if (duct.fans?.includes(index)) closed.push([(a + b) / 2 - WIDTH * 1.5, (a + b) / 2 + WIDTH * 1.5]);
  for (const other of ducts) for (const end of [0, 1] as const) {
    if (other === duct || junctionAt(other, end, ducts)?.duct !== duct) continue;
    const theirs = ductSides(other);
    const last = end ? theirs.at(-1)! : theirs[0]!;
    const [tip, back] = end ? [last.to, last.from] : [last.from, last.to];
    if (last.axis === side.axis || Math.abs(tip[across] - side.from[across]) > EPS || Math.sign(back[across] - tip[across]) !== way) continue;
    closed.push([tip[k] - 2 * OUTER, tip[k] + 2 * OUTER]);
  }
  let open: [number, number][] = high < low - EPS ? [] : [[low, high]];
  for (const [from, to] of closed) open = open.flatMap(([p, q]): [number, number][] => (to < p + EPS || from > q - EPS ? [[p, q]] : [[p, from] as [number, number], [to, q] as [number, number]].filter(([x, y]) => y >= x - EPS)));
  return open.map(([p, q]) => [round(p), round(q)]);
}

/**
 * The side of another duct an end of a duct joins (PL-14c, a branch): its point on that side's
 * line, the branch across it, at its corners included, a shell away from its ends.
 */
export function junctionAt(duct: Pick<PlanDuct, 'points'> & { readonly id?: string; readonly levels?: readonly number[] | undefined; readonly elevation?: number | undefined; readonly height?: number | undefined }, end: 0 | 1, ducts: readonly PlanDuct[]): { duct: PlanDuct; side: number } | undefined {
  const { OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  const own = end ? sides.at(-1) : sides[0];
  const point = end ? duct.points.at(-1) : duct.points[0];
  if (!own || !point) return undefined;
  const level = duct.levels?.[end ? duct.points.length - 1 : 0] ?? duct.elevation;
  for (const other of ducts) {
    if (other === duct || (duct.id !== undefined && other.id === duct.id)) continue;
    const theirSides = ductSides(other);
    const found = theirSides.findIndex((side, index) => {
      if (side.axis === own.axis) return false;
      const [line, along] = side.axis === 'x' ? [side.from[1], point[0]] : [side.from[0], point[1]];
      const across = side.axis === 'x' ? point[1] : point[0];
      const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
      // Up to a point of the other duct (lot CONDUITS-17), a shell away from its ends.
      const [first, last] = [index ? 0 : OUTER, index < theirSides.length - 1 ? 0 : OUTER];
      const [low, high] = a < b ? [a + first, b - last] : [b + last, a - first];
      if (!(Math.abs(across - line) < EPS && along > low - EPS && along < high + EPS)) return false;
      // One passing well over or under the other (lot CONDUITS-15) does not join it.
      const theirs = levelAlong(other, index, along);
      return level === undefined || (level < theirs + ductHeight(other) + DUCT.shell && theirs < level + ductHeight(duct) + DUCT.shell);
    });
    if (found >= 0) return { duct: other, side: found };
  }
  return undefined;
}

export function ductEnds(duct: Pick<PlanDuct, 'points' | 'height' | 'elevation' | 'levels'> & { readonly id?: string; readonly capped?: readonly [boolean, boolean] | undefined }, raiseAt: (x: number, z: number, y?: number) => number = () => 0, ducts: readonly PlanDuct[] = []): DuctEnd[] {
  const { HALF, OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  const levels = ductLevels(duct);
  return ([0, 1] as const).map(end => {
    const inside = end ? levels.at(-1)! : levels[0]!;
    const side = end ? sides.at(-1)! : sides[0]!;
    const point = end ? duct.points.at(-1)! : duct.points[0]!;
    const way = (end ? direction(side) : -direction(side)) as 1 | -1;
    const floor = raiseAt(point[0], point[1], inside);
    const base = { end, point, axis: side.axis, way, floor };
    const parent = junctionAt(duct, end, ducts);
    if (parent) return { ...base, kind: 'junction' as const, parent };
    // A dead end (PL-14d): closed by a wall, nothing to climb out of.
    if (duct.capped?.[end]) return { ...base, kind: 'cap' as const };
    if (floor <= inside + EPS) return { ...base, kind: 'mouth' as const };
    if (floor < round(inside + ductHeight(duct) + DUCT.shell) + DUCT_DECK - EPS) return { ...base, kind: 'buried' as const };
    // Stairs inside the duct, from its inside floor up to the room's, ending at the end point.
    const run = Math.ceil((floor - inside) / DUCT_CLIMB.stairsSlope / 0.05 - EPS) * 0.05;
    const along = side.axis === 'x' ? point[0] : point[1];
    const across = side.axis === 'x' ? point[1] : point[0];
    const box = (half: number, length: number): Rect => {
      const [low, high] = [round(Math.min(along, along - way * length)), round(Math.max(along, along - way * length))];
      return side.axis === 'x'
        ? { x: low, z: round(across - half), width: round(high - low), depth: round(half * 2) }
        : { x: round(across - half), z: low, width: round(half * 2), depth: round(high - low) };
    };
    return { ...base, kind: 'floor' as const, exit: { rect: box(HALF, run), open: box(HALF, run + EXIT_CLEAR), outer: box(OUTER, run + EXIT_CLEAR), run } };
  });
}


/**
 * A wall mouth (PL-25, greg's request of 2026-12-09, 17 h 07): an end of a duct laid on the face
 * of a room's wall, the duct coming from behind that wall. The duct stops at the wall's other face;
 * the wall is pierced only to the size of its inside and framed on the room's side, its hatch in
 * the plane of the wall: from the room, only the mouth shows.
 */
export interface WallMouth {
  readonly end: 0 | 1;
  /** Axis of the duct's last side (across the wall), and the way out of the duct into the room. */
  readonly axis: 'x' | 'z';
  readonly way: 1 | -1;
  /** The wall's centre line, and the duct's centre along the wall. */
  readonly line: number;
  readonly across: number;
  /** Floor of the duct's inside there. */
  readonly bottom: number;
}

type WallLike = { readonly axis: 'x' | 'z'; readonly line: number; readonly from: number; readonly to: number; readonly crawl?: boolean; readonly bottom?: number; readonly top?: number };
/** Whether a wall stands between two heights somewhere (one without heights always does). */
const standsAt = (wall: Pick<WallLike, 'bottom' | 'top'>, low: number, high: number) => (wall.bottom ?? -Infinity) < high - EPS && (wall.top ?? Infinity) > low + EPS;

/** The wall mouths of a duct (PL-25): its ends on the face of a wall it comes through. */
export function wallMouths(duct: Pick<PlanDuct, 'points' | 'elevation' | 'levels'> & { readonly height?: number } & { readonly capped?: readonly [boolean, boolean] | undefined }, walls: readonly WallLike[], thickness: number): WallMouth[] {
  const { OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  if (!sides.length) return [];
  const levels = ductLevels(duct);
  return ([0, 1] as const).flatMap(end => {
    if (duct.capped?.[end]) return [];
    const side = end ? sides.at(-1)! : sides[0]!;
    const point = end ? duct.points.at(-1)! : duct.points[0]!;
    const way = (end ? direction(side) : -direction(side)) as 1 | -1;
    const along = side.axis === 'x' ? point[0] : point[1];
    const across = side.axis === 'x' ? point[1] : point[0];
    const line = round(along - way * thickness / 2);
    const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
    // The side reaches through the wall: it starts behind it.
    if (Math.min(a, b) > line - thickness / 2 + EPS && Math.max(a, b) < line + thickness / 2 - EPS) return [];
    const inside = end ? levels.at(-1)! : levels[0]!;
    const wall = walls.find(item => item.axis !== side.axis && !item.crawl && Math.abs(item.line - line) < EPS && standsAt(item, inside, inside + ductHeight(duct)) &&
      across - OUTER >= item.from - EPS && across + OUTER <= item.to + EPS);
    if (!wall) return [];
    return [{ end, axis: side.axis, way, line: wall.line, across, bottom: end ? levels.at(-1)! : levels[0]! }];
  });
}

export function ductSides(duct: Pick<PlanDuct, 'points'>): Side[] {
  return duct.points.slice(1).map((to, index) => {
    const from = duct.points[index]!;
    return { from, to, axis: Math.abs(from[1] - to[1]) < EPS ? 'x' as const : 'z' as const };
  });
}

const direction = (side: Side) => side.axis === 'x' ? Math.sign(side.to[0] - side.from[0]) : Math.sign(side.to[1] - side.from[1]);

/**
 * The ground a side covers, `half` on each side of its line. At a corner the side along X covers
 * the corner and the side along Z stops at it (no two pieces overlap); a free end stops at its point.
 */
/** Whether a duct turns at the start of a side (a point between two sides along one axis is no bend, PL-14a). */
const bendBefore = (sides: readonly Side[], index: number) => index > 0 && sides[index - 1]!.axis !== sides[index]!.axis;
const bendAfter = (sides: readonly Side[], index: number) => index < sides.length - 1 && sides[index + 1]!.axis !== sides[index]!.axis;

function footprint(sides: readonly Side[], index: number, half: number): Rect {
  const side = sides[index]!;
  const sign = direction(side);
  const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const across = side.axis === 'x' ? side.from[1] : side.from[0];
  const reach = side.axis === 'x' ? half : -half;
  const start = bendBefore(sides, index) ? a - sign * reach : a;
  const end = bendAfter(sides, index) ? b + sign * reach : b;
  const [low, high] = [Math.min(start, end), Math.max(start, end)];
  return side.axis === 'x'
    ? { x: round(low), z: round(across - half), width: round(high - low), depth: round(half * 2) }
    : { x: round(across - half), z: round(low), width: round(half * 2), depth: round(high - low) };
}

const overlap = (a: Rect, b: Rect) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > EPS && Math.min(a.z + a.depth, b.z + b.depth) - Math.max(a.z, b.z) > EPS;

/** The slab of each wall and opening (seen from above). */
const wallSlabs = (around: Pick<DuctSurroundings, 'walls' | 'thickness'>, low = -Infinity, high = Infinity): Rect[] => around.walls.filter(wall => standsAt(wall, low, high)).map(wall => wall.axis === 'x'
  ? { x: wall.from, z: wall.line - around.thickness / 2, width: wall.to - wall.from, depth: around.thickness }
  : { x: wall.line - around.thickness / 2, z: wall.from, width: around.thickness, depth: wall.to - wall.from });

/** The heights a side of a duct takes over a rectangle of the ground (lot CONDUITS-15), its floor's slab and its roof included. */
function sideSpan(duct: Levelled & { readonly height?: number }, index: number, over: Rect): readonly [number, number] {
  const axis = ductSides(duct)[index]!.axis;
  const [from, to] = axis === 'x' ? [over.x, over.x + over.width] : [over.z, over.z + over.depth];
  const levels = [levelAlong(duct, index, from), levelAlong(duct, index, to)];
  const climb = sideClimb(duct, index);
  // A climb in the middle of its side: its whole shell stands at both heights.
  if (climb && !climb.incline && climb.shell[0] < to && climb.shell[1] > from) levels.push(climb.low, climb.high);
  // Over a slope, its roof stands higher, measured upright.
  const lead = climb?.incline ? roofLine(duct, index, ductHeight(duct)).over : 0;
  return [Math.min(...levels) - DUCT_SLAB, Math.max(...levels) + lead + ductHeight(duct) + DUCT.shell];
}

/** The parts of `rect` a duct runs over lower than `clear` over what stands there (`topOf` a part of it): elsewhere it passes overhead (lot CONDUITS-15). */
export const ductLowOver = (duct: PlanDuct, rect: Rect, topOf: (part: Rect) => number, clear: number): boolean => ductFootprint(duct).some((box, index) => {
  const part = intersection(box, rect);
  return part !== undefined && part.width > EPS && part.depth > EPS && sideSpan(duct, index, part)[0] < topOf(part) + clear - EPS;
});

/** Whether two sides, of one duct or two (`offset`: how much higher the second one's storey is), touch somewhere in space. */
function sidesTouch(a: Levelled & { readonly height?: number }, i: number, boxA: Rect, b: Levelled & { readonly height?: number }, j: number, boxB: Rect, offset = 0): boolean {
  const common = intersection(boxA, boxB);
  if (!common || common.width < EPS || common.depth < EPS) return false;
  const [lowA, highA] = sideSpan(a, i, common);
  const [lowB, highB] = sideSpan(b, j, common);
  return lowA < highB + offset - EPS && lowB + offset < highA - EPS;
}

/**
 * Whether two ducts touch (lot CONDUITS-15: one may pass over the other), less where one joins the
 * other's side; `offset`: how much higher the second one's storey is.
 */
export function ductsTouch(a: PlanDuct, b: PlanDuct, ducts: readonly PlanDuct[], offset = 0): boolean {
  const joined = (branch: PlanDuct, parent: PlanDuct) => (offset ? [] : ([0, 1] as const).flatMap(end => {
    const found = junctionAt(branch, end, ducts);
    return found?.duct === parent ? [ductFootprint(parent)[found.side]!] : [];
  }));
  // The square where a branch leaves another duct is that one's (lot CONDUITS-17): at a corner or
  // past a point in a straight line, it covers more than the side joined.
  const squares = (branch: PlanDuct) => (offset ? [] : ([0, 1] as const).flatMap(end => {
    if (!junctionAt(branch, end, ducts)) return [];
    const [x, z] = end ? branch.points.at(-1)! : branch.points[0]!;
    const { OUTER } = ductSpan(branch);
    return [{ x: round(x - OUTER), z: round(z - OUTER), width: round(OUTER * 2), depth: round(OUTER * 2) }];
  }));
  const [inA, inB] = [[...joined(a, b), ...squares(b)], [...joined(b, a), ...squares(a)]];
  const pieces = (duct: PlanDuct, inside: readonly Rect[]) => ductFootprint(duct).flatMap((rect, index) => subtractAll([rect], inside).map(piece => ({ piece, index })));
  const others = pieces(b, inA);
  return pieces(a, inB).some(x => others.some(y => sidesTouch(a, x.index, x.piece, b, y.index, y.piece, offset)));
}

/**
 * Whether side `other` passes clear over or under side `index` of the same duct (lot CONDUITS-15: a
 * duct that climbs round and round): they are then built as if apart. Neighbours always meet.
 */
const passesClear = (duct: PlanDuct, boxes: readonly Rect[], index: number, other: number) => Math.abs(index - other) > 1 && overlap(boxes[index]!, boxes[other]!) && !sidesTouch(duct, index, boxes[index]!, duct, other, boxes[other]!);

/** The walls a side of a duct meets at its height there (lot CONDUITS-15): not those of the storey under it. */
function wallsMet(duct: Levelled & { readonly height?: number }, sides: readonly Side[], index: number, around: Pick<DuctSurroundings, 'walls' | 'thickness'>) {
  const levels = ductLevels(duct);
  const half = around.thickness / 2;
  return around.walls.filter(wall => {
    const near = wall.axis === sides[index]!.axis ? [levels[index]!, levels[index + 1]!] : [levelAlong(duct, index, wall.line - half), levelAlong(duct, index, wall.line + half)];
    return standsAt(wall, Math.min(...near) - DUCT_SLAB + 0.01, Math.max(...near) + ductHeight(duct));
  });
}

const cm = (value: number) => Math.round(value * 100);

/**
 * Why a duct cannot be built (a phrase that follows « Le conduit n »), or undefined: its sides run
 * along X or Z, never back on themselves, cross walls only straight through a low passage at least
 * as wide as the duct, and end in rooms; between, they may run outside the rooms (PL-10d), never
 * in a wall's thickness; no pillar or interior wall in the way.
 */
export function ductProblem(duct: Pick<PlanDuct, 'points' | 'height' | 'elevation' | 'levels' | 'fans' | 'capped' | 'openings' | 'hatches'>, around: DuctSurroundings): string | undefined {
  const { HALF, OUTER, WIDTH } = ductSpan(duct);
  const sides = ductSides(duct);
  for (const [index, side] of sides.entries()) {
    const dx = side.to[0] - side.from[0];
    const dz = side.to[1] - side.from[1];
    if (Math.abs(dx) > EPS && Math.abs(dz) > EPS) return 'a un côté en biais : ses côtés suivent X ou Z.';
    if (Math.hypot(dx, dz) < WIDTH - EPS) return `a un côté de moins de ${WIDTH} m.`;
    const previous = sides[index - 1];
    if (previous && previous.axis === side.axis && direction(previous) !== direction(side)) return 'revient sur lui-même.';
  }
  if (duct.levels && duct.levels.length !== duct.points.length) return 'n’a pas une hauteur pour chacun de ses points.';
  // Its climbs (PL-14a): in the middle of a side, clear of its bends and of the walls of the plan.
  for (const [index, side] of sides.entries()) {
    const climb = sideClimb(duct, index);
    if (!climb) continue;
    const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
    if (climb.incline && (climb.end - climb.start < EPS || climbGrade(climb) > DUCT_SLIDE + EPS)) return `est trop raide sur son côté ${index + 1} : ${Math.round((climb.high - climb.low) * 100)} cm sur ${Math.round(Math.max(0, climb.end - climb.start) * 100)} cm, ${Math.round(DUCT_SLIDE * 100)} cm par mètre au plus. Allongez le côté ou baissez la pente.`;
    const room = climb.incline ? climb.shell[1] - climb.shell[0] : (climb.shell[1] - climb.shell[0]) + 2 * OUTER;
    if (room > Math.abs(b - a) + EPS) return `a un côté trop court pour ${climb.stairs ? 'les marches' : 'la rampe'} qui vont de ${Math.round(climb.low * 100)} à ${Math.round(climb.high * 100)} cm : il lui faut ${Math.round(room * 100)} cm.`;
    const reach = side.axis === 'x' ? { ...climb.rect, x: climb.shell[0], width: round(climb.shell[1] - climb.shell[0]) } : { ...climb.rect, z: climb.shell[0], depth: round(climb.shell[1] - climb.shell[0]) };
    // A continuous slope goes through walls (lot CONDUITS-5): their hole follows it.
    if (!climb.incline && wallSlabs(around, climb.low, climb.high + ductHeight(duct)).some(item => overlap(item, reach))) return 'monte ou descend dans un mur : la pente se fait au milieu d’un côté, loin des murs qu’il traverse.';
  }
  const half = around.thickness / 2;
  for (const [index, side] of sides.entries()) {
    const climb = sideClimb(duct, index);
    const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
    const count = Math.max(2, Math.ceil(length / 0.05));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = side.from[0] + (side.to[0] - side.from[0]) * t;
      const z = side.from[1] + (side.to[1] - side.from[1]) * t;
      for (const offset of [-OUTER + 0.01, 0, OUTER - 0.01]) {
        const [px, pz] = side.axis === 'x' ? [x, z + offset] : [x + offset, z];
        const along = side.axis === 'x' ? x : z;
        const level = levelAlong(duct, index, along);
        // Its roof stands higher over a slope only to be gone down (lot CONDUITS-17).
        const inside = climb?.incline && downOnly(climbGrade(climb)) ? Math.max(level + ductHeight(duct), roofLine(duct, index, ductHeight(duct)).at(along)) : level + ductHeight(duct);
        // A floor or a ceiling in the way (lot CONDUITS-15).
        const slab = around.slabs?.find(item => level < item.high - EPS && inside > item.low + EPS &&
          px > item.rect.x + EPS && px < item.rect.x + item.rect.width - EPS && pz > item.rect.z + EPS && pz < item.rect.z + item.rect.depth - EPS);
        if (slab) return slab.kind === 'floor'
          ? `traverse le sol de « ${slab.room} » : arrivez dans cette pièce à ${cm(slab.high)} cm au moins, par son mur.`
          : `touche le plafond de « ${slab.room} » (${cm(slab.low)} cm) : posez-le à ${cm(slab.low - ductHeight(duct))} cm au plus dans cette pièce, ou montez-le dans une pièce haute ou dehors.`;
        if (around.inRoom(px, pz, level)) continue;
        // In a wall: only straight across it, through a low passage that spans the whole duct.
        const met = around.walls.filter(wall => standsAt(wall, level, inside));
        const crossed = met.find(wall => wall.axis !== side.axis && Math.abs((wall.axis === 'x' ? pz : px) - wall.line) <= half + 0.01 &&
          (wall.axis === 'x' ? px : pz) >= wall.from - EPS && (wall.axis === 'x' ? px : pz) <= wall.to + EPS);
        if (!crossed) {
          // Outside the rooms (PL-10d): free, but never along a wall, in its thickness.
          if (met.some(wall => wall.axis === side.axis && Math.abs((wall.axis === 'x' ? pz : px) - wall.line) < half - 0.01 &&
            (wall.axis === 'x' ? px : pz) > wall.from + EPS && (wall.axis === 'x' ? px : pz) < wall.to - EPS)) return 'longe un mur dans son épaisseur : écartez-le du mur, ou traversez-le tout droit.';
          continue;
        }
        // Over the opening and its leaf (lot CONDUITS-15), it goes through the lintel as through a wall.
        const lintel = crossed.clear !== undefined && level - DUCT_SLAB >= crossed.clear - EPS;
        // A door's leaf would shut on it, or on its walls (PL-16).
        if (!lintel && (crossed.door === 'door' || crossed.door === 'sliding')) return `traverse la porte ${crossed.doorId} : un battant se fermerait dessus. Déplacez le conduit, ou faites de la porte un passage.`;
        // Its own walls end in the wall it crosses: only the inside needs the passage.
        if (Math.abs(offset) > HALF) continue;
        if (climb && !climb.incline && along > climb.shell[0] - half - EPS && along < climb.shell[1] + half + EPS) return 'monte ou descend dans un mur : la pente se fait au milieu d’un côté, loin des murs qu’il traverse.';
        const top = round(Math.max(levelAlong(duct, index, along - half), levelAlong(duct, index, along + half)) + ductHeight(duct));
        // A plain wall (PL-16): the duct goes through a hole of its own; an opening without a leaf
        // lets it through; a door's leaf would shut on it.
        if (!crossed.door || lintel) {
          // A wall of the storey above may carry on over it (lot CONDUITS-15).
          const over = crossed.top !== undefined && around.walls.some(wall => wall.axis === crossed.axis && Math.abs(wall.line - crossed.line) < EPS && (wall.bottom ?? 0) >= crossed.top! - EPS && (wall.bottom ?? 0) < crossed.top! + 0.5 &&
            (wall.top ?? Infinity) > top + 0.1 - EPS && (wall.axis === 'x' ? px : pz) >= wall.from - EPS && (wall.axis === 'x' ? px : pz) <= wall.to + EPS);
          if (crossed.top !== undefined && !over && top > crossed.top - 0.1 + EPS) return `traverse un mur plus bas que lui : son toit à ${Math.round(top * 100)} cm, le mur à ${Math.round(crossed.top * 100)} cm.`;
          continue;
        }
        if (!crossed.crawl) continue;
        const across = side.axis === 'x' ? z : x;
        const opening = around.walls.filter(wall => wall.crawl && wall.axis === crossed.axis && Math.abs(wall.line - crossed.line) < EPS);
        const through = opening.filter(wall => wall.from <= across - HALF + EPS && wall.to >= across + HALF - EPS);
        if (!through.length) return 'est plus large que le passage bas qu’il traverse.';
        if (through.every(wall => (wall.height ?? Infinity) < top - EPS)) return `est plus haut que le passage bas qu’il traverse : ouvrez-le à ${Math.round(top * 100)} cm.`;
      }
    }
  }
  // Passing over itself (lot CONDUITS-15), it leaves room between the two.
  const boxes = ductFootprint(duct);
  const levelsAt = ductLevels(duct);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 2; j < boxes.length; j++) {
    const same = [levelsAt[i]!, levelsAt[i + 1]!, levelsAt[j]!, levelsAt[j + 1]!].every(level => Math.abs(level - levelsAt[i]!) < EPS);
    if (!same && sidesTouch(duct, i, boxes[i]!, duct, j, boxes[j]!)) return `passe trop près de lui-même (côtés ${i + 1} et ${j + 1}) : il lui faut ${cm(ductHeight(duct) + DUCT.shell + DUCT_SLAB)} cm entre ses deux passages.`;
  }
  // Its fans (PL-14b): one a side, in the middle of a side at one height, room to swing aside.
  for (const index of duct.fans ?? []) {
    const side = sides[index];
    if (!side) return `a un ventilateur sur un côté qu’il n’a pas (côté ${index + 1}).`;
    if (sideClimb(duct, index)) return `a un ventilateur sur son côté ${index + 1}, qui monte ou descend : posez-le sur un côté à plat.`;
    const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
    if (length < WIDTH * 2 + OUTER * 2 - EPS) return `a un ventilateur sur son côté ${index + 1}, trop court pour qu’il s’écarte : il faut ${Math.round((WIDTH * 2 + OUTER * 2) * 100)} cm.`;
    const along = side.axis === 'x' ? (side.from[0] + side.to[0]) / 2 : (side.from[1] + side.to[1]) / 2;
    if (wallsMet(duct, sides, index, around).some(wall => wall.axis !== side.axis && Math.abs(wall.line - along) < WIDTH + around.thickness / 2 && (side.axis === 'x' ? side.from[1] : side.from[0]) >= wall.from - EPS && (side.axis === 'x' ? side.from[1] : side.from[0]) <= wall.to + EPS)) {
      return `a un ventilateur sur son côté ${index + 1} trop près d’un mur qu’il traverse.`;
    }
  }
  if (new Set(duct.fans ?? []).size !== (duct.fans ?? []).length) return 'a deux ventilateurs sur le même côté.';
  const opened = openingProblem(duct, around) ?? gateProblem(duct as PlanDuct, around);
  if (opened) return opened;
  // Its ends (PL-10b-3b): never buried in a raised floor; a way out through a floor fits in the
  // last side, under that floor.
  const raiseAt = around.raiseAt ?? (() => 0);
  const ends = ductEnds(duct, raiseAt, around.ducts);
  const named = (end: 0 | 1) => end ? 'sa fin' : 'son départ';
  for (const end of ends) {
    // A branch (PL-14c): of the same inside height, at the height of the side it joins there, clear
    // of its climb and of its fan.
    if (end.parent) {
      const { duct: parent, side } = end.parent;
      if (Math.abs(ductHeight(parent) - ductHeight(duct)) > EPS) return `rejoint le conduit ${ductName(parent.id)} à ${named(end.end)}, qui n’a pas la même hauteur intérieure.`;
      if (Math.abs(ductWidth(parent) - ductWidth(duct)) > EPS) return `rejoint le conduit ${ductName(parent.id)} à ${named(end.end)}, qui n’a pas la même largeur.`;
      const along = end.axis === 'x' ? end.point[1] : end.point[0];
      if (!flatAround(parent, side, along, OUTER)) return `rejoint le conduit ${ductName(parent.id)} sur sa pente : faites-le arriver sur une partie à plat.`;
      const level = end.end ? ductLevels(duct).at(-1)! : ductLevels(duct)[0]!;
      if (Math.abs(levelAlong(parent, side, along) - level) > EPS) return `rejoint le conduit ${ductName(parent.id)} à ${named(end.end)} à une autre hauteur (${Math.round(level * 100)} cm, lui ${Math.round(levelAlong(parent, side, along) * 100)} cm).`;
      if (parent.fans?.includes(side)) {
        const [a, b] = ductSides(parent)[side]!.axis === 'x' ? [parent.points[side]![0], parent.points[side + 1]![0]] : [parent.points[side]![1], parent.points[side + 1]![1]];
        if (Math.abs(along - (a + b) / 2) < WIDTH * 1.5) return `rejoint le conduit ${ductName(parent.id)} contre son ventilateur : éloignez l’embranchement.`;
      }
      continue;
    }
    // A dead end may stand anywhere (PL-14d): R-01 never gets out there.
    if (end.kind === 'cap') continue;
    // Outside the rooms there is no floor to get out on (PL-10d): each end opens into a room.
    if (!around.inRoom(end.point[0], end.point[1], end.end ? levelsAt.at(-1)! : levelsAt[0]!)) return around.inRoom(end.point[0], end.point[1])
      ? `a ${named(end.end)} au-dessus du plafond de la pièce : descendez-le, ou finissez-le dans une pièce à cette hauteur.`
      : `a ${named(end.end)} hors des pièces : finissez-le dans une pièce, après le mur qu’il traverse.`;
    if (end.kind === 'buried') return `a ${named(end.end)} dans un sol surélevé de ${Math.round(end.floor * 100)} cm : posez-le au moins à cette hauteur, ou assez bas pour passer dessous (son toit à ${Math.round((end.floor - DUCT_DECK) * 100)} cm au plus) et sortir par le sol.`;
    if (!end.exit) continue;
    if (ductClimbs(duct)) return `sort par le sol à ${named(end.end)} : une sortie par le sol demande un conduit à la même hauteur partout.`;
    const side = end.end ? sides.at(-1)! : sides[0]!;
    const need = end.exit.run + EXIT_CLEAR + WIDTH;
    if (need > Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]) + EPS) return `est trop court à ${named(end.end)} pour les marches qui sortent par le sol : il lui faut un dernier côté de ${Math.round(need * 100)} cm.`;
    const rect = end.exit.outer;
    if ([[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99]].some(([a, b]) => Math.abs(raiseAt(rect.x + rect.width * a!, rect.z + rect.depth * b!) - end.floor) > EPS)) return `a les marches de ${named(end.end)} à cheval sur deux sols : éloignez sa sortie du mur.`;
  }
  // Under a raised floor, its roof stays under that floor.
  const levels = ductLevels(duct);
  for (const [index, box] of ductFootprint(duct).entries()) {
    // A side sloping from end to end (lot CONDUITS-15) is looked at along its way, at its height there.
    const slope = sideClimb(duct, index)?.incline ? sides[index]!.axis : undefined;
    const count = Math.max(1, Math.ceil(Math.max(box.width, box.depth) / 0.1));
    const looked = slope ? Array.from({ length: count + 1 }, (_, i) => 0.01 + 0.98 * i / count).flatMap(at => [0.01, 0.5, 0.99].map(across => (slope === 'x' ? [at, across] : [across, at]) as [number, number]))
      : [[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99], [0.5, 0.5]] as [number, number][];
    for (const [a, b] of looked) {
      const [x, z] = [box.x + box.width * a, box.z + box.depth * b];
      const own = slope ? levelAlong(duct, index, slope === 'x' ? x : z) : undefined;
      const [low, high] = own !== undefined ? [own, own] : [Math.min(levels[index]!, levels[index + 1]!), Math.max(levels[index]!, levels[index + 1]!)];
      const top = round(high + ductHeight(duct) + DUCT.shell);
      const floor = raiseAt(x, z, low);
      if (floor > low + EPS && floor < top + DUCT_DECK - EPS && !ends.some(end => end.exit && x >= end.exit.outer.x - EPS && x <= end.exit.outer.x + end.exit.outer.width + EPS && z >= end.exit.outer.z - EPS && z <= end.exit.outer.z + end.exit.outer.depth + EPS)) {
        return `passe dans un sol surélevé de ${Math.round(floor * 100)} cm : il lui faut ${Math.round((top + DUCT_DECK) * 100)} cm de sol pour passer dessous, ou d’être posé au moins à sa hauteur.`;
      }
    }
  }
  // The ramps of a raised duct: on the floor of a room, clear of its walls.
  for (const ramp of ductRamps(duct, raiseAt, around.ducts)) {
    const { rect } = ramp;
    const slabs = wallSlabs(around, ramp.bottom + 0.01, ramp.bottom + 0.02);
    const run = ramp.slope[1] === 'x' ? rect.width : rect.depth;
    const room = `n’a pas la place de sa ${ramp.stairs ? 'volée de marches' : 'rampe'} à sa ${ramp.end ? 'fin' : 'bouche de départ'} : il faut ${Math.round(run * 100)} cm dans la pièce devant elle.`;
    if (slabs.some(item => Math.min(rect.x + rect.width, item.x + item.width) - Math.max(rect.x, item.x) > EPS &&
      Math.min(rect.z + rect.depth, item.z + item.depth) - Math.max(rect.z, item.z) > EPS)) return room;
    const steps = (length: number) => Math.max(2, Math.ceil(length / 0.05));
    for (let i = 0; i <= steps(rect.width); i++) {
      for (let j = 0; j <= steps(rect.depth); j++) {
        const x = rect.x + 0.01 + (rect.width - 0.02) * i / steps(rect.width);
        const z = rect.z + 0.01 + (rect.depth - 0.02) * j / steps(rect.depth);
        if (!around.inRoom(x, z, ramp.bottom)) return room;
      }
    }
  }
  const stands = (item: DuctSurroundings['obstacles'][number], low: number, high: number) => (item.low ?? -Infinity) < high - EPS && (item.high ?? Infinity) > low + EPS;
  if (around.obstacles.some(item => boxes.some((box, index) => overlap(box, item) && stands(item, ...sideSpan(duct, index, intersection(box, item)!))) ||
    ductRamps(duct, raiseAt, around.ducts).some(ramp => overlap(ramp.rect, item) && stands(item, ramp.bottom + 0.01, ramp.bottom + 0.5)))) return 'touche un pilier ou un mur intérieur.';
  return undefined;
}

/** Default length of an opening in a duct's roof or floor (PL-21, réponse 190 de greg). */
export const OPENING_LENGTH = 0.6;
/** Free height under a duct's floor that R-01 falls into a room through (réponse 192): else the dark. */
export const FALL_CLEAR = 0.5;

export type PlanOpening = NonNullable<PlanDuct['openings']>[number];

/** Where an opening of a duct stands (PL-21): its side, centre along the side's axis, inside and outer rectangles, floor level. */
export interface OpeningPlace {
  readonly opening: PlanOpening;
  readonly index: number;
  readonly axis: 'x' | 'z';
  readonly centre: Point;
  readonly inside: Rect;
  readonly outer: Rect;
  readonly level: number;
  /** The way the duct's side runs along `axis` (+1 or −1), toward its arrival. */
  readonly way: 1 | -1;
}

export function openingPlaces(duct: Pick<PlanDuct, 'points' | 'elevation' | 'levels' | 'openings'>): OpeningPlace[] {
  const { HALF, OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  return (duct.openings ?? []).flatMap(opening => {
    const side = sides[opening.side];
    if (!side) return [];
    const length = opening.length ?? OPENING_LENGTH;
    const way = direction(side);
    const start = side.axis === 'x' ? side.from[0] : side.from[1];
    const along = round(start + way * opening.at);
    const across = side.axis === 'x' ? side.from[1] : side.from[0];
    const box = (half: number): Rect => side.axis === 'x'
      ? { x: round(along - length / 2), z: round(across - half), width: round(length), depth: round(half * 2) }
      : { x: round(across - half), z: round(along - length / 2), width: round(half * 2), depth: round(length) };
    const centre: Point = side.axis === 'x' ? [along, across] : [across, along];
    return [{ opening, index: opening.side, axis: side.axis, centre, inside: box(HALF), outer: box(OUTER), level: levelAlong(duct, opening.side, along), way: (way < 0 ? -1 : 1) as 1 | -1 }];
  });
}

/** A straight shaft on an opening of a duct (lot CONDUITS-18): the heights its walls stand between, and the duct it reaches, or `lost` when that one is not under or over it. */
export interface DuctShaft { readonly place: OpeningPlace; readonly low: number; readonly high: number; readonly target?: PlanDuct; readonly lost?: true }

/** The outside of a shaft: its walls round the opening. */
export const shaftOuter = ({ inside }: OpeningPlace): Rect => ({ x: round(inside.x - DUCT.shell), z: round(inside.z - DUCT.shell), width: round(inside.width + 2 * DUCT.shell), depth: round(inside.depth + 2 * DUCT.shell) });
/** The height a shaft ends at, up or down, against a duct whose inside floor is at `level` there (`base`: its storey's floor, which it does not hang under). */
export const shaftEnd = (up: boolean, level: number, height: number, base = 0) => round(up ? Math.max(base, level - DUCT_SLAB) : level + height + DUCT.shell);

/** `ducts`: those of its storey, and of the others seen from it (lot CONDUITS-19). */
export function ductShafts(duct: PlanDuct, ducts: readonly PlanDuct[] = []): DuctShaft[] {
  return openingPlaces(duct).flatMap(place => {
    const { opening } = place;
    if (opening.shaft === undefined) return [];
    const up = opening.face === 'top';
    const from = up ? round(place.level + ductHeight(duct) + DUCT.shell) : place.level;
    const target = opening.to ? ducts.find(item => item.id === opening.to) : undefined;
    const met = target && insideUnder(target, place.inside);
    const to = target && met ? shaftEnd(up, met.level, ductHeight(target), baseOf(target)) : round(from + (up ? opening.shaft : -opening.shaft));
    return [{ place, low: Math.min(from, to), high: Math.max(from, to), ...(target && met ? { target } : {}), ...(opening.to && !met || (up ? to < from + 0.05 - EPS : to > from - DUCT_SLAB - 0.05 + EPS) ? { lost: true as const } : {}) }];
  });
}

/** The holes the shafts of other ducts open in one (lot CONDUITS-18): in its roof when they come down, in its floor when they go up. */
function shaftHoles(duct: PlanDuct, ducts: readonly PlanDuct[]): { roof: Rect[]; floor: Rect[] } {
  const met = ducts.filter(other => other.id !== duct.id && other.openings?.some(item => item.shaft !== undefined && item.to === duct.id)).flatMap(other => ductShafts(other, ducts).filter(item => item.target?.id === duct.id));
  const of = (face: 'top' | 'bottom') => met.filter(item => item.place.opening.face === face).map(item => item.place.inside);
  return { roof: of('bottom'), floor: of('top') };
}

/** What R-01 meets under an opening of a duct's floor (réponse 192): the room under it, a room of the storey below, or the dark. */
export function openingFall(place: OpeningPlace, around: Pick<DuctSurroundings, 'below' | 'upperFloor'>): 'room' | 'storey' | 'dark' {
  // Down a shaft (lot CONDUITS-18): where it leads.
  if (place.opening.shaft !== undefined) return 'room';
  // Over the floor of a room upstairs (lot CONDUITS-15), only what is above that floor counts.
  const upstairs = around.upperFloor?.(place.centre[0], place.centre[1], place.level);
  if (upstairs !== undefined && upstairs > EPS) return place.level - upstairs >= FALL_CLEAR - EPS ? 'room' : 'dark';
  if (place.level >= FALL_CLEAR - EPS) return 'room';
  return around.below?.(place.inside) ? 'storey' : 'dark';
}

/** Why the openings of a duct cannot be (PL-21): on a side it has, clear of its ends, bends, climbs and fans. */
function openingProblem(duct: Pick<PlanDuct, 'points' | 'elevation' | 'levels' | 'fans' | 'openings'>, around: DuctSurroundings): string | undefined {
  const { OUTER, WIDTH } = ductSpan(duct);
  const sides = ductSides(duct);
  const places = openingPlaces(duct);
  for (const [number, opening] of (duct.openings ?? []).entries()) {
    const side = sides[opening.side];
    const name = `a une ouverture (${number + 1})`;
    if (!side) return `${name} sur un côté qu’il n’a pas (côté ${opening.side + 1}).`;
    const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
    const half = (opening.length ?? OPENING_LENGTH) / 2;
    // A shaft (lot CONDUITS-18) may stand against the wall that closes an end.
    const margin = opening.shaft === undefined ? OUTER : DUCT.shell;
    const reach = opening.shaft === undefined ? around.ducts ?? [] : shaftReach(around);
    if (opening.at - half < margin - EPS || opening.at + half > length - margin + EPS) return `${name} trop près d’un coude ou d’un bout : posez-la au milieu d’un côté.`;
    const climb = sideClimb(duct, opening.side);
    const place = places.find(item => item.opening === opening)!;
    const along = place.axis === 'x' ? place.centre[0] : place.centre[1];
    if (climb && along + half > climb.shell[0] - EPS && along - half < climb.shell[1] + EPS) return `${name} sur sa pente : posez-la sur une partie à plat.`;
    if (duct.fans?.includes(opening.side) && Math.abs(opening.at - length / 2) < half + WIDTH) return `${name} sur son ventilateur : éloignez-la.`;
    if (opening.shaft === undefined && opening.face === 'top' && (opening.to || opening.toAt)) return `${name} en haut qui mène ailleurs : seule une ouverture en bas fait tomber R-01.`;
    if (opening.to && (opening.to === (duct as { id?: string }).id || !reach.some(item => item.id === opening.to) && !(around.alone && opening.shaft !== undefined))) return `${name} qui mène au conduit ${ductName(opening.to)}, qui n’existe pas sur cet étage.`;
    if (opening.shaft !== undefined) {
      const problem = shaftProblem(duct as PlanDuct, place, around);
      if (problem) return `${name} ${problem}`;
    } else if (opening.to && openingFall(place, around) !== 'dark') return `${name} en bas qui mène à un conduit : R-01 tombe déjà dans la pièce dessous.`;
    if (wallSlabs(around, place.level, place.level + ductHeight(duct as PlanDuct)).some(item => overlap(item, place.outer))) return `${name} dans un mur : posez-la dans une pièce ou dehors.`;
    if (places.some(other => other !== place && other.index === place.index && overlap(other.outer, place.outer))) return `${name} qui chevauche une autre ouverture.`;
  }
  return undefined;
}

/** Half the length a hatch inside a duct takes along it, its casing included (lot CONDUITS-23, m). */
export const GATE_HALF = 0.06;
/** How far apart two hatches of a duct stand at least, middle to middle (m). */
const GATE_APART = 0.3;
export type PlanGate = NonNullable<PlanDuct['hatches']>[number];

/** Where a hatch inside a duct stands (lot CONDUITS-23). */
export interface GatePlace { readonly gate: PlanGate; readonly axis: 'x' | 'z'; readonly along: number; readonly at: Point; readonly level: number; /** The way its side runs, toward the duct's arrival. */ readonly way: 1 | -1 }
export function gatePlaces(duct: Pick<PlanDuct, 'points' | 'elevation' | 'levels' | 'hatches'>): GatePlace[] {
  const sides = ductSides(duct);
  return (duct.hatches ?? []).flatMap(gate => {
    const side = sides[gate.side];
    if (!side) return [];
    const way = direction(side) < 0 ? -1 as const : 1 as const;
    const along = round((side.axis === 'x' ? side.from[0] : side.from[1]) + way * gate.at);
    return [{ gate, axis: side.axis, along, at: side.axis === 'x' ? [along, side.from[1]] as Point : [side.from[0], along] as Point, level: levelAlong(duct, gate.side, along), way }];
  });
}

/**
 * The lengths of a side where a hatch may stand (lot CONDUITS-23), from its start: clear of its
 * corners, climb, openings, fan, branches and other hatches (`skip`: the one being moved).
 */
export function gateRoom(duct: PlanDuct, index: number, ducts: readonly PlanDuct[], skip?: number): [number, number][] {
  const { HALF, WIDTH } = ductSpan(duct);
  const sides = ductSides(duct);
  const side = sides[index];
  if (!side) return [];
  const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
  const way = direction(side);
  const start = side.axis === 'x' ? side.from[0] : side.from[1];
  const from = (value: number) => (value - start) * way;
  // Clear of its corners, and of the duct an end is joined to.
  const margin = (end: 0 | 1) => {
    const joined = junctionAt(duct, end, ducts);
    return GATE_HALF + (joined ? ductSpan(joined.duct).OUTER : 0);
  };
  let free: [number, number][] = [[index === 0 ? margin(0) : HALF + GATE_HALF, length - (index === sides.length - 1 ? margin(1) : HALF + GATE_HALF)]];
  const taken = (middle: number, half: number) => {
    free = free.flatMap(([a, b]): [number, number][] => [[a, Math.min(b, middle - half)], [Math.max(a, middle + half), b]]);
  };
  const climb = sideClimb(duct, index);
  if (climb) taken(from((climb.shell[0] + climb.shell[1]) / 2), (climb.shell[1] - climb.shell[0]) / 2 + GATE_HALF);
  for (const opening of duct.openings ?? []) if (opening.side === index) taken(opening.at, (opening.length ?? OPENING_LENGTH) / 2 + GATE_HALF);
  if (duct.fans?.includes(index)) taken(length / 2, WIDTH);
  for (const other of duct.hatches ?? []) if (other.side === index && other.n !== skip) taken(other.at, GATE_APART);
  for (const other of ducts) if (other.id !== duct.id) for (const end of [0, 1] as const) {
    const met = junctionAt(other, end, ducts);
    if (met?.duct.id !== duct.id || met.side !== index) continue;
    const point = end ? other.points.at(-1)! : other.points[0]!;
    taken(from(side.axis === 'x' ? point[0] : point[1]), ductSpan(other).OUTER + GATE_HALF);
  }
  return free.filter(([a, b]) => b >= a - EPS);
}

/** Why the hatches inside a duct cannot be (lot CONDUITS-23). */
function gateProblem(duct: PlanDuct, around: DuctSurroundings): string | undefined {
  const seen = new Set<number>();
  for (const gate of duct.hatches ?? []) {
    const name = `a une trappe intérieure (${gate.n})`;
    if (seen.has(gate.n)) return `${name} en double.`;
    seen.add(gate.n);
    if (!duct.points[gate.side + 1]) return `${name} sur un côté qu’il n’a pas (côté ${gate.side + 1}).`;
    if (!gateRoom(duct, gate.side, around.ducts ?? [], gate.n).some(([a, b]) => gate.at >= a - 0.002 && gate.at <= b + 0.002)) {
      return `${name} sur un coude, une pente, une ouverture ou un embranchement : posez-la sur une partie droite et à plat.`;
    }
  }
  return undefined;
}

/** The ducts a shaft may lead to: those of its storey and of the others (lot CONDUITS-19). */
const shaftReach = (around: DuctSurroundings): readonly StoreyDuct[] => [...around.ducts ?? [], ...around.others ?? []];

/** Why the shaft of an opening cannot stand (lot CONDUITS-18): what it goes through, or where it ends. */
function shaftProblem(duct: PlanDuct, place: OpeningPlace, around: DuctSurroundings): string | undefined {
  const ducts = shaftReach(around);
  // Its other storeys are not there: checked with the whole building.
  if (around.alone && place.opening.to && !ducts.some(item => item.id === place.opening.to)) return undefined;
  const shaft = ductShafts(duct, ducts).find(item => item.place.opening === place.opening)!;
  const up = place.opening.face === 'top';
  if (shaft.lost) return `dont la gaine n’arrive plus sur le conduit ${ductName(place.opening.to ?? '')} : il doit passer à plat ${up ? 'au-dessus' : 'au-dessous'} d’elle.`;
  const outer = shaftOuter(place);
  const tower = around.tower ?? { ...around, slabs: around.slabs ?? [], room: () => undefined };
  // Through the ceilings and floors on its way (lot CONDUITS-19), cut round it: not out of the building, nor open inside a slab.
  const end = up ? shaft.high : shaft.low;
  const crossed = tower.slabs.filter(item => shaft.low < item.high - EPS && shaft.high > item.low + EPS && overlap(outer, item.rect));
  const beyond = shaft.target || !crossed.length ? undefined : tower.room(place.centre[0], place.centre[1], end + (up ? 0.01 : -0.01));
  if (!shaft.target && crossed.length && !around.alone) {
    const inside = crossed.find(item => end > item.low + EPS && end < item.high - EPS);
    const through = `le ${crossed[0]!.kind === 'floor' ? 'sol' : 'plafond'} de « ${crossed[0]!.room} »`;
    if (inside || !beyond) return `dont la gaine traverse ${through} sans arriver dans une pièce : arrêtez-la avant, ou menez-la jusqu’à l’étage.`;
  }
  if (wallSlabs({ walls: tower.walls, thickness: around.thickness }, shaft.low, shaft.high).some(item => overlap(item, outer))) return 'dont la gaine passe dans un mur : éloignez-la du mur.';
  if (tower.obstacles.some(item => overlap(item, outer) && (item.low ?? -Infinity) < shaft.high - EPS && (item.high ?? Infinity) > shaft.low + EPS)) return 'dont la gaine touche un pilier ou un mur intérieur.';
  // Through another duct, or another side of its own.
  for (const other of [...ducts.filter(item => item.id !== duct.id), duct]) for (const [index, rect] of ductFootprint(other).entries()) {
    if (other === duct && index === place.index) continue;
    const common = intersection(rect, outer);
    if (!common || common.width < EPS || common.depth < EPS) continue;
    const [low, high] = sideSpan(other, index, common);
    const over = Math.min(high, shaft.high) - Math.max(baseOf(other), low, shaft.low);
    if (over > EPS) return `dont la gaine traverse ${other === duct ? 'son propre conduit' : `le conduit ${ductName(other.id)}`} : arrêtez-la dessus, ou déplacez-la.`;
  }
  const floor = beyond?.floor ?? around.raiseAt?.(place.centre[0], place.centre[1], shaft.low) ?? 0;
  if (!up && !shaft.target && shaft.low < floor + FALL_CLEAR - EPS) return `dont la gaine finit à ${cm(shaft.low - floor)} cm du sol : laissez ${cm(FALL_CLEAR)} cm pour que R-01 en sorte, ou menez-la à un conduit.`;
  return undefined;
}

/** The ground a duct covers, walls included (one rectangle per side). */
/**
 * The inside square at a dead end (PL-6c), against its closing wall: where a duct of a storey above
 * opens down into one below.
 */
export function capHole(end: Pick<DuctEnd, 'point' | 'axis' | 'way'>, duct: object = {}): Rect {
  const { HALF, WIDTH } = ductSpan(duct);
  const along = end.axis === 'x' ? end.point[0] : end.point[1];
  const across = end.axis === 'x' ? end.point[1] : end.point[0];
  const near = along - end.way * DUCT.shell;
  const far = near - end.way * WIDTH;
  const [low, high] = [round(Math.min(near, far)), round(Math.max(near, far))];
  return end.axis === 'x'
    ? { x: low, z: round(across - HALF), width: round(high - low), depth: round(HALF * 2) }
    : { x: round(across - HALF), z: low, width: round(HALF * 2), depth: round(high - low) };
}

/**
 * The side of a duct whose inside holds a square (PL-6c), out of its climbs: that side and the
 * height of its inside floor there; nothing when the square is not wholly in one straight inside.
 */
export function insideUnder(duct: PlanDuct, square: Rect): { index: number; level: number } | undefined {
  const { HALF } = ductSpan(duct);
  const sides = ductSides(duct);
  for (let index = 0; index < sides.length; index++) {
    const inside = footprint(sides, index, HALF);
    const common = intersection(inside, square);
    if (!common || Math.abs(common.width - square.width) > 0.01 || Math.abs(common.depth - square.depth) > 0.01) continue;
    const climb = sideClimb(duct, index);
    const axis = sides[index]!.axis;
    const [a, b] = axis === 'x' ? [square.x, square.x + square.width] : [square.z, square.z + square.depth];
    if (climb && b > climb.shell[0] - EPS && a < climb.shell[1] + EPS) continue;
    return { index, level: levelAlong(duct, index, (a + b) / 2) };
  }
  return undefined;
}

export function ductFootprint(duct: Pick<PlanDuct, 'points'>): Rect[] {
  const { OUTER } = ductSpan(duct);
  const sides = ductSides(duct);
  return sides.map((_, index) => footprint(sides, index, OUTER));
}

/**
 * The light of ducts (PL-25b, greg's request of 2026-12-10, 0 h 44): a closed duct is black
 * inside, whatever the room it runs through (only R-01's own lights reach in); where it opens on a
 * room (a mouth, a way out through the floor), the light of that room spills in a little way, like
 * at a door between a lit room and a dark one (GR-5c). Pure data, for the renderer.
 */
export interface DuctDarkBox {
  /** The inside of one side, on the ground (centre, half sizes), and its height. */
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly bottom: number;
  readonly top: number;
}

export interface DuctOpening {
  readonly duct: string;
  readonly end: 0 | 1;
  /** Middle of the opening, the way out of the duct, and the floor of its inside there. */
  readonly x: number;
  readonly z: number;
  readonly axis: 'x' | 'z';
  readonly way: 1 | -1;
  readonly bottom: number;
  /** The entity of its hatch, which shuts the light as it closes. */
  readonly hatch?: string;
}

/** The insides of a duct's sides, as boxes the room's ambience does not reach. */
export function ductDarkBoxes(duct: PlanDuct): DuctDarkBox[] {
  const { HALF } = ductSpan(duct);
  const sides = ductSides(duct);
  const levels = ductLevels(duct);
  const height = ductHeight(duct);
  return sides.map((_, index) => {
    const inside = footprint(sides, index, HALF);
    const [low, high] = [Math.min(levels[index]!, levels[index + 1]!), Math.max(levels[index]!, levels[index + 1]!)];
    return { x: round(inside.x + inside.width / 2), z: round(inside.z + inside.depth / 2), halfX: round(inside.width / 2), halfZ: round(inside.depth / 2), bottom: low, top: round(high + height) };
  });
}

/** Where a duct opens on a room: its mouths and ways out through a floor (not its dead ends or branches). */
export function ductOpenings(duct: PlanDuct, raiseAt: (x: number, z: number, y?: number) => number = () => 0, ducts: readonly PlanDuct[] = []): DuctOpening[] {
  const levels = ductLevels(duct);
  return ductEnds(duct, raiseAt, ducts).flatMap(end => {
    if (end.kind !== 'mouth' && end.kind !== 'floor') return [];
    const centre = end.exit ? [end.exit.open.x + end.exit.open.width / 2, end.exit.open.z + end.exit.open.depth / 2] : end.point;
    return [{
      duct: duct.id, end: end.end, x: round(centre[0]!), z: round(centre[1]!), axis: end.axis, way: end.way, bottom: end.end ? levels.at(-1)! : levels[0]!,
      ...(duct.hatch?.[end.end] ? { hatch: `plan-duct-${duct.id}-hatch-${end.end + 1}` } : {}),
    }];
  });
}

/** The way up to a mouth of a raised duct (PL-10b-2): its ground, the way it rises, ramp or stairs. */
export interface DuctRamp {
  readonly rect: Rect;
  readonly slope: '+x' | '-x' | '+z' | '-z';
  readonly stairs: boolean;
  readonly end: 0 | 1;
  /** Floor it starts from. */
  readonly bottom: number;
}

/**
 * The ramps (or stairs) of a raised duct: one at each mouth, as wide as the duct with its walls,
 * running out from the mouth into the room and rising towards it. None for a duct on the floor.
 */
export function ductRamps(duct: Pick<PlanDuct, 'points' | 'elevation' | 'height' | 'levels' | 'capped'> & { readonly id?: string; readonly rampless?: readonly [boolean, boolean] | undefined }, raiseAt: (x: number, z: number, y?: number) => number = () => 0, ducts: readonly PlanDuct[] = []): DuctRamp[] {
  const { OUTER } = ductSpan(duct);
  const levels = ductLevels(duct);
  return ductEnds(duct, raiseAt, ducts).flatMap(({ end, point, axis, way, floor, kind }) => {
    const rise = (end ? levels.at(-1)! : levels[0]!) - floor;
    if (kind !== 'mouth' || rise <= EPS || duct.rampless?.[end]) return [];
    const stairs = rise > DUCT_CLIMB.ramp + EPS;
    const run = Math.ceil(rise / (stairs ? DUCT_CLIMB.stairsSlope : DUCT_CLIMB.rampSlope) / 0.05 - EPS) * 0.05;
    // Out of the duct, into the room.
    const [a, b] = axis === 'x' ? [point[0], point[0] + way * run] : [point[1], point[1] + way * run];
    const [low, high] = [round(Math.min(a, b)), round(Math.max(a, b))];
    const across = axis === 'x' ? point[1] : point[0];
    const rect = axis === 'x'
      ? { x: low, z: round(across - OUTER), width: round(high - low), depth: round(OUTER * 2) }
      : { x: round(across - OUTER), z: low, width: round(OUTER * 2), depth: round(high - low) };
    const slope = `${way > 0 ? '-' : '+'}${axis}` as DuctRamp['slope'];
    return [{ rect, slope, stairs, end, bottom: floor }];
  });
}

/**
 * The two walls along a side, cut where the inside of a neighbouring side passes. At a corner the
 * side along X covers the corner square (its walls run to the outer edge); the side along Z runs
 * its walls through the square as well, so that the outer edge of the bend is closed, less what
 * the walls along X already hold (no two pieces overlap).
 */
function sideWalls(sides: readonly Side[], index: number, HALF: number, OUTER: number, clear: (other: number) => boolean = () => false): Rect[] {
  const strips = (at: number) => {
    const side = sides[at]!;
    const box = footprint(sides, at, OUTER);
    // A side along Z reaches through the corner squares at its bends, like a side along X.
    const [lowBend, highBend] = direction(side) > 0 ? [bendBefore(sides, at), bendAfter(sides, at)] : [bendAfter(sides, at), bendBefore(sides, at)];
    const [from, to] = [round(box.z - (lowBend ? OUTER * 2 : 0)), round(box.z + box.depth + (highBend ? OUTER * 2 : 0))];
    return side.axis === 'x'
      ? [{ x: box.x, z: box.z, width: box.width, depth: DUCT.shell }, { x: box.x, z: round(box.z + box.depth - DUCT.shell), width: box.width, depth: DUCT.shell }]
      : [{ x: box.x, z: from, width: DUCT.shell, depth: round(to - from) }, { x: round(box.x + box.width - DUCT.shell), z: from, width: DUCT.shell, depth: round(to - from) }];
  };
  const inside = sides.flatMap((_, other) => (clear(other) ? [] : [footprint(sides, other, HALF)]));
  const own = subtractAll(strips(index), inside);
  if (sides[index]!.axis === 'x') return own;
  const alongX = sides.flatMap((side, other) => side.axis === 'x' && !clear(other) ? subtractAll(strips(other), inside) : []);
  return subtractAll(own, alongX);
}

/**
 * The entities of a duct: its walls and roof (structure, solid, cut where the walls of the plan
 * already stand), a hatch at each end that has one (a leaf that rises on a signal), and its volume
 * (a zone with `duct`, from mouth to mouth).
 */
export function ductEntities(duct: PlanDuct, around: DuctSurroundings): Entity[] {
  const { HALF, OUTER, WIDTH } = ductSpan(duct);
  const sides = ductSides(duct);
  // The walls each side meets at its height (lot CONDUITS-15), and among them the low passages.
  const met = sides.map((_, index) => wallsMet(duct, sides, index, around));
  const slabsOf = met.map(walls => wallSlabs({ ...around, walls }));
  const lowSlabsOf = met.map(walls => wallSlabs({ ...around, walls: walls.filter(wall => wall.crawl) }));
  const ground = ductFootprint(duct);
  const clearOf = (index: number) => (other: number) => passesClear(duct, ground, index, other);
  const height = ductHeight(duct);
  const entities: Entity[] = [];
  const look = DUCT_LOOKS[ductLook(duct)];
  // The finish of the walls (question 400, greg 2026-12-12): no roughness of its own, so a duct shares
  // the walls' materials (three fewer in a room crossed by ducts); dull, it stays lit inside. The
  // underside of the roof is pale: only the ground's share of the ambience reaches it (its lights,
  // « Lumière », on by default for a new duct, light it from inside).
  const finish = (face: DuctFinish) => ({ material: face.material, tint: face.tint, ...(face.scale ? { scale: face.scale } : {}) });
  let count = 0;
  // The shell of the whole duct (PL-18, PL-29): its walls and roof gathered into entities of up to
  // 12 boxes, its plates and slabs likewise; a duct of 3 bends counts 2 or 3 entities, not 8.
  let shell: { rect: Rect; y: number; height: number; group?: number }[] | undefined;
  /** Which wall of the duct a shell box belongs to (CONDUITS-13c): the editor cuts one wall away, not both. */
  let group = 0;
  let deck: { rect: Rect; y: number; height: number }[] | undefined;
  let roof: { rect: Rect; y: number; height: number }[] | undefined;
  const box = (rect: Rect, y: number, height: number, label: string, structure: 'wall' | 'floor' = 'wall') => {
    if (roof && label === 'Toit') {
      roof.push({ rect, y, height });
      return;
    }
    if (shell && structure === 'wall') {
      shell.push({ rect, y, height, group });
      return;
    }
    if (deck && structure === 'floor') {
      deck.push({ rect, y, height });
      return;
    }
    const face = label === 'Toit' ? look.roof : structure === 'floor' ? look.floor : look.wall;
    entities.push({
      id: `plan-duct-${duct.id}-${++count}`, label: `${label} · conduit ${ductName(duct.id)}`, structure, solid: true, color: face.tint,
      surface: label === 'Toit' ? { ...finish(look.wall), faces: { bottom: finish(look.roof) } } : structure === 'floor' ? { ...finish(look.wall), faces: { top: finish(look.floor) } } : finish(look.wall),
      position: [rect.x + rect.width / 2, y + height / 2, rect.z + rect.depth / 2], size: [rect.width, height, rect.depth],
    } as Entity);
  };
  // One entity per run of up to 12 boxes: their bounding box, each box a collider painted alone.
  // The roof apart from the walls (CONDUITS-13c): « Masquer les plafonds » hides it with the rooms' ceilings.
  const shellEntities = (boxes: readonly { rect: Rect; y: number; height: number }[], structure: 'wall' | 'floor' = 'wall', top = false) => {
    for (let start = 0; start < boxes.length; start += 12) {
      const chunk = boxes.slice(start, start + 12);
      const low = [Math.min(...chunk.map(item => item.rect.x)), Math.min(...chunk.map(item => item.y)), Math.min(...chunk.map(item => item.rect.z))] as const;
      const high = [Math.max(...chunk.map(item => item.rect.x + item.rect.width)), Math.max(...chunk.map(item => item.y + item.height)), Math.max(...chunk.map(item => item.rect.z + item.rect.depth))] as const;
      const size = [0, 1, 2].map(axis => round(high[axis]! - low[axis]!)) as [number, number, number];
      const fraction = (value: number, axis: number) => Math.min(1, Math.max(0, (value - low[axis]!) / size[axis]!));
      entities.push({
        id: top ? ductRoofId(duct.id, ++count) : `plan-duct-${duct.id}-${++count}`, label: `${top ? 'Toit' : structure === 'wall' ? 'Coque' : chunk.some(item => item.y + item.height > PLATE + EPS) ? 'Socle' : 'Fond'} · conduit ${ductName(duct.id)}`, structure, solid: true, color: structure === 'wall' ? look.wall.tint : look.floor.tint,
        surface: top ? { ...finish(look.wall), faces: { bottom: finish(look.roof) } } : structure === 'wall' ? finish(look.wall) : { ...finish(look.wall), faces: { top: finish(look.floor) } },
        position: [0, 1, 2].map(axis => round((low[axis]! + high[axis]!) / 2)), size,
        ...(chunk.length > 1 || size.some((value, axis) => Math.abs(value - [chunk[0]!.rect.width, chunk[0]!.height, chunk[0]!.rect.depth][axis]!) > EPS) ? {
          colliders: chunk.map(item => ({
            min: [fraction(item.rect.x, 0), fraction(item.y, 1), fraction(item.rect.z, 2)],
            max: [fraction(item.rect.x + item.rect.width, 0), fraction(item.y + item.height, 1), fraction(item.rect.z + item.rect.depth, 2)],
          })),
        } : {}),
      } as Entity);
    }
  };
  const levels = ductLevels(duct);
  const raiseAt = around.raiseAt ?? (() => 0);
  const ducts = around.ducts ?? [];
  const ends = ductEnds(duct, raiseAt, ducts);
  // Branches (PL-14c): where this duct joins another, that one's shell stands (its walls, roof and
  // floor are cut away); where another joins this one, its inside opens this one's wall.
  const joined = ends.flatMap(end => (end.parent ? [end.parent] : []));
  // Its sides before and after the one joined too (lot CONDUITS-17): a branch may leave a corner.
  const parentSides = (reach: (parent: PlanDuct) => number) => joined.flatMap(({ duct: parent, side }) => {
    const theirs = ductSides(parent);
    return [side - 1, side, side + 1].filter(at => theirs[at]).map(at => footprint(theirs, at, reach(parent)));
  });
  const parentOuter = parentSides(parent => ductSpan(parent).OUTER);
  const parentInside = parentSides(parent => ductSpan(parent).HALF);
  const branchInside = ducts.flatMap(other => ([0, 1] as const).flatMap(end => {
    if (other === duct || junctionAt(other, end, ducts)?.duct !== duct) return [];
    const theirs = ductSides(other);
    return [footprint(theirs, end ? theirs.length - 1 : 0, HALF)];
  }));
  // A way out through a raised floor (PL-10b-3b): no roof over its stairs, its walls up to the floor
  // (only in a duct at one height: a climbing duct may not leave through a floor).
  const exits = ends.flatMap(end => (end.exit ? [{ ...end.exit, floor: end.floor }] : []));
  // Wall mouths (PL-25): the shell stops at the wall's far face (the wall's own hole is the inside).
  const mouths = wallMouths(duct, around.walls, around.thickness);
  const mouthSlabs = mouths.map(mouth => {
    const [low, high] = [round(mouth.line - around.thickness / 2), round(mouth.line + around.thickness / 2)];
    const side = round(OUTER + 0.01);
    return mouth.axis === 'x'
      ? { x: low, z: round(mouth.across - side), width: round(high - low), depth: round(side * 2) }
      : { x: round(mouth.across - side), z: low, width: round(side * 2), depth: round(high - low) };
  });
  const rise = levels[0]!;
  // Openings of its roof and floor (PL-21): a hole in the roof (a grate may close it); in the floor,
  // the slab under it cut through (into the room) or a hole into the dark (its plate opened).
  const places = openingPlaces(duct);
  const reach = shaftReach(around);
  const shafts = ductShafts(duct, reach);
  const pierced = shaftHoles(duct, reach);
  const topHoles = [...places.filter(place => place.opening.face === 'top').map(place => place.inside), ...pierced.roof];
  const bottoms = places.filter(place => place.opening.face === 'bottom').map(place => ({ place, fall: openingFall(place, around) }));
  const roomFalls = bottoms.filter(item => item.fall === 'room').map(item => item.place.outer).concat(pierced.floor);
  const floorHoles = [...bottoms.filter(item => item.fall !== 'room' || item.place.opening.shaft !== undefined).map(item => item.place.inside), ...pierced.floor];
  /** Where a slope's floor is as high as its slab is thick: under it, its walls stand on the ground. */
  const leaves = (climb: SideClimb) => {
    if (climb.low > DUCT_SLAB - EPS) return [];
    const run = (DUCT_SLAB - climb.low) / climbGrade(climb);
    return [round(climb.up > 0 ? climb.start + run : climb.end - run)];
  };
  /** Whether a piece of the duct is laid on the floor of a room upstairs (lot CONDUITS-15). */
  const onUpperFloor = (rect: Rect, floor: number) => {
    const upstairs = around.upperFloor?.(rect.x + rect.width / 2, rect.z + rect.depth / 2, floor);
    return upstairs !== undefined && Math.abs(upstairs - floor) < 0.005;
  };
  /**
   * The underside of its walls (lot CONDUITS-28, greg 2027-01-01 « trop découpé, sol, mur, plafond ») : a raised
   * duct's go down over the edge of its slab, which lies between them like its roof; one line along
   * its bottom, none between its sides and its floor.
   */
  const wallFoot = (floor: number) => round(Math.max(0, floor - DUCT_SLAB));
  /**
   * A piece of a side cut where it climbs (PL-14a): out of the climb, at the height of its end of
   * the side; over the climb, from the lower floor to under the higher roof.
   */
  const parts = (index: number, rect: Rect): { rect: Rect; floor: number; top: number; climb: boolean; lean?: Lean; loose?: boolean }[] => {
    const climb = sideClimb(duct, index);
    if (!climb) return [{ rect, floor: levels[index]!, top: round(levels[index]! + height), climb: false }];
    // A continuous slope (lot CONDUITS-5): over it, its floor at the near end of the piece and its
    // rise to the far end; walls and roof slant with it.
    if (climb.incline) {
      const axis = sides[index]!.axis;
      const [low, high] = axis === 'x' ? [rect.x, rect.x + rect.width] : [rect.z, rect.z + rect.depth];
      const roof = roofLine(duct, index, height);
      const cuts = [low, ...[climb.start, climb.end, ...roof.bends.map(bend => bend[0]), ...roof.leads.flat(), ...leaves(climb)].filter(cut => cut > low + EPS && cut < high - EPS).sort((a, b) => a - b).filter((cut, i, all) => !i || cut > all[i - 1]! + 1e-3), high];
      return cuts.slice(1).map((to, i) => {
        const from = cuts[i]!;
        const piece = axis === 'x' ? { ...rect, x: round(from), width: round(to - from) } : { ...rect, z: round(from), depth: round(to - from) };
        const middle = (from + to) / 2;
        const onSlope = middle > climb.start - EPS && middle < climb.end + EPS;
        const floor: [number, number] = onSlope ? [levelAlong(duct, index, from), levelAlong(duct, index, to)] : [levelAlong(duct, index, middle), levelAlong(duct, index, middle)];
        const top: [number, number] = [roof.at(from), roof.at(to)];
        const slants = onSlope || Math.abs(top[1] - top[0]) > EPS;
        const loose = roof.leads.some(lead => middle > lead[0] && middle < lead[1]);
        return { rect: piece, floor: Math.min(...floor), top: Math.max(...top), climb: onSlope, ...(slants ? { lean: { floor, roof: top } } : {}), ...(loose ? { loose } : {}) };
      });
    }
    const axis = sides[index]!.axis;
    const [low, high] = axis === 'x' ? [rect.x, rect.x + rect.width] : [rect.z, rect.z + rect.depth];
    const cuts = [low, ...[climb.shell[0], climb.start, climb.end, climb.shell[1]].filter(cut => cut > low + EPS && cut < high - EPS), high];
    return cuts.slice(1).map((to, i) => {
      const from = cuts[i]!;
      const piece = axis === 'x' ? { ...rect, x: round(from), width: round(to - from) } : { ...rect, z: round(from), depth: round(to - from) };
      const middle = (from + to) / 2;
      if (middle > climb.start - EPS && middle < climb.end + EPS) return { rect: piece, floor: climb.low, top: round(climb.high + height), climb: true };
      const level = levelAlong(duct, index, middle);
      const under = middle > climb.shell[0] - EPS && middle < climb.shell[1] + EPS;
      return { rect: piece, floor: level, top: round((under ? climb.high : level) + height), climb: false };
    });
  };
  // A slanted piece of a sloping side (lot CONDUITS-5): an entity of its own, sheared; its roof is
  // not solid (the slope's ramp carries R-01, the duct's volume keeps it folded) but casts its
  // shadow like the rest of the shell: drawn in the same merged batch, no object more to draw.
  // `bottom` and `top`: its heights from end to end, bends included (CONDUITS-20): from the flat
  // floor before a slope to the flat roof after it, a wall is one piece, with no seam.
  const slanted = (rect: Rect, axis: 'x' | 'z', bottom: Profile, top: Profile, label: 'Paroi' | 'Toit' | 'Socle') => {
    const heights = [...bottom, ...top].map(knot => knot[1]);
    const [base, high] = [round(Math.min(...heights)), round(Math.max(...heights))];
    const rises = [bottom, top].map(line => round(line.at(-1)![1] - line[0]![1])) as [number, number];
    const [from, length] = axis === 'x' ? [rect.x, rect.width] : [rect.z, rect.depth];
    const share = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1e5) / 1e5));
    const [low, over] = [bottom, top].map((line, at) => (rises[at] ? line.slice(1, -1).flatMap((knot, k): [number, number][] => {
      // Only where it does bend.
      const [a, b] = [line[k]!, line[k + 2]!];
      return Math.abs(a[1] + (b[1] - a[1]) * (knot[0] - a[0]) / (b[0] - a[0]) - knot[1]) < 2e-3 ? [] : [[share((knot[0] - from) / length), share((knot[1] - line[0]![1]) / rises[at]!)]];
    }) : []));
    // The slab under a slope (CONDUITS-13): the hull stays closed below, as under its flat floor.
    const slab = label === 'Socle';
    entities.push({
      id: label === 'Toit' ? ductRoofId(duct.id, ++count) : `plan-duct-${duct.id}-${++count}`, label: `${label} en pente · conduit ${ductName(duct.id)}`, structure: slab ? 'floor' : 'wall', solid: label === 'Paroi', ...(label === 'Toit' ? { castShadow: true } : {}), color: look.wall.tint,
      surface: { ...finish(look.wall), ...(label === 'Paroi' ? {} : { faces: slab ? { top: finish(look.floor), bottom: finish(look.wall) } : { bottom: finish(look.roof) } }) },
      position: [round(rect.x + rect.width / 2), round((base + high) / 2), round(rect.z + rect.depth / 2)], size: [rect.width, round(high - base), rect.depth],
      shear: {
        axis, rise: rises[0], ...(Math.abs(rises[1] - rises[0]) > EPS ? { top: rises[1] } : {}),
        ...(low!.length || over!.length ? { bends: { ...(low!.length ? { bottom: low } : {}), ...(over!.length ? { top: over } : {}) } } : {}),
      },
    } as Entity);
  };
  /** The parts of a side that slant, end to end, as one piece as long as they climb the same way; the others go to `flat`. */
  const slant = (index: number, all: ReturnType<typeof parts>, slants: (part: ReturnType<typeof parts>[number]) => boolean, line: (lean: Lean, end: 0 | 1) => [number, number], label: 'Paroi' | 'Toit' | 'Socle', flat: (part: ReturnType<typeof parts>[number]) => void) => {
    const axis = sides[index]!.axis;
    const span = (rect: Rect) => (axis === 'x' ? [rect.x, round(rect.x + rect.width)] : [rect.z, round(rect.z + rect.depth)]) as [number, number];
    let run: { rect: Rect; bottom: [number, number][]; top: [number, number][] } | undefined;
    const flush = () => {
      if (run) slanted(run.rect, axis, run.bottom, run.top, label);
      run = undefined;
    };
    for (const part of all) {
      if (!slants(part)) {
        flush();
        flat(part);
        continue;
      }
      const lean = part.lean ?? { floor: [part.floor, part.floor], roof: [part.top, part.top] };
      const [from, to] = span(part.rect);
      const [near, far] = [line(lean, 0), line(lean, 1)];
      const turns = (knots: [number, number][], next: number) => (knots.at(-1)![1] - knots[0]![1]) * (next - knots.at(-1)![1]) < -EPS;
      if (run && (turns(run.bottom, far[0]) || turns(run.top, far[1]))) flush();
      if (!run) run = { rect: part.rect, bottom: [[from, near[0]]], top: [[from, near[1]]] };
      else run.rect = axis === 'x' ? { ...run.rect, width: round(to - run.rect.x) } : { ...run.rect, depth: round(to - run.rect.z) };
      run.bottom.push([to, far[0]]);
      run.top.push([to, far[1]]);
    }
    flush();
  };
  /**
   * What a side's roof covers: its footprint. The clear length before a slope goes a little past its
   * point in a narrow duct: the slope's own roof goes on over it, the flat side's starts after
   * (CONDUITS-25: come down a steep slope, R-01 met that flat roof's edge and stayed there).
   */
  const roofOver = (index: number): Rect => {
    const over = footprint(sides, index, OUTER);
    const { axis } = sides[index]!;
    let [low, high] = axis === 'x' ? [over.x, over.x + over.width] : [over.z, over.z + over.depth];
    const own = sideClimb(duct, index);
    for (const other of [index - 1, index + 1]) {
      if (sides[other]?.axis !== axis) continue;
      const next = sideClimb(duct, other);
      const climb = own ?? next;
      if (!climb?.incline || (own && next)) continue;
      const point = sides[Math.max(index, other)]!.from[axis === 'x' ? 0 : 1];
      if (climb.up > 0) {
        const lead = climb.start - FOLDED.reach;
        if (point <= lead + EPS || point > climb.start + EPS) continue;
        if (own) low = lead;
        else high = lead;
      } else {
        const lead = climb.end + FOLDED.reach;
        if (point >= lead - EPS || point < climb.end - EPS) continue;
        if (own) high = lead;
        else low = lead;
      }
    }
    return axis === 'x' ? { ...over, x: round(low), width: round(high - low) } : { ...over, z: round(low), depth: round(high - low) };
  };
  shell = [];
  deck = [];
  roof = [];
  const walls = sides.map((_, index) => sideWalls(sides, index, HALF, OUTER, clearOf(index)).map(strip => subtractAll([strip], [...lowSlabsOf[index]!, ...parentOuter, ...branchInside, ...mouthSlabs])));
  sides.forEach((_, index) => {
    const [slabs, lowSlabs] = [slabsOf[index]!, lowSlabsOf[index]!];
    // The shell runs on through the walls it crosses: their hole is cut around it (PL-18); a low
    // passage (crawl door) still cuts it, its lintel stays above the inside.
    // The walls rise to the top of the roof, which lies between them (CONDUITS-13c, greg: one line
    // along the top of the duct, not two).
    walls[index]!.forEach(strip => {
      for (const piece of strip) {
        // Low side or high side of its line: a bend cuts the walls in more than two strips, all kept (docs/162).
        group = sides[index]!.axis === 'x' ? Number(piece.z + piece.depth / 2 > sides[index]!.from[1]) : Number(piece.x + piece.width / 2 > sides[index]!.from[0]);
        slant(index, parts(index, piece), part => part.lean !== undefined, (lean, end) => [wallFoot(lean.floor[end]), round(lean.roof[end] + DUCT.shell)], 'Paroi', part => {
          const foot = onUpperFloor(part.rect, part.floor) ? part.floor : wallFoot(part.floor);
          box(part.rect, foot, round(part.top + DUCT.shell - foot), 'Paroi');
        });
      }
      group = 0;
    });
    for (const piece of normalize(subtractAll([roofOver(index)], [...lowSlabs, ...parentOuter, ...exits.map(exit => exit.outer), ...mouthSlabs, ...(around.roofHoles?.[duct.id] ?? []), ...topHoles, ...walls.filter((_, other) => !clearOf(index)(other)).flat(2)]))) {
      // Flat where R-01's back still stands before a slope, then along it: one piece, nothing solid.
      slant(index, parts(index, piece), part => part.loose === true || Math.abs((part.lean?.roof[1] ?? 0) - (part.lean?.roof[0] ?? 0)) > EPS, (lean, end) => [lean.roof[end], round(lean.roof[end] + DUCT.shell)], 'Toit',
        part => box(part.rect, part.top, DUCT.shell, 'Toit'));
    }
    for (const exit of exits) {
      const top = exit.floor - DUCT_DECK - rise - height;
      if (top <= EPS) continue;
      for (const piece of subtractAll(sideWalls(sides, index, HALF, OUTER), slabs)) {
        const part = intersection(piece, exit.outer);
        if (part) box(part, rise + height, round(top), 'Paroi');
      }
    }
    // A raised duct hangs in the air (greg 2026-12-20 « il ne faut pas créer de support dessous »):
    // its floor is a thin slab, which runs on through the walls it crosses like its roof (greg
    // 2026-12-28 « des manques au niveau du sol entre les pièces »: the wall showed there), and
    // through the hole of its mouth; under a climb, the slab of its lower
    // floor carries the ramp or stairs. On the ground, a metal plate of its look (PL-10c): inside,
    // nothing of the room shows but past its mouths.
    const sills = mouths.flatMap((mouth, at) => {
      const slab = mouthSlabs[at]!;
      if ((mouth.end ? sides.length - 1 : 0) !== index) return [];
      return [mouth.axis === 'x' ? { ...slab, z: round(mouth.across - HALF), depth: round(HALF * 2) } : { ...slab, x: round(mouth.across - HALF), width: round(HALF * 2) }];
    });
    for (const piece of [...normalize(subtractAll([footprint(sides, index, OUTER)], [...lowSlabs, ...parentOuter, ...roomFalls, ...mouthSlabs, ...walls.filter((_, other) => !clearOf(index)(other)).flat(2)])), ...subtractAll(sills, [...lowSlabs, ...parentOuter, ...roomFalls])]) {
      // Under a slope, its slab slants too, just under the plate that carries R-01.
      slant(index, parts(index, piece), part => part.climb && part.lean !== undefined, (lean, end) => [round(lean.floor[end] - DUCT_SLAB), round(lean.floor[end] - 0.003)], 'Socle', part => {
        if (part.floor <= EPS) return;
        // On the floor of a room upstairs (lot CONDUITS-15), a plate over it, as on the ground.
        const plate = onUpperFloor(part.rect, part.floor) ? PLATE : 0;
        box(part.rect, round(Math.max(0, part.floor - DUCT_SLAB)), round(Math.min(part.floor, DUCT_SLAB) + plate), 'Socle', 'floor');
      });
    }
    // The plate runs on through the walls it crosses (PL-10d, PL-16: the hole of the wall is its own).
    for (const piece of normalize(subtractAll([footprint(sides, index, HALF)], [...parentInside, ...floorHoles]))) {
      // Not under a slope (CONDUITS-13b): seen under its rising side, it looked like a second duct.
      for (const part of parts(index, piece)) if (part.floor <= EPS && !(part.climb && part.lean)) box(part.rect, 0, PLATE, 'Fond', 'floor');
    }
  });
  // Its shafts (lot CONDUITS-18): four walls round the opening, up from the roof or down from the floor.
  shafts.forEach(({ place, low, high }) => {
    for (const piece of subtractAll([shaftOuter(place)], [place.inside])) box(piece, low, round(high - low), 'Gaine');
  });
  // Each wall of the duct apart (all their pieces on the low side, then on the high side).
  for (const side of [0, 1]) shellEntities(shell.filter(item => (item.group ?? 0) === side));
  shellEntities(deck, 'floor');
  shellEntities(roof, 'wall', true);
  shell = undefined;
  roof = undefined;
  deck = undefined;
  // In each low passage it crosses, a raised duct fills the opening under it (a sill).
  const seen = new Set<string>();
  for (const [index, side] of sides.entries()) {
    const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
    const across = side.axis === 'x' ? side.from[1] : side.from[0];
    for (const wall of met[index]!) {
      if (!wall.crawl || wall.axis === side.axis || wall.line <= Math.min(a, b) + EPS || wall.line >= Math.max(a, b) - EPS) continue;
      if (across < wall.from - EPS || across > wall.to + EPS) continue;
      const level = levelAlong(duct, index, wall.line);
      const key = `${wall.axis}${wall.line}:${wall.from}`;
      if (level <= Math.max(0, wall.bottom ?? 0) + EPS || seen.has(key)) continue;
      seen.add(key);
      box(wall.axis === 'x'
        ? { x: wall.from, z: round(wall.line - around.thickness / 2), width: round(wall.to - wall.from), depth: around.thickness }
        : { x: round(wall.line - around.thickness / 2), z: wall.from, width: around.thickness, depth: round(wall.to - wall.from) }, Math.max(0, wall.bottom ?? 0), round(level - Math.max(0, wall.bottom ?? 0)), 'Seuil', 'floor');
    }
  }
  // Its climbs (PL-14a): a ramp or stairs inside, as wide as the inside, rising to the higher end.
  sides.forEach((_, index) => {
    const climb = sideClimb(duct, index);
    if (!climb) return;
    const axis = sides[index]!.axis;
    // Too steep to climb (lot CONDUITS-17): slippery by itself, and no belt that would carry R-01 up it.
    const steep = climb.incline === true && downOnly(climbGrade(climb));
    const slick = !climb.stairs && (steep || (duct.slick?.includes(index) ?? false));
    const belt = duct.belt && !steep ? climbConveyor(sides, index, sideBelt(duct, index), duct.beltLook) : undefined;
    // A continuous slope without a belt (CONDUITS-13, greg 2026-12-21 « juste un conduit avec de
    // l'angle »): its plate is the duct's own floor, slanted, not the kit's striped ramp.
    const plate = climb.incline && !belt ? { surface: { ...finish(look.floor), faces: { bottom: finish(look.roof) } }, shear: { axis, rise: round(climb.up * (climb.high - climb.low)) } } : {};
    entities.push({
      id: `plan-duct-${duct.id}-climb-${index + 1}`, label: `${climb.stairs ? 'Marches' : steep ? 'Pente à descendre' : slick ? 'Pente glissante' : 'Rampe'} intérieures · conduit ${ductName(duct.id)}`,
      structure: 'floor', solid: false, shape: climb.stairs ? 'stairs' : 'ramp', slope: `${climb.up > 0 ? '+' : '-'}${axis}`, color: look.tint,
      // A belt duct (lot TAPIS-37): the belt goes up or down with it.
      ...(belt ? { mechanism: belt } : {}),
      // A slippery climb (lot CONDUITS-10): oily metal, the tracks slip, R-01 slides back down.
      ...(slick ? { physics: { material: 'oily' } } : {}),
      // A continuous slope: a sloped plate, nothing under it (greg 2026-12-20).
      ...(climb.incline ? { open: true } : {}),
      ...plate,
      position: [round(climb.rect.x + climb.rect.width / 2), round((climb.low + climb.high) / 2), round(climb.rect.z + climb.rect.depth / 2)],
      size: [climb.rect.width, round(climb.high - climb.low), climb.rect.depth],
    } as Entity);
  });
  // The way up to each mouth: a walking slope (neither solid nor a mechanism).
  for (const ramp of ductRamps(duct, raiseAt, ducts)) {
    const up = round((ramp.end ? levels.at(-1)! : levels[0]!) - ramp.bottom);
    entities.push({
      id: `plan-duct-${duct.id}-ramp-${ramp.end + 1}`, label: `${ramp.stairs ? 'Marches' : 'Rampe'} ${ramp.end + 1} · conduit ${ductName(duct.id)}`,
      // The kit's ramp or stairs (a surface would draw a plain block).
      structure: 'floor', solid: false, shape: ramp.stairs ? 'stairs' : 'ramp', slope: ramp.slope, color: '#8d969c',
      position: [round(ramp.rect.x + ramp.rect.width / 2), round(ramp.bottom + up / 2), round(ramp.rect.z + ramp.rect.depth / 2)],
      size: [ramp.rect.width, up, ramp.rect.depth],
    } as Entity);
  }
  // The stairs inside the duct up to a raised floor, rising towards the end.
  for (const end of ends) {
    if (!end.exit) continue;
    const up = round(end.floor - rise);
    entities.push({
      id: `plan-duct-${duct.id}-stairs-${end.end + 1}`, label: `Marches de sortie ${end.end + 1} · conduit ${ductName(duct.id)}`,
      structure: 'floor', solid: false, shape: 'stairs', slope: `${end.way > 0 ? '+' : '-'}${end.axis}`, color: '#8d969c',
      position: [round(end.exit.rect.x + end.exit.rect.width / 2), round(rise + up / 2), round(end.exit.rect.z + end.exit.rect.depth / 2)],
      size: [end.exit.rect.width, up, end.exit.rect.depth],
    } as Entity);
  }
  // Hatches: a leaf across the mouth, as wide as the inside, rising out of the way on a signal; at
  // a way out through the floor, a floor hatch flush with it, sliding under the floor.
  // A leaf across its inside facing `-way` (lot AC-5, docs/93): a panel, a grille or a robot flap, in its colour, sliding the chosen way.
  const leaf = (style: Omit<PlanGate, 'n' | 'side' | 'at'>, axis: 'x' | 'z', way: 1 | -1, at: Point, level: number, id: string, name: string): Entity => {
    const model = style.look === 'grate' ? 'vent-cover' : style.look === 'flap' ? 'robot-flap' : undefined;
    // Seen from there (facing -way along the axis), its right is +across for way +1 on z, -across on x.
    const right = (axis === 'x' ? -way : way) as 1 | -1;
    const sideways = style.slide === 'left' ? -right : style.slide === 'right' ? right : 0;
    const across = round(WIDTH * 0.95 * sideways);
    const travel: [number, number, number] = sideways ? (axis === 'x' ? [0, 0, across] : [across, 0, 0]) : [0, round(height * 0.95 * (style.slide === 'down' ? -1 : 1)), 0];
    return {
      id, label: `${model === 'vent-cover' ? 'Grille' : model ? 'Trappe robot' : 'Trappe'} ${name} · conduit ${ductName(duct.id)}`, structure: 'door', solid: true,
      position: [at[0], round(level + height / 2), at[1]], size: axis === 'x' ? [0.03, height, WIDTH] : [WIDTH, height, 0.03],
      ...(model ? { model, ...(axis === 'x' ? { yaw: way > 0 ? 1 : 3 } : way > 0 ? {} : { yaw: 2 }) } : {}),
      color: style.tint ?? (model === 'robot-flap' ? '#d8822e' : model ? '#b9c2c7' : '#a3abb0'), mechanism: { type: 'door', travel },
    } as Entity;
  };
  ends.forEach(({ point, axis, way, exit, floor, parent }, end) => {
    if (!duct.hatch?.[end] || parent) return;
    if (exit) {
      const length = axis === 'x' ? exit.open.width : exit.open.depth;
      const slide = round(length * 0.95 * way);
      entities.push({
        id: `plan-duct-${duct.id}-hatch-${end + 1}`, label: `Trappe de sol ${end + 1} · conduit ${ductName(duct.id)}`, structure: 'door', solid: true, model: 'floor-hatch',
        position: [round(exit.open.x + exit.open.width / 2), round(floor - 0.021), round(exit.open.z + exit.open.depth / 2)], size: [exit.open.width, 0.04, exit.open.depth],
        color: '#7d8790', mechanism: { type: 'door', travel: axis === 'x' ? [slide, 0, 0] : [0, 0, slide] },
      } as Entity);
      return;
    }
    // At a wall mouth (PL-25), the leaf stands in the hole, flush with the room's face.
    const flush = mouths.some(mouth => mouth.end === end) ? -way * 0.016 : 0;
    const at: Point = axis === 'x' ? [round(point[0] + flush), point[1]] : [point[0], round(point[1] + flush)];
    entities.push(leaf(duct.hatchStyle?.[end] ?? {}, axis, way as 1 | -1, at, end ? levels.at(-1)! : levels[0]!, `plan-duct-${duct.id}-hatch-${end + 1}`, `${end + 1}`));
  });
  // Hatches inside it (lot CONDUITS-23): a leaf across, its casing outside, and the volume R-01 comes in.
  for (const { gate, axis, along, at, level, way } of gatePlaces(duct)) {
    // Its face and its sides are those seen by R-01 going toward the arrival.
    const door = leaf(gate, axis, -way as 1 | -1, at, level, gateId(duct.id, gate.n), `intérieure ${gate.n}`);
    entities.push(door);
    if (gate.opens) entities.push({
      id: gateId(duct.id, gate.n, 'gatezone'), label: `Approche · trappe intérieure ${gate.n} · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
      position: door.position, size: axis === 'x' ? [HATCH_APPROACH * 2, height, WIDTH] : [WIDTH, height, HATCH_APPROACH * 2], color: '#4cd9ff', mechanism: { type: 'zone' },
    } as Entity);
    // The casing: a collar round the shell, and the case its leaf slides into (none under the floor).
    const travel = door.mechanism!.type === 'door' ? door.mechanism!.travel : [0, 0, 0];
    const slid = axis === 'x' ? travel[2]! : travel[0]!;
    const rim = 0.03;
    const [bottom, top] = [round(Math.max(level - DUCT_SLAB, 0)), round(level + height + DUCT.shell)];
    const middle = axis === 'x' ? at[1] : at[0];
    // [across from, across to, low, high] of each box.
    const boxes: [number, number, number, number][] = [
      [middle - OUTER - rim, middle - OUTER, bottom, top + rim], [middle + OUTER, middle + OUTER + rim, bottom, top + rim], [middle - OUTER, middle + OUTER, top, top + rim],
      ...(travel[1]! > 0 ? [[middle - HALF - rim, middle + HALF + rim, top + rim, round(level + height + travel[1]! + rim)] as [number, number, number, number]] : []),
      ...(slid ? [[slid > 0 ? middle + OUTER + rim : middle - HALF + slid - rim, slid > 0 ? middle + HALF + slid + rim : middle - OUTER - rim, Math.max(bottom, level - rim), top] as [number, number, number, number]] : []),
    ];
    const [a0, a1] = [Math.min(...boxes.map(item => item[0])), Math.max(...boxes.map(item => item[1]))];
    const [y0, y1] = [bottom, Math.max(...boxes.map(item => item[3]))];
    const unit = (value: number, from: number, to: number) => Math.round((value - from) / (to - from) * 1e5) / 1e5;
    entities.push({
      id: gateId(duct.id, gate.n, 'gatebox'), label: `Encadrement · trappe intérieure ${gate.n} · conduit ${ductName(duct.id)}`, structure: 'lintel', solid: true, color: look.wall.tint,
      surface: { material: look.wall.material, tint: look.wall.tint, ...(look.wall.scale ? { scale: look.wall.scale } : {}) },
      position: axis === 'x' ? [along, round((y0 + y1) / 2), round((a0 + a1) / 2)] : [round((a0 + a1) / 2), round((y0 + y1) / 2), along],
      size: axis === 'x' ? [GATE_HALF * 2, round(y1 - y0), round(a1 - a0)] : [round(a1 - a0), round(y1 - y0), GATE_HALF * 2],
      colliders: boxes.map(([from, to, low, high]) => {
        const [u0, u1, v0, v1] = [unit(from, a0, a1), unit(to, a0, a1), unit(low, y0, y1), unit(high, y0, y1)];
        return axis === 'x' ? { min: [0, v0, u0], max: [1, v1, u1] } : { min: [u0, v0, 0], max: [u1, v1, 1] };
      }),
    } as Entity);
  }
  // Self-opening hatches (lot CD-3): a volume round each, a metre on every side, drives its leaf.
  for (const end of [0, 1] as const) {
    if (!duct.hatch?.[end] || !duct.hatchAuto?.[end] || duct.hatchKey?.[end]) continue;
    const leaf = entities.find(item => item.id === `plan-duct-${duct.id}-hatch-${end + 1}`);
    if (!leaf) continue;
    entities.push({
      id: `plan-duct-${duct.id}-approach-${end + 1}`, label: `Approche · trappe ${end + 1} · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
      position: leaf.position, size: [Math.max(leaf.size[0], HATCH_APPROACH * 2), Math.max(leaf.size[1], 0.8), Math.max(leaf.size[2], HATCH_APPROACH * 2)],
      color: '#4cd9ff', mechanism: { type: 'zone' },
    } as Entity);
  }
  // Hatches opened by an object (lot CD-4): a reader beside the leaf, on the room side, at R-01's
  // arm height; the key or floppy put in it opens the hatch.
  ends.forEach(({ axis, way, parent }, end) => {
    const item = duct.hatchKey?.[end];
    const leaf = entities.find(entry => entry.id === `plan-duct-${duct.id}-hatch-${end + 1}`);
    if (!item || !duct.hatch?.[end] || parent || !leaf) return;
    const floorHatch = leaf.model === 'floor-hatch';
    const aside = (axis === 'x' ? leaf.size[2] : leaf.size[0]) / 2 + 0.22;
    const out = floorHatch ? 0 : way * 0.1;
    const base = floorHatch ? leaf.position[1] : leaf.position[1] - leaf.size[1] / 2;
    entities.push({
      id: `plan-duct-${duct.id}-reader-${end + 1}`, label: `Lecteur · trappe ${end + 1} · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
      position: axis === 'x' ? [round(leaf.position[0] + out), round(base + 0.42), round(leaf.position[2] + aside)] : [round(leaf.position[0] + aside), round(base + 0.42), round(leaf.position[2] + out)],
      size: axis === 'x' ? [0.08, 0.26, 0.2] : [0.2, 0.26, 0.08],
      color: '#f2c230', mechanism: { type: 'socket', item },
    } as Entity);
  });
  // The frame of each wall mouth (PL-25): a metal casing round the hole, on both faces of the wall.
  for (const mouth of mouths) {
    entities.push({
      ...frameFor({ id: `${duct.id}-${mouth.end + 1}`, axis: mouth.axis === 'x' ? 'z' : 'x', line: mouth.line, from: round(mouth.across - HALF - MOUTH_EDGE), to: round(mouth.across + HALF + MOUTH_EDGE), base: mouth.bottom, height, wall: around.thickness }, { style: 'metal', size: 'crawl' }),
      id: `plan-duct-${duct.id}-frame-${mouth.end + 1}`, label: `Encadrement ${mouth.end + 1} · conduit ${ductName(duct.id)}`, structure: 'lintel',
    } as Entity);
  }
  // Dead ends (PL-14d): a wall of the duct's shell across the end.
  for (const end of ends) {
    if (end.kind !== 'cap') continue;
    const level = end.end ? levels.at(-1)! : levels[0]!;
    const along = (end.axis === 'x' ? end.point[0] : end.point[1]) - end.way * DUCT.shell;
    const [a, b] = [round(Math.min(along, along + end.way * DUCT.shell)), round(Math.max(along, along + end.way * DUCT.shell))];
    const across = end.axis === 'x' ? end.point[1] : end.point[0];
    const rect = end.axis === 'x' ? { x: a, z: round(across - OUTER), width: round(b - a), depth: round(OUTER * 2) } : { x: round(across - OUTER), z: a, width: round(OUTER * 2), depth: round(b - a) };
    for (const piece of subtractAll([rect], slabsOf[end.end ? sides.length - 1 : 0]!)) box(piece, level, height, 'Fond de l’impasse');
  }
  // Fans (PL-14b): a fan across the inside in the middle of its side, hinged on a side wall; a
  // signal stops it and swings it flat against that wall (a door leaf that swings, ADR 0141).
  for (const index of duct.fans ?? []) {
    const side = sides[index];
    if (!side) continue;
    const level = levels[index]!;
    const sign = direction(side);
    const along = side.axis === 'x' ? [round((side.from[0] + side.to[0]) / 2), side.from[1]] : [side.from[0], round((side.from[1] + side.to[1]) / 2)];
    const thick = 0.05;
    entities.push({
      id: `plan-duct-${duct.id}-fan-${index + 1}`, label: `Ventilateur ${index + 1} · conduit ${ductName(duct.id)}`, structure: 'door', solid: true, model: 'fan',
      position: [along[0]!, round(level + height / 2), along[1]!],
      size: side.axis === 'x' ? [thick, round(height - 0.01), round(WIDTH - 0.02)] : [round(WIDTH - 0.02), round(height - 0.01), thick],
      color: look.tint,
      mechanism: { type: 'door', travel: [0, 0, 0], swing: side.axis === 'x' ? { hinge: '+z', toward: sign > 0 ? '+x' : '-x' } : { hinge: '+x', toward: sign > 0 ? '+z' : '-z' }, seconds: 0.6 },
    } as Entity);
  }
  // Lights (PL-10c): a strip under the roof in the middle of each side, a faint trace light.
  if (duct.light) {
    // Not across the mouth of a shaft over it (lot CONDUITS-18): in the middle of the longest part left.
    const mouths = [...places.filter(place => place.opening.face === 'top' && place.opening.shaft !== undefined).map(place => place.inside), ...pierced.roof];
    sides.forEach((side, index) => {
      const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
      // On a slope, a short strip lowered by half its rise: it stays under the sloping roof.
      const climb = sideClimb(duct, index);
      const grade = climb?.incline ? climbGrade(climb) : 0;
      const wanted = grade > EPS ? Math.min(0.3, length * 0.6) : Math.min(1.2, length * 0.6);
      const [k, start, end] = side.axis === 'x' ? [0, side.from[0], side.to[0]] as const : [1, side.from[1], side.to[1]] as const;
      const line = side.from[1 - k]!;
      const holes = mouths.map(rect => (k ? { from: rect.z, to: rect.z + rect.depth, low: rect.x, high: rect.x + rect.width } : { from: rect.x, to: rect.x + rect.width, low: rect.z, high: rect.z + rect.depth }))
        .filter(hole => line > hole.low && line < hole.high && hole.to > Math.min(start, end) && hole.from < Math.max(start, end)).sort((a, b) => a.from - b.from);
      const clash = holes.some(hole => (start + end) / 2 + wanted / 2 > hole.from && (start + end) / 2 - wanted / 2 < hole.to);
      const free = clash ? [...holes, { from: Math.max(start, end), to: Infinity }].map((hole, i) => [i ? holes[i - 1]!.to : Math.min(start, end), hole.from] as const).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]! : [start, end] as const;
      const middle = (free[0] + free[1]) / 2;
      const strip = round(clash ? Math.min(wanted, (free[1] - free[0]) * 0.6) : wanted);
      if (strip < 0.1) return;
      // On a slope (greg 2026-12-29 « ça doit suivre l'angle »), along its roof, clear of its two bends.
      const lean = climb?.incline && !clash ? climb.up * Math.atan(grade) : 0;
      const run = lean ? climb!.end - climb!.start : 0;
      const leaning = run > 0.45;
      const centre = leaning ? (climb!.start + climb!.end) / 2 : middle;
      const long = leaning ? round(Math.min(1.2, (run - 0.3) * 0.8 * Math.hypot(1, grade))) : strip;
      entities.push({
        id: `plan-duct-${duct.id}-light-${index + 1}`, label: `Lumière ${index + 1} · conduit ${ductName(duct.id)}`, structure: 'light', solid: false, castShadow: false,
        // Under its roof where it is (greg 2026-12-20 « bien placer les lumières »): on a slope, at
        // the height of its middle, not of its higher end.
        position: [round(k ? line : centre), round(leaning ? ductRoofAt(duct, index, centre) - 0.02 * Math.hypot(1, grade) : levelAlong(duct, index, middle) + height - 0.02 - grade * strip / 2), round(k ? centre : line)],
        size: side.axis === 'x' ? [long, 0.03, 0.1] : [0.1, 0.03, long], color: '#dff0ff',
        mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 0.8, range: 1.6, on: true, shadows: false, ...(leaning ? { lean: Math.round(lean * 1e4) / 1e4 } : {}) },
      } as Entity);
    });
  }
  // Its LED points (lot CONDUITS-2); its cables and pipes are routes (`duct-tubes.ts`).
  entities.push(...ductLedEntities(duct, sides, levels, height));
  // Its belt (lot TAPIS-37): on its floor, up its climbs, round its banked corners.
  if (duct.belt) {
    entities.push(...ductBeltEntities({
      id: duct.id, speed: duct.belt, sideSpeeds: duct.beltSides, look: duct.beltLook, curve: duct.beltCurve, height, sides, half: HALF,
      climb: index => sideClimb(duct, index), level: (index, along) => levelAlong(duct, index, along),
      plate: level => (level <= EPS ? PLATE : 0),
      cuts: [...bottoms.map(item => item.place.inside), ...pierced.floor, ...parentInside, ...exits.map(exit => exit.rect)],
    }));
  }
  entities.push(...openingEntities(duct, places, bottoms, around));
  // The volume: the inside of each side, from mouth to mouth; one zone for the whole duct whose
  // parts are the sides (v92, PL-29), by 12 sides at most.
  const volumes = sides.flatMap((side, index) => {
    const volume = footprint(sides, index, HALF);
    const [low, high] = [Math.min(levels[index]!, levels[index + 1]!), Math.max(levels[index]!, levels[index + 1]!)];
    const climb = sideClimb(duct, index);
    if (!climb?.incline) return [{ rect: volume, y: low, height: round(high + height - low) }];
    // Over a continuous slope, steps that hug it (CONDUITS-13b): one box from the lower floor to the
    // higher roof stood out above and under the sloping duct (« un conduit au-dessus et en dessous »).
    const [from, to] = side.axis === 'x' ? [volume.x, volume.x + volume.width] : [volume.z, volume.z + volume.depth];
    const steps = Math.max(1, Math.min(8, Math.ceil((climb.end - climb.start) / 0.3)));
    const cuts = [from, ...Array.from({ length: steps + 1 }, (_, i) => climb.start + (climb.end - climb.start) * i / steps).filter(cut => cut > from + EPS && cut < to - EPS), to];
    return cuts.slice(1).map((end, i) => {
      const begin = cuts[i]!;
      const [a, b] = [levelAlong(duct, index, begin), levelAlong(duct, index, end)];
      const rect = side.axis === 'x' ? { ...volume, x: round(begin), width: round(end - begin) } : { ...volume, z: round(begin), depth: round(end - begin) };
      return { rect, y: round(Math.min(a, b)), height: round(Math.max(a, b) + height - Math.min(a, b)) };
    });
  });
  // Down or up its shafts, R-01 stays folded.
  for (const shaft of shafts) volumes.push({ rect: shaft.place.inside, y: shaft.low, height: round(shaft.high - shaft.low) });
  for (let start = 0; start < volumes.length; start += 12) {
    const chunk = volumes.slice(start, start + 12);
    const low = [Math.min(...chunk.map(item => item.rect.x)), Math.min(...chunk.map(item => item.y)), Math.min(...chunk.map(item => item.rect.z))] as const;
    const high = [Math.max(...chunk.map(item => item.rect.x + item.rect.width)), Math.max(...chunk.map(item => item.y + item.height)), Math.max(...chunk.map(item => item.rect.z + item.rect.depth))] as const;
    const size = [0, 1, 2].map(axis => round(high[axis]! - low[axis]!)) as [number, number, number];
    const fraction = (value: number, axis: number) => Math.min(1, Math.max(0, round((value - low[axis]!) / size[axis]!)));
    entities.push({
      id: `plan-duct-${duct.id}-zone-${start / 12 + 1}`, label: `Volume · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
      position: [0, 1, 2].map(axis => round((low[axis]! + high[axis]!) / 2)), size,
      color: '#9be15d', mechanism: { type: 'zone', duct: true },
      ...(chunk.length > 1 ? {
        colliders: chunk.map(item => ({
          min: [fraction(item.rect.x, 0), fraction(item.y, 1), fraction(item.rect.z, 2)],
          max: [fraction(item.rect.x + item.rect.width, 0), fraction(item.y + item.height, 1), fraction(item.rect.z + item.rect.depth, 2)],
        })),
      } : {}),
    } as Entity);
  }
  return duct.belt ? underOneCommand(duct.id, entities) : entities;
}

/**
 * What the openings of a duct add (PL-21): a grate over a hole of the roof (bars painted one by
 * one, one entity); over a hole into the dark, a black square and a gate on each side of its
 * middle: R-01 crossing it goes to the duct `to`, or is « déconnecté » (back at its start).
 */
function openingEntities(duct: PlanDuct, places: readonly OpeningPlace[], bottoms: readonly { place: OpeningPlace; fall: 'room' | 'storey' | 'dark' }[], around: DuctSurroundings): Entity[] {
  const { WIDTH } = ductSpan(duct);
  const height = ductHeight(duct);
  const look = DUCT_LOOKS[ductLook(duct)];
  const entities: Entity[] = [];
  for (const [number, place] of places.entries()) {
    const { opening, inside } = place;
    const key = `plan-duct-${duct.id}-opening-${number + 1}`;
    if (opening.face === 'top' && opening.grate) {
      const top = round(place.level + height);
      const bars = 5;
      entities.push({
        // In the finish of the duct's walls: no material of its own (one batch less in the static decor).
        id: key, label: `Grille · conduit ${ductName(duct.id)}`, structure: 'wall', solid: true, color: look.wall.tint,
        surface: { material: look.wall.material, tint: look.wall.tint, ...(look.wall.scale ? { scale: look.wall.scale } : {}) },
        position: [round(inside.x + inside.width / 2), round(top + DUCT.shell / 2), round(inside.z + inside.depth / 2)], size: [inside.width, DUCT.shell, inside.depth],
        // Bars across the hole, a gap of more than their width between them: the room shows through.
        colliders: Array.from({ length: bars }, (_, i) => {
          const from = (i + 0.3) / bars;
          const to = (i + 0.7) / bars;
          return place.axis === 'x' ? { min: [from, 0, 0], max: [to, 1, 1] } : { min: [0, 0, from], max: [1, 1, to] };
        }),
      } as Entity);
    }
    const bottom = bottoms.find(item => item.place === place);
    // A trap grate (lot CONDUITS-8, greg 2026-12-20 « les grilles pièges quand le robot roule
    // dessus »): over the hole, a grate R-01 rolls onto; it swings down at once and R-01 falls.
    if (opening.face === 'bottom' && opening.grate) {
      const hinge = `-${place.axis}` as '-x' | '-z';
      entities.push({
        id: `${key}-trap`, label: `Grille piège · conduit ${ductName(duct.id)}`, structure: 'door', solid: true, model: 'floor-hatch',
        position: [round(inside.x + inside.width / 2), round(place.level - 0.021), round(inside.z + inside.depth / 2)], size: [inside.width, 0.04, inside.depth],
        color: look.wall.tint, mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge, toward: '-y' } },
      } as Entity);
      const caught = trapWay(place);
      if (caught) {
        // One way only (lot CONDUITS-14): the sensor stands before the grate on the side R-01 comes
        // from, and a pulse keeps the grate open while it rolls on; from the other side R-01 crosses
        // the shut grate first and sets it swinging only behind it.
        const length = place.axis === 'x' ? inside.width : inside.depth;
        const near = (place.axis === 'x' ? place.centre[0] : place.centre[1]) - caught * length / 2;
        const middle = round(near - caught * (TRAP_AHEAD + TRAP_SENSOR) / 2);
        const span = round(TRAP_AHEAD + TRAP_SENSOR);
        entities.push({
          id: `${key}-sensor`, label: `Capteur · grille piège (un sens) · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
          position: place.axis === 'x' ? [middle, round(place.level + height / 2), place.centre[1]] : [place.centre[0], round(place.level + height / 2), middle],
          size: place.axis === 'x' ? [span, height, round(inside.depth * 0.8)] : [round(inside.width * 0.8), height, span], color: '#ff5c5c', mechanism: { type: 'zone' },
        } as Entity);
        entities.push({
          id: `${key}-timer`, label: `Grille piège ouverte · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false, backstage: true, color: '#75a6bb',
          position: [place.centre[0], round(place.level + height / 2), place.centre[1]], size: [0.12, 0.12, 0.12],
          mechanism: { type: 'signal-timer', seconds: TRAP_OPEN, mode: 'pulse' },
        } as Entity);
      } else {
        entities.push({
          id: `${key}-sensor`, label: `Capteur · grille piège · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
          position: [round(inside.x + inside.width / 2), round(place.level + height / 2), round(inside.z + inside.depth / 2)],
          // A little ahead of the grate both ways: it starts swinging as R-01 reaches it.
          size: place.axis === 'x' ? [round(inside.width + TRAP_AHEAD * 2), height, round(inside.depth * 0.8)] : [round(inside.width * 0.8), height, round(inside.depth + TRAP_AHEAD * 2)], color: '#ff5c5c', mechanism: { type: 'zone' },
        } as Entity);
      }
    }
    if (bottom?.fall !== 'dark') continue;
    entities.push({
      id: `${key}-dark`, label: `Trou noir · conduit ${ductName(duct.id)}`, structure: 'floor', solid: false, color: '#000000', castShadow: false,
      // Black over the ceilings' panels (the static decor batches by material and shadow, the tint is per vertex): no batch of its own.
      surface: { material: 'panels', tint: '#000000' },
      position: [round(inside.x + inside.width / 2), round(place.level + 0.001), round(inside.z + inside.depth / 2)], size: [inside.width, 0.002, inside.depth],
    } as Entity);
    // The way it leads: halfway along the chosen duct, or at its point nearest `toAt`.
    const target = opening.to ? (around.ducts ?? []).find(item => item.id === opening.to) : undefined;
    const arrival = target ? arrivalOn(target, opening.toAt ?? ductMiddle(target)) : undefined;
    // A one-way trap grate (lot CONDUITS-14) sends R-01 away only the way it gives way.
    const caught = opening.grate ? trapWay(place) : undefined;
    for (const way of ([1, -1] as const).filter(item => !caught || item === caught)) {
      const turn = arrival ? [0, 1, 2, 3].find(q => {
        const [x, z] = quarterTurn(place.axis === 'x' ? [way, 0] : [0, way], q);
        return Math.abs(x - arrival.way[0]) < EPS && Math.abs(z - arrival.way[1]) < EPS;
      }) ?? 0 : 0;
      entities.push({
        id: `${key}-gate${way > 0 ? '' : '-back'}`, label: `${arrival ? 'Chute vers' : 'Déconnexion'} · conduit ${ductName(duct.id)}`, structure: 'trigger', solid: false,
        position: [place.centre[0], round(place.level + height / 2), place.centre[1]],
        size: place.axis === 'x' ? [0.1, height, WIDTH] : [WIDTH, height, 0.1],
        color: '#000000',
        mechanism: arrival
          ? { type: 'teleport', axis: place.axis, direction: way, target: [arrival.point[0], round(arrival.level - place.level), arrival.point[1]], turn }
          : { type: 'teleport', axis: place.axis, direction: way, target: [0, 0, 0], turn: 0, lost: true },
      } as Entity);
    }
  }
  return entities;
}

/** The point of a duct's middle line nearest `wanted`, its floor there, and the way along its side. */
function arrivalOn(duct: PlanDuct, wanted: Point): { point: Point; level: number; way: [number, number] } {
  let best: { point: Point; level: number; way: [number, number]; distance: number } | undefined;
  ductSides(duct).forEach((side, index) => {
    const [x, z] = side.axis === 'x'
      ? [Math.min(Math.max(wanted[0], Math.min(side.from[0], side.to[0])), Math.max(side.from[0], side.to[0])), side.from[1]]
      : [side.from[0], Math.min(Math.max(wanted[1], Math.min(side.from[1], side.to[1])), Math.max(side.from[1], side.to[1]))];
    const distance = Math.hypot(x - wanted[0], z - wanted[1]);
    if (!best || distance < best.distance - EPS) best = { point: [round(x), round(z)], level: levelAlong(duct, index, side.axis === 'x' ? x : z), way: side.axis === 'x' ? [direction(side), 0] : [0, direction(side)], distance };
  });
  return best ?? { point: duct.points[0]!, level: 0, way: [1, 0] };
}

/** Where the wall is pierced under a duct whose inside floor is at `low`: room for the slab of a raised one. */
const holeBottom = (low: number) => (low > EPS ? round(Math.max(0, low - DUCT_SLAB)) : low);

/** A hole a duct makes in a wall it crosses (PL-16): along the wall, and from under its floor to its roof. */
export interface WallHole {
  readonly from: number;
  readonly to: number;
  readonly bottom: number;
  readonly top: number;
  /** A wall mouth's hole (PL-25), framed on both faces. */
  readonly mouth?: true;
}

/**
 * The holes ducts make in a wall (PL-16, greg's feedback of 2026-12-09: « placer un conduit entre
 * 2 points directement et ça doit faire les ouvertures dans les murs »): where a side crosses the
 * wall's line straight, the inside of the duct (its width, from its inside floor to under its
 * roof); its own walls and roof stop against the wall. No door needed, so no door rule applies.
 */
export function wallHoles(ducts: readonly PlanDuct[], axis: 'x' | 'z', line: number, from: number, to: number, thickness?: number): WallHole[] {
  const holes: WallHole[] = [];
  for (const duct of ducts) {
    const { HALF, OUTER } = ductSpan(duct);
    // A wall mouth (PL-25): the wall is only pierced to the size of the inside.
    const mouths = thickness === undefined ? [] : wallMouths(duct, [{ axis, line, from, to }], thickness);
    for (const mouth of mouths) {
      if (mouth.across + HALF <= from + EPS || mouth.across - HALF >= to - EPS) continue;
      holes.push({ from: round(Math.max(from, mouth.across - HALF - MOUTH_EDGE)), to: round(Math.min(to, mouth.across + HALF + MOUTH_EDGE)), bottom: holeBottom(mouth.bottom), top: round(mouth.bottom + ductHeight(duct)), mouth: true });
    }
    const last = ductSides(duct).length - 1;
    ductSides(duct).forEach((side, index) => {
      if (mouths.some(mouth => (mouth.end ? last : 0) === index)) return;
      if (side.axis === axis) return;
      const [a, b] = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
      if (line <= Math.min(a, b) + EPS || line >= Math.max(a, b) - EPS) return;
      const across = side.axis === 'x' ? side.from[1] : side.from[0];
      if (across + OUTER <= from + EPS || across - OUTER >= to - EPS) return;
      // On a slope (lot CONDUITS-5), the hole spans its heights through the wall's thickness.
      const half = (thickness ?? 0) / 2;
      const [low, high] = [levelAlong(duct, index, line - half), levelAlong(duct, index, line + half)].sort((p, q) => p - q) as [number, number];
      // Past the wall, R-01 folded is already higher while its other end is still under it: on a
      // steep slope the wall leaves that much more room over the roof (docs/162).
      const beyond = low === high ? high : Math.max(levelAlong(duct, index, line - half - FOLDED.reach), levelAlong(duct, index, line + half + FOLDED.reach));
      const climb = sideClimb(duct, index);
      const roof = climb?.incline ? roofLine(duct, index, ductHeight(duct)).over : 0;
      // The whole shell goes through (PL-18): its walls and roof are not cut by the wall.
      holes.push({ from: round(Math.max(from, across - OUTER)), to: round(Math.min(to, across + OUTER)), bottom: holeBottom(low), top: round(Math.max(high + ductHeight(duct) + DUCT.shell + roof, beyond + FOLDED.height)) });
    });
  }
  return holes.sort((p, q) => p.from - q.from);
}

export type PlanPortal = FloorPlan['portals'][number];

/** Where a teleport hides in each duct: the middle of a side, its axis and way, and its length. */
export interface PortalEnd {
  readonly side: number;
  readonly centre: Point;
  readonly axis: 'x' | 'z';
  readonly direction: 1 | -1;
  readonly length: number;
}

/** The way a duct turns at the start of a side (−1 left, 1 right, 0 a mouth), seen going along it. */
function turnAt(sides: readonly Side[], index: number): number {
  const before = sides[index - 1];
  if (!before) return 0;
  const [ax, az] = vector(before);
  const [bx, bz] = vector(sides[index]!);
  return Math.sign(ax * bz - az * bx);
}
const vector = (side: Side): [number, number] => side.axis === 'x' ? [direction(side), 0] : [0, direction(side)];

/** Turns a ground vector by `turn` quarter turns, as R-01's heading turns by `turn` · π/2. */
export function quarterTurn([x, z]: readonly [number, number], turn: number): [number, number] {
  let [a, b] = [x, z];
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) [a, b] = [b, -a];
  return [a, b];
}

/** How far before a dead end its teleport stands (PL-14d): R-01 sees the closed end, then goes. */
export const DEAD_END_GATE = 0.5;

/**
 * Where a teleport at a dead end goes (PL-14d), or why it cannot: `from`'s end `fromEnd` must be
 * closed (`capped`) and flat over its last metre; R-01 comes out on `to`'s middle line at `at`
 * (halfway along `to` when absent), clear of its corners, ends, climbs and fans, at the same
 * height and in a duct that looks the same, going along `to`.
 */
function endPortalPlacement(ducts: readonly PlanDuct[], portal: Pick<PlanPortal, 'from' | 'to' | 'fromEnd' | 'at'>): { from: PortalEnd; to: PortalEnd; turn: number; alike: boolean } | { reason: string } {
  const a = ducts.find(item => item.id === portal.from);
  const b = ducts.find(item => item.id === portal.to);
  if (!a || !b) return { reason: 'relie un conduit qui n’existe plus.' };
  const endIndex = portal.fromEnd!;
  if (!a.capped?.[endIndex]) return { reason: `part du bout ${endIndex ? 'final' : 'de départ'} du conduit ${ductName(a.id)}, qui n’est pas une impasse : cochez « Impasse » à ce bout.` };
  if (ductHeight(a) !== ductHeight(b)) return { reason: 'relie deux conduits de hauteurs différentes : le saut se verrait.' };
  if (ductLook(a) !== ductLook(b) || Boolean(a.light) !== Boolean(b.light)) return { reason: 'relie deux conduits d’aspect différent (habillage ou lumière) : le saut se verrait.' };
  if (ductWidth(a) !== ductWidth(b)) return { reason: 'relie deux conduits de largeurs différentes : le saut se verrait.' };
  const { HALF, OUTER } = ductSpan(b);
  const [sa, sb] = [ductSides(a), ductSides(b)];
  const la = ductLevels(a);
  const sideIndex = endIndex ? sa.length - 1 : 0;
  const side = sa[sideIndex]!;
  const length = Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]);
  if (Math.abs(la[sideIndex]! - la[sideIndex + 1]!) > EPS || length < DEAD_END_GATE + OUTER + 0.3) return { reason: 'part d’une impasse dont le dernier côté monte, descend ou est trop court (1,15 m à plat au moins).' };
  const end = ductEnds(a, undefined, ducts)[endIndex]!;
  const along = (end.axis === 'x' ? end.point[0] : end.point[1]) - end.way * DEAD_END_GATE;
  const gate: Point = end.axis === 'x' ? [round(along), end.point[1]] : [end.point[0], round(along)];
  const level = la[endIndex ? la.length - 1 : 0]!;
  // The arrival: the nearest point of `to`'s middle line.
  const wanted = portal.at ?? ductMiddle(b);
  let best: { index: number; point: Point; distance: number } | undefined;
  sb.forEach((other, index) => {
    const [x, z] = other.axis === 'x'
      ? [Math.min(Math.max(wanted[0], Math.min(other.from[0], other.to[0])), Math.max(other.from[0], other.to[0])), other.from[1]]
      : [other.from[0], Math.min(Math.max(wanted[1], Math.min(other.from[1], other.to[1])), Math.max(other.from[1], other.to[1]))];
    const distance = Math.hypot(x - wanted[0], z - wanted[1]);
    if (!best || distance < best.distance - EPS) best = { index, point: [round(x), round(z)], distance };
  });
  if (!best) return { reason: 'arrive dans un conduit sans côté.' };
  const target = sb[best.index]!;
  const at = target.axis === 'x' ? best.point[0] : best.point[1];
  const [lo, hi] = target.axis === 'x' ? [Math.min(target.from[0], target.to[0]), Math.max(target.from[0], target.to[0])] : [Math.min(target.from[1], target.to[1]), Math.max(target.from[1], target.to[1])];
  if (at - lo < OUTER + HALF - EPS || hi - at < OUTER + HALF - EPS) return { reason: 'arrive trop près d’un coude ou d’un bout du conduit d’arrivée : choisissez un point au milieu d’un côté.' };
  const climb = sideClimb(b, best.index);
  if (climb && at > climb.shell[0] - HALF && at < climb.shell[1] + HALF) return { reason: 'arrive sur une montée ou une descente : choisissez un point à plat.' };
  if (b.fans?.includes(best.index) && Math.abs(at - (lo + hi) / 2) < 0.6) return { reason: 'arrive sur un ventilateur : choisissez un autre point.' };
  if (Math.abs(levelAlong(b, best.index, at) - level) > EPS) return { reason: 'arrive à une autre hauteur que l’impasse : le saut se verrait.' };
  if (a === b && Math.hypot(best.point[0] - gate[0], best.point[1] - gate[1]) < 1.2) return { reason: 'arrive juste à côté de l’impasse qu’elle quitte.' };
  const way = (end.axis === 'x' ? [end.way, 0] : [0, end.way]) as [number, number];
  const [bx, bz] = vector(target);
  const turn = [0, 1, 2, 3].find(q => { const [x, z] = quarterTurn(way, q); return Math.abs(x - bx) < EPS && Math.abs(z - bz) < EPS; })!;
  return {
    from: { side: endIndex ? la.length - 1 : 0, centre: gate, axis: end.axis, direction: end.way, length: round(length) },
    to: { side: best.index, centre: best.point, axis: target.axis, direction: direction(target) as 1 | -1, length: round(hi - lo) },
    turn, alike: false,
  };
}

/**
 * Where a hidden teleport between two ducts goes (PL-11, docs/57 § 2.3), or why it cannot: the
 * middle of a side of each duct, of the same length, with a corner at both ends turning the same
 * ways — R-01 sees no further than those corners, so both places look alike. Of the pairs that
 * fit, those whose neighbouring sides are alike too come first (past a bend R-01 sees a little of
 * the next side), then the shortest sides: the least of each duct is in view (decision of
 * 2026-12-08: the plan picks the place). `turn` takes the way along `from` to the way along `to`;
 * `alike` says whether the neighbouring sides match.
 */
export function portalPlacement(ducts: readonly PlanDuct[], portal: Pick<PlanPortal, 'from' | 'to'> & Partial<Pick<PlanPortal, 'fromEnd' | 'at'>>): { from: PortalEnd; to: PortalEnd; turn: number; alike: boolean } | { reason: string } {
  if (portal.fromEnd !== undefined) return endPortalPlacement(ducts, portal);
  const a = ducts.find(item => item.id === portal.from);
  const b = ducts.find(item => item.id === portal.to);
  if (!a || !b) return { reason: 'relie un conduit qui n’existe plus.' };
  if (a === b) return { reason: 'part et arrive dans le même conduit.' };
  if (ductHeight(a) !== ductHeight(b)) return { reason: 'relie deux conduits de hauteurs différentes : le saut se verrait.' };
  const [la, lb] = [ductLevels(a), ductLevels(b)];
  // A side at one height (PL-14a), the same in both ducts.
  const flat = (levels: readonly number[], index: number) => Math.abs(levels[index]! - levels[index + 1]!) < EPS;
  if (!la.some((level, i) => i < la.length - 1 && flat(la, i) && lb.some((other, j) => j < lb.length - 1 && flat(lb, j) && Math.abs(level - other) < EPS))) {
    return { reason: 'relie deux conduits posés à des hauteurs différentes : le saut se verrait.' };
  }
  if (ductLook(a) !== ductLook(b) || Boolean(a.light) !== Boolean(b.light)) return { reason: 'relie deux conduits d’aspect différent (habillage ou lumière) : le saut se verrait.' };
  if (ductWidth(a) !== ductWidth(b)) return { reason: 'relie deux conduits de largeurs différentes : le saut se verrait.' };
  const end = (sides: readonly Side[], index: number): PortalEnd => {
    const side = sides[index]!;
    const length = round(Math.hypot(side.to[0] - side.from[0], side.to[1] - side.from[1]));
    return { side: index, centre: [round((side.from[0] + side.to[0]) / 2), round((side.from[1] + side.to[1]) / 2)], axis: side.axis, direction: direction(side) as 1 | -1, length };
  };
  const [sa, sb] = [ductSides(a), ductSides(b)];
  let best: { from: PortalEnd; to: PortalEnd; turn: number; alike: boolean } | undefined;
  const same = (x: number, y: number) => Math.abs(x - y) <= 1e-3;
  for (let i = 1; i < sa.length - 1; i++) {
    for (let j = 1; j < sb.length - 1; j++) {
      const [from, to] = [end(sa, i), end(sb, j)];
      if (!flat(la, i) || !flat(lb, j) || !same(la[i]!, lb[j]!)) continue;
      // A fan stands in the middle of its side (PL-14b): no teleport there.
      if (a.fans?.includes(i) || b.fans?.includes(j)) continue;
      if (!same(from.length, to.length) || turnAt(sa, i) !== turnAt(sb, j) || turnAt(sa, i + 1) !== turnAt(sb, j + 1)) continue;
      // Past a bend R-01 sees a little of the next side: sides alike on both sides come first.
      const alike = same(end(sa, i - 1).length, end(sb, j - 1).length) && same(end(sa, i + 1).length, end(sb, j + 1).length);
      if (best && (best.alike && !alike || best.alike === alike && best.from.length <= from.length)) continue;
      const [ax, az] = vector(sa[i]!);
      const [bx, bz] = vector(sb[j]!);
      const turn = [0, 1, 2, 3].find(q => { const [x, z] = quarterTurn([ax, az], q); return Math.abs(x - bx) < EPS && Math.abs(z - bz) < EPS; })!;
      best = { from, to, turn, alike };
    }
  }
  return best ?? { reason: 'ne trouve aucun endroit où le saut ne se verrait pas : il faut, dans chaque conduit, un côté de même longueur entre deux coudes qui tournent du même côté.' };
}

/** The teleports of a portal: one at the middle of `from`, and one back from `to` when `both`. */
export function portalEntities(ducts: readonly PlanDuct[], portal: PlanPortal): Entity[] {
  const place = portalPlacement(ducts, portal);
  if ('reason' in place) return [];
  const from = ducts.find(item => item.id === portal.from)!;
  const { WIDTH } = ductSpan(from);
  const height = ductHeight(from);
  const rise = ductLevels(from)[place.from.side]!;
  const dead = portal.fromEnd !== undefined;
  const gate = (id: string, at: PortalEnd, target: PortalEnd, direction: 1 | -1, turn: number): Entity => ({
    id, label: `Téléportation ${portal.id}`, structure: 'trigger', solid: false,
    position: [at.centre[0], round(rise + height / 2), at.centre[1]],
    size: at.axis === 'x' ? [0.1, height, WIDTH] : [WIDTH, height, 0.1],
    color: '#c58cff', mechanism: { type: 'teleport', axis: at.axis, direction, target: [target.centre[0], 0, target.centre[1]], turn },
  } as Entity);
  return [
    gate(`plan-portal-${portal.id}`, place.from, place.to, place.from.direction, place.turn),
    ...(portal.both && !dead ? [gate(`plan-portal-${portal.id}-back`, place.to, place.from, -place.to.direction as 1 | -1, (4 - place.turn) % 4)] : []),
  ];
}

/** The point halfway along a duct's path: where an arrow starts when no hidden place fits. */
export function ductMiddle(duct: PlanDuct): Point {
  const sides = duct.points.slice(1).map((point, index) => [duct.points[index]!, point] as const);
  const total = sides.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
  let left = total / 2;
  for (const [a, b] of sides) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= length && length > 0) return [round(a[0] + (b[0] - a[0]) * left / length), round(a[1] + (b[1] - a[1]) * left / length)];
    left -= length;
  }
  return [duct.points[0]![0], duct.points[0]![1]];
}

/** The arrow of a portal on the plan: between its hidden places, or between its ducts (refused). */
export function portalArrow(ducts: readonly PlanDuct[], portal: Pick<PlanPortal, 'from' | 'to'> & Partial<Pick<PlanPortal, 'fromEnd' | 'at'>>): { from: Point; to: Point; ok: boolean } | undefined {
  const place = portalPlacement(ducts, portal);
  const a = ducts.find(item => item.id === portal.from);
  const b = ducts.find(item => item.id === portal.to);
  // A dead end's arrow starts at its closed end (PL-14d).
  const start = a && portal.fromEnd !== undefined ? (portal.fromEnd ? a.points.at(-1)! : a.points[0]!) : undefined;
  if (!('reason' in place)) return { from: start ?? place.from.centre, to: place.to.centre, ok: true };
  if (a && b && start) return { from: start, to: portal.at ?? ductMiddle(b), ok: false };
  return a && b ? { from: ductMiddle(a), to: ductMiddle(b), ok: false } : undefined;
}
