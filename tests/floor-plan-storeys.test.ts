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

  it('un étage vide (« + Étage ») : signalé tant qu’il n’a pas de pièce, sans rien construire', () => {
    const ground = floorPlanSchema.parse(singleRoomPlan(6, 5));
    const plan = withStorey({ ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }] }, 1, { ...ground, rooms: [] });
    expect(storeyCount(plan)).toBe(2);
    expect(storeyPlan(plan, 1).rooms).toHaveLength(0);
    expect(checkFloorPlan(plan)).toEqual(['Étage 1 : aucune pièce : dessinez-en une, ou retirez l’étage.']);
    expect(floorPlanEntities(plan).length).toBe(floorPlanEntities(ground).length);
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

describe('escalier entre deux étages (PL-6a)', () => {
  it('monte du sol du rez-de-chaussée au sol de l’étage ; trémie découpée dans les dalles ; garde-corps sur trois côtés', async () => {
    const { stairsShape } = await import('../src/content/floor-plan-storeys');
    const base = twoStoreys();
    const room = base.rooms[0]!;
    // Along +x from the west part of the room.
    const plan = floorPlanSchema.parse({ ...base, rooms: base.rooms.map(item => ({ ...item, width: 10 })), stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '+x' }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const shape = stairsShape(plan, plan.stairs[0]!);
    expect(shape.rise).toBeCloseTo(storeyElevation(plan, 1), 6);
    expect(shape.run).toBeGreaterThanOrEqual(shape.rise / 0.5 - 1e-6);
    const entities = floorPlanEntities(plan);
    const stairs = entities.find(entity => entity.id === 'plan-stairs-esc')!;
    expect(stairs).toMatchObject({ shape: 'stairs', slope: '+x', solid: false });
    expect(stairs.position[1] - stairs.size[1] / 2).toBeCloseTo(0, 6);
    expect(stairs.position[1] + stairs.size[1] / 2).toBeCloseTo(storeyElevation(plan, 1), 6);
    // No slab over the stairs: neither the ceiling under the storey nor its floor.
    const over = entities.filter(entity => (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && entity.position[1] > 1 && entity.position[1] < storeyElevation(plan, 1) + 0.5).filter(entity => {
      const [x, , z] = entity.position;
      const [w, , d] = entity.size;
      return x + w / 2 > shape.rect.x + 0.01 && x - w / 2 < shape.rect.x + shape.rect.width - 0.01 && z + d / 2 > shape.rect.z + 0.01 && z - d / 2 < shape.rect.z + shape.rect.depth - 0.01;
    });
    expect(over).toEqual([]);
    expect(entities.filter(entity => entity.id.startsWith('plan-stairs-esc-rail-'))).toHaveLength(3);
    const ids = entities.map(entity => entity.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('refusé sans étage au-dessus, ou s’il n’arrive dans aucune pièce', () => {
    const one = floorPlanSchema.parse({ ...floorPlanSchema.parse(singleRoomPlan(6, 5)), stairs: [{ id: 'esc', x: -2, z: 0, direction: '+x' }] });
    expect(checkFloorPlan(one).some(problem => problem.startsWith('Escalier esc : il n’y a pas d’étage'))).toBe(true);
    const base = twoStoreys();
    const room = base.rooms[0]!;
    const short = floorPlanSchema.parse({ ...base, stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '-x' }] });
    expect(checkFloorPlan(short).some(problem => problem.includes('arrivée'))).toBe(true);
  });
});
