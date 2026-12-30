import type { Entity } from '../../content/room';
import { isClerk } from '../../content/clerk';
import { frontYaw } from '../../runtime/facing';
import type { Workbench } from './workbench';

type Session = ReturnType<Workbench['session']>;
export const PICTURE = [76, 64] as const;
/** Pictures kept: those of the last movements opened come back at once. */
const KEPT = 120;

/** Who is pictured: where it stands, how big it is (m), which way it faces. */
export interface Model { readonly key: string; readonly at: readonly [number, number, number]; readonly size: readonly [number, number, number]; readonly yaw: number }
export const modelOf = (entity: Entity): Model => {
  const { id, color, size: [w, h, d], limits, position: [x, y, z] } = entity;
  // CLERK moves above its counter: the counter itself says nothing.
  const [up, part] = isClerk(entity) ? [0.1 * h, 0.5] : [0, 1];
  return { key: JSON.stringify([id, color, entity.size, limits]), at: [x, y + up, z], size: [w * part, h * part, d * part], yaw: entity.slime ? 0 : frontYaw(entity) };
};

/** The character at each step of its movement (docs/238): the very view of the atelier, one small picture per frame. */
export function stepPictures(host: { session(): Session; ready(): boolean; back(): void }) {
  const kept = new Map<string, HTMLCanvasElement>();
  const queue: { readonly key: string; readonly model: Model; readonly show: () => void }[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const plan = (wait: number) => { timer ??= setTimeout(draw, wait); };
  function draw() {
    timer = undefined;
    const [next] = queue;
    if (!next) return;
    if (!host.ready()) return plan(400);
    const { model: { at: [x, y, z], size, yaw }, key, show } = next, canvas = kept.get(key);
    // Taken away since: the movement was changed again.
    if (!canvas?.isConnected) { queue.shift(); return plan(0); }
    const turn = yaw + 0.6, reach = Math.hypot(...size) / 2 / Math.sin(16 * Math.PI / 180) * 0.75;
    const camera = { position: [x + Math.sin(turn) * reach * 0.95, y + reach * 0.3, z + Math.cos(turn) * reach * 0.95] as [number, number, number], target: [x, y, z] as [number, number, number], fov: 32, roll: 0 };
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
