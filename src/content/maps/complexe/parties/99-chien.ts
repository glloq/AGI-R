// Complexe, the robot dog (lot CHIEN-1, docs/201): it trots north of the way to the doors, never
// across it, in sight of the capsule. When R-01 comes near it waits, looks at it and gives its paw; it wags its aerial when
// R-01 leaves, and refuses with its head when R-01 stands in its way. Three ordinary reactions: its
// sheet (« Avec R-01 ») and « Orchestrer » show the same.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export const DOG_TEST = { dog: 'chien-hall', from: [5.9, 3], to: [4.2, 3] } as const;

export default {
  entities: ({ add }) => {
    add({
      ...travelling(createPiece({ entities: [] }, 'kit:quadruped', ...DOG_TEST.from)), id: DOG_TEST.dog, label: 'Robot chien (réagit à R-01)', yaw: 3,
      route: { points: [[-1.7, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 2 },
      companion: { range: 1.5, watch: true, wait: true },
    } as Entity);
  },
  reactions: [
    { id: 'chien-patte', label: 'Robot chien : donner la patte', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'arrives' }], do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'paw' }], rerun: 'restart' },
    { id: 'chien-antenne', label: 'Robot chien : remuer l’antenne', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'leaves' }], do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'wag' }], rerun: 'restart' },
    { id: 'chien-refus', label: 'Robot chien : refuser de la tête', when: [{ on: 'companion', entity: DOG_TEST.dog, event: 'blocked' }], do: [{ do: 'companion', entity: DOG_TEST.dog, gesture: 'refuse' }], rerun: 'restart' },
  ],
} satisfies ComplexePart;
