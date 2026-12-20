// Lot TAPIS-37 (note 37 de greg, docs/122) : un conduit à tapis roulant qui monte, descend et tourne
// dans un virage relevé.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { DUCT_BANK } from '../src/content/duct-belt';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

/** Un conduit en L : il part au sol, monte de 50 cm sur son premier côté, tourne, finit fermé. */
const beltDuct = (belt: number | undefined, levels: [number, number, number] = [0, 0.5, 0.5]) => floorPlanSchema.parse({
  ...singleRoomPlan(10, 8),
  ducts: [{ id: 'tapis', points: [[-4, -2], [1, -2], [1, 3]], levels, incline: true, capped: [false, true], ...(belt === undefined ? {} : { belt }) }],
});

const conveyors = (entities: ReturnType<typeof floorPlanEntities>) => entities.filter(item => item.mechanism?.type === 'conveyor');

describe('conduit à tapis roulant (TAPIS-37)', () => {
  it('sans tapis, rien ne change', () => {
    expect(conveyors(floorPlanEntities(beltDuct(undefined)))).toEqual([]);
  });

  it('pose un tapis sur chaque plat, porte la pente et relève le virage', () => {
    const plan = beltDuct(0.8);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const belts = conveyors(entities);
    // La pente du premier côté devient le tapis qui monte, vers +x.
    const climb = belts.find(item => item.id === 'plan-duct-tapis-climb-1')!;
    expect(climb).toMatchObject({ shape: 'ramp', slope: '+x', mechanism: { axis: 'x', speed: 0.8 } });
    // Les plats : le début (au sol, sur la tôle), le coin des deux côtés, la fin vers +z.
    const flats = belts.filter(item => item.id.includes('-belt-'));
    expect(flats.some(item => (item.mechanism as { axis: string }).axis === 'z' && (item.mechanism as { speed: number }).speed === 0.8)).toBe(true);
    // Au coin (1, -2), les deux tapis le couvrent : R-01 est porté dans le tournant.
    const over = flats.filter(item => Math.abs(item.position[0] - 1) <= item.size[0] / 2 + 1e-6 && Math.abs(item.position[2] + 2) <= item.size[2] / 2 + 1e-6);
    expect(over.map(item => (item.mechanism as { axis: string }).axis).sort()).toEqual(['x', 'z']);
    expect(new Set(over.map(item => item.size[1])).size).toBe(2);
    // Virage relevé : contre le mur d'en face (+x) et contre le mur extérieur (-z).
    const banks = entities.filter(item => item.id.startsWith('plan-duct-tapis-bank-'));
    expect(banks.map(item => item.slope).sort()).toEqual(['+x', '-z']);
    for (const bank of banks) expect(bank).toMatchObject({ shape: 'ramp', solid: false });
    expect(banks.find(item => item.slope === '+x')!.position[0]).toBeCloseTo(1 + 0.3 - DUCT_BANK.depth / 2);
    // Sur la moitié extérieure du coin seulement : le virage épouse l'angle extérieur.
    expect(banks.find(item => item.slope === '+x')!.position[2]).toBeCloseTo(-2.15);
    expect(() => roomSchema.parse(floorPlanRoom(plan, 'tapis', 'Tapis'))).not.toThrow();
  });

  it('à l’envers, tout tourne dans l’autre sens et le virage se relève de l’autre côté', () => {
    const entities = floorPlanEntities(beltDuct(-0.8));
    expect(entities.find(item => item.id === 'plan-duct-tapis-climb-1')!.mechanism).toMatchObject({ speed: -0.8 });
    const banks = entities.filter(item => item.id.startsWith('plan-duct-tapis-bank-'));
    // Venant de +z vers le coin, il est porté contre le mur -z, puis repart vers -x : le mur extérieur est +x.
    expect(banks.map(item => item.slope).sort()).toEqual(['+x', '-z']);
  });

  it('porte R-01 replié, sans qu’il touche aux commandes : il monte, prend le virage et file vers le bout', async () => {
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(beltDuct(1.4), 'tapis', 'Tapis');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -3.7;
    world.player[2] = -2;
    // Face au sens du tapis (+x) : le virage le fait pivoter avec lui, face à +z (TAPIS-37b).
    world.heading = -Math.PI / 2;
    let highest = 0;
    for (let i = 0; i < 900 && world.player[2] < 2; i++) {
      world.step(0, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect(highest).toBeGreaterThan(0.45);
    expect(world.player[2]).toBeGreaterThan(2);
    expect(Math.abs(world.player[0] - 1)).toBeLessThan(0.3);
    expect(Math.cos(world.heading)).toBeLessThan(-0.97);
  });

  it('à l’envers, le ramène du bout fermé jusqu’en bas de la pente, à la bouche', async () => {
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(beltDuct(-1.4), 'tapis', 'Tapis');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = 1;
    world.player[1] = 0.51;
    world.player[2] = 2.5;
    for (let i = 0; i < 900 && world.player[0] > -3.5; i++) world.step(0, 0, 1 / 30);
    expect(world.player[0]).toBeLessThan(-3.5);
    expect(world.player[1]).toBeLessThan(0.05);
  });
});
