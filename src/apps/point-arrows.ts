import { arrowAt, GIZMO_SCALE, rayAxis, type Axis as ArrowAxis } from '../runtime/editor-pick';
import { AXIS_NAMES, POINT_STEP, type Axis, type Vec3 } from '../content/points-3d';

/**
 * The move arrows of a chosen point (POINTS-2, docs/191): the view's own X, Y and Z arrows, on a
 * point of a belt, a pipe, a cable, a marking or a route as on an object. Dragged, an arrow moves
 * the point along its axis; the arrows stay on the point while it moves, however it is moved.
 */

export interface ArrowHost {
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  /** Shows the view's move arrows at `center` (none: hides them), one highlighted; `flat`: X and Z only. */
  gizmo?(center?: Vec3, hot?: ArrowAxis, flat?: boolean): void;
}

const NAMES = ['x', 'y', 'z'] as const;
/** Bounds of a view's canvas diagnostic: where each arrow is grabbed on screen. */
const GRAB_AT = 0.7;

export function pointArrows(host: ArrowHost, flat = false) {
  let hot: Axis | undefined;
  let drag: { axis: Axis; at: Vec3; from: number } | undefined;
  const size = (at: Vec3, eye: readonly number[]) => Math.hypot(...at.map((value, axis) => value - eye[axis]!)) * GIZMO_SCALE;
  const hit = (at: Vec3, axis: Axis, x: number, y: number) => {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    return rayAxis(origin, direction, at, NAMES[axis])?.t;
  };
  const canvas = () => document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]');

  /** The arrow under the pointer, for a point at `at`. */
  function under(at: Vec3 | undefined, x: number, y: number): Axis | undefined {
    if (!at || !host.gizmo) return undefined;
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const length = size(at, origin);
    const name = arrowAt(origin, direction, at, length, length * 0.12);
    return name && !(flat && name === 'y') ? NAMES.indexOf(name) as Axis : undefined;
  }

  return {
    get dragging() { return drag !== undefined; },
    /** A press: true when it takes an arrow of the point at `at`. */
    press(at: Vec3 | undefined, x: number, y: number): boolean {
      const axis = under(at, x, y);
      const from = axis === undefined ? undefined : hit(at!, axis, x, y);
      if (axis === undefined || from === undefined) return false;
      drag = { axis, at: [at![0], at![1], at![2]], from };
      return true;
    },
    /** While an arrow is dragged: its axis, and the point's new coordinate on it. */
    pull(x: number, y: number, step = POINT_STEP): { axis: Axis; value: number } | undefined {
      const t = drag && hit(drag.at, drag.axis, x, y);
      if (!drag || t === undefined) return undefined;
      return { axis: drag.axis, value: Math.round((drag.at[drag.axis] + Math.round((t - drag.from) / step) * step) * 1e4) / 1e4 };
    },
    release() { drag = undefined; },
    /** The pointer moves without a button: true when another arrow is under it (draw them again). */
    hover(at: Vec3 | undefined, x: number, y: number): boolean {
      const next = under(at, x, y);
      if (next === hot) return false;
      hot = next;
      return true;
    },
    /** Shows the arrows on a point (undefined: hides them). `held`: the axis it is held on. */
    show(at: Vec3 | undefined, held?: Axis) {
      if (!host.gizmo) return;
      const lit = drag?.axis ?? held ?? (at ? hot : undefined);
      if (at) host.gizmo(at, lit === undefined ? undefined : NAMES[lit], flat);
      else host.gizmo();
      const view = canvas();
      if (!view) return;
      // Diagnostic: the screen place of each arrow, for the tests (« x:12.0,34.0;… »).
      if (at) {
        const [x, y] = host.project(at);
        const length = size(at, host.ray(x, y).origin) * GRAB_AT;
        view.dataset.pointArrows = NAMES.flatMap((name, axis) => (flat && axis === 1 ? [] : [`${name}:${host.project(at.map((value, k) => value + (k === axis ? length : 0)) as unknown as Vec3).map(value => value.toFixed(1)).join(',')}`])).join(';');
      } else if (view.dataset.pointArrows) delete view.dataset.pointArrows;
    },
  };
}

/** What every point editor says about its gestures: the same words everywhere. */
export const POINT_HELP = 'Glisser une boule : le point suit le sol, à sa hauteur · Flèche rouge, verte ou bleue : le long de X, Y ou Z · Maj en glissant : monter ou descendre · X, Y ou Z en glissant : tenir cet axe · « + » bleu : nouveau point · Touches fléchées, Page↑ Page↓ : 5 cm (Alt : 1 cm) · Suppr : retirer';
export const heldText = (lock: Axis | undefined) => (lock === undefined ? undefined : `Point tenu sur l’axe ${AXIS_NAMES[lock]} (${AXIS_NAMES[lock]} encore : libre).`);
