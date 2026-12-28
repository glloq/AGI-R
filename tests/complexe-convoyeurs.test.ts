import { describe, expect, it } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { SMALL_CONVEYOR, STANDARD_CONVEYOR } from './fixtures/maps/complexe-valides/95-convoyeurs';
import { conveyorFormat, isIndustrialConveyor } from '../src/content/conveyor-size';
import { checkFloorPlan } from '../src/content/floor-plan';
import { World } from '../src/runtime/world';
import { at, directValides, settle } from './complexe-kit';

// Complexe, the crash test map: two industrial conveyors of two ready sizes (lot TAPIS-1).
describe('Complexe : les convoyeurs paramétriques du hall (lot TAPIS-1)', () => {
  it('deux tailles prêtes, bout à bout, et la carte reste dans ses garde-fous', () => {
    const room = complexeValidesRoom();
    const small = room.entities.find(entity => entity.id === SMALL_CONVEYOR)!;
    const standard = room.entities.find(entity => entity.id === STANDARD_CONVEYOR)!;
    expect([small, standard].every(isIndustrialConveyor)).toBe(true);
    expect([conveyorFormat(small)?.id, conveyorFormat(standard)?.id]).toEqual(['small', 'standard']);
    expect(small.position[0] + small.size[0] / 2).toBeCloseTo(standard.position[0] - standard.size[0] / 2, 3);
    expect(room.entities.length).toBeLessThanOrEqual(250);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('jouée : posé sur le convoyeur standard, R-01 est porté vers l’est', () => {
    const world = new World(directValides());
    at(world, 6.4, 3, -Math.PI / 2);
    world.player[1] = 0.45;
    settle(world, 0.3);
    const start = world.player[0];
    expect(world.player[1]).toBeGreaterThan(0.3);
    settle(world, 1);
    expect(world.player[0] - start).toBeGreaterThan(0.3);
  });
});
