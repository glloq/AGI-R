import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { SMALL_AT, SMALL_BOX, WIDE_AT, WIDE_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, lot RIG-11 (greg 2026-12-21): next to the unboxing station, a small box (one hand) and
// a wide one (both hands) for R-01's arms to take, carry and put down.
describe('Complexe, prendre des objets avec les bras (RIG-11)', () => {
  it('deux boîtes à saisir près du poste de déballage, une petite et une large', () => {
    const room = complexeRoom();
    const small = room.entities.find(entity => entity.id === SMALL_BOX)!;
    const wide = room.entities.find(entity => entity.id === WIDE_BOX)!;
    expect(small.grippable && wide.grippable).toBe(true);
    // The arms take a thing wider than 12 cm with both hands (robot-grip.ts).
    expect(Math.max(small.size[0], small.size[2])).toBeLessThan(0.12);
    expect(Math.max(wide.size[0], wide.size[2])).toBeGreaterThan(0.12);
  });

  it('joué : R-01 libéré prend la petite boîte, roule, la pose ; puis la grande', () => {
    const { trainee: _trainee, ...settings } = direct().settings ?? {};
    void _trainee;
    const freed = roomSchema.parse({ ...direct(), settings });
    const world = new World(freed);
    expect(world.can('gripper')).toBe(true);
    // RIG-12: the arms start stowed; G is refused until R brings them out.
    expect(world.apply({ type: 'grip' })).toBe('stowed');
    expect(world.apply({ type: 'arms' })).toBe(true);
    for (const [id, [x, z]] of [[SMALL_BOX, SMALL_AT], [WIDE_BOX, WIDE_AT]] as const) {
      at(world, x, z + 0.3, 0);
      settle(world, 0.2);
      expect(world.apply({ type: 'grip' }), id).toBe('picked');
      expect(world.heldObject?.id).toBe(id);
      // MAINS-1: the game holds it with one hand (straight ahead: the right one) or with both.
      expect(world.heldBy, id).toBe(id === SMALL_BOX ? 'R' : 'both');
      for (let i = 0; i < 10; i++) world.step(0, -1, 1 / 30);
      expect(world.apply({ type: 'grip' }), id).toBe('placed');
      expect(world.heldObject).toBeUndefined();
      expect(world.heldBy, id).toBeUndefined();
    }
  });

  it('joué (MAINS-1) : la petite boîte se prend avec la main de son côté', () => {
    const { trainee: _trainee, ...settings } = direct().settings ?? {};
    void _trainee;
    for (const [side, by] of [[0.1, 'L'], [-0.1, 'R']] as const) {
      const world = new World(roomSchema.parse({ ...direct(), settings }));
      expect(world.apply({ type: 'arms' })).toBe(true);
      // R-01 faces −Z: standing 10 cm to the right of the box, the box is on its left.
      at(world, SMALL_AT[0] + side, SMALL_AT[1] + 0.3, 0);
      settle(world, 0.2);
      // Named: the second small box beside it (MAINS-2) is nearer from one side.
      expect(world.apply({ type: 'grip', entity: SMALL_BOX }), by).toBe('picked');
      expect(world.heldObject?.id).toBe(SMALL_BOX);
      expect(world.heldBy).toBe(by);
      // The hand is in the save and comes back with it.
      expect(World.restore(roomSchema.parse({ ...direct(), settings }), JSON.parse(JSON.stringify(world.snapshot())))?.heldBy).toBe(by);
    }
  });
});
