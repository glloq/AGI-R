import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { FLAQUE } from '../src/content/maps/complexe/parties/70-boost';
import { checkFloorPlan } from '../src/content/floor-plan';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, the crash test map: the oil puddle of the hall (lot ROBOT, boost and drift).
describe('Complexe : la flaque d’huile du hall pour le boost (lot ROBOT)', () => {
  it('est posée, glissante, offre le boost dans la barre, et la carte reste dans ses garde-fous', () => {
    const room = complexeRoom();
    const puddle = room.entities.find(entity => entity.id === 'flaque-huile');
    expect(puddle?.physics?.material).toBe('oily');
    expect(room.settings?.capabilities?.boost).toBe('start');
    expect(room.entities.length).toBeLessThanOrEqual(242);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('jouée : au boost en virage serré sur la flaque, le tank part en toupie', () => {
    const world = new World(direct());
    // Three metres west of the puddle, heading east (−π/2: forward is +x): boost on the concrete,
    // onto the oil at full speed, then full lock.
    at(world, FLAQUE.x - FLAQUE.width / 2 - 3, FLAQUE.z, -Math.PI / 2);
    settle(world);
    expect(world.body.mode).toBe('tall');
    for (let tick = 0; tick < 120 && world.player[0] < FLAQUE.x - FLAQUE.width / 2 + 0.3; tick++) world.drive(1, 0, 1 / 30, true);
    expect(world.driveBoost).toBe(true);
    expect(world.player[0]).toBeGreaterThan(FLAQUE.x - FLAQUE.width / 2);
    for (let tick = 0; tick < 30 && !world.controlLosses; tick++) world.drive(1, -1, 1 / 30, true);
    expect(world.controlLosses).toBe(1);
  });
});
