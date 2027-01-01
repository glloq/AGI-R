// Complexe, lot MURET-1 (greg 2026-12-25: low walls made like much taller skirting boards): two low
// walls on ZIA's storey, between the exit and the duct. The brick one, 1 m high, turns a corner; the
// wooden one, 50 cm high, runs askew (materials: lot MURET-2, greg 2026-12-26). R-01 stops against both, neither counts as an object.
// Question 3192 (docs/206): the brick one has a slot in its first part and a low passage in the second.
import { UP, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  routes: [
    { id: 'muret-angle', profile: 'barrier', kind: 'low-wall', color: 'white', finish: { material: 'brick' }, radius: 0.1, height: 1, solid: true, openings: [{ at: 0.45, width: 0.5, from: 0.4, to: 0.5 }, { at: 1.35, width: 0.5, from: 0, to: 0.33 }], points: [[7.4, UP, 4.8, 3], [6.5, UP, 4.8, 3], [6.5, UP, 3.9, 3]] },
    { id: 'muret-biais', profile: 'barrier', kind: 'low-wall', color: 'yellow', finish: { material: 'wood' }, radius: 0.05, height: 0.5, solid: true, points: [[4.9, UP, 4.9, 3], [5.7, UP, 4.2, 3]] },
  ],
} satisfies ComplexePart;
