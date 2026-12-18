import { describe, expect, it } from 'vitest';
import { coneBox } from '../src/rendering/animation/view-cone';

// Lot OUTILS-3 (note 39 de greg) : le cône d'une caméra va jusqu'au sol et aux murs de sa pièce.
describe('cône de caméra coupé par sa pièce', () => {
  const plan = { height: 2.6, rooms: [{ id: 'a', x: 0, z: 0, width: 4, depth: 3 }, { id: 'b', x: 4, z: 0, width: 2, depth: 3, height: 3 }] };

  it('prend la boîte de la pièce de la caméra, du sol au plafond', () => {
    const box = coneBox(plan as never, [1, 2.3, 1])!;
    expect(box.min.map(value => +value.toFixed(2))).toEqual([-0.03, -0.03, -0.03]);
    expect(box.max.map(value => +value.toFixed(2))).toEqual([4.03, 2.63, 3.03]);
    expect(coneBox(plan as never, [5, 2.8, 1])!.max[1]).toBeCloseTo(3.03);
  });

  it('hors de toute pièce ou sans plan : pas de boîte (le cône garde sa portée)', () => {
    expect(coneBox(plan as never, [9, 1, 9])).toBeUndefined();
    expect(coneBox(undefined, [1, 1, 1])).toBeUndefined();
  });
});
