// ROBOTS-7 (docs/217, ADR 0318): a mobile robot takes the ramps and the stairs, and looks further.
import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { rollingStops } from '../src/content/rolling-stops';
import { leanOn, rolls, slopeLine } from '../src/content/slope-line';
import { World } from '../src/runtime/world';

const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, solid: true, color: '#333333', position, size, ...more });
const robot = (more: object, at = [-5, 0.1, 0], model = 'agv', size = [0.6, 0.2, 0.6]) => box('agv', at, size, { model, ...more });
const events = ['joins', 'loses', 'takes', 'delivers', 'stuck', 'home', 'storey'];
const journal = { memories: events.map(id => ({ id, label: id, kind: 'counter', initial: 0, min: 0, max: 99 })), reactions: events.map(event => ({ id: `dit-${event}`, label: event, when: [{ on: 'courier', entity: 'agv', event }], do: [{ do: 'add-memory', memory: event, value: 1 }] })) };
/** A ramp of 7 m from x -3.5 up to 3.5, to a slab 2 m high; walls all round. */
const slope = (more: object = {}) => box('rampe', [0, 1, 0], [7, 2, 1], { solid: false, shape: 'ramp', slope: '+x', ...more });
const make = (entities: object[], spawn: number[], more: object = {}) => new World(roomSchema.parse({
  schemaVersion: complexeRoom().schemaVersion, id: 'rampes', title: 'Rampes', spawn, links: [], ...journal, ...more,
  entities: [box('sol', [0, -0.1, 0], [16, 0.2, 8]), box('dalle', [5.75, 1.9, 0], [4.5, 0.2, 8]), box('nord', [0, 2, -4.1], [16, 4, 0.2]), box('sud', [0, 2, 4.1], [16, 4, 0.2]), box('ouest', [-8.1, 2, 0], [0.2, 4, 8]), box('est', [8.1, 2, 0], [0.2, 4, 8]), ...entities],
}));
const place = (world: World, id = 'agv') => world.position(world.room.entities.find((item: Entity) => item.id === id)!);
const run = (world: World, seconds: number, each?: (at: readonly number[]) => void) => { for (let tick = 0; tick < seconds * 30; tick++) { world.step(0, 0, 1 / 30); each?.(place(world)); } };
const until = (world: World, done: () => boolean, most = 60) => { let time = 0; for (; time < most && !done(); time += 0.5) run(world, 0.5); return time; };
const count = (world: World, event: string) => world.reactions!.memory(event);
const orders = (world: World) => (id: string, order: 'follow' | 'return') => (world as unknown as { couriers: { order(id: string, order: string): void } }).couriers.order(id, order);
const feet = (world: World) => place(world)[1] - 0.1;
const go = (world: World, x: number, y: number, z: number) => { world.player.splice(0, 3, x, y, z); };

describe('la ligne d’une pente', () => {
  it('va du pied au sommet ; un escalier pose les roues sur le nez des marches ; un tapis n’en est pas une', () => {
    const ramp = slopeLine(slope() as unknown as Entity)!;
    expect(ramp).toMatchObject({ axis: 0, rise: 1, start: -3.5, run: 7, low: 0, high: 2 });
    expect(slopeLine(slope({ mechanism: { type: 'conveyor' } }) as unknown as Entity)).toBeUndefined();
    const steps = slope({ shape: 'stairs', riser: 0.17 }) as unknown as Entity;
    expect(slopeLine(steps)).toBeUndefined();
    expect(slopeLine(steps, true)!.start).toBeCloseTo(-3.5 - 7 / 12, 3);
    expect(rolls([ramp], [-5.5, 0], [4.5, 0], 0)).toEqual([[0.2, 0], [0.9, 2]]);
    expect(rolls([ramp], [6, 0], [-5, 0], 2).map(([, y]) => y)).toEqual([2, 0]);
    // Under it, or across it by the side: no climb.
    expect(rolls([ramp], [1, -3], [1, 3], 0)).toEqual([]);
  });
});

