import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { BLACK_HOLE } from '../src/content/maps/complexe/parties/96-trou-noir';
import { checkFloorPlan } from '../src/content/floor-plan';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, the crash test map: the hole into the dark of the red room (lot PLATEFORMES-1, note 40).
describe('Complexe : le trou noir de la salle rouge déconnecte R-01 (PLATEFORMES-1)', () => {
  it('est posé, sa règle est « déconnexion », la carte reste dans ses garde-fous', () => {
    const room = complexeRoom();
    expect(room.entities.find(entity => entity.id === BLACK_HOLE)?.mechanism).toMatchObject({ type: 'zone', pit: true, fall: 'disconnect' });
    expect(room.entities.length).toBeLessThanOrEqual(242);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('jouée : une chenille sur son bord suffit, R-01 repart du départ', () => {
    const world = new World(direct());
    at(world, 12.4, 1.25, 0);
    settle(world);
    expect(world.disconnections).toBe(0);
    // A few centimetres closer: the track reaches the hole.
    at(world, 12.4, 1.08, 0);
    settle(world, 1.5);
    expect(world.disconnections).toBe(1);
    expect(Math.hypot(world.player[0] - 12.4, world.player[2] - 0.6)).toBeGreaterThan(2);
  });
});
