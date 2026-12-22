// Complexe, wear on the ground (docs/149, greg 2026-12-22): where people walk, a shortcut of the few
// who know it, and the tracks a robot left on its daily way. Drawn like any floor line (Outils ›
// Marquage au sol › Usure au sol); none is in the way, none is part of a riddle.
import type { ComplexePart } from '../commun';

export default {
  routes: [
    // The hall: people go from one door of the east side to the other, and turn off towards the lift;
    // robots go from the capsule to that same way.
    { id: 'usure-passage', profile: 'floor-line', style: 'steps', width: 0.6, points: [[8.6, 1.75], [6.6, 1.75], [6.6, 5.2], [8.6, 5.2]] },
    { id: 'usure-sentier', profile: 'floor-line', style: 'steps', width: 0.25, points: [[6.6, 3.4], [4.8, 5], [4.8, 6.6]] },
    { id: 'usure-chenilles', profile: 'floor-line', style: 'tracks', width: 0.34, strength: 1, points: [[1.7, 3.6], [3.3, 3.6], [3.3, 5.2], [6.7, 5.2]] },
    // The dark room: pale dust, that a dark floor shows too, with sharp corners.
    { id: 'usure-poussiere', profile: 'floor-line', style: 'steps', width: 0.4, tint: '#c9bfa8', bend: 0, points: [[9.4, 5.25], [11, 5.25], [11, 4]] },
  ],
} satisfies ComplexePart;