describe('trajet dessiné sur une rampe', () => {
  const route = (points: number[][], more: object = {}) => ({ points, mode: 'cycle', speed: 1, dwell: 1, ...more });
  it('tracé à plat, le robot suit la pente, roule en haut et redescend', () => {
    const world = make([robot({ route: route([[10, 0, 0], [10, 0, 2]]) }), slope()], [-6, 0, 3], { memories: [], reactions: [] });
    let top = 0;
    run(world, 40, ([x, y, z]) => {
      const wanted = Math.max(0, Math.min(2, (x! + 3.5) * 2 / 7));
      expect(Math.abs(y! - 0.1 - wanted)).toBeLessThan(0.03);
      if (z! > 1.9) top = y! - 0.1;
    });
    expect(top).toBeCloseTo(2, 2);
  });
  it('le Lab dessine ce trajet le long de la pente, et laisse celui d’une plateforme tel quel', () => {
    const drawn = [[0, 0, 0], [10, 0, 0], [10, 0, 2]] as [number, number, number][], entities = [slope()];
    const agv = robot({}) as unknown as Entity;
    const parts = rollingStops(agv, drawn, entities);
    expect(parts.map(part => part.map(point => point.map(value => +value.toFixed(3))))).toEqual([[[1.5, 0, 0], [8.5, 2, 0], [10, 2, 0]], [[10, 2, 2]]]);
    expect(rollingStops({ ...agv, model: undefined } as unknown as Entity, drawn, entities)).toEqual([[[10, 0, 0]], [[10, 0, 2]]]);
  });
  it('penche dans la pente, peu à peu au pied et au sommet, à plat ailleurs', () => {
    const lines = [slopeLine(slope() as unknown as Entity)!], lean = (x: number, feet: number) => leanOn(lines, x, 0, feet, 0.25)?.[0] ?? 0;
    expect(lean(0, 1)).toBeCloseTo(2 / 7, 3);
    expect(lean(-3.5, 0)).toBeCloseTo(1 / 7, 3);
    expect([lean(-5, 0), lean(5, 2), lean(0, 0)]).toEqual([0, 0, 0]);
  });
  it('un trajet qui donne déjà la hauteur du haut est inchangé', () => {
    const world = make([robot({ route: route([[1.5, 0, 0], [8.5, 2, 0], [10, 2, 0]]) }), slope()], [-6, 0, 3], { memories: [], reactions: [] });
    let top = 0;
    run(world, 30, ([, y]) => { top = Math.max(top, y! - 0.1); });
    expect(top).toBeCloseTo(2, 2);
  });
});

