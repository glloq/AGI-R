import { describe, expect, it } from 'vitest';
import { applyFloorPlan, applyRoomTheme, checkFloorPlan, doorPlacement, floorPlanEntities, floorPlanRoom, moveRoom, moveWall, officeFloorPlan, ROOM_THEMES, slideOpening, wallAt, wallRuns } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { type Entity, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const box = (entity: Entity) => ({
  min: entity.position.map((value, axis) => value - entity.size[axis]! / 2),
  max: entity.position.map((value, axis) => value + entity.size[axis]! / 2),
});
const blocked = (entities: readonly Entity[], x: number, y: number, z: number) => entities.some(entity => {
  if (!entity.solid) return false;
  const { min, max } = box(entity);
  return x > min[0]! && x < max[0]! && y > min[1]! && y < max[1]! && z > min[2]! && z < max[2]!;
});
const withKind = (kind: FloorPlan['doors'][number]['kind'], extra: Partial<FloorPlan['doors'][number]> = {}) => {
  const plan = officeFloorPlan();
  return { ...plan, doors: plan.doors.map(door => door.id === 'porte-pause' ? { ...door, kind, ...extra } : door) };
};

describe('ouvertures typées', () => {
  it('une porte a un battant fermé dans l’ouverture, qui monte sur son signal', () => {
    const entities = floorPlanEntities(withKind('door'));
    const leaf = entities.find(entity => entity.id === 'plan-door-porte-pause')!;
    expect(leaf.structure).toBe('door');
    expect(leaf.mechanism).toEqual({ type: 'door', travel: [0, expect.closeTo(1.995, 3), 0] });
    expect(blocked(entities, 2, 0.3, 1)).toBe(true);
    expect(entities.some(entity => entity.id === 'plan-lintel-porte-pause')).toBe(true);
  });

  it('une porte coulissante glisse le long du mur ; une arche n’a pas de linteau ; un passage bas laisse passer le robot', () => {
    const sliding = floorPlanEntities(withKind('sliding', { width: 1.2 })).find(entity => entity.id === 'plan-door-porte-pause')!;
    expect(sliding.mechanism).toEqual({ type: 'door', travel: [expect.closeTo(1.14, 2), 0, 0] });
    const arch = floorPlanEntities(withKind('arch', { width: 2, height: 2.5 }));
    expect(arch.some(entity => entity.id === 'plan-lintel-porte-pause')).toBe(false);
    expect(blocked(arch, 2, 2.4, 1)).toBe(false);
    const crawl = floorPlanEntities(withKind('crawl', { width: 0.6, height: 0.55 }));
    expect(blocked(crawl, 2, 0.3, 1)).toBe(false);
    expect(blocked(crawl, 2, 0.8, 1)).toBe(true);
  });

  it('les réglages et les liaisons d’une porte survivent à la reconstruction ; un passage retire ses liaisons', () => {
    const room = floorPlanRoom(withKind('door'), 'etage', 'Étage');
    const button = createPiece(room, 'switch', 1, 0);
    const wired = roomSchema.parse({ ...room, entities: [...room.entities, button], links: [{ from: button.id, to: 'plan-door-porte-pause', input: 'in' }] });
    const moved = slideOpening(wired.floorPlan!, 'porte-pause', 2.6);
    const rebuilt = applyFloorPlan(wired, moved);
    expect(rebuilt.links).toHaveLength(1);
    expect(rebuilt.entities.find(entity => entity.id === 'plan-door-porte-pause')!.position[0]).toBeCloseTo(2.6, 6);
    const passage = applyFloorPlan(wired, withKind('passage'));
    expect(passage.links).toHaveLength(0);
    expect(passage.entities.some(entity => entity.id === 'plan-door-porte-pause')).toBe(false);
  });
});

describe('déplacer les murs, les pièces et les ouvertures', () => {
  it('trouve les murs droits et celui sous le pointeur', () => {
    const runs = wallRuns(officeFloorPlan());
    // The corridor's north wall is one straight wall of 16 m (four offices and their doors).
    expect(runs).toContainEqual({ axis: 'x', line: -1, from: -8, to: 8 });
    expect(wallAt(officeFloorPlan(), -4.1, -3)).toEqual({ axis: 'z', line: -4, from: -5, to: -1 });
    expect(wallAt(officeFloorPlan(), -6, -3)).toBeUndefined();
  });

  it('un mur partagé déplacé agrandit une pièce et réduit sa voisine ; ses portes le suivent', () => {
    const plan = officeFloorPlan();
    const between = moveWall(plan, { axis: 'z', line: -4, from: -5, to: -1 }, -3.5);
    expect(between.rooms.find(room => room.id === 'bureau-1')!.width).toBeCloseTo(4.5, 6);
    const second = between.rooms.find(room => room.id === 'bureau-2')!;
    expect([second.x, second.width]).toEqual([-3.5, 3.5]);
    expect(checkFloorPlan(between)).toEqual([]);
    // The corridor's north wall moved 0.5 m north: offices shallower, corridor deeper, doors along.
    const corridor = moveWall(plan, { axis: 'x', line: -1, from: -8, to: 8 }, -1.5);
    expect(corridor.rooms.find(room => room.id === 'couloir')!.depth).toBeCloseTo(2.5, 6);
    expect(corridor.rooms.find(room => room.id === 'bureau-3')!.depth).toBeCloseTo(3.5, 6);
    expect(corridor.doors.filter(door => door.z === -1.5)).toHaveLength(4);
    expect(checkFloorPlan(corridor)).toEqual([]);
    expect(() => moveWall(plan, { axis: 'z', line: -4, from: -5, to: -1 }, -7.5)).toThrow(/moins de 1 m/);
  });

  it('une pièce déplacée emporte les ouvertures de ses murs ; une ouverture glisse sans quitter son mur', () => {
    const plan = officeFloorPlan();
    const moved = moveRoom({ ...plan, rooms: plan.rooms.filter(room => room.id !== 'reserve'), doors: plan.doors.filter(door => door.id !== 'porte-reserve') }, 'pause', 1, 1);
    expect(moved.doors.find(door => door.id === 'porte-pause')).toMatchObject({ x: 3, z: 1 });
    const slid = slideOpening(plan, 'porte-bureau-1', -20);
    const door = slid.doors.find(item => item.id === 'porte-bureau-1')!;
    expect(door.x).toBeCloseTo(-8 + 0.45, 6);
    expect(doorPlacement(slid, door)).toBeDefined();
  });

  it('un thème de pièce applique ses finitions et reste modifiable', () => {
    const plan = applyRoomTheme(officeFloorPlan(), 'reserve', 'lab');
    const room = plan.rooms.find(item => item.id === 'reserve')!;
    expect(room.theme).toBe('lab');
    expect(room.floor).toEqual(ROOM_THEMES.lab.floor);
    expect(Object.keys(ROOM_THEMES)).toHaveLength(8);
  });
});
