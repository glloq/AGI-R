// Complexe, lot PLATEFORMES-1 (note 40 of greg): a hole into the dark in a corner of the red room.
// Its own rule is « déconnexion » (the pits upstairs keep their checkpoints): a track touching it cuts R-01's link (HOST DISCONNECT), its
// head folds as it falls, and the level goes on from its start. Its sign blinks within a metre.
import type { ComplexePart } from '../commun';
import type { Entity } from '../../../room';

export const BLACK_HOLE = 'rouge-trou-noir';

export default {
  entities: ({ add }) => {
    add({ id: BLACK_HOLE, label: 'Trou noir', position: [12.4, 0.05, 0.6], size: [0.8, 0.1, 0.7], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true, fall: 'disconnect' } } as Entity);
  },
} satisfies ComplexePart;
