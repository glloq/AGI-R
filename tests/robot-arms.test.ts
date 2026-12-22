import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

// RIG-12 (greg 2026-12-22): R brings R-01's arms out or stows them; stowed, G takes nothing.
const room = (settings: Record<string, unknown> = {}) => {
  const base = createClosedRoom('bras', 'Bras', { width: 4, depth: 4, height: 2.4 });
  return { ...base, spawn: [0, 0, 0.5], settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' }, ...settings }, entities: [...base.entities,
    { id: 'box', label: 'Boîte', position: [0, 0.03, 0.1], size: [0.06, 0.06, 0.06], color: '#d0603a', solid: false, grippable: true },
  ] };
};

describe('bras sortis ou rangés (RIG-12)', () => {
  it('rangés au départ : G refusé ; sortis : G prend, et les bras ne se rangent pas en tenant', () => {
    const world = new World(room());
    expect(world.arms).toBe(false);
    expect(world.apply({ type: 'grip' })).toBe('stowed');
    expect(world.heldObject).toBeUndefined();
    expect(world.apply({ type: 'arms' })).toBe(true);
    expect(world.apply({ type: 'grip' })).toBe('picked');
    expect(world.apply({ type: 'arms' })).toBe(false);
    expect(world.armsRefusal()).toBe('held');
    expect(world.apply({ type: 'grip' })).toBe('placed');
    expect(world.apply({ type: 'arms' })).toBe(true);
    expect(world.arms).toBe(false);
  });

  it('gardés d’une forme à l’autre ; repliés en compact, ils ressortent en se redressant', () => {
    const world = new World(room());
    world.apply({ type: 'arms' });
    world.apply({ type: 'mode', mode: 'humanoid' });
    expect(world.arms).toBe(true);
    world.apply({ type: 'mode', mode: 'compact' });
    expect(world.arms).toBe(false);
    expect(world.apply({ type: 'grip' })).toBe('stowed');
    world.apply({ type: 'mode', mode: 'tall' });
    expect(world.arms).toBe(true);
  });

  it('demandés en compact : R-01 se redresse d’abord ; sans autre forme, ils sortent sur place', () => {
    const world = new World(room());
    world.apply({ type: 'mode', mode: 'compact' });
    expect(world.apply({ type: 'arms' })).toBe(true);
    expect(world.body.mode).toBe('tall');
    expect(world.arms).toBe(true);
    const low = new World(room({ robotModes: { allowed: ['compact'], start: 'compact' } }));
    expect(low.apply({ type: 'arms' })).toBe(true);
    expect(low.body.mode).toBe('compact');
    expect(low.apply({ type: 'grip' })).toBe('picked');
  });

  it('un objet tenu en compact se pose toujours ; sans pince, les bras restent rangés', () => {
    const world = new World(room());
    world.apply({ type: 'arms' });
    world.apply({ type: 'grip' });
    world.apply({ type: 'mode', mode: 'compact' });
    expect(world.apply({ type: 'grip' })).toBe('placed');
    const without = new World(room({ capabilities: { gripper: 'off' } }));
    expect(without.apply({ type: 'arms' })).toBe(false);
    expect(without.armsRefusal()).toBe('gripper');
    expect(without.apply({ type: 'grip' })).toBe('blocked');
  });

  it('sauvegarde : l’état des bras revient ; une ancienne partie qui tenait un objet a les bras sortis', () => {
    const world = new World(room());
    expect(world.snapshot().arms).toBeUndefined();
    world.apply({ type: 'arms' });
    expect(World.restore(room(), world.snapshot())!.arms).toBe(true);
    world.apply({ type: 'grip' });
    const { arms: _arms, ...old } = world.snapshot();
    void _arms;
    expect(World.restore(room(), old)!.arms).toBe(true);
  });

  it('RIG-13 : en humanoïde, bras sortis et mains libres, R-01 tourne 20 % plus vite', () => {
    const turned = (mode: 'tall' | 'humanoid', arms: boolean, held = false) => {
      const world = new World(room());
      if (arms || held) world.apply({ type: 'arms' });
      if (held) expect(world.apply({ type: 'grip' })).toBe('picked');
      world.apply({ type: 'mode', mode });
      const from = world.heading;
      for (let i = 0; i < 60; i++) world.drive(0, 1, 1 / 60);
      return Math.abs(world.heading - from);
    };
    const stowed = turned('humanoid', false);
    expect(turned('humanoid', true) / stowed).toBeGreaterThan(1.1);
    expect(turned('humanoid', true) / stowed).toBeLessThan(1.25);
    expect(turned('humanoid', true, true)).toBeCloseTo(stowed, 5);
    expect(turned('tall', true)).toBeCloseTo(turned('tall', false), 5);
  });
});
