// Complexe, audio v2: the machine sounds and the composed click on the objects the plan and the kit made.
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export default {
  finish: room => ({ ...room, entities: room.entities.map(entity => {
    // One flight's motor for the three (each loop holds one of the 4 voices of « PC modeste »).
    if (entity.id === 'plan-stairs-cage-volee-2') return { ...entity, soundGain: 0.5, soundReach: 6, soundEvents: { start: 'son-tapis-depart', run: 'son-tapis-marche', stop: 'son-tapis-arret' } } as Entity;
    if (entity.id === 'bouton-rouge') return { ...entity, soundCues: { ...entity.soundCues, click: 'son-bouton-relais' } } as Entity;
    return entity;
  }) }),
} satisfies ComplexePart;
