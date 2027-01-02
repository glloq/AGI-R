/**
 * The stretch of a straight wall that stands between the same two rooms (PIECES-27, docs/253). A wall
 * of the plan is its whole line (`wallRuns`): along a corridor it bounds five offices at once. Its
 * « pan » is what the author sees and clicks: one office's wall. It opens, is moved and is taken away
 * alone, with the same operations as the whole line.
 */
import { isWindow } from './windows';
import type { FloorPlan } from './room';
import { isLeaf, OPENING_DEFAULTS, planSegments, restyleDoor, type WallRun } from './floor-plan';
import { interpretStroke } from './floor-plan-ops';

type PlanDoor = FloorPlan['doors'][number];
type PlanRoom = FloorPlan['rooms'][number];

const EPS = 1e-6;
/** A step along the wall when the place wanted is taken (m). */
const ALONG = 0.05;
/** Wall kept on each side of an opening added (m). */
const JAMB = 0.05;
/** This near the middle of its pan, a new opening is set in the middle (m). */
const MIDDLE = 0.4;

export interface WallPan extends WallRun {
  /** The room on the smaller side (north or west), and the other one; none: outside. */
  readonly before?: PlanRoom | undefined;
  readonly after?: PlanRoom | undefined;
  readonly doors: readonly PlanDoor[];
}
export type PanOpening = 'passage' | 'door';

/** The pans of a wall, from one end to the other. */
export function wallPans(plan: FloorPlan, run: WallRun): WallPan[] {
  const pans: WallPan[] = [];
  const along = planSegments(plan).filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < EPS && item.from >= run.from - EPS && item.to <= run.to + EPS);
  for (const item of along.sort((a, b) => a.from - b.from)) {
    const last = pans.at(-1);
    const doors = item.door ? [item.door] : [];
    if (last && Math.abs(last.to - item.from) < EPS && last.before?.id === item.before?.id && last.after?.id === item.after?.id) {
      pans[pans.length - 1] = { ...last, to: item.to, doors: [...last.doors, ...doors.filter(door => !last.doors.includes(door))] };
    } else pans.push({ axis: item.axis, line: item.line, from: item.from, to: item.to, before: item.before, after: item.after, doors });
  }
  return pans;
}

/** The pan of a wall at a place along it (the nearest one past its ends). */
export function panAt(plan: FloorPlan, run: WallRun, along: number): WallPan | undefined {
  const away = (pan: WallPan) => Math.max(pan.from - along, along - pan.to, 0);
  return wallPans(plan, run).sort((a, b) => away(a) - away(b))[0];
}

export const panRooms = (pan: WallPan): PlanRoom[] => [pan.before, pan.after].filter((room): room is PlanRoom => room !== undefined);

/** Where an opening of this width goes on a pan: the place wanted, its middle when near, else the nearest free one. */
export function openingSpot(pan: WallPan, wanted: number, width: number): number | undefined {
  const [low, high] = [pan.from + width / 2 + JAMB, pan.to - width / 2 - JAMB];
  if (high < low - EPS) return undefined;
  const middle = (pan.from + pan.to) / 2;
  const held = Math.min(high, Math.max(low, Math.abs(wanted - middle) <= MIDDLE ? middle : wanted));
  const free = (at: number) => pan.doors.every(door => Math.abs((pan.axis === 'x' ? door.x : door.z) - at) >= (door.width + width) / 2 + JAMB - EPS);
  for (let away = 0; away <= high - low + ALONG; away += ALONG) for (const at of [held + away, held - away]) {
    if (at >= low - EPS && at <= high + EPS && free(at)) return Math.round(at * 1000) / 1000;
  }
  return undefined;
}

const TOO_SHORT = 'Ce pan de mur est trop court pour une ouverture (1 m au moins).';

/** An opening more in a pan, near the place wanted; on an outside wall it is a door kept shut (`note`). */
export function openPan(plan: FloorPlan, pan: WallPan, wanted: number, kind: PanOpening): { plan: FloorPlan; id: string; note?: string } | { reason: string } {
  const width = OPENING_DEFAULTS[kind].width;
  const at = openingSpot(pan, wanted, width);
  if (at === undefined) return { reason: pan.doors.length ? 'Plus de place pour une autre ouverture sur ce pan de mur.' : TOO_SHORT };
  const point: [number, number] = pan.axis === 'x' ? [at, pan.line] : [pan.line, at];
  const made = interpretStroke(plan, point, point, { step: 0, reach: 0.05, click: 0.3, opening: kind, width, ...(kind === 'door' ? { motion: 'swing' as const } : {}) });
  if (made.kind === 'opening') return { plan: made.plan, id: made.id, ...(made.note ? { note: made.note } : {}) };
  return { reason: made.kind === 'invalid' ? made.reason : TOO_SHORT };
}

/** What a pan is: whole, all its openings free, all with a leaf, or some of each. */
export function panKind(pan: WallPan): 'none' | PanOpening | 'mixed' {
  // A window is no way through: the wall keeps it whatever its doors become.
  const ways = pan.doors.filter(door => !isWindow(door));
  if (!ways.length) return 'none';
  const leaves = ways.filter(isLeaf).length;
  return leaves === ways.length ? 'door' : ways.some(door => door.kind === 'crawl') || leaves ? 'mixed' : 'passage';
}

/** A pan made whole again, or its openings all free or all with a leaf; the first one added where it is wanted. */
export function setPan(plan: FloorPlan, pan: WallPan, kind: 'none' | PanOpening, wanted: number): { plan: FloorPlan; note?: string } | { reason: string } {
  if (kind === 'none') {
    const gone = new Set(pan.doors.filter(door => !isWindow(door)).map(door => door.id));
    return { plan: { ...plan, doors: plan.doors.filter(door => !gone.has(door.id)) } };
  }
  if (panKind(pan) === 'none') return openPan(plan, pan, wanted, kind);
  if (kind === 'passage' && (!pan.before || !pan.after)) return { reason: 'Aucune pièce derrière ce mur : il garde une porte fermée.' };
  // A low passage for R-01 is another thing: it stays as it is.
  return { plan: pan.doors.filter(door => door.kind !== 'crawl' && !isWindow(door) && isLeaf(door) !== (kind === 'door')).reduce((own, door) => restyleDoor(own, door.id, { kind, motion: kind === 'door' ? 'swing' : undefined }), plan) };
}
