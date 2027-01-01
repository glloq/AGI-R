import type { Entity } from '../content/room';
import { ROUTE_POINTS } from '../content/room';
import { alongAxis, lockOf, nudgeOf, onLevel, toggledLock, type Axis, type Vec3 } from '../content/points-3d';
import { pointArrows, type ArrowHost } from './point-arrows';

/**
 * The points of a travelling object's route, edited in the view (lot P-2b; the Lab's gestures of 3D
 * points since POINTS-2, docs/191): each point is a numbered dot, a small « + » adds one in the
 * middle of a part, another one goes on from the last. A point dragged slides at its height, along an arrow of the chosen one, up with
 * Maj, held on X, Y or Z; the keys move it by 5 cm, Suppr takes it off. Used for platforms, mobile
 * robots and the patrol of a slime (`flat`: it stays on the floor). The points are offsets from
 * `base`, the object's place at the height its route is shown.
 */

export type Offset = [number, number, number];
export interface WayShown { readonly id: string; readonly base: Vec3; readonly points: readonly Offset[]; readonly flat: boolean;
  /** How much higher than drawn a robot is at each point: the slopes it takes on its way (docs/217). */
  readonly raised?: readonly number[];
  /** Goes round: the « + » past the last point is on its way home. */
  readonly closed?: boolean;
  /** Where its first point is offered, for one that has no way yet (TRAJETS-3). */
  readonly first?: Offset }

export interface WayPointsHost extends ArrowHost {
  grid(): number;
  /** The dots of the points and of the « + » (none: no route shown). */
  dots(points: readonly Vec3[], middles: readonly Vec3[], chosen: number | undefined, grab: (index: number, insert: boolean, event: PointerEvent) => void): void;
  /** The route as the drag under way leaves it (undefined: the drag is over). */
  preview(id: string, points: readonly Offset[] | undefined): void;
  /** One step of undo. `added`: the point `added` is new; `removed`: that one is gone. */
  commit(id: string, points: readonly Offset[], change: { added?: number; removed?: number }): void;
}

/** Where the « + » of a part stands along it. */
const PLUS_AT = 0.7;
/** How far past the last point the next one is offered (m). */
const ON = 0.7;
/** Farthest a point may be from its object: across, and up or down (as the schema). */
const REACH = [20, 10, 20] as const;

