import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { HALL_LINE, LINE_CRATE, LINE_SWITCH } from './fixtures/maps/complexe-valides/95-convoyeurs-traces';
import { directValides, settle } from './complexe-kit';
import { use } from './hands-kit';

describe('Complexe : ligne de convoyeurs tracée par points (lots CONVOYEURS-1 et 2)', () => {
  it('la ligne du hall est posée, un convoyeur par tronçon', () => {
    const room = directValides();
    expect(room.conveyorLines?.map(line => line.id)).toContain(HALL_LINE.id);
    const pieces = room.entities.filter(entity => entity.id.startsWith(`${HALL_LINE.id}-`));
    expect(pieces).toHaveLength(HALL_LINE.points.length - 1);
    expect(pieces.every(piece => piece.mechanism?.type === 'conveyor' && piece.mechanism.sides === 'guide')).toBe(true);
  });

  it('l’interrupteur du mur arrête et relance toute la ligne d’un seul fil (TAPIS-4)', () => {
    const room = directValides();
    expect(room.links.filter(link => link.to.startsWith(`${HALL_LINE.id}-`))).toEqual([{ from: LINE_SWITCH, to: `${HALL_LINE.id}-1`, input: 'in' }]);
    const world = new World({ ...room, spawn: [5.2, room.spawn[1], 0.6] });
    const pieces = room.entities.filter(entity => entity.id.startsWith(`${HALL_LINE.id}-`)).map(entity => entity.id);
    settle(world, 1);
    expect(pieces.map(id => Math.abs(world.beltSpeed(id)))).toEqual(pieces.map(() => 0.6));
    expect(use(world, LINE_SWITCH)).toBe(true);
    settle(world, 1);
    expect(pieces.map(id => Math.abs(world.beltSpeed(id)))).toEqual(pieces.map(() => 0));
  });

  it('la caisse monte la pente, passe les deux virages et tombe au bout', () => {
    const room = directValides();
    const world = new World(room);
    const crate = room.entities.find(entity => entity.id === LINE_CRATE)!;
    settle(world, 6);
    // Up the slope, on the high part.
    const up = world.position(crate);
    expect(up[1]).toBeGreaterThan(0.85);
    settle(world, 14);
    const end = world.position(crate);
    expect(end[0]).toBeLessThan(6.5);
    expect(end[2]).toBeCloseTo(4.4, 0);
    expect(end[1]).toBeLessThan(0.4);
  });
});
