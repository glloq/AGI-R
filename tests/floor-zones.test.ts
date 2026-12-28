import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities } from '../src/content/floor-plan';
import { planElementLabel, planElementOf } from '../src/content/floor-plan-element';
import { middleZone, newFloorZone, zoneLayers, type FloorZone } from '../src/content/floor-zones';
import { collisionBodies } from '../src/content/collision-bodies';
import { floorPlanSchema, currentRoomSchema, type FloorPlan } from '../src/content/room';
import { complexeRoom } from '../src/content/maps/complexe';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const rug: FloorZone = { x: 1, z: 0.5, width: 2, depth: 1, finish: { material: 'carpet', tint: '#b5303a' } };
const plan = (floorZones: FloorZone[], room: object = {}): FloorPlan => floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.1, doors: [], rooms: [{ id: 'a-1', label: 'A', x: 10, z: 20, width: 4, depth: 3, ...finish, floorZones, ...room }],
});
const sheets = (made: FloorPlan) => floorPlanEntities(made).filter(entity => entity.id.startsWith('plan-floorzone-'));
const near = (values: readonly number[]) => values.map(value => Math.round(value * 1e4) / 1e4);
const area = (made: FloorPlan, border: boolean) => collisionBodies(sheets(made).filter(entity => entity.id.endsWith('-border') === border).map(entity => ({ ...entity, solid: true })))
  .reduce((sum, body) => sum + body.size[0] * body.size[2], 0);

describe('zones de sol (question 3193)', () => {
  it('une feuille mince sur le sol, dans sa matière, que rien ne heurte et qui suit sa pièce', () => {
    const [sheet, ...rest] = sheets(plan([rug]));
    expect(rest).toEqual([]);
    expect(sheet).toMatchObject({ solid: false, structure: 'floor', surface: rug.finish, color: '#b5303a' });
    expect(near([...sheet!.position, ...sheet!.size])).toEqual([12, 0.0015, 21, 2, 0.003, 1]);
    expect(near(sheets(plan([rug], { x: 0, z: 0 }))[0]!.position)).toEqual([2, 0.0015, 1]);
    expect(checkFloorPlan(plan([rug]))).toEqual([]);
  });

  it('monte avec le sol d’une pièce surélevée, une seule fois dans une pièce haute', () => {
    expect(near(sheets(plan([rug], { elevation: 1.5 }))[0]!.position)).toEqual([12, 1.5015, 21]);
    expect(sheets(plan([rug], { height: 7 }))).toHaveLength(1);
  });

  it('s’arrête aux murs, et disparaît si elle est hors de la pièce', () => {
    const [sheet] = sheets(plan([{ ...rug, x: -1, z: -1, width: 9, depth: 9 }]));
    expect(near([...sheet!.position, ...sheet!.size])).toEqual([12, 0.0015, 21.5, 3.9, 0.003, 2.9]);
    expect(sheets(plan([{ ...rug, x: 40 }]))).toEqual([]);
  });

  it('suit les parties d’une pièce en L, sans trou entre elles', () => {
    const made = plan([{ ...rug, x: 0, z: 0, width: 9, depth: 9 }], { parts: [{ x: 14, z: 20, width: 2, depth: 1 }] });
    // 3.9 x 2.9 and the arm, open to the first part: 1.95 + the 5 cm it starts early.
    expect(area(made, false)).toBeGreaterThan(3.9 * 2.9 + 1.95 * 0.9 - 0.001);
    expect(area(made, false)).toBeLessThan(3.95 * 2.9 + 2 * 1);
  });

  it('une bordure prise à l’intérieur, d’une autre couleur', () => {
    const made = plan([{ ...rug, border: { width: 0.1, color: '#ffffff' } }]);
    expect(sheets(made).map(entity => [entity.id, entity.color])).toEqual([['plan-floorzone-a-1-1', '#b5303a'], ['plan-floorzone-a-1-1-border', '#ffffff']]);
    const level = complexeRoom(), bordered = { ...level, entities: [...level.entities, ...sheets(made)] };
    expect(currentRoomSchema.safeParse(bordered).error?.issues ?? []).toEqual([]);
    expect(area(made, false)).toBeCloseTo(1.8 * 0.8, 5);
    expect(area(made, true)).toBeCloseTo(2 - 1.8 * 0.8, 5);
  });

  it('la dernière par-dessus les autres seulement où elles se croisent', () => {
    const away = { ...rug, x: 0.1, z: 1.8, width: 0.5 };
    expect(zoneLayers([rug, away, { ...rug, x: 2 }, { ...rug, x: 2.5 }])).toEqual([0, 0, 1, 2]);
    expect(near(sheets(plan([rug, { ...rug, x: 2 }])).map(entity => entity.size[1]))).toEqual([0.003, 0.005]);
  });

  it('choisie dans la vue, elle mène à sa pièce', () => {
    const made = plan([{ ...rug, border: { width: 0.1, color: '#ffffff' } }]);
    for (const sheet of sheets(made)) {
      const element = planElementOf(made, sheet)!;
      expect(element).toEqual({ kind: 'room', id: 'a-1', part: 'floor-zone' });
      expect(planElementLabel(made, element)).toBe('Zone de sol · A');
    }
  });

  it('dessinée dans le niveau ou posée au milieu, mesurée depuis le coin de la pièce', () => {
    const room = plan([rug]).rooms[0]!;
    expect(newFloorZone(room, { x: 11, z: 21, width: 1, depth: 2 })).toMatchObject({ x: 1, z: 1, width: 1, depth: 2 });
    expect(middleZone(room, [room])).toMatchObject({ x: 1, z: 0.75, width: 2, depth: 1.5 });
  });

  it('Complexe : le tapis des fauteuils de l’accueil', () => {
    const sheet = complexeRoom().entities.find(entity => entity.id === 'plan-floorzone-accueil-1')!;
    expect(near([sheet.position[0], sheet.position[2]])).toEqual([4.55, 5.15]);
  });
});