describe('robot qui suit R-01 par une pente', () => {
  it('monte la rampe jusqu’à lui, puis redescend', () => {
    const world = make([robot({ courier: { start: 'follow', speed: 1 } }), slope()], [6, 2, 1]);
    until(world, () => count(world, 'joins') === 1);
    expect(feet(world)).toBeCloseTo(2, 2);
    expect([count(world, 'loses'), count(world, 'storey')]).toEqual([0, 1]);
    go(world, -6, 0, 2);
    until(world, () => count(world, 'joins') === 2);
    expect(feet(world)).toBeCloseTo(0, 2);
  });
  it('rappelé quand son trajet s’est arrêté en pleine pente, il le reprend plus loin, au bout de la rampe', () => {
    const world = make([robot({ courier: {}, route: { points: [[10, 0, 0]], mode: 'cycle', speed: 1, dwell: 1 } }), slope()], [-6, 0, 3]);
    until(world, () => feet(world) > 1);
    orders(world)('agv', 'follow');
    until(world, () => count(world, 'joins') === 1);
    expect(feet(world)).toBeCloseTo(0, 2);
    orders(world)('agv', 'return');
    until(world, () => count(world, 'home') === 1);
    expect(count(world, 'home')).toBe(1);
    expect(feet(world)).toBeCloseTo(2, 2);
    expect(until(world, () => feet(world) < 0.01)).toBeLessThan(30);
  });
  it('reprend sa montée après une sauvegarde', () => {
    const world = make([robot({ courier: { start: 'follow', speed: 1 } }), slope()], [6, 2, 1]);
    until(world, () => feet(world) > 0.8);
    const other = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
    until(other, () => count(other, 'joins') === 1);
    expect(feet(other)).toBeCloseTo(2, 2);
  });
  it('prend les marches basses ; les hautes, seul le robot chien', () => {
    const climbs = (riser: number, model: string, size: number[]) => {
      const world = make([robot({ courier: { start: 'follow', speed: 1 } }, [-5, size[1]! / 2, 0], model, size), slope({ shape: 'stairs', ...(riser > 0.07 ? { riser } : {}) })], [6, 2, 1]);
      until(world, () => count(world, 'joins') === 1, 25);
      return Math.round(place(world)[1] - size[1]! / 2);
    };
    expect(climbs(0.06, 'agv', [0.6, 0.2, 0.6])).toBe(2);
    expect(climbs(0.17, 'agv', [0.6, 0.2, 0.6])).toBe(0);
    expect(climbs(0.17, 'quadruped', [0.56, 0.5, 0.56])).toBe(2);
  });
  it('trop large pour elle, il reste en bas et le dit', () => {
    const world = make([robot({ courier: { start: 'follow', speed: 1 } }), slope({ size: [7, 2, 0.5] })], [6, 2, 1]);
    run(world, 12);
    expect([feet(world) < 0.01, count(world, 'loses')]).toEqual([true, 1]);
  });
  it('monte sur une petite estrade par sa rampe', () => {
    const world = make([robot({ courier: { start: 'follow', speed: 1 } }), box('estrade', [2, 0.15, 0], [3, 0.3, 3]), slope({ position: [-0.2, 0.15, 0.8], size: [1.4, 0.3, 0.8] })], [2.6, 0.3, -0.8]);
    until(world, () => count(world, 'joins') === 1, 25);
    expect(feet(world)).toBeCloseTo(0.3, 2);
  });
  it('R-01 lui barre la pente : il redescend, puis attend au pied', () => {
    const world = make([robot({ courier: { start: 'follow', speed: 1 } }, [-5, 0.25, 0], 'quadruped', [0.56, 0.5, 0.56]), slope()], [6, 2, 1]);
    until(world, () => place(world)[1] > 1.2);
    const x = place(world)[0] + 1.2;
    go(world, x, (x + 3.5) * 2 / 7 + 0.1, 0);
    until(world, () => place(world)[1] < 0.26, 15);
    run(world, 5);
    expect(place(world)[1]).toBeCloseTo(0.25, 2);
    expect(count(world, 'loses')).toBe(0);
  });
});

describe('plus loin', () => {
  it('va chercher une caisse à 11 m, en haut, et la rapporte en bas', () => {
    const crate = box('caisse', [6.8, 2.2, -2], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 1 } });
    const plate = box('plaque', [-6.5, 0.025, 2.5], [0.8, 0.05, 0.8], { solid: false, mechanism: { type: 'weight-plate', threshold: 1 } });
    const world = make([robot({ courier: { start: 'carry', load: 'caisse', to: 'plaque', speed: 1 } }), slope(), crate, plate], [-7, 0, -3]);
    until(world, () => world.active('plaque'), 90);
    expect([world.active('plaque'), count(world, 'stuck'), count(world, 'storey')]).toEqual([true, 0, 2]);
    until(world, () => count(world, 'home') === 1);
    expect(place(world)[0]).toBeCloseTo(-5, 2);
  });
  it('trouve sur un même étage un chemin long de plus de 6,4 m', () => {
    const world = make([robot({ courier: { start: 'carry', load: 'caisse', speed: 1 } }, [-7, 0.1, 0]), box('mur', [0, 1, -1], [0.2, 2, 6]), box('caisse', [6.5, 0.2, -3], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 1 } })], [-7, 0, 3]);
    until(world, () => count(world, 'takes') === 1);
    expect(count(world, 'takes')).toBe(1);
  });
});
