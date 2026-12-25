// Complexe, particles on anything (docs/175, greg 2026-12-24): nothing new is placed, objects already
// there let something out, one for each moment. A wall of the hall leaks steam all the time; the
// vacuum cleaner leaves dust behind it; the laser target throws sparks while it is lit; the first
// chair throws confetti while the button of the red room is on; the waving arm smokes when its clip
// says so (track « Débit des particules » in Animer). All set in Construire, « Particules ».
import type { Entity, Room } from '../../../../src/content/room';
import type { ParticleJet } from '../../../../src/content/particles';
import { localPoint } from '../../../../src/content/particle-place';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { WAVING_ARM, WAVING_CLIP } from './93-bras-anime';
import { ROBOTS } from './99-robots-mobiles';
import { LASER_TARGET } from './99-tir-laser';

export const CONFETTI_CHAIR = 'accueil-chaise-1';
export const CONFETTI_BUTTON = 'bouton-rouge';
/** Where the wall south of the hall leaks. */
export const LEAK = [7.7, 0.45, 6.925] as const;
/** The wall the leak is on, whatever its number in the plan. */
export const leakingWall = (room: Room) => room.entities.find(({ structure, position, size }) => structure === 'wall' && LEAK.every((value, k) => Math.abs(value - position[k]!) <= size[k]! / 2 + 0.01));

const jets: Readonly<Record<string, ParticleJet[]>> = {
  [ROBOTS.vacuum]: [{ kind: 'dust', at: [0, 0.2, -0.5], to: 'back' }],
  [LASER_TARGET]: [{ kind: 'sparks', at: [0, 0, 0], to: 'front', amount: 12, when: 'work' }],
  [CONFETTI_CHAIR]: [{ kind: 'confetti', at: [0, 0, 0], amount: 18, when: 'signal', on: CONFETTI_BUTTON }],
  [WAVING_ARM]: [{ kind: 'smoke', at: [0, 0.5, 0], when: 'clip' }],
};

export default {
  finish: room => {
    const wall = leakingWall(room);
    const clips = (room.animations?.clips ?? []).map(clip => clip.id !== WAVING_CLIP ? clip : { ...clip, tracks: [...clip.tracks, {
      id: `${WAVING_ARM}-fumee`, type: 'keys', targets: [WAVING_ARM], property: 'particles.flow', keys: [{ t: 0, v: 0 }, { t: 1, v: 1, ease: 'step' }],
    }] });
    return {
      ...room,
      entities: room.entities.map((entity): Entity => entity === wall ? { ...entity, particles: [{ kind: 'steam', ...localPoint(entity, LEAK), amount: 5 }] }
        : jets[entity.id] ? { ...entity, particles: jets[entity.id] } : entity),
      ...(room.animations ? { animations: { ...room.animations, clips } as NonNullable<Room['animations']> } : {}),
    };
  },
} satisfies ComplexePart;
