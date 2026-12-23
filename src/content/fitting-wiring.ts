import { FITTING_LABELS, isPort, needPorts, gives, plug, plugsOf, plugTargets, wayOf, withFitting, type PortKind, type Way } from './fittings';
import { driven, fittable } from './fitting-place';
import { usualPorts } from './fitting-usual';
import type { Entity, Room } from './room';
import { ROUTE_LIMITS } from './route-schema';

/**
 * « Tout brancher » (lot USINE-3, docs/172): in one step, the points a machine of this kind usually
 * has, and each of them plugged into the nearest source. What the author chose is kept: a machine
 * that has points already gets no other. Pure.
 */

export interface Wiring {
  readonly room: Room;
  /** How many tubes were laid. */
  readonly laid: number;
  /** What was left, and why, in words. */
  readonly left: readonly string[];
}

const ports = (entity: Entity) => { const fixed = needPorts(entity.model ?? ''); return fixed.length ? fixed.map(item => item.kind) : (entity.fittings ?? []).map(item => item.kind).filter(isPort); };

/** What this machine is to be plugged to: its points, or those it usually has. */
export const plugsNeeded = (entity: Entity): readonly PortKind[] => { const own = ports(entity); return own.length ? own : usualPorts(entity); };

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
      const source = plugTargets(now, entity, kind).find(({ entity: item }) => gives(item.model ?? '', kind))?.entity;
      if (!source) { missing.add(kind); continue; }
      if ((now.routes?.length ?? 0) >= ROUTE_LIMITS.routes) { left.add(`le niveau a déjà ses ${ROUTE_LIMITS.routes} tracés`); continue; }
      const first = wayOf(kind, way);
      const tries = ([first, first === 'high' ? 'floor' : 'high'] as const).map(one => plug(now, id, kind, source.id, one));
      const made = tries.find(one => typeof one !== 'string');
      if (made && typeof made !== 'string') { now = made; laid++; } else left.add(`${entity.label} (${FITTING_LABELS[kind].toLowerCase()}) : ${String(tries[0])}`);
    }
  }
  if (missing.size) left.add(`aucune source pour ${[...missing].map(kind => FITTING_LABELS[kind].toLowerCase()).join(', ')} : posez une « Borne de branchement »`);
  return { room: now, laid, left: [...left] };
}

/** Every machine of the room that has, or usually has, something to plug in; a belt only once it was given a motor, a level may have many. */
export const wirable = (room: Pick<Room, 'entities'>) => room.entities.filter(entity => ports(entity).length ? fittable(entity) || driven(entity) || needPorts(entity.model ?? '').length : fittable(entity) && usualPorts(entity).length).map(entity => entity.id);

/** How many points of these objects are plugged in, out of how many. */
export function plugCount(room: Pick<Room, 'entities' | 'routes'>, ids: readonly string[]) {
  const points = room.entities.filter(entity => ids.includes(entity.id)).flatMap(entity => ports(entity).map(kind => plugsOf(room, entity, kind).length > 0));
  return { points: points.length, plugged: points.filter(Boolean).length };
}

/** What was done, in one line. */
export function wiringNote({ laid, left }: Pick<Wiring, 'laid' | 'left'>) {
  const done = laid ? `${laid} branchement${laid > 1 ? 's' : ''} posé${laid > 1 ? 's' : ''}.` : 'Rien de plus à brancher.';
  return left.length ? `${laid ? done : 'Rien n’a été branché.'} Reste : ${left.slice(0, 3).join(' ; ')}${left.length > 3 ? ` ; et ${left.length - 3} de plus` : ''}.` : done;
}
