/**
 * « Tracer le trajet » (lot TRAJETS-1, greg 2026-12-23): what travels (a moving platform, a mobile
 * robot) gets its points by clicks in the view, the gestures of the belts and ducts. Page↑ / Page↓
 * raise or lower the next point, Entrée or a double-click ends, Échap drops, Retour arrière takes
 * the last point off. The points are offsets from the object's place (`route.points`).
 */
import { onLevel, type Vec3 } from '../content/points-3d';
import { ROUTE_POINTS } from '../content/room';

export type Offset = [number, number, number];

export interface WayHost {
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  grid(): number;
  /** The height its last point is reached at, over its place: a robot rolls up the slopes on its way (docs/217). */
  height?(id: string, points: readonly Offset[]): number;
  /** The points under way, the one under the pointer last; none: the tracing is over. */
  preview(id: string, points: readonly Offset[] | undefined): void;
  commit(id: string, points: readonly Offset[]): void;
}

export interface WayStart {
  readonly id: string;
  readonly label: string;
  /** Its place in the room, and the height its points are clicked at (its foot, or the top of a deck). */
  readonly place: Vec3;
  readonly plane: number;
  /** Height of the first point above its place, and points already laid (a drone takes off first). */
  readonly level?: number;
  readonly points?: readonly (readonly [number, number, number])[];
}

const round = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, limit: number) => round(Math.max(-limit, Math.min(limit, value)));

/** What the inspector's « Tracer le trajet » calls; set by the editor that holds the view. */
export const wayTracing: { start?: (id: string) => void } = {};

export function mountWayTool(stage: HTMLElement, host: WayHost) {
  let current: (Omit<WayStart, 'points' | 'level'> & { points: Offset[]; level: number }) | undefined;
  let hover: Offset | undefined;
  const bar = document.createElement('div');
  bar.className = 'way-bar';
  bar.dataset.wayBar = '';
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  stage.append(bar);

  function render() {
    bar.hidden = !current;
    if (!current) return;
    const count = current.points.length;
    const text = document.createElement('span');
    text.textContent = `Trajet de « ${current.label} » : ${count ? `${count} point${count > 1 ? 's' : ''} sur ${ROUTE_POINTS}` : 'cliquez son premier point'}. Hauteur du prochain : ${String(current.level).replace('.', ',')} m (Page↑ Page↓).`;
    const button = (label: string, key: string, run: () => void, off = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.dataset.way = key;
      b.disabled = off;
      b.onclick = run;
      return b;
    };
    bar.replaceChildren(text, button('▲', 'up', () => raise(1)), button('▼', 'down', () => raise(-1)), button('Terminer', 'finish', finish, !count), button('Annuler', 'cancel', stop));
    bar.querySelector<HTMLElement>('[data-way="up"]')!.title = 'Le prochain point 10 cm plus haut (Page↑)';
    bar.querySelector<HTMLElement>('[data-way="down"]')!.title = 'Le prochain point 10 cm plus bas (Page↓)';
  }
  function show() {
    if (current) host.preview(current.id, hover && current.points.length < ROUTE_POINTS ? [...current.points, hover] : current.points);
  }
  function stop() {
    if (!current) return;
    const { id } = current;
    current = undefined;
    hover = undefined;
    render();
    host.preview(id, undefined);
  }
  function finish() {
    if (!current?.points.length) return stop();
    const { id, points } = current;
    stop();
    host.commit(id, points);
  }
  function raise(way: 1 | -1) {
    if (!current) return;
    current.level = clamp(current.level + way * 0.1, 10);
    if (hover) hover = [hover[0], current.level, hover[2]];
    render();
    show();
  }
  function pointAt(event: MouseEvent): Offset | undefined {
    if (!current) return undefined;
    const { origin, direction } = host.ray(event.clientX, event.clientY);
    const { id, plane, level, place, points } = current;
    // Aimed at the floor it will be on there: past a ramp, the one above.
    let found: Offset | undefined, high = points.length ? host.height?.(id, points) ?? level : level;
    for (let turn = 0; turn < 4; turn++) {
      const at = onLevel(origin as Vec3, direction as Vec3, plane + high, Math.max(0.05, host.grid()));
      if (!at) return found;
      found = [clamp(at[0] - place[0], 20), level, clamp(at[1] - place[2], 20)];
      const next = host.height?.(id, [...points, found]) ?? level;
      if (Math.abs(next - high) < 0.005) break;
      high = next;
    }
    return found;
  }

  return {
    get tracing() { return current?.id; },
    start(from: WayStart) {
      stop();
      current = { ...from, points: (from.points ?? []).map(point => [...point] as Offset), level: from.level ?? 0 };
      render();
      show();
    },
    stop,
    pointerDown(event: PointerEvent): boolean {
      if (!current || event.altKey) return false;
      if (event.detail >= 2 && current.points.length) {
        finish();
        return true;
      }
      const at = pointAt(event);
      const last = current.points.at(-1) ?? [0, 0, 0];
      if (at && Math.hypot(at[0] - last[0]!, at[1] - last[1]!, at[2] - last[2]!) > 0.04) current.points.push(at);
      hover = undefined;
      if (current.points.length >= ROUTE_POINTS) finish();
      else {
        render();
        show();
      }
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (!current || event.buttons) return false;
      hover = event.target instanceof HTMLCanvasElement ? pointAt(event) : undefined;
      show();
      return false;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!current) return false;
      if (event.key === 'Enter') finish();
      else if (event.key === 'Escape') stop();
      else if (event.key === 'PageUp' || event.key === 'PageDown') raise(event.key === 'PageUp' ? 1 : -1);
      else if (event.key === 'Backspace') {
        current.points.pop();
        render();
        show();
      } else return false;
      return true;
    },
  };
}
