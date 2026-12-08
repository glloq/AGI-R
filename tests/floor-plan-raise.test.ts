import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, doorClimbs, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** Two rooms (x −3..3 and 3..7, z −2.5..2.5), an opening at x = 3, z = 0; the east one raised. */
const raised = (raise: number, door: Partial<FloorPlan['doors'][number]> = {}): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base,
    rooms: [...base.rooms, { ...base.rooms[0]!, id: 'estrade', label: 'Estrade', x: 3, width: 4, raise }],
    doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage', width: 0.9, height: 2.1, ...door }],
  });
};

describe('sol de pièce surélevé (PL-10b-3a)', () => {
  it('schéma v67 : le sol monte, un seuil remplit l’ouverture, une rampe (≤ 30 cm) monte depuis la pièce basse', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(67);
    const plan = raised(0.3);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const floor = entities.find(item => item.id === 'plan-floor-estrade')!;
    expect(floor.position[1] + floor.size[1] / 2).toBeCloseTo(0.3, 6);
    const low = entities.find(item => item.id === 'plan-floor-piece-1')!;
    expect(low.position[1] + low.size[1] / 2).toBeCloseTo(0, 6);
    const sill = entities.find(item => item.id === 'plan-sill-porte-1')!;
    expect(sill.position[1] + sill.size[1] / 2).toBeCloseTo(0.3, 6);
    const ramp = entities.find(item => item.id === 'plan-step-porte-1-1')!;
    expect(ramp).toMatchObject({ shape: 'ramp', slope: '+x', solid: false });
    expect(ramp.size[1] / ramp.size[0]).toBeLessThanOrEqual(0.3);
    // In the low room, against the wall.
    expect(ramp.position[0] + ramp.size[0] / 2).toBeCloseTo(3 - plan.wall / 2, 6);
    const lintel = entities.find(item => item.id === 'plan-lintel-porte-1')!;
    expect(lintel.position[1] - lintel.size[1] / 2).toBeCloseTo(2.4, 6);
    expect(doorClimbs(plan)).toHaveLength(1);
  });

  it('au-dessus de 30 cm, des marches ; une porte à battant monte avec le seuil ; R-01 monte et entre', () => {
    const plan = raised(0.5, { kind: 'door', height: 2 });
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    expect(entities.find(item => item.id === 'plan-step-porte-1-1')).toMatchObject({ shape: 'stairs' });
    const leaf = entities.find(item => item.id === 'plan-door-porte-1')!;
    expect(leaf.position[1] - leaf.size[1] / 2).toBeCloseTo(0.5, 6);
    const zone = entities.find(item => item.id === 'plan-zone-porte-1')!;
    expect(zone.position[1] - zone.size[1] / 2).toBeCloseTo(0.5, 6);
    const world = new World(roomSchema.parse(floorPlanRoom(plan, 'estrade', 'Estrade')));
    world.player[0] = 0.5;
    world.player[1] = 0;
    world.player[2] = 0;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 400 && world.player[0] < 4.5; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(4.4);
    expect(world.player[1]).toBeCloseTo(0.5, 2);
  });

  it('refuse une porte qui dépasse alors le haut des murs, des marches sans la place, un conduit dans la pièce surélevée', () => {
    expect(checkFloorPlan(raised(0.75, { height: 2.1 })).join(' ')).toMatch(/posée sur un sol surélevé de 75 cm, dépasse/);
    // 1 m: stairs of 2 m into the west room, which is wide enough; a pillar in the way.
    const pillar = { ...raised(1, { height: 1.4 }), pillars: [{ id: 'p', x: 2, z: 0, size: 0.3 }] };
    expect(checkFloorPlan(floorPlanSchema.parse(pillar)).join(' ')).toMatch(/touche un pilier/);
    const narrow = floorPlanSchema.parse({ ...raised(1, { height: 1.4 }), rooms: [{ ...raised(1).rooms[0]!, x: 1.5, width: 1.5 }, raised(1).rooms[1]!] });
    expect(checkFloorPlan(narrow).join(' ')).toMatch(/n’a pas la place de sa volée de marches/);
    const ducted = floorPlanSchema.parse({ ...raised(0.3), ducts: [{ id: 'c', points: [[4, -1.5], [6, -1.5]] }] });
    expect(checkFloorPlan(ducted).join(' ')).toMatch(/dont le sol est surélevé/);
  });

  it('« Appliquer » : ce qui est posé au sol de la pièce monte avec lui, le départ de R-01 aussi', () => {
    const flat = floorPlanRoom(raised(0.3, { height: 2 }), 'estrade', 'Estrade');
    const box = { id: 'caisse', label: 'Caisse', position: [5, 0.5, 1], size: [0.4, 0.4, 0.4], color: '#888888', solid: true };
    const sign = { id: 'panneau', label: 'Panneau', position: [5, 1.4, -2.4], size: [0.6, 0.4, 0.02], color: '#888888', solid: false };
    const room = roomSchema.parse({ ...flat, spawn: [5, 0.3, 0], entities: [...flat.entities, box, sign] });
    const higher = applyFloorPlan(room, raised(0.5, { height: 2 }));
    expect(higher.entities.find(item => item.id === 'caisse')!.position[1]).toBeCloseTo(0.7, 6);
    expect(higher.entities.find(item => item.id === 'panneau')!.position[1]).toBeCloseTo(1.4, 6);
    expect(higher.spawn[1]).toBeCloseTo(0.5, 6);
  });
});

describe('scène « Plan : sols surélevés » (PL-10b-3a)', () => {
  it('plan sans problème ; l’interrupteur est posé sur le sol du contrôle ; R-01 monte les marches et passe la porte', async () => {
    const { raisedFloorPlan, raisedFloorLabRoom } = await import('../src/content/raised-floor-lab');
    const { planElementOf } = await import('../src/content/floor-plan-element');
    expect(checkFloorPlan(floorPlanSchema.parse(raisedFloorPlan()))).toEqual([]);
    const room = roomSchema.parse(raisedFloorLabRoom());
    const lever = room.entities.find(item => item.id === 'interrupteur-controle')!;
    expect(lever.position[1] - lever.size[1] / 2).toBeGreaterThanOrEqual(0.75 - 1e-6);
    const plan = floorPlanSchema.parse(raisedFloorPlan());
    expect(planElementOf(plan, room.entities.find(item => item.id === 'plan-step-porte-controle-1')!)).toEqual({ kind: 'door', id: 'porte-controle' });
    expect(planElementOf(plan, room.entities.find(item => item.id === 'plan-sill-passage-estrade')!)).toEqual({ kind: 'door', id: 'passage-estrade' });
    const world = new World(room);
    world.player[0] = -1.5;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 600 && world.player[0] < 3; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(2.9);
    expect(world.player[1]).toBeCloseTo(0.75, 2);
  });
});