export function mountWayPoints(host: WayPointsHost) {
  let shown: WayShown | undefined;
  let chosen: number | undefined;
  let drag: { id: string; index: number; added: boolean; from: Offset; raise: number; points: readonly Offset[]; start: readonly Offset[]; lock?: Axis | undefined; lifted?: boolean; moved: boolean } | undefined;
  /** Arrows shown by this editor: put away once, not over those of the selection. */
  let held = false;
  let arrows = pointArrows(host);
  let flatArrows = false;

  const at = (offset: readonly number[], raise = 0): Vec3 => [0, 1, 2].map(axis => shown!.base[axis]! + offset[axis]! + (axis === 1 ? raise : 0)) as unknown as Vec3;
  const raiseOf = (index: number) => shown?.raised?.[index] ?? 0;
  const plusRaise = (index: number) => { if (index >= (shown?.points.length ?? 0)) return index ? raiseOf(index - 1) * (shown?.closed ? 1 - PLUS_AT : 1) : 0; const before = index ? raiseOf(index - 1) : 0; return before + (raiseOf(index) - before) * PLUS_AT; };
  const clamp = (offset: readonly number[]) => offset.map((value, axis) => Math.round(Math.max(-REACH[axis]!, Math.min(REACH[axis]!, value)) * 1000) / 1000) as Offset;
  const place = () => (shown && chosen !== undefined && shown.points[chosen] ? at(shown.points[chosen]!, raiseOf(chosen)) : undefined);

  function middles(): Offset[] {
    if (!shown || drag || shown.points.length >= ROUTE_POINTS) return [];
    if (!shown.points.length) return shown.first ? [shown.first] : [];
    const stops = [[0, 0, 0] as Offset, ...shown.points];
    // Past the middle, where the part's own arrow is.
    const between = shown.points.map((point, index) => clamp(point.map((value, axis) => stops[index]![axis]! + (value - stops[index]![axis]!) * PLUS_AT)));
    const last = stops.at(-1)!, before = stops.at(-2)!;
    if (shown.closed) return [...between, clamp(last.map(value => value * (1 - PLUS_AT)))];
    // Straight on from the last point, at its height.
    const [x, z] = [last[0] - before[0], last[2] - before[2]], length = Math.hypot(x, z);
    const next = clamp([last[0] + (length ? x / length : 1) * ON, last[1], last[2] + (length ? z / length : 0) * ON]);
    return next.every((value, axis) => value === last[axis]) ? between : [...between, next];
  }

  function draw() {
    if (!shown) return;
    const plus = middles();
    host.dots(shown.points.map((point, index) => at(point, raiseOf(index))), plus.map((point, index) => at(point, plusRaise(index))), chosen, grab);
    const centre = place();
    if (centre) arrows.show(centre, drag?.lock ?? (drag?.lifted ? 1 : undefined));
    else if (held) arrows.show(undefined);
    held = centre !== undefined;
  }

  function begin(index: number, added: boolean) {
    if (!shown) return;
    const from = added ? middles()[index]! : shown.points[index]!;
    const points = added ? [...shown.points.slice(0, index), from, ...shown.points.slice(index)] : shown.points;
    drag = { id: shown.id, index, added, from, raise: added ? plusRaise(index) : raiseOf(index), points, start: shown.points, moved: false };
    chosen = index;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', cancel);
    if (added) host.preview(shown.id, points);
    else draw();
  }
  const grab = (index: number, insert: boolean, event: PointerEvent) => { if (event.button === 0) begin(index, insert); };

  function target(event: PointerEvent): Offset | undefined {
    if (!drag || !shown) return undefined;
    const { from, lock, raise } = drag;
    const along = (axis: Axis, value: number | undefined) => (value === undefined ? undefined : clamp(from.map((old, k) => (k === axis ? value - at([0, 0, 0], raise)[k]! : old))));
    const step = Math.max(0.05, host.grid());
    if (arrows.dragging) {
      const pulled = arrows.pull(event.clientX, event.clientY, step);
      return pulled && along(pulled.axis, pulled.value);
    }
    const { origin, direction } = host.ray(event.clientX, event.clientY) as { origin: Vec3; direction: Vec3 };
    const start = at(from, raise);
    drag.lifted = event.shiftKey && lock === undefined && !shown.flat;
    // Read off the grid of the room, then put on the grid of its offsets.
    const snapped = (value: number, axis: Axis) => { const base = at([0, 0, 0], raise)[axis]!; return base + Math.round((value - base) / step) * step; };
    if (lock !== undefined || drag.lifted) {
      const axis = lock ?? 1;
      const value = alongAxis(origin, direction, start, axis, 0);
      return along(axis, value === undefined ? undefined : snapped(value, axis));
    }
    const level = onLevel(origin, direction, start[1], 0);
    return level && clamp([snapped(level[0], 0) - shown.base[0], from[1], snapped(level[1], 2) - shown.base[2]]);
  }

  function move(event: PointerEvent) {
    const to = target(event);
    if (!drag || !to) return;
    if (!drag.moved && to.every((value, axis) => Math.abs(value - drag!.from[axis]!) < 1e-6)) return;
    drag.moved = true;
    drag.points = drag.points.map((item, index) => (index === drag!.index ? to : item));
    host.preview(drag.id, drag.points);
  }
  function end(keep: boolean) {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', cancel);
    const done = drag;
    drag = undefined;
    arrows.release();
    if (!done) return;
    if (!keep && done.added) chosen = undefined;
    host.preview(done.id, undefined);
    if (keep && (done.added || JSON.stringify(done.points) !== JSON.stringify(done.start))) host.commit(done.id, done.points, done.added ? { added: done.index } : {});
    // A point added past the last one was not there yet while the old way showed: it stays the chosen one.
    if (keep && chosen !== done.index && shown?.id === done.id && shown.points[done.index]) {
      chosen = done.index;
      draw();
    }
  }
  const release = () => end(true);
  const cancel = () => end(false);

  return {
    /** The point dragged now, for the tests. */
    get dragging() { return drag?.index; },
    get chosen() { return shown && chosen; },
    /** Shows a route's points, or none. */
    show(next: WayShown | undefined) {
      if (next?.id !== shown?.id) {
        if (drag && drag.id !== next?.id) end(false);
        chosen = undefined;
      }
      shown = next;
      if (!next) {
        if (held) arrows.show(undefined);
        held = false;
        host.dots([], [], undefined, grab);
        return;
      }
      if (next.flat !== flatArrows) {
        flatArrows = next.flat;
        arrows = pointArrows(host, flatArrows);
      }
      if (chosen !== undefined && !next.points[chosen]) chosen = undefined;
      draw();
    },
    /** A press on the view: true when it takes an arrow of the chosen point. */
    pointerDown(event: PointerEvent): boolean {
      if (drag || !arrows.press(place(), event.clientX, event.clientY)) return false;
      begin(chosen!, false);
      return true;
    },
    pointerMove(event: PointerEvent) {
      if (!drag && !event.buttons && shown && arrows.hover(place(), event.clientX, event.clientY)) draw();
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!shown || chosen === undefined || event.ctrlKey || event.metaKey) return false;
      const lock = drag && !arrows.dragging ? lockOf(event.key) : undefined;
      if (drag) {
        if (lock === undefined || (shown.flat && lock === 1)) return false;
        drag.lock = toggledLock(drag.lock, lock);
        draw();
        return true;
      }
      const nudge = nudgeOf(event);
      if (nudge) {
        if (shown.flat && nudge.axis === 1) return true;
        const index = chosen;
        host.commit(shown.id, shown.points.map((point, k) => (k === index ? clamp(point.map((value, axis) => (axis === nudge.axis ? value + nudge.delta : value))) : point)), {});
        return true;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        // A route keeps one point at least: « Fixe » takes the whole route off.
        if (shown.points.length > 1) {
          const index = chosen;
          chosen = undefined;
          host.commit(shown.id, shown.points.filter((_, k) => k !== index), { removed: index });
        }
        return true;
      }
      if (event.key === 'Escape') {
        chosen = undefined;
        draw();
        return true;
      }
      return false;
    },
  };
}

/** A route's settings point by point after a point is added (as the one it goes on to) or removed. */
export function legsAfter(legs: NonNullable<Entity['route']>['legs'], change: { added?: number; removed?: number }) {
  if (!legs) return undefined;
  const next = legs.map(leg => ({ ...leg }));
  // The new point is passed without a stop of its own, at the speed of the part it is on.
  if (change.added !== undefined && change.added < next.length) next.splice(change.added, 0, legs[change.added]!.speed === undefined ? {} : { speed: legs[change.added]!.speed! });
  if (change.removed !== undefined) next.splice(change.removed, 1);
  return next.some(leg => Object.keys(leg).length) ? next : undefined;
}
