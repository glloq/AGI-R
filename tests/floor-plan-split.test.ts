import { describe, expect, it } from 'vitest';
import { checkFloorPlan, roomArea, roomRects, singleRoomPlan } from '../src/content/floor-plan';
import { interpretPartition, splitByWall } from '../src/content/floor-plan-ops';
import { regions } from '../src/content/plan-rects';
import { floorPlanSchema } from '../src/content/room';

/** One room 6 × 5 m: x −3..3, z −2.5..2.5. */
const room = () => singleRoomPlan(6, 5);

describe('un mur qui coupe une pièce en crée deux (PL-9)', () => {
  it('regions : un trait d’un bord à l’autre coupe un rectangle en deux, un trait libre ne coupe rien', () => {
    const square = [{ x: 0, z: 0, width: 4, depth: 4 }];
    expect(regions(square, [{ axis: 'z', line: 1, from: 0, to: 4 }])).toHaveLength(2);
    expect(regions(square, [{ axis: 'z', line: 1, from: 0, to: 3 }])).toHaveLength(1);
    // An L-shaped line closes a corner off.
    const corner = regions(square, [{ axis: 'z', line: 1, from: 0, to: 1 }, { axis: 'x', line: 1, from: 0, to: 1 }]);
    expect(corner.map(piece => piece.reduce((sum, item) => sum + item.width * item.depth, 0)).sort((a, b) => a - b)).toEqual([1, 15]);
  });

  it('un mur droit d’un mur à l’autre : deux pièces, la plus grande garde son id', () => {
    const plan = room();
    const result = interpretPartition(plan, [[1, -2.5], [1, 2.5]]);
    expect(result.kind).toBe('split');
    if (result.kind !== 'split') return;
    expect(result.plan.rooms).toHaveLength(2);
    expect(result.plan.partitions).toHaveLength(0);
    const [kept, made] = result.rooms.map(id => result.plan.rooms.find(item => item.id === id)!);
    expect(kept!.id).toBe(plan.rooms[0]!.id);
    expect(roomArea(kept!)).toBeCloseTo(20);
    expect(roomArea(made!)).toBeCloseTo(10);
    expect(made!.label).toBe('Pièce 2');
    expect(made!.floor).toEqual(kept!.floor);
    expect(result.id).toBe(made!.id);
    expect(checkFloorPlan(result.plan)).toEqual([]);
  });

  it('un mur en L qui ferme un coin : une pièce carrée et une pièce en L', () => {
    const result = interpretPartition(room(), [[1, -2.5], [1, 0.5], [3, 0.5]]);
    expect(result.kind).toBe('split');
    if (result.kind !== 'split') return;
    const made = result.plan.rooms.find(item => item.id === result.id)!;
    expect(roomRects(made)).toEqual([{ x: 1, z: -2.5, width: 2, depth: 3 }]);
    const kept = result.plan.rooms.find(item => item.id === result.room)!;
    expect(roomRects(kept)).toHaveLength(2);
    expect(roomArea(kept)).toBeCloseTo(24);
  });

  it('un bout posé à moins d’un demi-mur du mur de la pièce l’atteint', () => {
    expect(splitByWall(room(), [[1, -2.45], [1, 2.45]])).toMatchObject({ rooms: [expect.any(String), expect.any(String)] });
  });

  it('un mur qui ne ferme rien reste un mur intérieur', () => {
    const result = interpretPartition(room(), [[0, -2.5], [0, 0.5], [-2, 0.5]]);
    expect(result.kind).toBe('interior');
    expect(splitByWall(room(), [[0, -2.5], [0, 0.5]])).toBeUndefined();
  });

  it('refuse une pièce de moins de 50 cm', () => {
    const result = interpretPartition(room(), [[2.7, -2.5], [2.7, 2.5]]);
    expect(result).toMatchObject({ kind: 'invalid' });
  });

  it('les portes restent sur leur mur et suivent la pièce de leur côté', () => {
    const base = room();
    const plan = floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }], doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage' }] });
    const result = interpretPartition(plan, [[0, -2.5], [0, 2.5]]);
    expect(result.kind).toBe('split');
    if (result.kind !== 'split') return;
    expect(result.plan.doors.map(door => door.id)).toEqual(['porte-1']);
    expect(checkFloorPlan(result.plan)).toEqual([]);
  });

  it('un mur neuf qui ferme une zone avec un mur intérieur coupe la pièce ; la partie commune du mur intérieur devient le mur des deux pièces', () => {
    // An interior wall from the north wall down to z = 0.5 (x = 1); the new wall closes it east.
    const plan = floorPlanSchema.parse({ ...room(), partitions: [{ id: 'mur-1', points: [[1, -2.5], [1, 0.5], [0, 0.5]] }] });
    const result = interpretPartition(plan, [[1, 0.5], [3, 0.5]]);
    expect(result.kind).toBe('split');
    if (result.kind !== 'split') return;
    const made = result.plan.rooms.find(item => item.id === result.id)!;
    expect(roomRects(made)).toEqual([{ x: 1, z: -2.5, width: 2, depth: 3 }]);
    // The side along x = 1 is now a wall between the rooms; the stub west of it stays.
    expect(result.plan.partitions).toEqual([{ id: 'mur-1', points: [[1, 0.5], [0, 0.5]] }]);
    expect(checkFloorPlan(result.plan)).toEqual([]);
  });
});
