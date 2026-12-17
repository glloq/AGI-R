import { expect, test } from 'vitest';
import { inkBox, inkClasses, inkUnion } from '../src/rendering/ink-classes';

const at = (x: number, z: number) => inkBox({ position: [x, 0.5, z], size: [0.6, 1, 0.6] });

test('RENDU-1 : deux voisins ne partagent jamais une classe d’encre, deux objets éloignés oui', () => {
  const classes = inkClasses(new Map([['a', at(0, 0)], ['b', at(1, 0)], ['loin', at(8, 0)]]), 3);
  expect(classes).toEqual([['a', 'loin'], ['b']]);
});

test('RENDU-1 : au-delà du nombre de classes, un objet va où son plus proche voisin est le plus loin', () => {
  // Four props side by side, two classes: they alternate.
  const classes = inkClasses(new Map([['a', at(0, 0)], ['b', at(0.8, 0)], ['c', at(1.6, 0)], ['d', at(2.4, 0)]]), 2);
  expect(classes).toEqual([['a', 'c'], ['b', 'd']]);
});

test('RENDU-1 : la boîte d’un assemblage couvre tous ses membres', () => {
  const box = inkUnion(at(0, 0), at(2, 1));
  expect(box.min).toEqual([-0.3, 0, -0.3]);
  expect(box.max).toEqual([2.3, 1, 1.3]);
});
