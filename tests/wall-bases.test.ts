import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities } from '../src/content/floor-plan';
import { planElementLabel, planElementOf } from '../src/content/floor-plan-element';
import { collisionBodies } from '../src/content/collision-bodies';
import { pickHit } from '../src/runtime/editor-pick';
import { floorPlanSchema, type Entity, type FloorPlan } from '../src/content/room';
import { wallBaseRuns, wallPieces, type WallBase } from '../src/content/wall-bases';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const wood: WallBase = { height: 1, finish: { material: 'wood', tint: '#8f6544' } };
const plan = (wallBases: WallBase[], doors: object[] = [], extra: object = {}): FloorPlan => floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.1, doors, rooms: [{ id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 3, ...finish, wallBases, ...extra }],
});
const panels = (made: FloorPlan) => floorPlanEntities(made).filter(entity => entity.id.startsWith('plan-wallbase-'));
/** Its pieces: [width, height, depth, x, y, z]. */
const pieces = (made: FloorPlan, line = false) => collisionBodies(panels(made).filter(entity => entity.id.includes('-line') === line).map(entity => ({ ...entity, solid: true })))
  .map(({ size, position }) => [...size, ...position].map(value => Math.round(value * 1000) / 1000));

describe('bas de mur d’une pièce (question 3191)', () => {
  it('habille les quatre murs du sol à sa hauteur, sans rien heurter', () => {
    const made = plan([wood]);
    expect(panels(made)).toHaveLength(1);
    expect(panels(made)[0]).toMatchObject({ solid: false, structure: 'wall', surface: wood.finish, color: '#8f6544' });
    expect(pieces(made)).toEqual(expect.arrayContaining([[3.9, 1, 0.006, 2, 0.5, 0.053], [3.9, 1, 0.006, 2, 0.5, 2.947], [0.006, 1, 2.9, 0.053, 0.5, 1.5], [0.006, 1, 2.9, 3.947, 0.5, 1.5]]));
    expect(checkFloorPlan(made)).toEqual([]);
  });

  it('se coupe tout seul à une porte et à son encadrement, et passe au-dessus d’un passage bas', () => {
    const doors = [{ id: 'porte', x: 2, z: 0, kind: 'door', width: 0.9, look: 'wood', frame: 'wood' }, { id: 'bas', x: 2, z: 3, kind: 'crawl', width: 0.8, height: 0.55 }];
    const north = pieces(plan([{ ...wood, sides: ['north'] }], doors));
    // 0.05 → 2 - 0.45 - 0.07 and the same on the other side.
    expect(north.map(([width]) => width)).toEqual([1.43, 1.43]);
    const south = pieces(plan([{ ...wood, sides: ['south'] }], doors));
    expect(south.map(([width, height]) => [width, height])).toEqual([[1.55, 1], [0.8, 0.45], [1.55, 1]]);
  });

  it('un filet le long du haut, coupé aux mêmes endroits', () => {
    const made = plan([{ ...wood, trim: '#ffffff' }], [{ id: 'porte', x: 2, z: 0, kind: 'door', width: 0.9 }]);
    expect(pieces(made, true)).toHaveLength(5);
    expect(pieces(made, true).every(([, height, , , y]) => height === 0.04 && y === 1)).toBe(true);
  });

  it('mur par mur, le dernier par-dessus les autres, et une partie d’un mur', () => {
    const tiles: WallBase = { height: 1.2, finish: { material: 'tiles' }, sides: ['north'], span: [1, 3] };
    const made = plan([wood, tiles]);
    expect(pieces(made).filter(([, height, , , , z]) => height === 1 && z === 0.053).map(([width]) => width)).toEqual([0.95, 0.95]);
    expect(pieces(made).filter(([, height]) => height === 1.2)).toEqual([[2, 1.2, 0.006, 2, 0.6, 0.053]]);
    expect(wallBaseRuns([wood, tiles], 'north', 0, 0, 4)).toEqual([{ index: 0, from: 0, to: 1 }, { index: 1, from: 1, to: 3 }, { index: 0, from: 3, to: 4 }]);
    expect(wallBaseRuns([wood, tiles], 'west', 0, 0, 3)).toEqual([{ index: 0, from: 0, to: 3 }]);
  });

  it('suit un sol surélevé, et ne dépasse pas le plafond', () => {
    expect(pieces(plan([wood], [], { raise: 0.3 })).every(([, , , , y]) => y === 0.8)).toBe(true);
    expect(pieces(plan([{ ...wood, height: 4 }])).every(([, height]) => height === 2.6)).toBe(true);
  });

  it('cliqué dans la vue, il désigne sa pièce', () => {
    const made = plan([{ ...wood, trim: '#ffffff' }]);
    for (const entity of panels(made)) {
      expect(planElementOf(made, entity)).toEqual({ kind: 'room', id: 'a', part: 'wall-base' });
      expect(planElementLabel(made, planElementOf(made, entity)!)).toBe('Bas de mur · A');
    }
  });

  it('laisse ce qui reste entre, sous et sur les trous', () => {
    expect(wallPieces(0, 4, 0, 1, [{ from: 1, to: 2, bottom: 0.4, top: 0.6 }])).toEqual([
      { from: 0, to: 1, low: 0, high: 1 }, { from: 1, to: 2, low: 0, high: 0.4 }, { from: 1, to: 2, low: 0.6, high: 1 }, { from: 2, to: 4, low: 0, high: 1 }]);
    expect(wallPieces(0, 4, 0, 1, [])).toEqual([{ from: 0, to: 4, low: 0, high: 1 }]);
  });
});

// greg 2027-01-01: one wall base is one entity, whose box covers the whole room and took every click in it.
it('lets the clicks inside the room through, and is chosen where it is drawn', () => {
  const made = plan([{ ...wood, trim: '#222222' }], [], { skirting: 'painted' });
  const chair = { id: 'chair', position: [2, 0.4, 1.5], size: [0.5, 0.8, 0.5] } as unknown as Entity;
  // The ceiling and the near wall are cut away in the Lab; the camera looks down into the room.
  const entities = [...floorPlanEntities(made).filter(entity => entity.structure !== 'ceiling'), chair];
  const from = [2, 6, 2.5] as const;
  const at = (x: number, y: number, z: number) => pickHit({ entities }, from, [x - from[0], y - from[1], z - from[2]])?.entity.id;
  expect(at(2, 0.8, 1.5)).toBe('chair');
  expect(at(1, 0, 1)).toBe('plan-floor-a');
  expect(at(2, 0.5, 0.05)).toMatch(/^plan-wallbase-a-1-1$/);
  expect(at(2, 1.8, 0.05)).toMatch(/^plan-wall/);
  expect(at(2, 1.8, 0.05)).not.toMatch(/wallbase/);
});
