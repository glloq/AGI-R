// Complexe, the tall hall south of the arrival room (PIECES-23, docs/205): one volume over two storeys, ZIA's
// storey looking down into it, and a room set 1.5 m up beside it without any storey for it. A duct
// climbs from its floor to ZIA's storey (CONDUITS-15, docs/212; its line is in the plan, commun.ts).
import { board } from '../../../demos/demo-kit';
import type { ComplexePart } from '../commun';

export default {
  entities: ({ add }) => {
    add(board('panneau-hall', 'Grand hall', [
      'Une seule pièce, 7,4 m de haut.',
      'Au nord, en haut : ZIA la voit',
      'depuis son étage (garde-corps).',
      'À l’est : un local posé à 1,5 m,',
      'sans étage : barrière et pale y tournent.',
      'Conduit, plateforme : étage de ZIA.',
      'Au sol : tapis à virage relevé.',
    ], [6, 1.3, 11.92], '-z', 1.4));
  },
} satisfies ComplexePart;
