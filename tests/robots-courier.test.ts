// ROBOTS-3 (docs/229, ADR 0301): a mobile robot follows R-01, or carries a crate.
import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, solid: true, color: '#333333', position, size, ...more });
const robot = (courier: object, more: object = {}, at = [-3, 0.1, 0]) => box('agv', at, [0.6, 0.2, 0.6], { model: 'agv', courier, ...more });
const crate = (id: string, x: number, z: number, more: object = {}) => box(id, [x, 0.2, z], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 1 }, ...more });
const plate = (x: number, z: number) => box('plaque', [x, 0.025, z], [0.8, 0.05, 0.8], { solid: false, mechanism: { type: 'weight-plate', threshold: 1 } });
const hall = (entities: object[], spawn = [2, 0, 0], more: object = {}) => ({
  schemaVersion: complexeRoom().schemaVersion, id: 'suit', title: 'Suit', spawn, links: [], ...more,
  entities: [box('sol', [0, -0.1, 0], [12, 0.2, 6]), box('nord', [0, 1, -3.1], [12, 2, 0.2]), box('sud', [0, 1, 3.1], [12, 2, 0.2]), ...entities],
});
const make = (...args: Parameters<typeof hall>) => new World(roomSchema.parse(hall(...args)));
const place = (world: World, id = 'agv') => world.position(world.room.entities.find((item: Entity) => item.id === id)!);
const run = (world: World, seconds: number, each?: (at: readonly number[], tick: number) => void) => {
  for (let tick = 0; tick < seconds * 30; tick++) { world.step(0, 0, 1 / 30); each?.(place(world), tick); }
};
const away = (world: World, id = 'agv') => Math.hypot(place(world, id)[0] - world.player[0]!, place(world, id)[2] - world.player[2]!);
const told = (event: string) => ({ id: `dit-${event}`, label: event, when: [{ on: 'courier', entity: 'agv', event }], do: [{ do: 'add-memory', memory: event, value: 1 }] });
const events = ['joins', 'loses', 'takes', 'delivers', 'stuck', 'home'];
const journal = { memories: events.map(id => ({ id, label: id, kind: 'counter', initial: 0, min: 0, max: 99 })), reactions: events.map(told) };
const count = (world: World, event: string) => world.reactions!.memory(event);
const orders = (...steps: object[]) => ({ ...journal, reactions: [...journal.reactions, { id: 'ordre', label: 'ordre', when: [{ on: 'level-starts' }], do: steps }] });

