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
      for (let i = 0; i < 10; i++) world.step(0, -1, 1 / 30);
      expect(world.apply({ type: 'grip' }), id).toBe('placed');
      expect(world.heldObject).toBeUndefined();
    }
  });
});
