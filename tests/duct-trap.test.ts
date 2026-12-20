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
