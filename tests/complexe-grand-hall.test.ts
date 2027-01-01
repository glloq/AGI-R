// Complexe, le grand hall (PIECES-23, docs/205) : une pièce sur deux étages, ZIA la voit d'en haut, un
// local posé en hauteur à côté.
import { describe, expect, it } from 'vitest';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { roomsOutOfReach } from '../src/content/level-play-checks';
import { roomTopStorey } from '../src/content/room-levels';
import { World } from '../src/runtime/world';
import { at, direct, directAccueil, drive } from './complexe-kit';

describe('Complexe, le grand hall', () => {
  it('monte d’un volume jusqu’au plafond de ZIA ; toutes ses pièces sont reliées', () => {
    const room = direct();
    const plan = room.floorPlan!;
    expect(roomTopStorey(plan, plan.rooms.find(item => item.id === 'grand-hall')!)).toBe(1);
    expect(plan.rooms.find(item => item.id === 'perche')).toMatchObject({ elevation: 1.5 });
    expect(roomsOutOfReach(room)).toEqual([]);
  });

  it('joué : R-01 entre par le sud de l’accueil, prend les marches et entre dans le local posé à 1,5 m', () => {
    const world = new World(direct());
    at(world, 6.3, 6);
    drive(world, [[6.3, 7.8], [3.2, 9.5]]);
    expect(world.player[1]).toBeCloseTo(0, 1);
    drive(world, [[8.3, 9.5]]);
    expect(world.player[0]).toBeGreaterThan(8);
    expect(world.player[1]).toBeCloseTo(1.5, 1);
  });

  it('joué : du haut, à l’étage de ZIA, le garde-corps retient R-01 au bord du grand hall', () => {
    const room = direct();
    const up = storeyElevation(room.floorPlan!, 1);
    const world = new World(room);
    at(world, 1.2, 5.6);
    world.player[1] = up;
    drive(world, [[1.2, 9]]);
    expect(world.player[1]).toBeCloseTo(up, 1);
    expect(world.player[2]).toBeLessThan(7.2);
  });

  it('joué : R-01 replié monte par le conduit du sol du grand hall à l’étage de ZIA (CONDUITS-15)', () => {
    const room = directAccueil();
    const up = storeyElevation(room.floorPlan!, 1);
    const world = new World(room);
    at(world, 0.9, 7.7);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    drive(world, [[0.9, 11], [3.9, 11], [3.9, 5.3]]);
    expect(world.player[1]).toBeCloseTo(up, 1);
    expect(world.player[2]).toBeLessThan(5.6);
  });
});
