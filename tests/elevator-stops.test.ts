// Lot ESC-3 (greg 2026-12-18) : un ascenseur qui dessert les étages choisis.
import { describe, expect, it } from 'vitest';
import { Elevators, stopsOf } from '../src/runtime/elevators';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';
import { elevatorRoom } from './fixtures/scenes/elevator-lab';

const lift = (mode: 'cycle' | 'auto', stops = [2.8, 5.6]): Entity => ({
  id: 'l', label: 'L', position: [0, 0, 0], size: [1, 0.06, 1], solid: true,
  mechanism: { type: 'elevator', mode, travel: 8.4, speed: 1, dwell: 1, stops },
} as Entity);

function run(elevators: Elevators, seconds: number, rider = false) {
  const seen: number[] = [];
  for (let t = 0; t < seconds * 10; t++) {
    elevators.advance(0.1, { input: () => false, rider: () => rider, blocked: () => false });
    seen.push(Math.round(elevators.state.l!.offset * 100) / 100);
  }
  return seen;
}

describe('ascenseur à plusieurs arrêts', () => {
  it('donne ses arrêts dans l’ordre', () => {
    expect(stopsOf({ type: 'elevator', mode: 'cycle', travel: 8.4, speed: 1, dwell: 1, stops: [5.6, 2.8] })).toEqual([0, 2.8, 5.6, 8.4]);
  });

  it('en va-et-vient, s’arrête à chaque étage en montant puis en descendant', () => {
    const elevators = new Elevators([lift('cycle')]);
    const seen = run(elevators, 40);
    // It waits (dwell) at each stop: the same value for several ticks.
    for (const stop of [2.8, 5.6, 8.4]) expect(seen.filter(value => value === stop).length).toBeGreaterThan(5);
    const top = seen.indexOf(8.4);
    expect(seen.slice(top).filter(value => value === 5.6).length).toBeGreaterThan(5);
  });

  it('en automatique, va à l’étage appelé et y attend', () => {
    const elevators = new Elevators([lift('auto')]);
    expect(elevators.call('l', 5.6)).toBe(true);
    expect(elevators.call('l', 4)).toBe(false);
    run(elevators, 8, true);
    expect(elevators.state.l!.offset).toBeCloseTo(5.6);
    // Ridden, it stays; called again, it goes down.
    run(elevators, 3, true);
    expect(elevators.state.l!.offset).toBeCloseTo(5.6);
    elevators.call('l', 2.8);
    run(elevators, 5, true);
    expect(elevators.state.l!.offset).toBeCloseTo(2.8);
    // Left alone, back to the bottom after its pause.
    run(elevators, 6, false);
    expect(elevators.state.l!.offset).toBeCloseTo(0);
  });
});

describe('panneau d’étages en jeu', () => {
  const room = () => {
    const base = elevatorRoom();
    return { ...base, entities: base.entities.map(entity => entity.id === 'lift-auto' && entity.mechanism?.type === 'elevator'
      ? { ...entity, mechanism: { ...entity.mechanism, stops: [0.42], labels: ['RDC', 'Entresol', 'Mezzanine'], fake: ['Étage 5'] } } : entity) };
  };
  const tick = (world: World, ticks: number) => {
    for (let i = 0; i < ticks; i++) world.drive(0, 0, 1 / 30);
  };

  it('apparaît sur la cabine et appelle l’étage choisi', () => {
    const world = new World(room());
    expect(world.liftPanel).toBeUndefined();
    world.player.splice(0, 3, 1.8, 0.06, -1.1);
    const panel = world.liftPanel!;
    expect(panel.entity).toBe('lift-auto');
    expect(panel.floors.map(floor => floor.label)).toEqual(['RDC', 'Entresol', 'Mezzanine']);
    expect(panel.floors[0]!.here).toBe(true);
    expect(panel.fake).toEqual(['Étage 5']);
    expect(world.apply({ type: 'call-lift', entity: 'lift-auto', stop: 1 })).toBe(true);
    expect(world.liftPanel!.floors[1]!.goal).toBe(true);
    tick(world, 120);
    expect(world.player[1]).toBeCloseTo(0.48, 2);
    expect(world.liftPanel!.floors[1]!.here).toBe(true);
    // A stop it does not have, another lift, or from outside the cabin: refused.
    expect(world.apply({ type: 'call-lift', entity: 'lift-auto', stop: 7 })).toBe(false);
    expect(world.apply({ type: 'call-lift', entity: 'lift-cycle', stop: 0 })).toBe(false);
  });
});

describe('appels aux paliers (ESC-4)', () => {
  it('un bouton de palier appelle l’ascenseur, qui attend là où on le laisse', () => {
    const base = elevatorRoom();
    const room = { ...base, entities: base.entities.map(entity => entity.id === 'lift-auto' && entity.mechanism?.type === 'elevator'
      ? { ...entity, mechanism: { ...entity.mechanism, stops: [0.42], calls: ['', 'call-mid', ''] } } : entity)
      .concat([{ id: 'call-mid', label: 'Appel', position: [-1.8, 0.45, 0.1], size: [0.18, 0.14, 0.18], color: '#e48a3c', solid: false,
        mechanism: { type: 'timed-button', seconds: 1 } } as Entity]) };
    const world = new World(room);
    world.player.splice(0, 3, -1.8, 0, 0.55);
    for (let i = 0; i < 3; i++) world.drive(0, 0, 1 / 30);
    expect(world.apply({ type: 'interact', entity: 'call-mid' })).toBe(true);
    for (let i = 0; i < 400; i++) world.drive(0, 0, 1 / 30);
    const lift = world.room.entities.find(entity => entity.id === 'lift-auto')!;
    expect(world.position(lift)[1] + lift.size[1] / 2).toBeCloseTo(0.48, 2);
  });
});
