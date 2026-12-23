import { FITTING_LABELS, isPort, plug, plugsOf, plugTargets, sourcePorts, withFitting, type PortKind, type Way } from './fittings';
import { fittable } from './fitting-place';
import type { Entity, Room } from './room';
import { ROUTE_LIMITS } from './route-schema';

/**
 * « Tout brancher » (lot USINE-3, docs/172): in one step, the points a machine of this kind usually
 * has, and each of them plugged into the nearest source. What the author chose is kept: a machine
 * that has points already gets no other. Pure.
 */

/** What each machine of the kit usually runs on; the others, on electricity. */
const USUAL: Readonly<Partial<Record<string, readonly PortKind[]>>> = {
  'wash-tunnel': ['power', 'extract', 'water'], 'part-grinder': ['power', 'extract'], 'paint-booth': ['power', 'extract', 'air'], 'heat-tunnel': ['power', 'extract', 'gas'],
  'cool-tunnel': ['power', 'water'], 'polish-tunnel': ['power', 'extract'], 'part-drill': ['power', 'air'], 'laser-marker': ['power', 'extract'], 'part-welder': ['power', 'extract', 'gas'],
  'carton-packer': ['power', 'air'], 'carton-strapper': ['power', 'air'], 'part-rounder': ['power', 'extract'], 'pallet-wrapper': ['power'], 'part-assembler': ['power', 'air'], 'carton-opener': ['power', 'extract'], 'part-pusher': ['air'], 'part-gate': ['air'],
};
/** The points this machine is given when it has none; an arrival of pieces falls by itself. */
export const usualPorts = (entity: Pick<Entity, 'model' | 'mechanism'>): readonly PortKind[] => (!fittable(entity) || entity.mechanism?.type === 'part-source' ? [] : USUAL[entity.model!] ?? ['power']);

export interface Wiring {
  readonly room: Room;
  /** How many tubes were laid. */
  readonly laid: number;
  /** What was left, and why, in words. */
  readonly left: readonly string[];
}

const ports = (entity: Entity) => (entity.fittings ?? []).map(item => item.kind).filter(isPort);

/** The room with these machines plugged in, each point into the nearest source of its kind; `way` first, the other if that one is barred. */
export function wire(room: Room, ids: readonly string[], way: Way = 'high'): Wiring {
  let now = room;
  let laid = 0;
  const missing = new Set<PortKind>();
  const left = new Set<string>();
  const machine = (id: string) => now.entities.find(entity => entity.id === id);
  for (const id of ids) {
    const bare = machine(id);
    if (!bare) continue;
    if (!ports(bare).length) for (const kind of usualPorts(bare)) now = withFitting(now, id, kind, true);
    for (const kind of ports(machine(id)!)) {
      const entity = machine(id)!;
      if (plugsOf(now, entity, kind).length) continue;
      const source = plugTargets(now, entity, kind).find(({ entity: item }) => sourcePorts(item.model ?? '').length > 0)?.entity;
      if (!source) { missing.add(kind); continue; }
      if ((now.routes?.length ?? 0) >= ROUTE_LIMITS.routes) { left.add(`le niveau a déjà ses ${ROUTE_LIMITS.routes} tracés`); continue; }
      const tries = ([way, way === 'high' ? 'floor' : 'high'] as const).map(one => plug(now, id, kind, source.id, one));
      const made = tries.find(one => typeof one !== 'string');
      if (made && typeof made !== 'string') { now = made; laid++; } else left.add(`${entity.label} (${FITTING_LABELS[kind].toLowerCase()}) : ${String(tries[0])}`);
    }
  }
  if (missing.size) left.add(`aucune source pour ${[...missing].map(kind => FITTING_LABELS[kind].toLowerCase()).join(', ')} : posez une « Borne de branchement »`);
  return { room: now, laid, left: [...left] };
}

/** Every machine of the room that has, or usually has, something to plug in. */
export const wirable = (room: Pick<Room, 'entities'>) => room.entities.filter(entity => fittable(entity) && (ports(entity).length || usualPorts(entity).length)).map(entity => entity.id);

/** What was done, in one line. */
export function wiringNote({ laid, left }: Pick<Wiring, 'laid' | 'left'>) {
  const done = laid ? `${laid} branchement${laid > 1 ? 's' : ''} posé${laid > 1 ? 's' : ''}.` : 'Rien de plus à brancher.';
  return left.length ? `${laid ? done : 'Rien n’a été branché.'} Reste : ${left.slice(0, 3).join(' ; ')}${left.length > 3 ? ` ; et ${left.length - 3} de plus` : ''}.` : done;
}
