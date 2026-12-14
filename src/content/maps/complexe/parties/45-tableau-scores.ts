// Complexe, lot Z-13: the score board on the south wall of ZIA's storey, dark until R-01 comes within
// 5 m (near the hatch), then the play's results; the code typed at the terminal lights it again (new
// random lines).
import { piece } from '../../../demos/demo-kit';
import { up, type ComplexePart } from '../commun';

export default {
  entities: ({ structure, add }) => {
    add(up(piece(structure, 'kit:video-conference-screen', 'tableau-scores', 'Tableau des scores', [7.4, 6.85], {
      screen: { show: 'scores', scores: { title: 'Résultats de R-01' } },
    }, 2), 1.3));
  },
  reactions: [
    { id: 'scores-sortie', label: 'Code accepté : les scores', once: true, when: [{ on: 'turns-on', entity: 'terminal' }], do: [{ do: 'scores', board: 'tableau-scores' }] },
  ],
} satisfies ComplexePart;
