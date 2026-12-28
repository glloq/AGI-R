import type { Entity, Mechanism, Room } from './room';

/**
 * Sensors of the pieces of a production line (lot USINE-3, docs/172): a zone that watches for pieces,
 * with the look of two heads on each side of a belt. Pure: where one goes at the ends of a machine.
 */
type Belt = Entity & { readonly mechanism: Extract<Mechanism, { type: 'conveyor' }> };
const isBelt = (entity: Entity): entity is Belt => entity.mechanism?.type === 'conveyor';
export const isPartSensor = (entity: Entity) => entity.mechanism?.type === 'zone' && entity.mechanism.part !== undefined;

export type SensorEnd = 'in' | 'out';
export const SENSOR_ENDS: Record<SensorEnd, string> = { in: 'à l’entrée', out: 'à la sortie' };

/** How high the beam is over the belt, and how far the sensor is from the machine (m). */
const BEAM = 0.13;
const AWAY = 0.12;

/** The sensor at one end of a machine, if it has one. */
export const sensorAt = (room: Room, machine: Entity, end: SensorEnd) => {
  const made = withSensor(room, machine.id, end);
  if (typeof made === 'string') return made;
  const { position } = made.room.entities.at(-1)!;
  return room.entities.find(entity => isPartSensor(entity) && Math.hypot(...entity.position.map((value, axis) => value - position[axis]!)) < 0.05)?.id ?? made;
};

/** The room with a counter over a machine, that adds one for each piece the sensor of its way out sees; or why not. */
export function withCounter(room: Room, id: string): { readonly room: Room; readonly counter: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine) return 'Machine introuvable.';
  const found = sensorAt(room, machine, 'out');
  if (typeof found === 'string' && !room.entities.some(entity => entity.id === found)) return found;
  const sensor = typeof found === 'string' ? found : found.sensor;
  const base = typeof found === 'string' ? room : found.room;
  // What counts them for a breakdown is not seen on the machine.
  if (base.links.some(link => link.from === sensor && link.input === 'up' && !base.entities.find(entity => entity.id === link.to)?.backstage)) return 'Les pièces qui sortent de cette machine sont déjà comptées.';
  const used = new Set(base.entities.map(entity => entity.id));
  let counter = `compteur-${id}`.slice(0, 60);
  for (let k = 2, name = counter; used.has(counter); k++) counter = `${name}-${k}`;
  const size = [0.66, 0.36, 0.12];
  const turn = (machine.yaw ?? 0) % 4;
  const entity = {
    id: counter, label: `Compteur · ${machine.label}`.slice(0, 80), model: 'count-display', color: '#59636a', solid: false, parent: id,
    position: [machine.position[0], Math.round((machine.position[1] + (machine.size[1] + size[1]!) / 2) * 1e4) / 1e4, machine.position[2]], size: turn % 2 ? [size[2], size[1], size[0]] : size,
    ...(turn ? { yaw: turn } : {}), mechanism: { type: 'count', min: 0, max: 999, wrap: true },
  } as unknown as Entity;
  return { room: { ...base, entities: [...base.entities, entity], links: [...base.links, { from: sensor, to: counter, input: 'up' }] }, counter };
}

/** The room with a sensor on the belt that comes into a machine, or that goes out of it; or why there is none. */
export function withSensor(room: Room, id: string, end: SensorEnd): { readonly room: Room; readonly sensor: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine) return 'Machine introuvable.';
  const axis = (machine.yaw ?? 0) % 2 ? 2 : 0;
  for (const side of [-1, 1] as const) {
    const at = [machine.position[0], machine.position[2]] as [number, number];
    at[axis / 2]! += side * (machine.size[axis] / 2 + AWAY);
    const belt = room.entities.filter(isBelt).filter(item => item.shape !== 'ramp' && item.shape !== 'curve' && (item.mechanism.axis === 'x' ? 0 : 2) === axis
      && Math.abs(at[0] - item.position[0]) <= item.size[0] / 2 && Math.abs(at[1] - item.position[2]) <= item.size[2] / 2
      && item.position[1] < machine.position[1] + machine.size[1] / 2 + 0.6 && item.position[1] > machine.position[1] - machine.size[1] / 2)
      // On the way in, a machine fed from above has its belt over the one that leaves it.
      .sort((a, b) => b.position[1] - a.position[1])[0];
    if (!belt) continue;
    const goes = belt.mechanism.speed < 0 ? -1 : 1;
    if ((side === goes) !== (end === 'out')) continue;
    const across = belt.size[axis ? 0 : 2] + 0.22;
    const size: [number, number, number] = axis ? [across, 0.5, 0.16] : [0.16, 0.5, across];
    const used = new Set(room.entities.map(entity => entity.id));
    let sensor = `capteur-${end === 'in' ? 'entree' : 'sortie'}-${id}`.slice(0, 60);
    for (let k = 2, base = sensor; used.has(sensor); k++) sensor = `${base}-${k}`;
    const entity = {
      id: sensor, label: `Capteur ${SENSOR_ENDS[end]} · ${machine.label}`.slice(0, 80), shape: 'box', model: 'part-sensor', color: '#f2c230', solid: false, castShadow: false, mesh: { outline: false },
      position: [at[0], Math.round((belt.position[1] + belt.size[1] / 2 + BEAM) * 1e4) / 1e4, at[1]].map(value => Math.round(value * 1e4) / 1e4), size, ...(axis ? { yaw: 1 } : {}), mechanism: { type: 'zone', part: 'any' },
    } as unknown as Entity;
    return { room: { ...room, entities: [...room.entities, entity] }, sensor };
  }
  return `Aucun tapis droit ${SENSOR_ENDS[end]} de cette machine : posez-le d’abord.`;
}
