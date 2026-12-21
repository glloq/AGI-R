// Lot CONDUITS-8 (docs/117, greg 2026-12-20) : une grille piège au fond d'un conduit, qui cède quand
// R-01 roule dessus.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanLinks, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const trapped = (grate: boolean) => floorPlanSchema.parse({
  ...singleRoomPlan(10, 8),
  ducts: [{ id: 'conduit-1', points: [[-3, 0], [3, 0]], capped: [false, true], openings: [{ side: 0, at: 3, face: 'bottom', ...(grate ? { grate: true } : {}) }] }],
});

describe('grille piège (CONDUITS-8)', () => {
  it('pose une grille qui bascule vers le bas, et son capteur qui la commande', () => {
    const plan = trapped(true);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    expect(entities.find(item => item.id === 'plan-duct-conduit-1-opening-1-trap')).toMatchObject({ structure: 'door', solid: true, mechanism: { type: 'door', swing: { hinge: '-x', toward: '-y' } } });
    expect(entities.find(item => item.id === 'plan-duct-conduit-1-opening-1-sensor')).toMatchObject({ mechanism: { type: 'zone' } });
    expect(floorPlanLinks(plan)).toContainEqual({ from: 'plan-duct-conduit-1-opening-1-sensor', to: 'plan-duct-conduit-1-opening-1-trap' });
    // A plain hole has neither.
    expect(floorPlanEntities(trapped(false)).some(item => item.id.endsWith('-trap'))).toBe(false);
  });

  it('cède sous R-01 replié, qui tombe dans le noir (déconnexion)', async () => {
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(trapped(true), 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -4.2;
    world.player[2] = 0;
    for (let i = 0; i < 400 && world.disconnections === 0; i++) world.step(1, 0, 1 / 30);
    expect(world.disconnections).toBe(1);
  });

  it('posée en hauteur, tient fermée puis bascule : R-01 tombe dans la pièce dessous', async () => {
    const { World } = await import('../src/runtime/world');
    const plan = floorPlanSchema.parse({
      ...singleRoomPlan(12, 8),
      ducts: [{ id: 'conduit-1', points: [[-4, 0], [4, 0]], elevation: 0.6, capped: [false, true], openings: [{ side: 0, at: 5, face: 'bottom', grate: true, length: 1 }] }],
    });
    expect(checkFloorPlan(plan)).toEqual([]);
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -5.5;
    world.player[2] = 0;
    let highest = 0;
    for (let i = 0; i < 600; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
      if (highest > 0.5 && world.player[1] < 0.1) break;
    }
    expect(highest).toBeGreaterThan(0.5);
    expect(world.player[1]).toBeLessThan(0.1);
    expect(world.disconnections).toBe(0);
  });
});

describe('grille piège dans un seul sens (CONDUITS-14)', () => {
  const oneWay = (way: 1 | -1) => floorPlanSchema.parse({
    ...singleRoomPlan(12, 8),
    ducts: [{ id: 'conduit-1', points: [[-4, 0], [4, 0]], openings: [{ side: 0, at: 4, face: 'bottom', grate: true, length: 1, oneWay: way }] }],
  });
  const run = async (way: 1 | -1) => {
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(oneWay(way), 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -5.2;
    world.player[2] = 0;
    for (let i = 0; i < 500 && world.disconnections === 0 && world.player[0] < 3; i++) world.step(1, 0, 1 / 30);
    return world;
  };

  it('capteur avant la grille du côté d’où vient R-01, minuterie, un seul passage vers le noir', () => {
    const plan = oneWay(1);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const sensor = entities.find(item => item.id === 'plan-duct-conduit-1-opening-1-sensor')!;
    expect(sensor.position[0] + sensor.size[0] / 2).toBeLessThanOrEqual(-0.5 + 1e-6);
    expect(entities.find(item => item.id === 'plan-duct-conduit-1-opening-1-timer')).toMatchObject({ backstage: true, mechanism: { type: 'signal-timer', mode: 'pulse' } });
    expect(entities.filter(item => item.mechanism?.type === 'teleport').map(item => item.mechanism?.type === 'teleport' && item.mechanism.direction)).toEqual([1]);
    expect(floorPlanLinks(plan)).toEqual(expect.arrayContaining([
      { from: 'plan-duct-conduit-1-opening-1-sensor', to: 'plan-duct-conduit-1-opening-1-timer' },
      { from: 'plan-duct-conduit-1-opening-1-timer', to: 'plan-duct-conduit-1-opening-1-trap' },
    ]));
  });

  it('cède sous R-01 qui va dans son sens', async () => {
    expect((await run(1)).disconnections).toBe(1);
  });

  it('tient sous R-01 qui va dans l’autre sens : il passe', async () => {
    const world = await run(-1);
    expect(world.disconnections).toBe(0);
    expect(world.player[0]).toBeGreaterThan(3);
  });
});

describe('grille piège : passer d’un sens aux deux sens (CONDUITS-14)', () => {
  it('refait les fils du plan sans garder les anciens', async () => {
    const { applyFloorPlan } = await import('../src/content/floor-plan');
    const plan = (oneWay?: 1) => floorPlanSchema.parse({
      ...singleRoomPlan(12, 8),
      ducts: [{ id: 'conduit-1', points: [[-4, 0], [4, 0]], openings: [{ side: 0, at: 4, face: 'bottom', grate: true, length: 1, ...(oneWay ? { oneWay } : {}) }] }],
    });
    const first = roomSchema.parse(floorPlanRoom(plan(1), 'conduit', 'Conduit'));
    const back = roomSchema.parse(applyFloorPlan(first, plan()));
    expect(back.links.filter(link => link.from.includes('opening-1')).map(({ from, to }) => ({ from, to }))).toEqual([{ from: 'plan-duct-conduit-1-opening-1-sensor', to: 'plan-duct-conduit-1-opening-1-trap' }]);
    const again = roomSchema.parse(applyFloorPlan(back, plan(1)));
    expect(again.links.filter(link => link.from.includes('opening-1'))).toHaveLength(2);
  });
});
