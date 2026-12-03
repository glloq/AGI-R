import { describe, expect, it } from 'vitest';
import { tabStep } from '../src/apps/dom';

describe('onglets : pas au clavier (motif WAI-ARIA)', () => {
  it('les flèches font le tour, Début et Fin vont aux extrémités, toute autre touche est ignorée', () => {
    expect(tabStep('ArrowRight', 0, 3)).toBe(1);
    expect(tabStep('ArrowRight', 2, 3)).toBe(0);
    expect(tabStep('ArrowLeft', 0, 3)).toBe(2);
    expect(tabStep('ArrowLeft', 2, 3)).toBe(1);
    expect(tabStep('Home', 2, 3)).toBe(0);
    expect(tabStep('End', 0, 3)).toBe(2);
    expect(tabStep('Enter', 1, 3)).toBeUndefined();
    expect(tabStep('ArrowDown', 1, 3)).toBeUndefined();
  });
});
