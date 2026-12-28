import type { Entity, Mechanism, Room } from './room';

/**
 * « + Vérin stoppeur » (lot USINE-3, docs/177): a stopper on the belt before a machine, that keeps
 * the pieces and lets one go each time the machine is ready for it, as the machines of a real line
 * call each other. What it serves is written in it (`feeds`) and read in « Orchestrer ». Pure.
 */

type Station = Entity & { readonly mechanism: Extract<Mechanism, { type: 'part-station' }> };
const isStation = (entity: Entity): entity is Station => entity.mechanism?.type === 'part-station';
/** What bars a belt: it only holds the pieces, and works on none. */
export const isStopper = ({ model, mechanism }: Pick<Entity, 'model' | 'mechanism'>) => model === 'part-gate' && mechanism?.type === 'part-station';
/** The machines a stopper may serve. */
export const servable = (entity: Entity) => isStation(entity) && entity.mechanism.passage !== 'wrap';
/** The stopper that serves a machine. */
export const stopperOf = (room: Pick<Room, 'entities'>, id: string) => room.entities.find(entity => isStation(entity) && entity.mechanism.feeds === id)?.id;

/** Size of a stopper along the belt and up, how much wider than its belt it is, and how high the belt is in it (m). */
const [LONG, HIGH, WIDER, BELT] = [0.5, 1.1, 0.4, 0.5] as const;
/** Room between it and the machine, and how much further back it may go when that place is taken (m). */
const GAP = 0.1;
const BACK = 2;
/** The next pieces fall this close to the middle of an arrival (m). */
const FALL = 0.2;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The room with a stopper that serves this machine; or why not. */
export function withStopper(room: Room, id: string): { readonly room: Room; readonly stopper: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine || !servable(machine)) return 'Cette machine ne prend pas de pièce sur un tapis.';
  if (stopperOf(room, id)) return 'Cette machine a déjà un vérin stoppeur.';
  const axis = (machine.yaw ?? 0) % 2 ? 2 : 0, across = axis ? 0 : 2;
  const taken = room.entities.filter(entity => entity.id !== id && entity.mechanism?.type !== 'conveyor' && entity.mechanism?.type !== 'zone'
    && (entity.solid || entity.mechanism?.type.startsWith('part-')) && entity.structure === undefined);
  let found = false;
  for (let more = 0; more <= BACK; more += GAP) for (const side of [-1, 1] as const) {
    const at = [...machine.position] as [number, number, number];
    at[axis] += side * (machine.size[axis] / 2 + GAP + LONG / 2 + more);
    const belt = room.entities.flatMap(entity => (entity.mechanism?.type === 'conveyor' ? [{ ...entity, mechanism: entity.mechanism }] : [])).filter(item => item.shape !== 'ramp' && item.shape !== 'curve' && (item.mechanism.axis === 'x' ? 0 : 2) === axis
      && Math.abs(at[axis] - item.position[axis]) <= item.size[axis] / 2 - LONG / 2 && Math.abs(at[across] - item.position[across]) <= item.size[across] / 2
      && item.position[1] < machine.position[1] + machine.size[1] / 2 + 0.6 && item.position[1] > machine.position[1] - machine.size[1] / 2)
      // A machine fed from above has the belt that comes over the one that leaves it.
      .sort((a, b) => b.position[1] - a.position[1])[0];
    if (!belt) continue;
    const goes = belt.mechanism.speed < 0 ? -1 : 1;
    if (side === goes) continue;
    found = true;
    at[across] = belt.position[across];
    at[1] = belt.position[1] + belt.size[1] / 2 - BELT + HIGH / 2;
    const wide = belt.size[across] + WIDER;
    const size: [number, number, number] = axis ? [wide, HIGH, LONG] : [LONG, HIGH, wide];
    if (taken.some(item => ([0, 1, 2] as const).every(k => Math.abs(item.position[k] - at[k]) < (item.size[k] + size[k]) / 2 - 1e-6))) continue;
    // Under an arrival, the pieces would fall on it; behind one, it would never see them.
    if (taken.some(({ mechanism, position }) => mechanism?.type === 'part-source' && Math.abs(position[across] - at[across]) < 0.3 && (position[axis] - at[axis]) * goes > -FALL && (machine.position[axis] - position[axis]) * goes > 0)) continue;
    const used = new Set(room.entities.map(entity => entity.id));
    let stopper = `verin-${id}`.slice(0, 60);
    for (let k = 2, name = stopper; used.has(stopper); k++) stopper = `${name}-${k}`;
    const yaw = axis ? (goes < 0 ? 1 : 3) : goes < 0 ? 2 : 0;
    const entity = {
      id: stopper, label: `Vérin stoppeur · ${machine.label}`.slice(0, 80), model: 'part-gate', color: '#5b8bb0', solid: true, parent: belt.id,
      position: at.map(round), size: size.map(round), ...(yaw ? { yaw } : {}), fittings: [{ kind: 'air' }], mechanism: { type: 'part-station', seconds: 0.6, feeds: id },
    } as unknown as Entity;
    return { room: { ...room, entities: [...room.entities, entity] }, stopper };
  }
  return found ? 'Pas de place pour un vérin avant cette machine : éloignez ce qui la précède.' : 'Aucun tapis droit à l’entrée de cette machine : posez-le d’abord.';
}

/** The room where the stoppers that served a deleted machine only space the pieces. */
export function withoutFeeds(entity: Entity, ids: ReadonlySet<string>): Entity {
  if (!isStation(entity) || entity.mechanism.feeds === undefined || !ids.has(entity.mechanism.feeds)) return entity;
  const mechanism = { ...entity.mechanism };
  delete mechanism.feeds;
  return { ...entity, mechanism };
}
