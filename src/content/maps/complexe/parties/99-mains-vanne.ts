// Complexe, lot MAINS-7 (greg 2026-12-24): on the hall's wall of controls, the crank goes three turns
// from end to end (E held, T the other way) and the lever takes both hands. In this map, the hands
// that hold something work no control: put it down first (G).
import type { ComplexePart } from '../commun';
import { ACTUATOR_WALL } from './99-actionneurs';

export default {
  finish: room => ({
    ...room, settings: { ...room.settings, hands: { busy: true as const } },
    entities: room.entities.map(entity => (entity.id === ACTUATOR_WALL.crank && entity.mechanism?.type === 'crank'
      ? { ...entity, label: 'Manivelle murale, trois tours (MAINS-7)', mechanism: { ...entity.mechanism, stops: 24, perTurn: 8, ends: true as const } }
      : entity.id === ACTUATOR_WALL.lever ? { ...entity, label: 'Levier mural à deux mains (MAINS-7)', hold: { hands: 2 as const } } : entity)),
  }),
} satisfies ComplexePart;
