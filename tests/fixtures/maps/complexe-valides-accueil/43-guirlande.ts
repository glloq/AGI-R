// Complexe, a garland in the tall hall (docs/209): eighteen lamps of their own colour round the walls,
// all lit at once. With the others of the level that is more than the sixteen the engine used to light.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

const COLORS = ['#ff5a4a', '#ffa63d', '#ffe45c', '#6fe08a', '#4fb8ff', '#b987ff'];
const HEIGHT = 0.7;
/** Along the west, south and north walls (x, z). */
const PLACES: [number, number][] = [
  ...[11.6, 10.8, 10, 9.2, 8.4, 7.6].map((z): [number, number] => [0.2, z]),
  ...[0.7, 1.6, 2.5, 3.4, 4.3, 5.2, 6.1].map((x): [number, number] => [x, 11.8]),
  ...[5.2, 4.2, 3.2, 2.2, 1.2].map((x): [number, number] => [x, 7.2]),
];
export const GARLAND = PLACES.length;

export default {
  entities: ({ put }) => {
    PLACES.forEach(([x, z], index) => put('ceiling-light', `guirlande-${index + 1}`, `Guirlande · lampe ${index + 1}`, [x, z], {
      position: [x, HEIGHT, z], size: [0.12, 0.12, 0.12], color: COLORS[index % COLORS.length]!,
      mechanism: { style: 'bulb', intensity: 1, range: 2 },
    }));
  },
} satisfies ComplexePart;
