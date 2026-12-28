// Complexe, question 3194 (docs/206): the three shapes of light of « Lampes », laid with one click each. The
// red room's door outlined in the hall, a line round the room set high, a ring on the wall of the tall hall.
import { shapedLight } from '../../../light-shapes';
import { floorPlanSchema } from '../../../room';
import { complexePlan, type ComplexePart } from '../commun';

const PLAN = floorPlanSchema.parse(complexePlan());

export default {
  routes: [
    shapedLight(PLAN, 'lueur-porte-rouge', { kind: 'door', door: 'porte-rouge', room: 'accueil' }, { color: 'red', radius: 0.015 }),
    shapedLight(PLAN, 'lueur-perche', { kind: 'room', room: 'perche', height: 2.2 }, { color: 'blue', radius: 0.015 }),
    shapedLight(PLAN, 'lueur-anneau', { kind: 'circle', radius: 0.6, face: 1 }, { color: 'warm', radius: 0.02 }, [0.08, 3.9, 9.5]),
  ],
} satisfies ComplexePart;
