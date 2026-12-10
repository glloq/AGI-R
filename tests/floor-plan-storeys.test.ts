// Plan sur plusieurs étages (PL-5, docs/57 § 2.6) : un seul fichier, 3 étages au plus.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';

function twoStoreys(): FloorPlan {
  const ground = floorPlanSchema.parse(singleRoomPlan(6, 5));
  const room = ground.rooms[0]!;
  return floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [room, { ...room, id: 'haut', label: 'Bureau du haut', storey: 1 }],
  });
}

describe('étages (PL-5)', () => {
  it('un plan sans étages en a un seul ; les noms par défaut', () => {
    const plan = floorPlanSchema.parse(singleRoomPlan(6, 5));
    expect(storeyCount(plan)).toBe(1);
    expect(storeyLabel(plan, 0)).toBe('Rez-de-chaussée');
    expect(storeyLabel(plan, 1)).toBe('Étage 1');
    expect(storeyPlan(plan, 0).rooms).toHaveLength(1);
  });

  it('chaque étage est posé sur le plafond du dessous, sans face commune', () => {
    const plan = twoStoreys();
    expect(storeyElevation(plan, 0)).toBe(0);
    expect(storeyElevation(plan, 1)).toBeCloseTo(plan.height + 0.15 + 0.01, 6);
    const entities = floorPlanEntities(plan);
    const ids = entities.map(entity => entity.id);
    expect(new Set(ids).size).toBe(ids.length);
    const ceiling = entities.find(entity => entity.id === `plan-ceiling-${plan.rooms[0]!.id}`)!;
    const floor = entities.find(entity => entity.id === 'plan-floor-haut')!;
    const top = ceiling.position[1] + ceiling.size[1] / 2;
    const bottom = floor.position[1] - floor.size[1] / 2;
    expect(bottom).toBeGreaterThan(ceiling.position[1] - ceiling.size[1] / 2);
    expect(Math.abs(top - (floor.position[1] + floor.size[1] / 2))).toBeGreaterThan(0.005);
    // The upper storey's walls stand above the ground storey's.
    const walls = entities.filter(entity => entity.structure === 'wall');
    expect(walls.some(entity => entity.position[1] > plan.height)).toBe(true);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(() => floorPlanRoom(plan, 'deux-etages', 'Deux étages')).not.toThrow();
  });

  it('modifier un étage garde les autres ; un id déjà pris ailleurs reçoit un suffixe', () => {
    const plan = twoStoreys();
    const upper = storeyPlan(plan, 1);
    expect(upper.rooms.map(room => room.id)).toEqual(['haut']);
    const ground = plan.rooms[0]!;
    const edited = { ...upper, rooms: [...upper.rooms, { ...ground, x: ground.x + 20 }] };
    const merged = withStorey(plan, 1, edited);
    expect(merged.rooms.filter(room => room.storey === 1).map(room => room.id)).toEqual(['haut', `${ground.id}-e1`]);
    expect(merged.rooms.find(room => room.id === ground.id)!.storey).toBeUndefined();
    // Back to the same plan: unchanged.
    expect(withStorey(plan, 1, storeyPlan(plan, 1))).toEqual(plan);
  });

  it('au plus 3 étages ; un problème d’un étage est nommé avec lui', () => {
    const plan = twoStoreys();
    expect(floorPlanSchema.safeParse({ ...plan, storeys: [{ label: 'a' }, { label: 'b' }, { label: 'c' }, { label: 'd' }] }).success).toBe(false);
    const clash = { ...plan, rooms: [...plan.rooms, { ...plan.rooms[1]!, id: 'haut-2' }] };
    expect(checkFloorPlan(clash).every(problem => problem.startsWith('Étage : '))).toBe(true);
    expect(checkFloorPlan(clash).length).toBeGreaterThan(0);
  });
});
