// Complexe, the robot dog (lot CHIEN-1, docs/201): it trots north of the way to the doors, never
// across it, in sight of the capsule. When R-01 comes near it waits, looks at it and gives its paw; it wags its aerial when
// R-01 leaves, and refuses with its head when R-01 stands in its way. Three ordinary reactions: its
// sheet (« Avec R-01 ») and « Orchestrer » show the same.
import { jointShare, jointTitle, QUADRUPED_JOINTS } from '../../../kit-joints';
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export const DOG_TEST = { dog: 'chien-hall', from: [5.9, 3], to: [4.2, 3], turn: 'chien-ecoute', modes: 'chien-modes', sulks: 'chien-boude', cross: 'Vexé' } as const;
/** « Vexé », and every mode but that one, as its sheet writes them (docs/238 § 4). */
const cross = { memory: DOG_TEST.modes, step: DOG_TEST.cross };

/** Keys of one of its joints, in degrees. */
const joint = (part: string, keys: readonly (readonly [t: number, value: number])[]) => {
  const travel = QUADRUPED_JOINTS.find(item => item.id === part)!;
  return { type: 'keys' as const, id: `chien-${part}`, label: jointTitle(travel), group: 'Robot chien', targets: [DOG_TEST.dog], property: 'model.part' as const, part, keys: keys.map(([t, value]) => ({ t, v: Math.round(jointShare(travel, value) * 1000) / 1000 })) };
};

export default {
  entities: ({ add }) => {
    add({
      ...travelling(createPiece({ entities: [] }, 'kit:quadruped', ...DOG_TEST.from)), id: DOG_TEST.dog, label: 'Robot chien (réagit à R-01)', yaw: 3,
      route: { points: [[-1.7, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 2, legs: [{ play: DOG_TEST.turn }] },
      companion: { range: 1.5, watch: true, wait: true },
      // Docs/238 § 4: in its way, R-01 vexes it for a while: it hardly turns its head any more.
      modes: DOG_TEST.modes, modeLimits: { [DOG_TEST.cross]: { 'tete-tourne': [-15, 15] } },
    } as Entity);
  },
  memories: [{ id: DOG_TEST.modes, label: 'Mode : Robot chien', kind: 'steps', values: ['Content', DOG_TEST.cross] }],
  // Docs/238: at the end of its way it listens, its head on one side (« Construire », « Arrivé au point 1 »).
  animations: {
    clips: [{
      id: DOG_TEST.turn, label: 'Chien : tend l’oreille', duration: 1.6, end: 'reset', role: 'move',
      tracks: [joint('tete-penche', [[0, 0], [0.3, 25], [0.8, 25], [1.1, -20], [1.6, 0]]), joint('antenne', [[0, 0], [0.2, 35], [0.4, -35], [0.6, 35], [0.8, 0]])],
    }, {
      id: DOG_TEST.sulks, label: 'Chien : boude', duration: 1.6, loop: 'loop', end: 'reset', role: 'behaviour', mode: DOG_TEST.cross,
      tracks: [joint('tete-leve', [[0, 25], [0.8, 32], [1.6, 25]]), joint('antenne', [[0, -40], [1.6, -40]])],
    }],
  },
  reactions: [
    { id: 'chien-patte', label: 'Robot chien : donner la patte', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'arrives' }], if: { mode: 'all', terms: [{ is: false, group: { mode: 'any', terms: [cross] } }] }, do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'paw' }], rerun: 'restart' },
    { id: 'chien-antenne', label: 'Robot chien : remuer l’antenne', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'leaves' }], do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'wag' }], rerun: 'restart' },
    { id: 'chien-refus', label: 'Robot chien : refuser de la tête', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'blocked' }], do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'refuse' }], rerun: 'restart' },
    { id: 'chien-vexe-patte', label: 'Robot chien (Vexé) : refuser de la tête', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'arrives' }], if: { mode: 'all', terms: [cross] }, do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'refuse' }], rerun: 'restart' },
    { id: 'chien-se-vexe', label: 'Robot chien : devient Vexé', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'blocked' }], if: { mode: 'all', terms: [{ memory: DOG_TEST.modes, step: 'Content' }] }, do: [{ do: 'set-memory', memory: DOG_TEST.modes, value: DOG_TEST.cross }], rerun: 'ignore' },
    { id: 'chien-boude-reaction', label: 'Robot chien : Vexé', when: [{ on: 'memory-step', ...cross }], do: [{ do: 'play', clip: DOG_TEST.sulks }, { do: 'wait-until', until: { mode: 'all', terms: [{ is: false, group: { mode: 'any', terms: [cross] } }] } }, { do: 'stop', clip: DOG_TEST.sulks }], rerun: 'restart' },
    { id: 'chien-pardonne', label: 'Robot chien : devient Content', when: [{ on: 'memory-step', ...cross }], do: [{ do: 'wait', seconds: 12 }, { do: 'if', if: { mode: 'all', terms: [cross] }, then: [{ do: 'set-memory', memory: DOG_TEST.modes, value: 'Content' }] }], rerun: 'restart' },
  ],
} satisfies ComplexePart;
