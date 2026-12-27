// Complexe, lot MAINS-9 (greg 2026-12-25: cones, chairs and cartons carried as the hands allow, thrown and
// piled). In the hall, R-01 still pushes them on the floor; arms out (R), G takes them with both hands, R and T turn
// them, G puts them down: on another carton, they make a pile. Two cartons more to pile, before the low table.
import { carriable } from '../../../robot-modes';
import type { Entity } from '../../../room';
import { pushPreset } from '../../../push-presets';
import type { ComplexePart } from '../commun';
import { CONES } from './75-cones';
import { TABLE_BOX } from './99-mains-hauteur';

export const CARTONS = ['porter-carton-1', 'porter-carton-2'] as const;
export const CARRIED_CHAIRS = ['accueil-chaise-2', 'accueil-chaise-4'] as const;

/** A thing R-01 pushes and carries, with the mass of the real one. */
const carried = (entity: Entity, mass: number): Entity => {
  if (!carriable(entity.size)) throw new Error(`${entity.id} : trop grand pour les mains.`);
  const { hold: _hold, physics, ...rest } = entity;
  void _hold;
  return { ...rest, solid: true, grippable: true, mechanism: { type: 'push-block', weight: mass }, physics: { ...physics, mass, gravity: true } } as Entity;
};

export default {
  entities: ({ put }) => {
    CARTONS.forEach((id, index) => put('kit:cardboard-box', id, 'Carton à empiler', [5 + index * 0.8, 2.4], { size: [0.4, 0.3, 0.3] }));
  },
  finish: room => ({
    ...room,
    entities: room.entities.map(entity => {
      if ((CONES as readonly string[]).includes(entity.id)) return carried(entity, 2);
      if ((CARTONS as readonly string[]).includes(entity.id) || entity.id === TABLE_BOX) return carried(entity, 3);
      if ((CARRIED_CHAIRS as readonly string[]).includes(entity.id)) return carried({ ...entity, physics: pushPreset('meeting-chair') } as Entity, 6);
      return entity;
    }),
  }),
} satisfies ComplexePart;
