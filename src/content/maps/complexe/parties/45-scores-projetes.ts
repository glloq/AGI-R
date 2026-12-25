// Complexe, the score board (lot Z-13) as big as a wall (greg 2026-12-25, docs/178): a projector on the
// ceiling of ZIA's storey throws the play's results on a canvas of its south wall, 4 m wide, over the duct. Dark
// until R-01 comes within 5 m (the terminal, the hatch); the code typed at the terminal lights it
// again (new random lines). The flat screen it replaces: tests/fixtures/maps/complexe-valides/.
import { piece } from '../../../demos/demo-kit';
import { up, type ComplexePart } from '../commun';

export const SCORES = 'scores-projecteur';

export default {
  entities: ({ structure, add }) => {
    add(up(piece(structure, 'kit:projection-screen', 'scores-toile', 'Toile des scores', [5.9, 6.88], { position: [5.9, 1.95, 6.88], size: [4.4, 2.5, 0.06] }, 2)));
    add(up(piece(structure, 'projector:ceiling-projector', SCORES, 'Vidéoprojecteur des scores', [5.9, 1], {
      position: [5.9, 3.7, 1], screen: { show: 'scores', scores: { title: 'Résultats de R-01' } }, projection: { width: 4, pitch: 16.5, format: '16:9', beam: true },
    })));
  },
  reactions: [
    { id: 'scores-sortie', label: 'Code accepté : les scores', once: true, when: [{ on: 'turns-on', entity: 'terminal' }], do: [{ do: 'scores', board: SCORES }] },
  ],
} satisfies ComplexePart;
