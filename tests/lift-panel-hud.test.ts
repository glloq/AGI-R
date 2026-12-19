// Lot ESC-4 : faux étages du panneau rangés sous les étages desservis quand ce sont des sous-sols.
import { expect, it } from 'vitest';
import { isBasement } from '../src/apps/lift-panel-hud';

it('reconnaît les sous-sols parmi les faux étages', () => {
  expect(['-1', '- 2', 'Sous-sol', 'SS1', 'Cave', 'Parking -1'].every(isBasement)).toBe(true);
  expect(['Toit', '5', 'Étage 7', 'Labo B'].some(isBasement)).toBe(false);
});
