import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { FLOOR_OIL } from '../src/content/maps/complexe/parties/70-boost';
import { checkFloorPlan } from '../src/content/floor-plan';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, the crash test map: the oily floor of the dark room (lot ROBOT, boost and drift).
describe('Complexe : le sol huileux de la pièce sombre pour le boost (lot ROBOT)', () => {
  it('est glissant, le boost est dans la barre, et la carte reste dans ses garde-fous', () => {
    const room = complexeRoom();
    expect(room.entities.find(entity => entity.id === FLOOR_OIL)?.physics?.material).toBe('oily');
    expect(room.settings?.capabilities?.boost).toBe('start');
    expect(room.entities.length).toBeLessThanOrEqual(242);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('jouée : lancé au boost depuis le hall, un virage serré sur l’huile fait partir le tank en toupie', () => {
    const world = new World(direct());
    // Open the dark room's door with its button (E), then take a run up across the hall, heading east.
    at(world, 8.55, 4.35, -Math.PI / 2);
    settle(world);
    expect(world.apply({ type: 'interact', entity: 'bouton-sombre' })).toBeTruthy();
    settle(world, 1.5);
    at(world, 6, 5.25, -Math.PI / 2);
    settle(world);
    expect(world.body.mode).toBe('tall');
    for (let tick = 0; tick < 150 && world.player[0] < 9.8; tick++) world.drive(1, 0, 1 / 30, true);
    expect(world.player[0]).toBeGreaterThan(9.5);
    expect(world.driveBoost).toBe(true);
    for (let tick = 0; tick < 30 && !world.controlLosses; tick++) world.drive(1, -1, 1 / 30, true);
    expect(world.controlLosses).toBe(1);
  });
});
