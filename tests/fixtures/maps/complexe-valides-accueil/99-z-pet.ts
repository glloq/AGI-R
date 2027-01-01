// Complexe, the Z-PET (lot Z-PET-1, docs/199): greg's toy on the floor of the hall, in front of the
// capsule. It wakes up and greets R-01, answers E, sulks when it is touched too much, calls R-01 when
// it goes and falls asleep. Its goodbye is an animation of « Animer » under the voice of its
// « Appeler »: a reaction of the level, seen in Orchestrer.
import { jointShare, jointTitle, Z_PET_JOINTS } from '../../../../src/content/kit-joints';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const Z_PET_TEST = { pet: 'z-pet-accueil', bye: 'z-pet-au-revoir', clip: 'z-pet-au-revoir-anime' } as const;
export const Z_PET_AT: [number, number] = [3.3, 3.25];

/** Keys of one of its joints, in the unit « Animer » shows. */
const joint = (part: string, keys: readonly (readonly [t: number, value: number])[]) => {
  const travel = Z_PET_JOINTS.find(item => item.id === part)!;
  return { type: 'keys' as const, id: `z-pet-${part}`, label: jointTitle(travel), group: 'Z-PET', targets: [Z_PET_TEST.pet], property: 'model.part' as const, part, keys: keys.map(([t, value]) => ({ t, v: Math.round(jointShare(travel, value) * 1000) / 1000 })) };
};
/** One ear waves while the other stays down. */
const wave = [[0, 0], [0.2, 27], [0.4, -10], [0.6, 27], [0.8, -10], [1, 27], [1.3, 0]] as const;

export default {
  entities: ({ put }) => {
    put('z-pet', Z_PET_TEST.pet, 'Z-PET', Z_PET_AT, { mechanism: { type: 'z-pet', range: 1.5 } }, 3);
  },
  reactions: [
    { id: Z_PET_TEST.bye, label: 'Z-PET : au revoir', when: [{ on: 'z-pet', entity: Z_PET_TEST.pet, event: 'leaves' }], do: [{ do: 'play', clip: Z_PET_TEST.clip }, { do: 'z-pet', entity: Z_PET_TEST.pet, gesture: 'call' }], rerun: 'restart' },
  ],
  animations: {
    clips: [{
      id: Z_PET_TEST.clip, label: 'Z-PET : au revoir', duration: 1.4, end: 'reset',
      tracks: [joint('oreille-droite', wave), joint('oreille-gauche', [[0, 0], [0.25, -15], [1.1, -15], [1.4, 0]]), joint('bascule', [[0, 0], [0.3, 6], [1.1, 6], [1.4, 0]])],
    }],
  },
} satisfies ComplexePart;
