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
    // Two walls, one piece each from the flat floor before the slope to the flat roof after it
    // (CONDUITS-20), the roof, the slab under it and its plate (the duct's own floor, CONDUITS-13).
    expect(slanted.map(item => item.label.split(' ·')[0]).sort()).toEqual(['Paroi en pente', 'Paroi en pente', 'Rampe intérieures', 'Socle en pente', 'Toit en pente']);
    // The walls start on the ground and end over the edge of the slab, 5 cm under the floor (CONDUITS-28).
    for (const item of slanted) expect(item.shear!.rise).toBeCloseTo(item.label.startsWith('Paroi') ? 0.95 : 1, 6);
    for (const wall of slanted.filter(item => item.label.startsWith('Paroi'))) {
      expect(wall.shear!.bends!.bottom).toHaveLength(1);
      expect(wall.shear!.bends!.top).toHaveLength(1);
    }
    const roof = slanted.find(item => item.label.startsWith('Toit'))!;
    expect(roof.solid).toBe(false);
    expect(roof.shear!.top).toBeUndefined();
    expect(ramp.surface).toBeDefined();
    // Coming down along the duct: the same pieces, mirrored, still a valid room.
    const down = floorPlanSchema.parse({ ...singleRoomPlan(10, 8), ducts: [{ id: 'conduit-1', points: [[-3, 0], [3, 0]], levels: [1, 0], incline: true, capped: [true, false] }] });
    const mirrored = floorPlanEntities(down).filter(item => item.shear);
    expect(mirrored).toHaveLength(5);
    expect(mirrored.find(item => item.label.startsWith('Toit'))!.shear!.rise).toBeCloseTo(-1, 1);
    expect(() => roomSchema.parse(floorPlanRoom(down, 'pente', 'Pente'))).not.toThrow();
    expect(() => roomSchema.parse(floorPlanRoom(plan, 'pente', 'Pente'))).not.toThrow();
  });

  it('dessine le toit incliné : son dessus monte de toute la hauteur, sa normale penche', () => {
    const roof = floorPlanEntities(sloping([0, 1])).find(item => item.shear && item.label.startsWith('Toit'))!;
    const top = surfacePatches(roof).find(patch => patch.face === 'top')!;
    const ys = Array.from({ length: top.positions.length / 3 }, (_, index) => [top.positions[index * 3]!, top.positions[index * 3 + 1]!] as const);
    const low = ys.filter(([x]) => x < 0).map(([, y]) => y);
    const high = ys.filter(([x]) => x > 0).map(([, y]) => y);
    expect(Math.max(...high) - Math.max(...low)).toBeCloseTo(1, 1);
    // Its far end leans; the near one is flat, over R-01's back before the slope.
    expect(top.normals[top.normals.length - 3]).toBeLessThan(0);
    expect(top.normals[top.normals.length - 2]).toBeGreaterThan(0.9);
  });

  it('jamais de marches (greg 2026-12-20) : une rampe ouverte dessous jusqu’à 60 cm par mètre ; au-delà, à descendre seulement (CONDUITS-17)', () => {
    const steep = sloping([0, 2]);
    expect(sideClimb(steep.ducts[0]!, 0)!.stairs).toBe(false);
    expect(floorPlanEntities(steep).find(item => item.id === 'plan-duct-conduit-1-climb-1')).toMatchObject({ shape: 'ramp', open: true });
    expect(() => roomSchema.parse(floorPlanRoom(steep, 'pente', 'Pente'))).not.toThrow();
    expect(floorPlanEntities(sloping([0, 2], 2)).find(item => item.id === 'plan-duct-conduit-1-climb-1')).toMatchObject({ shape: 'ramp', open: true, physics: { material: 'oily' } });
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

describe('côtés propres d’une pente (CONDUITS-13, greg 2026-12-21)', () => {
  it('une paroi au sol plat sous un toit qui monte : trapèze, bas à plat, haut incliné, traits le long des bords', () => {
    const wall = { surface: { material: 'brushed-metal' as const }, position: [0, 0.205, 0] as [number, number, number], size: [0.35, 0.41, 0.05] as [number, number, number], shear: { axis: 'x' as const, rise: 0, top: 0.06 } };
    const side = surfacePatches(wall as never).find(patch => patch.face === 'south')!;
    const corners = Array.from({ length: side.positions.length / 3 }, (_, i) => [side.positions[i * 3]!, side.positions[i * 3 + 1]! + 0.205] as const);
    const bottoms = corners.filter(([, y]) => y < 0.2).map(([, y]) => y);
    for (const y of bottoms) expect(y).toBeCloseTo(0, 5);
    const tops = corners.filter(([, y]) => y > 0.2);
    expect(Math.max(...tops.map(([, y]) => y))).toBeCloseTo(0.41, 5);
    expect(Math.min(...tops.map(([, y]) => y))).toBeCloseTo(0.35, 5);
    // Each vertex: its height above the bottom edge and under the top edge (0 on its own edge).
    for (let i = 0; i < corners.length; i++) expect(Math.min(side.edges![i * 2]!, side.edges![i * 2 + 1]!)).toBeCloseTo(0, 5);
  });

  it('ses voisins la voient par une tranche à chaque bout, à sa hauteur là : plus de bandes cassées', async () => {
    const { shellOf } = await import('../src/rendering/ink-feet');
    const boxes = shellOf([{ structure: 'wall', position: [0, 0.67, 0], size: [5.3, 1.34, 0.05], shear: { axis: 'x', rise: 1, top: 0.93 } }]);
    expect(boxes).toHaveLength(2);
    expect(boxes[0]!.min[1]).toBeCloseTo(0, 5);
    expect(boxes[0]!.max[1]).toBeCloseTo(0.41, 5);
    expect(boxes[1]!.min[1]).toBeCloseTo(1, 5);
    expect(boxes[1]!.max[1]).toBeCloseTo(1.34, 5);
  });
});
