// Complexe, CLERK (lot CLERK-1, docs/197): the clerk of transit at its counter, against the south
// wall of the hall, a few steps from the capsule. It holds the hatch of the duct to the dark room.
// Its file is the form of the west wall: refused at first, stamped once the button is pressed. Lot
// CLERK-2: seen from as far as the capsule, where the player sees its gestures over the counter;
// R-01 presents itself (E), the refusal says what is missing, and an animation of « Animer »
// moves its chest, its head and an arm when R-01 leaves: it looks for the next in line.
import { CLERK_JOINTS, jointShare, jointTitle } from '../../../../src/content/kit-joints';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const CLERK_TEST = { clerk: 'clerk-guichet', form: 'clerk-formulaire', hatch: 'plan-duct-conduit-sombre-hatch-1', clip: 'clerk-au-suivant', reaction: 'clerk-au-suivant-lance' } as const;
export const CLERK_AT: [number, number] = [1.43, 6.0];

/** Keys of one of its joints, in the unit « Animer » shows. */
const joint = (part: string, keys: readonly (readonly [t: number, value: number])[]) => {
  const travel = CLERK_JOINTS.find(item => item.id === part)!;
  return { type: 'keys' as const, id: `clerk-${part}`, label: jointTitle(travel), group: 'CLERK', targets: [CLERK_TEST.clerk], property: 'model.part' as const, part, keys: keys.map(([t, value]) => ({ t, v: Math.round(jointShare(travel, value) * 1000) / 1000 })) };
};

export default {
  entities: ({ put }) => {
    put('clerk', CLERK_TEST.clerk, 'CLERK, guichet des conduits', CLERK_AT, { mechanism: { range: 1.5, code: '0306', call: true, refusal: 'Dossier incomplet. Le formulaire de transit se remplit au bouton du mur ouest.' } }, 2);
    put('kit:wall-switch', CLERK_TEST.form, 'Formulaire de transit', [0.095, 4.72], { position: [0.095, 0.35, 4.72], mechanism: { type: 'switch', initial: false } }, 3);
  },
  links: [{ from: CLERK_TEST.form, to: CLERK_TEST.clerk, input: 'in' }, { from: CLERK_TEST.clerk, to: CLERK_TEST.hatch, input: 'in' }],
  reactions: [{ id: CLERK_TEST.reaction, label: 'CLERK : au suivant', when: [{ on: 'clerk', entity: CLERK_TEST.clerk, event: 'leaves' }], do: [{ do: 'play', clip: CLERK_TEST.clip }], rerun: 'restart' }],
  animations: {
    clips: [{
      id: CLERK_TEST.clip, label: 'CLERK : au suivant', duration: 3.6, end: 'reset',
      tracks: [
        joint('buste-monte', [[0, 0], [0.6, 0.3], [3, 0.3], [3.6, 0]]),
        joint('tete-tourne', [[0, 0], [0.8, -70], [1.5, -70], [2.3, 70], [3, 70], [3.6, 0]]),
        joint('tete-incline', [[0, 20], [0.8, 0], [3, 0], [3.6, 35]]),
        joint('epaule-gauche-leve', [[0, 33], [0.8, 120], [3, 120], [3.6, 33]]),
        joint('coude-gauche', [[0, 90], [0.8, 70], [1.2, 100], [1.6, 70], [2, 100], [2.4, 70], [3, 70], [3.6, 90]]),
        joint('pince-gauche', [[0, 8], [0.8, 34], [3, 34], [3.6, 8]]),
      ],
    }],
  },
} satisfies ComplexePart;
