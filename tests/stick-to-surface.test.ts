import { describe, expect, it } from 'vitest';
import { stuckPosition } from '../src/content/stick-to-surface';
import type { Entity } from '../src/content/room';

const box = (id: string, position: [number, number, number], size: [number, number, number], extra: Partial<Entity> = {}) =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra }) as Entity;

describe('coller à la surface (CONSTRUIRE-1)', () => {
  const floor = box('sol', [0, -0.075, 0], [6, 0.15, 6], { structure: 'floor' });
  const wall = box('mur', [3, 1.3, 0], [0.15, 2.6, 6], { structure: 'wall' });
  it('pose sur le sol puis contre le mur proche', () => {
    expect(stuckPosition(box('caisse', [2.2, 1, 0], [0.6, 0.6, 0.6]), [floor, wall])).toEqual([2.625, 0.3, 0]);
  });
  it('pose sur le dessus d’un objet', () => {
    const table = box('table', [-1, 0.375, 0], [1.2, 0.75, 0.8]);
    expect(stuckPosition(box('lampe', [-1, 2, 0], [0.2, 0.3, 0.2]), [floor, wall, table])).toEqual([-1, 0.9, 0]);
  });
  it('rien à faire : déjà posé et loin des murs', () => {
    expect(stuckPosition(box('caisse', [0, 0.3, 0], [0.6, 0.6, 0.6]), [floor, wall])).toBeUndefined();
  });
});