describe('robot qui suit R-01', () => {
  it('le rejoint, s’arrête à la distance voulue, le dit une fois, repart quand il s’éloigne', () => {
    const world = make([robot({ start: 'follow', gap: 0.8, speed: 1 })], [2, 0, 0], journal);
    let before = [...place(world)];
    run(world, 8, at => { expect(Math.hypot(at[0]! - before[0]!, at[2]! - before[2]!)).toBeLessThan(0.05); before = [...at]; });
    const near = away(world);
    expect(near).toBeGreaterThan(0.9); expect(near).toBeLessThan(1.6);
    expect(count(world, 'joins')).toBe(1);
    world.player[0] = -4; world.player[2] = 2;
    run(world, 10);
    expect(away(world)).toBeLessThan(1.6);
    expect(count(world, 'joins')).toBe(2);
  });
  it('recule quand R-01 vient sur lui, et fait le tour d’un mur', () => {
    const world = make([robot({ start: 'follow', gap: 0.8, speed: 1 }, {}, [0, 0.1, 0])], [2, 0, 0]);
    run(world, 3);
    const at = place(world); world.player[0] = at[0] + 0.52; world.player[2] = at[2];
    run(world, 3);
    expect(away(world)).toBeGreaterThan(0.8);
    const walled = make([robot({ start: 'follow', speed: 1 }), box('mur', [0, 1, -1], [0.2, 2, 4])], [2, 0, -2]);
    run(walled, 14, ([x, , z]) => { if (Math.abs(x!) < 0.35) expect(z).toBeGreaterThan(1.2); });
    expect(away(walled)).toBeLessThan(1.7);
  });
  it('le robot chien s’oriente avant d’avancer : jamais de biais, même quand R-01 tourne autour d’un pilier', () => {
    for (const yaw of [0, 3]) for (const speed of [0.6, 1.5]) {
      const world = make([box('chien', [-3, 0.275, 0], [0.4, 0.55, 0.75], { model: 'quadruped', yaw, courier: { start: 'follow', speed } }), box('pilier', [0, 1, 0], [0.6, 2, 0.6])]);
      let before = [...place(world, 'chien')], moved = 0, worst = 0;
      for (let tick = 0; tick < 900; tick++) {
        world.player[0] = 2 * Math.cos(tick * 0.02); world.player[2] = 2 * Math.sin(tick * 0.02);
        world.step(0, 0, 1 / 30);
        const at = place(world, 'chien'), x = at[0] - before[0]!, z = at[2] - before[2]!, gone = Math.hypot(x, z);
        before = [...at];
        if (gone < 1e-4) continue;
        const front = yaw * Math.PI / 2 + world.animation!.turn('chien');
        moved += gone;
        worst = Math.max(worst, Math.acos(Math.min(1, (x * Math.sin(front) + z * Math.cos(front)) / gone)));
      }
      expect(moved).toBeGreaterThan(6);
      expect(worst * 180 / Math.PI).toBeLessThan(1);
    }
  });
  it('sans chemin, le dit, et suit de nouveau quand la voie est libre', () => {
    const world = make([robot({ start: 'follow', speed: 1 }), box('mur', [0, 1, 0], [0.2, 2, 6]), box('ouest', [-6.1, 1, 0], [0.2, 2, 6.4])], [2, 0, 0], journal);
    run(world, 6);
    expect([count(world, 'loses'), count(world, 'joins')]).toEqual([1, 0]);
    world.player[0] = -2.5; world.player[2] = 1;
    run(world, 5);
    expect(count(world, 'joins')).toBe(1);
  });
  it('avec un trajet : le quitte sur ordre, le reprend où il l’a laissé', () => {
    const route = { points: [[0, 0, 2]], mode: 'cycle', speed: 0.6, dwell: 1 };
    const world = make([robot({}, { route })], [2, 0, 0], orders({ do: 'wait', seconds: 2 }, { do: 'courier', entity: 'agv', order: 'follow' }, { do: 'wait', seconds: 8 }, { do: 'courier', entity: 'agv', order: 'stay' }, { do: 'wait', seconds: 2 }, { do: 'courier', entity: 'agv', order: 'return' }));
    run(world, 9.5);
    expect(place(world)[0]).toBeGreaterThan(0);
    run(world, 12);
    expect(count(world, 'home')).toBe(1);
    const seen = new Set<number>();
    run(world, 10, at => { expect(at[0]).toBeCloseTo(-3, 3); seen.add(Math.round(at[2]! * 2)); });
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('robot qui porte une caisse', () => {
  it('va la chercher, la dépose sur la plaque qui s’enfonce, puis revient à sa place', () => {
    const world = make([robot({ start: 'carry', load: 'caisse', to: 'plaque' }), crate('caisse', 0, 1.5), plate(3, -1.5)], [-5, 0, 2], journal);
    let high = 0;
    run(world, 30, () => { high = Math.max(high, place(world, 'caisse')[1]); });
    expect(high).toBeCloseTo(0.4, 2);
    expect(place(world, 'caisse')[0]).toBeCloseTo(3, 3);
    expect(place(world, 'caisse')[2]).toBeCloseTo(-1.5, 3);
    expect(events.map(event => count(world, event))).toEqual([0, 0, 1, 1, 0, 1]);
    expect(world.active('plaque')).toBe(true);
    expect(place(world)[0]).toBeCloseTo(-3, 2);
  });
  it('sans endroit, la garde en suivant R-01, puis la pose à côté de lui', () => {
    const world = make([robot({ start: 'follow', speed: 1, load: 'caisse' }), crate('caisse', 0, 1.5)], [3, 0, -1],
      orders({ do: 'courier', entity: 'agv', order: 'carry' }, { do: 'wait', seconds: 15 }, { do: 'courier', entity: 'agv', order: 'drop' }));
    run(world, 14);
    expect(Math.hypot(place(world)[0] - place(world, 'caisse')[0], place(world)[2] - place(world, 'caisse')[2])).toBeLessThan(0.01);
    expect(away(world)).toBeLessThan(1.7);
    run(world, 6);
    expect(place(world, 'caisse')[1]).toBeCloseTo(0.2, 3);
    expect(count(world, 'delivers')).toBe(1);
    expect(Math.hypot(place(world)[0] - place(world, 'caisse')[0], place(world)[2] - place(world, 'caisse')[2])).toBeGreaterThan(0.49);
  });
  it('un drone la porte sous lui', () => {
    const drone = box('agv', [-3, 0.1, 0], [0.5, 0.2, 0.5], { model: 'drone', courier: { start: 'carry', load: 'caisse', to: 'plaque' } });
    const world = make([drone, crate('caisse', 0, 1.5), plate(3, -1.5), box('mur', [1.5, 0.3, 0], [0.2, 0.6, 6])], [-5, 0, 2], journal);
    run(world, 40);
    expect([count(world, 'takes'), count(world, 'delivers')]).toEqual([1, 1]);
    expect(place(world, 'caisse')[0]).toBeCloseTo(3, 3);
  });
  it('un drone qui la garde l’attend au-dessus de sa place, jamais dans le sol ; posée, il se pose', () => {
    const drone = box('agv', [-3, 0.1, 0], [0.5, 0.2, 0.5], { model: 'drone', courier: { start: 'carry', load: 'caisse' } });
    const world = make([drone, crate('caisse', 0, 1.5)], [-5, 0, 2], orders({ do: 'wait', seconds: 25 }, { do: 'courier', entity: 'agv', order: 'drop' }));
    run(world, 24, () => expect(place(world, 'caisse')[1]).toBeGreaterThan(0.199));
    expect([place(world)[0], place(world, 'caisse')[1]]).toEqual([expect.closeTo(-3, 1), expect.closeTo(0.2, 2)]);
    expect(count(world, 'home')).toBe(0);
    run(world, 6);
    expect(count(world, 'delivers')).toBe(1);
  });
  it('sauvée au milieu, la suite est la même', () => {
    for (const at of [2, 5, 6.5, 9, 12]) {
      const level = roomSchema.parse(hall([robot({ start: 'carry', load: 'caisse', to: 'plaque' }), crate('caisse', 0, 1.5), plate(3, -1.5)], [-5, 0, 2], journal));
      const world = new World(level);
      run(world, at);
      const other = World.restore(level, JSON.parse(JSON.stringify(world.snapshot())))!;
      run(world, 8); run(other, 8);
      expect(place(other)).toEqual(place(world));
      expect(place(other, 'caisse')).toEqual(place(world, 'caisse'));
    }
  });
});

describe('fiche refusée', () => {
  it('robot trop petit, caisse trop lourde ou absente, objet qui n’est pas un robot', () => {
    const said = (entities: object[]) => roomSchema.safeParse(hall(entities)).error?.issues.map(issue => issue.message).join(' ') ?? '';
    expect(said([robot({ start: 'carry' })])).toContain('Choisissez la caisse');
    expect(said([robot({ load: 'rien' })])).toContain('absente');
    expect(said([robot({ load: 'caisse' }), crate('caisse', 0, 0, { physics: { mass: 200 } })])).toContain('trop lourd');
    expect(said([box('agv', [-3, 0.05, 0], [0.35, 0.1, 0.35], { model: 'robot-vacuum', courier: { load: 'caisse' } }), crate('caisse', 0, 0)])).toContain('trop petit');
    expect(said([box('agv', [-3, 0.05, 0], [0.35, 0.1, 0.35], { courier: {} })])).toContain('Seul un robot mobile');
  });
});
