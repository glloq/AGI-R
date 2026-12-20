// Lot CONDUITS-5 (docs/117, greg 2026-12-19) : un conduit qui monte en pente continue, murs et toit
// inclinés avec lui, au lieu d'une rampe ou de marches au milieu d'un côté sous un toit en escalier.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { climbGrade, sideClimb } from '../src/content/floor-plan-ducts';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { surfacePatches } from '../src/rendering/surfaces/patches';

const sloping = (levels: [number, number], length = 6) => floorPlanSchema.parse({
  ...singleRoomPlan(10, 8),
  ducts: [{ id: 'conduit-1', points: [[-3, 0], [-3 + length, 0]], levels, incline: true, capped: [false, true] }],
});

describe('conduit en pente continue (CONDUITS-5)', () => {
  it('monte sur tout le côté, sauf une largeur de conduit à chaque point', () => {
    const plan = sloping([0, 1]);
    const climb = sideClimb(plan.ducts[0]!, 0)!;
    expect(climb).toMatchObject({ start: -2.65, end: 2.65, low: 0, high: 1, stairs: false, incline: true });
    expect(climbGrade(climb)).toBeCloseTo(1 / 5.3);
    expect(checkFloorPlan(plan)).toEqual([]);
  });

  it('pose une seule rampe sur la pente, des murs et un toit inclinés, et la salle reste valide', () => {
    const plan = sloping([0, 1]);
    const entities = floorPlanEntities(plan);
    const ramp = entities.find(item => item.id === 'plan-duct-conduit-1-climb-1')!;
    expect(ramp).toMatchObject({ shape: 'ramp', slope: '+x', size: [5.3, 1, 0.6] });
    const slanted = entities.filter(item => item.shear);
    // Two walls and the roof over the slope, each sloping by the whole rise.
    expect(slanted.map(item => item.label.split(' ·')[0]).sort()).toEqual(['Paroi en pente', 'Paroi en pente', 'Toit en pente']);
    for (const item of slanted) expect(item.shear).toEqual({ axis: 'x', rise: 1 });
    expect(slanted.find(item => item.label.startsWith('Toit'))!.solid).toBe(false);
    expect(() => roomSchema.parse(floorPlanRoom(plan, 'pente', 'Pente'))).not.toThrow();
  });

  it('dessine le toit incliné : son dessus monte de toute la hauteur, sa normale penche', () => {
    const roof = floorPlanEntities(sloping([0, 1])).find(item => item.shear && item.label.startsWith('Toit'))!;
    const top = surfacePatches(roof).find(patch => patch.face === 'top')!;
    const ys = Array.from({ length: top.positions.length / 3 }, (_, index) => [top.positions[index * 3]!, top.positions[index * 3 + 1]!] as const);
    const low = ys.filter(([x]) => x < 0).map(([, y]) => y);
    const high = ys.filter(([x]) => x > 0).map(([, y]) => y);
    expect(Math.max(...high) - Math.max(...low)).toBeCloseTo(1);
    expect(top.normals[0]).toBeLessThan(0);
    expect(top.normals[1]).toBeGreaterThan(0.9);
  });

  it('jamais de marches (greg 2026-12-20) : une rampe ouverte dessous jusqu’à 60 cm par mètre, refus au-delà', () => {
    const steep = sloping([0, 2]);
    expect(sideClimb(steep.ducts[0]!, 0)!.stairs).toBe(false);
    expect(floorPlanEntities(steep).find(item => item.id === 'plan-duct-conduit-1-climb-1')).toMatchObject({ shape: 'ramp', open: true });
    expect(() => roomSchema.parse(floorPlanRoom(steep, 'pente', 'Pente'))).not.toThrow();
    expect(checkFloorPlan(sloping([0, 2], 2)).join(' ')).toContain('trop raide');
  });
});

describe('R-01 dans un conduit en pente continue (CONDUITS-5)', () => {
  it.each([['à sa hauteur', undefined], ['dans un conduit de 34 cm (le toit relevé avant la pente)', 0.34]] as const)('monte puis redescend à travers deux murs, replié, sans se bloquer, %s', async (_, height) => {
    const { World } = await import('../src/runtime/world');
    const { climbingDuctPlan } = await import('./fixtures/scenes/climbing-duct-lab');
    const input = climbingDuctPlan() as ReturnType<typeof climbingDuctPlan> & { ducts: { incline?: true }[] };
    const plan = floorPlanSchema.parse({ ...input, ducts: input.ducts.map(duct => ({ ...duct, incline: true, ...(height ? { height } : {}) })) });
    expect(checkFloorPlan(plan)).toEqual([]);
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -2.6;
    world.player[2] = 1.5;
    let highest = 0;
    for (let i = 0; i < 1200 && world.player[0] < 11.6; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect(highest).toBeGreaterThan(0.45);
    expect(world.player[0]).toBeGreaterThan(11.5);
  });
});

describe('bout surélevé sans rampe (CONDUITS-5)', () => {
  it('ne pose ni rampe ni marches devant un bout « sans rampe »', () => {
    const raised = (rampless?: [boolean, boolean]) => floorPlanSchema.parse({ ...singleRoomPlan(10, 8), ducts: [{ id: 'conduit-1', points: [[-3, 0], [3, 0]], levels: [0.6, 0.6], ...(rampless ? { rampless } : {}) }] });
    expect(floorPlanEntities(raised()).filter(item => /-ramp-\d$/.test(item.id))).toHaveLength(2);
    const bare = raised([true, true]);
    expect(checkFloorPlan(bare)).toEqual([]);
    expect(floorPlanEntities(bare).filter(item => /-ramp-\d$/.test(item.id))).toHaveLength(0);
  });
});

describe('pentes qui se suivent en ligne droite (CONDUITS-7)', () => {
  const chained = () => floorPlanSchema.parse({
    ...singleRoomPlan(10, 8),
    ducts: [{ id: 'conduit-1', points: [[-4, 0], [0, 0], [4, 0]], levels: [0, 0.3, 0.9], incline: true, capped: [false, true] }],
  });
  it('se rejoignent au point, sans palier : la pente douce passe à la plus raide', () => {
    const plan = chained();
    const [first, second] = [sideClimb(plan.ducts[0]!, 0)!, sideClimb(plan.ducts[0]!, 1)!];
    expect(first).toMatchObject({ start: -3.65, end: 0 });
    expect(second).toMatchObject({ start: 0, end: 3.65 });
    expect(climbGrade(second)).toBeGreaterThan(climbGrade(first));
    expect(checkFloorPlan(plan)).toEqual([]);
  });
  it('R-01 replié les monte d’un trait', async () => {
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(chained(), 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -4.6;
    world.player[2] = 0;
    for (let i = 0; i < 900 && world.player[0] < 3.4; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(3.3);
    expect(world.player[1]).toBeGreaterThan(0.8);
  });
});
