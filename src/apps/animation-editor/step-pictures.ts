import type { Entity } from '../../content/room';
import { isClerk } from '../../content/clerk';
import { frontYaw } from '../../runtime/facing';
import type { Workbench } from './workbench';

type Session = ReturnType<Workbench['session']>;
export const PICTURE = [76, 64] as const;
/** Pictures kept: those of the last movements opened come back at once. */
const KEPT = 120;

/** Who is pictured: where it stands, how big it is (m), which way it faces. */
export interface Model { readonly key: string; readonly id?: string; readonly at: readonly [number, number, number]; readonly size: readonly [number, number, number]; readonly yaw: number }
export const modelOf = (entity: Entity): Model => {
  const { id, color, size: [w, h, d], limits, position: [x, y, z] } = entity;
  // CLERK moves above its counter: the counter itself says nothing.
  const [up, part] = isClerk(entity) ? [0.1 * h, 0.5] : [0, 1];
  return { id, key: JSON.stringify([id, color, entity.size, limits]), at: [x, y + up, z], size: [w * part, h * part, d * part], yaw: entity.slime ? 0 : frontYaw(entity) };
};

type Box = Pick<Entity, 'id' | 'position' | 'size'>;
/** From where a subject is pictured, and what stands closer than `near` is cut away (a wall, a shelf). */
function shotOf({ at, size, yaw }: Model, side: number) {
  const turn = yaw + side, reach = Math.hypot(...size) / 2 / Math.sin(16 * Math.PI / 180) * 0.75;
  const way = [Math.sin(turn) * 0.95, 0.3, Math.cos(turn) * 0.95] as const, far = Math.hypot(...way);
  const half = way.reduce((sum, part, axis) => sum + Math.abs(part) / far * size[axis]! / 2, 0);
  return { position: at.map((value, axis) => value + way[axis]! * reach) as [number, number, number], target: [...at] as [number, number, number], fov: 32, roll: 0, near: Math.max(0.05, far * reach - half - 0.03) };
}
/** Whether a segment goes through a box. */
function crosses(from: readonly number[], to: readonly number[], { position, size }: Box) {
  let [low, high] = [0, 1];
  for (let axis = 0; axis < 3; axis++) {
    const way = to[axis]! - from[axis]!, [a, b] = [position[axis]! - size[axis]! / 2 - from[axis]!, position[axis]! + size[axis]! / 2 - from[axis]!];
    if (Math.abs(way) < 1e-9) { if (a > 0 || b < 0) return false; continue; }
    low = Math.max(low, Math.min(a / way, b / way));
    high = Math.min(high, Math.max(a / way, b / way));
  }
  return low < high;
}
/** The side that shows the subject best: three quarters from the front, unless something hides it there. */
export function pictureShot(model: Model, others: readonly Box[]) {
  const { at, size } = model;
  const holds = ({ position, size: own }: Box) => at.every((value, axis) => Math.abs(value - position[axis]!) <= own[axis]! / 2);
  const around = others.filter(box => !holds(box) && Math.max(...box.size) > Math.max(...size) * 0.15);
  const places = [[0, 0, 0], [0, 0.25, 0], [0, -0.25, 0], [0.25, 0, 0.25], [-0.25, 0, -0.25]].map(part => at.map((value, axis) => value + part[axis]! * size[axis]!));
  let best: { shot: ReturnType<typeof shotOf>; hidden: number } | undefined;
  for (const side of [0.6, -0.6, 1.2, -1.2, 2.5, -2.5]) {
    const shot = shotOf(model, side), start = shot.near / Math.hypot(...shot.position.map((value, axis) => value - at[axis]!));
    const from = shot.position.map((value, axis) => value + (at[axis]! - value) * start);
    const hidden = places.filter(to => around.some(box => crosses(from, to, box))).length;
    if (!best || hidden < best.hidden) best = { shot, hidden };
    if (!hidden) break;
  }
  return best!.shot;
}

/** The character at each step of its movement (docs/238): the very view of the atelier, one small picture per frame. */
export function stepPictures(host: { session(): Session; ready(): boolean; back(): void; /** What may hide the subject. */ around(model: Model): readonly Box[] }) {
  const kept = new Map<string, HTMLCanvasElement>();
  const queue: { readonly key: string; readonly model: Model; readonly show: () => void }[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const plan = (wait: number) => { timer ??= setTimeout(draw, wait); };
  function draw() {
    timer = undefined;
    const [next] = queue;
    if (!next) return;
    if (!host.ready()) return plan(400);
    const { model, key, show } = next, canvas = kept.get(key);
    // Taken away since: the movement was changed again.
    if (!canvas?.isConnected) { queue.shift(); return plan(0); }
    const camera = pictureShot(model, host.around(model));
    if (!host.session().edit.picture(camera, canvas, show, () => host.back())) return plan(400);
    canvas.dataset.drawn = '';
    queue.shift();
    plan(16);
  }
  /** The picture of one instant (`movement`: all that makes it what it is); drawn a little later. */
  return (model: Model | undefined, movement: unknown, show: () => void): HTMLCanvasElement | undefined => {
    if (!model) return undefined;
    const key = `${model.key}|${JSON.stringify(movement)}`;
    let canvas = kept.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = PICTURE;
      canvas.dataset.animStepPicture = '';
      kept.set(key, canvas);
      if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
    }
    if (!('drawn' in canvas.dataset) && !queue.some(item => item.key === key)) { queue.push({ key, model, show }); plan(200); }
    return canvas;
  };
}
