import { describe, expect, it } from 'vitest';
import { alongAxis, liftAxis, middleOf, nudged, onLevel, withCoordinate } from '../src/content/tube-points';

describe('points 3D des câbles et tuyaux (lot TR-1)', () => {
  it('un point sur une surface se lève selon sa normale, un point en l’air à la verticale', () => {
    expect(liftAxis([0, 0.04, 0, 3])).toBe(1);
    expect(liftAxis([0, 1, 0.04, 5])).toBe(2);
    expect(liftAxis([0, 1, 0])).toBe(1);
  });

  it('changer la hauteur au-dessus de sa surface le met en l’air ; glisser sur elle la garde', () => {
    expect(withCoordinate([1, 0.04, 2, 3], 1, 0.5)).toEqual([1, 0.5, 2]);
    expect(withCoordinate([1, 0.04, 2, 3], 0, 1.5)).toEqual([1.5, 0.04, 2, 3]);
    expect(withCoordinate([1, 0.04, 2, 3], 1, 0.04)).toEqual([1, 0.04, 2, 3]);
    expect(nudged([1, 1, 0.04, 5], 2, 0.05)).toEqual([1, 1, 0.09]);
    expect(nudged([1, 1, 0.04, 5], 1, -0.01)).toEqual([1, 0.99, 0.04, 5]);
  });

  it('le long d’un axe : le point de la droite le plus proche du rayon, sur la grille', () => {
    // A ray from in front, looking along −z at the height 1.23: the vertical through the origin meets it there.
    expect(alongAxis([0, 1.23, 5], [0, 0, -1], [0, 0.2, 0], 1)).toBe(1.25);
    expect(alongAxis([0, 1.23, 5], [0, 0, -1], [0, 0.2, 0], 1, 0)).toBe(1.23);
    // A ray along the axis itself: no answer.
    expect(alongAxis([0, 5, 0], [0, -1, 0], [0, 0, 0], 1)).toBeUndefined();
  });

  it('à sa hauteur : où le rayon perce le plan horizontal ; rien si le rayon est à plat ou part ailleurs', () => {
    expect(onLevel([0, 3, 0], [0.6, -0.8, 0], 1)).toEqual([1.5, 0]);
    expect(onLevel([0, 3, 0], [1, 0, 0], 1)).toBeUndefined();
    expect(onLevel([0, 3, 0], [0.6, 0.8, 0], 1)).toBeUndefined();
  });

  it('le « + » est au milieu de la partie', () => {
    expect(middleOf([[0, 0, 0, 3], [1, 0, 2, 3], [1, 1, 2]], 0)).toEqual([0.5, 0, 1]);
  });
});
