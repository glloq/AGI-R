// Complexe, audio v2: the machine sounds and the composed click on the objects the plan and the kit made.
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export default {
  finish: room => ({ ...room, entities: room.entities.map(entity => {
    // One flight's motor for the three (each loop holds one of the 4 voices of « PC modeste »). The core
    // of the cage lets it through: heard alike on the three flights. Muffled on the first, it burst out
    // at full loudness on the second (greg 2026-12-24). As soft as the rub of any other belt.
    if (entity.id === 'plan-stairs-cage-volee-2') return { ...entity, soundGain: 0.17, soundReach: 6, soundTransmission: { wall: 1, openDoor: 1 }, soundEvents: { start: 'son-tapis-depart', run: 'son-tapis-marche', stop: 'son-tapis-arret' } } as Entity;
    // SONS-CACHES: the two other flights rubbed anyway (a conveyor's sound by default, hidden from Sons);
    // set silent here, they show in Sons at volume 0 and the stairwell keeps one motor as meant.
    if (entity.id === 'plan-stairs-cage-volee-1' || entity.id === 'plan-stairs-cage-volee-3') return { ...entity, soundGain: 0 } as Entity;
    if (entity.id === 'bouton-rouge') return { ...entity, soundCues: { ...entity.soundCues, click: 'son-bouton-relais' } } as Entity;
    return entity;
  }) }),
} satisfies ComplexePart;
