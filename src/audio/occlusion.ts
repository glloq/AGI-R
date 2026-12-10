import type { Entity, Room } from '../content/room';
import { rayBox, rayTurnedBox } from '../runtime/editor-pick';
import { soundGainAt } from './reach';

type Point = Entity['position'];

export function soundBarriers(entities: Room['entities']) {
  return entities.filter(entity => entity.solid && (
    entity.structure === 'wall' || entity.structure === 'lintel' || entity.structure === 'door' ||
    entity.mechanism?.type === 'door' || entity.finish === 'industrial-wall' ||
    /^(?:wall(?:-|$)|(?:north|south|east|west)$)/.test(entity.id)
  ));
}

export function spatialSoundGain(
  source: Entity, listener: Point, barriers: readonly Entity[], isOpen: (door: Entity) => boolean, position = source.position,
  onBarrier?: (entity: Entity, transmission: number, open: boolean) => void,
) {
  let gain = soundGainAt(position, listener, source.soundGain ?? 1, source.soundReach);
  if (!gain || !barriers.length) return gain;
  const direction: Point = [listener[0] - position[0], listener[1] - position[1], listener[2] - position[2]];
  if (direction.every(value => value === 0)) return gain;
  for (const barrier of barriers) {
    if (source.id === barrier.id) continue;
    const hit = barrier.angle ? rayTurnedBox(position, direction, barrier) : rayBox(position, direction, barrier.position, barrier.size);
    if (hit === undefined || hit >= 1 - 1e-6) continue;
    const open = barrier.mechanism?.type === 'door' && isOpen(barrier);
    const transmission = open ? source.soundTransmission?.openDoor ?? 1 : source.soundTransmission?.wall ?? 0;
    onBarrier?.(barrier, transmission, open);
    gain *= transmission;
    if (gain === 0) return 0;
  }
  return gain;
}
