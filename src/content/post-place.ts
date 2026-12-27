import { collisionBodies } from './collision-bodies';
import { sourcePorts } from './fittings';
import { FOOT_HIGH, placed } from './fitting-place';
import { plugsNeeded, wire, type Wiring } from './fitting-wiring';
import type { Entity, Room } from './room';
import { surfaceHit } from './tube-route';
import type { Way } from './fittings';

/**
 * « Poser une borne » (lot USINE-3, docs/172): where a machine has nothing to be plugged into, a post
 * is set close to it, on the same ground, clear of everything, and the machine is plugged in, in one step. Pure.
 */

type V3 = [number, number, number];
const POST: V3 = [0.36, 1.5, 0.36];
/** Room kept round the post, to walk by and to lay its tubes (m). */
const CLEAR = 0.12;
/** From the side of the machine to the post, and along it, the best first (m). */
const FAR = [0.7, 1.1, 1.6, 0.45], ALONG = [0, 0.6, -0.6, 1.2, -1.2, 2, -2];
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** Whether something this machine needs has no source in the room. */
export const lacksSource = (room: Pick<Room, 'entities'>, machine: Entity) => {
  const given = new Set(room.entities.filter(entity => entity.id !== machine.id).flatMap(entity => sourcePorts(entity.model ?? '').map(port => port.kind)));
  return plugsNeeded(machine).some(kind => !given.has(kind));
};

/** What stands round a machine, and the ground under it; nothing where it stands on none. */
export function clearance(room: Pick<Room, 'entities'>, machine: Entity) {
  const solids = room.entities.filter(entity => entity.solid && entity.mechanism?.type !== 'zone');
  const filled = collisionBodies(solids).filter(({ structure }) => structure !== 'floor' && structure !== 'ceiling');
  const under = solids.filter(entity => entity.id !== machine.id);
  const ground = surfaceHit(under, [machine.position[0], machine.position[1] - machine.size[1] / 2 + 0.05, machine.position[2]], [0, -1, 0])?.at[1];
  if (ground === undefined) return undefined;
  return {
    ground,
    /** Whether something but `but` is in this box. */
    meets: (low: V3, high: V3, but?: string) => filled.some(({ id: other, position, size }) => other !== but && [0, 1, 2].every(axis => low[axis]! < position[axis]! + size[axis]! / 2 && high[axis]! > position[axis]! - size[axis]! / 2)),
    /** Whether the ground goes on there, at the same height. */
    level: (x: number, z: number) => Math.abs((surfaceHit(under, [x, ground + FOOT_HIGH, z], [0, -1, 0])?.at[1] ?? -Infinity) - ground) <= 0.02,
  };
}

/** The room with a post by this machine, and the machine plugged into it; or why there is none. */
export function withPost(room: Room, id: string, way: Way = 'high'): Wiring & { readonly post: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine) return 'Machine introuvable.';
  const around = clearance(room, machine);
  if (!around) return 'Cette machine n’a pas de sol sous elle : posez la borne à la main.';
  const { ground, meets, level } = around;
  const used = new Set(room.entities.map(entity => entity.id));
  let post = 'borne';
  for (let k = 2; used.has(post); k++) post = `borne-${k}`;
  const turned = (machine.yaw ?? 0) % 2 === 1;
  const axis = machine.mechanism?.type === 'conveyor' ? machine.mechanism.axis : 'x';
  // The machine's own width and depth; the length of a belt is along its way.
  const [w, d] = turned || axis === 'z' ? [machine.size[2], machine.size[0]] : [machine.size[0], machine.size[2]];
  let best: Wiring & { readonly post: string } | undefined;
  for (const side of [-1, 1]) for (const far of FAR) for (const along of ALONG) {
    // By the end of a belt, where its motor is.
    const x = along + (machine.mechanism?.type === 'conveyor' ? Math.max(0, w / 2 - 0.35) : 0), z = side * (d / 2 + far);
    const { at, normal } = axis === 'z' ? { at: [machine.position[0] + z, 0, machine.position[2] + x] as V3, normal: [side, 0, 0] as V3 } : placed({ ...machine, angle: 0 }, [x, 0, z], [0, 0, side]);
    const place: V3 = [round(at[0]), round(ground + POST[1] / 2), round(at[2])];
    const half = POST[0] / 2 + CLEAR;
    if (meets([place[0] - half, ground + 0.03, place[2] - half], [place[0] + half, ground + POST[1], place[2] + half])) continue;
    if (!level(place[0], place[2])) continue;
    // Nothing between them, such as a wall.
    const [mx, , mz] = machine.position;
    if (meets([Math.min(mx, place[0]), ground + 1, Math.min(mz, place[2])], [Math.max(mx, place[0]), ground + 1.05, Math.max(mz, place[2])], id)) continue;
    // Its points look at the machine.
    const yaw = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const).findIndex(([px, pz]) => px === -Math.round(normal[0]) && pz === -Math.round(normal[2]));
    const entity = { id: post, label: 'Borne de branchement', model: 'utility-post', position: place, size: [...POST], color: '#5b7f95', solid: true, ...(yaw > 0 ? { yaw } : {}) } as Entity;
    const made = wire({ ...room, entities: [...room.entities, entity] }, [id], way);
    if (!best || made.laid > best.laid) best = { ...made, post };
    if (!made.left.length) return best;
  }
  return best?.laid ? best : 'Pas de place libre pour une borne près de cette machine : posez-la à la main.';
}
