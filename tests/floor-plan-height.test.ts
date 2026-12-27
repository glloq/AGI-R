import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, roomHeight, singleRoomPlan, withRoomHeight, withRoomRaise } from '../src/content/floor-plan';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';

/** Two rooms side by side (x −3..3 and 3..7), a passage between, the east one at `height`. */
const twoRooms = (height?: number, lamps = false): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base,
    rooms: [{ ...base.rooms[0]!, lights: lamps }, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4, lights: lamps, ...(height ? { height } : {}) }],
    doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage', width: 1, height: 2.1 }],
  });
};
const top = (entity: { position: readonly number[]; size: readonly number[] }) => entity.position[1]! + entity.size[1]! / 2;

describe('hauteur des pièces (PL-15)', () => {
  it('schéma v69 : un plan v68 migre sans changement ; la hauteur de la pièce vaut celle du plan par défaut', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(69);
    const room = floorPlanRoom(twoRooms(), 'h', 'H');
    const migrated = roomSchema.parse(migrateRoom({ ...structuredClone(room), schemaVersion: 68 }));
    expect(migrated.floorPlan).toEqual(room.floorPlan);
    expect(roomHeight(twoRooms(), twoRooms().rooms[0])).toBe(2.6);
  });

  it('plafond, murs, linteau, piliers et lampes suivent la hauteur de leur pièce ; un mur commun monte au plus haut', () => {
    const plan = floorPlanSchema.parse({ ...twoRooms(4, true), pillars: [{ id: 'p', x: 5, z: 1, size: 0.3 }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const byId = (id: string) => entities.find(item => item.id === id)!;
    expect(top(byId('plan-ceiling-piece-1'))).toBeCloseTo(2.6 + 0.1, 1);
    expect(byId('plan-ceiling-piece-2').position[1]).toBeGreaterThan(4);
    expect(byId('plan-ceiling-piece-2').position[1]).toBeLessThan(4.2);
    const walls = entities.filter(item => item.id.startsWith('plan-wall-'));
    // The shared wall (x = 3) and the east room's outside walls rise to 4 m; the west room's stay at 2.6.
    expect(walls.filter(item => item.size[1] === 4).length).toBeGreaterThanOrEqual(4);
    expect(walls.filter(item => item.size[1] === 2.6).length).toBeGreaterThanOrEqual(3);
    expect(top(byId('plan-lintel-porte-1'))).toBeCloseTo(4, 6);
    expect(byId('plan-pillar-p').size[1]).toBe(4);
    const lights = entities.filter(item => item.structure === 'light' && item.label.includes('Est'));
    expect(lights.length).toBeGreaterThan(0);
    for (const light of lights) expect(light.position[1]).toBeGreaterThan(3.5);
  });

  it('withRoomHeight borne de 2 à 24 m et efface la valeur du plan ; une porte doit tenir sous le plafond le plus bas', () => {
    const plan = twoRooms();
    expect(withRoomHeight(plan, plan.rooms[1]!, 30).height).toBe(24);
    expect(withRoomHeight(plan, plan.rooms[1]!, 1).height).toBe(2);
    expect('height' in withRoomHeight(plan, { ...plan.rooms[1]!, height: 4 }, 2.6)).toBe(false);
    const low = floorPlanSchema.parse({ ...twoRooms(2), doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage', width: 1, height: 2.1 }] });
    expect(checkFloorPlan(low).join(' ')).toMatch(/plus haute que les murs \(2 m\)/);
    const cramped = floorPlanSchema.parse({ ...twoRooms(2), doors: [], rooms: twoRooms(2).rooms.map(room => room.id === 'piece-2' ? { ...room, raise: 1 } : room) });
    expect(checkFloorPlan(cramped).join(' ')).toMatch(/moins de 120 cm sous son plafond/);
  });

  it('le plafond s’adapte : un sol surélevé le remonte pour garder 1,20 m, une hauteur trop basse est relevée', () => {
    const plan = twoRooms(2);
    expect(withRoomRaise(plan, plan.rooms[1]!, 1)).toMatchObject({ raise: 1, height: 2.2 });
    expect(withRoomRaise(plan, plan.rooms[1]!, 0.5)).toMatchObject({ raise: 0.5, height: 2 });
    expect('raise' in withRoomRaise(plan, { ...plan.rooms[1]!, raise: 0.5 }, 0)).toBe(false);
    expect(withRoomHeight(plan, { ...plan.rooms[1]!, raise: 1 }, 2).height).toBe(2.2);
  });
});
