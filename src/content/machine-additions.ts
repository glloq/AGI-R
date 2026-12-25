import { withoutEntities } from './entity-uses';
import { dropOf, withoutDrop } from './line-drop';
import { withoutSupply } from './fitting-supply';
import { tableOfMachine } from './line-table';
import { stopperOf } from './line-stopper';
import { sensorAt, SENSOR_ENDS, type SensorEnd } from './part-sensors';
import type { Entity, Room } from './room';

/**
 * What one click added to a machine (lot USINE-3, docs/172): its sensors, its counter, the button of
 * its line, its breakdown, its mat, its stopper and its Grafcet table, found again in the room so that one click takes each off. Pure.
 */

export type Addition = SensorEnd | 'stopper' | 'drop' | 'counter' | 'stop' | 'fault' | 'guard' | 'table';

/** The object of each addition this machine has. */
export function additionsOf(room: Room, machine: Entity): Partial<Record<Addition, string>> {
  const found: Partial<Record<Addition, string>> = {};
  for (const end of Object.keys(SENSOR_ENDS) as SensorEnd[]) {
    const sensor = sensorAt(room, machine, end);
    if (typeof sensor === 'string' && room.entities.some(entity => entity.id === sensor)) found[end] = sensor;
  }
  const stopper = stopperOf(room, machine.id);
  if (stopper) found.stopper = stopper;
  const drop = dropOf(room, machine.id);
  if (drop) found.drop = drop;
  const table = tableOfMachine(room, machine.id);
  if (table) found.table = table;
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const counter = room.links.find(link => link.from === found.out && link.input === 'up' && byId.get(link.to)?.model === 'count-display');
  if (counter) found.counter = counter.to;
  for (const { id, parent, model, mechanism } of room.entities) {
    if (parent !== machine.id) continue;
    if (model === 'safety-mat') found.guard = id;
    else if (model === 'emergency-stop' && mechanism?.type === 'switch') found.stop = id;
    else if (mechanism?.type === 'timed-button' && room.links.some(link => link.from === id && link.input === 'reset')) found.fault = id;
  }
  return found;
}

/** The room without one of them; or why it stays. */
export function withoutAddition(room: Room, machine: Entity, addition: Addition): Room | string {
  const id = additionsOf(room, machine)[addition];
  if (!id) return room;
  if (addition === 'drop') return withoutDrop(room, machine.id);
  if ((addition === 'in' || addition === 'out') && room.links.some(link => link.from === id)) return 'Ce capteur commande encore quelque chose (compteur, panne, voyant…) : retirez-le d’abord, ou supprimez le capteur dans la vue.';
  // Its wire first: a gate « ET » left with a single command goes with it.
  const freed = addition === 'table' ? withoutSupply(room, machine.id, id) : room;
  return withoutEntities(typeof freed === 'string' ? room : freed, new Set([id]));
}
