// ROBOTS-2 (docs/217, ADR 0289): a mobile robot goes round what bars its way, then takes its route again.
import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

type Route = Partial<NonNullable<Entity['route']>>;
const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, solid: true, color: '#333333', position, size, ...more });
/** A hall of 12 × 6 m; the AGV goes from x −3 to x 3 along z 0. */
const hall = (route: Route = {}, more: object[] = [], spawn = [0, 0, 0]) => roomSchema.parse({
  schemaVersion: complexeRoom().schemaVersion, id: 'detour', title: 'Détour', spawn, links: [],
  entities: [box('sol', [0, -0.1, 0], [12, 0.2, 6]), box('nord', [0, 1, -3.1], [12, 2, 0.2]), box('sud', [0, 1, 3.1], [12, 2, 0.2]),
    box('agv', [-3, 0.1, 0], [0.6, 0.2, 0.6], { model: 'agv', route: { points: [[6, 0, 0]], mode: 'cycle', speed: 1, dwell: 1, around: 4, ...route } }), ...more],
});
const crate = (id: string, x: number, z: number) => box(id, [x, 0.3, z], [0.6, 0.6, 0.6], { mechanism: { type: 'push-block', weight: 1 } });
const agv = (world: World) => world.position(world.room.entities.find(item => item.id === 'agv')!);
/** Runs `seconds` and reads the way of the AGV. */
const run = (world: World, seconds: number, each?: (place: readonly number[], tick: number) => void) => {
  const way: [number, number][] = [];
  for (let tick = 0; tick < seconds * 30; tick++) { world.step(0, 0, 1 / 30); const at = agv(world); way.push([at[0], at[2]]); each?.(at, tick); }
  return way;
};
const far = (way: readonly (readonly [number, number])[]) => Math.max(...way.map(([x]) => x));
const aside = (way: readonly (readonly [number, number])[]) => Math.max(...way.map(([, z]) => Math.abs(z)));

describe('robot qui contourne (ROBOTS-2)', () => {
  it('sans le réglage, il attend devant R-01 ; avec, il en fait le tour, reprend son trajet et revient', () => {
    const waits = run(new World(hall({ around: undefined })), 12);
    expect([far(waits) < 0, aside(waits)]).toEqual([true, 0]);
    const world = new World(hall());
    const player = [...world.player];
    const way = run(world, 30, at => {
      // Never onto R-01, never through a wall; no jump.
      expect(Math.hypot(at[0]! - player[0]!, at[2]! - player[2]!)).toBeGreaterThan(0.3);
      expect(Math.abs(at[2]!)).toBeLessThanOrEqual(2.7 + 1e-6);
    });
    way.forEach(([x, z], index) => { if (index) expect(Math.hypot(x - way[index - 1]![0], z - way[index - 1]![1])).toBeLessThan(0.06); });
    expect(far(way)).toBeCloseTo(3, 2);
    expect(aside(way)).toBeGreaterThan(0.4);
    // Back at its place too, round R-01 again.
    expect(Math.min(...way.slice(way.findIndex(([x]) => x > 2.9)).map(([x]) => x))).toBeCloseTo(-3, 2);
    expect(world.player).toEqual(player);
  });
  it('deux caisses en travers : il passe du côté libre ; R-01 qui vient sur son détour : il cherche encore', () => {
    const world = new World(hall({}, [crate('caisse', 0.5, 0), crate('autre', 0.5, 0.7)], [-5, 0, 2]));
    const way = run(world, 14);
    expect(far(way)).toBeCloseTo(3, 2);
    expect(aside(way)).toBeGreaterThan(0.5);
    expect(Math.max(...way.map(([, z]) => z))).toBeLessThan(0.1);
    const met = new World(hall({}, [crate('caisse', 0.5, 0)], [-5, 0, 2]));
    let stood = false;
    const round = run(met, 24, at => { if (!stood && Math.abs(at[2]!) > 0.3) { stood = true; met.player[0] = 0.6; met.player[2] = Math.sign(at[2]!) * 0.75; } });
    expect([stood, far(round) > 2.99]).toEqual([true, true]);
  });
  it('pas de passage, détour trop long ou arrêt occupé : il attend, et repart quand la voie est libre', () => {
    const shut = [box('mur-n', [0, 1, -1.75], [0.4, 2, 2.6]), box('mur-s', [0, 1, 1.75], [0.4, 2, 2.6])];
    const world = new World(hall({}, shut));
    expect(far(run(world, 10))).toBeLessThan(0);
    world.player[0] = -5; world.player[2] = 2;
    expect(far(run(world, 8))).toBeCloseTo(3, 2);
    expect(far(run(new World(hall({ around: 1 })), 10))).toBeLessThan(0);
    // R-01 stands on the very end: never skipped.
    const end = run(new World(hall({}, [], [3, 0, 0])), 12);
    expect([far(end) < 2.7, aside(end)]).toEqual([true, 0]);
  });
  it('un point où il attend n’est pas sauté, un point de passage peut l’être', () => {
    const at = [0, 0, 0], points = [[3, 0, 0], [6, 0, 0]] as [number, number, number][];
    expect(far(run(new World(hall({ points, legs: [{ wait: 2 }] }, [], at)), 12))).toBeLessThan(0);
    expect(far(run(new World(hall({ points }, [], at)), 14))).toBeCloseTo(3, 2);
  });
  it('un détour va à la vitesse de son mode ; en panne, il s’arrête en plein détour', () => {
    let seconds = 0;
    const plain = new World(hall());
    for (; Math.abs(agv(plain)[2]!) < 0.2; seconds += 1 / 30) plain.step(0, 0, 1 / 30);
    const during = (modeTraits: object) => {
      const base = hall(), world = new World(roomSchema.parse({ ...base, memories: [{ id: 'mode', label: 'Mode', kind: 'steps', values: ['Normal', 'Autre'] }],
        entities: base.entities.map(item => (item.id === 'agv' ? { ...item, modes: 'mode', modeTraits: { Autre: modeTraits } } : item)),
        reactions: [{ id: 'r', label: 'Change', when: [{ on: 'level-starts' }], do: [{ do: 'wait', seconds: Math.round(seconds * 10) / 10 }, { do: 'set-memory', memory: 'mode', value: 'Autre' }] }] }));
      run(world, seconds + 0.2);
      const way = run(world, 0.4);
      expect(Math.abs(way[0]![1])).toBeGreaterThan(0.1);
      // Its fastest tick: at a corner it only turns.
      return Math.max(...way.slice(1).map(([x, z], index) => Math.hypot(x - way[index]![0], z - way[index]![1]))) * 30;
    };
    expect(during({ speed: 1 })).toBeCloseTo(1);
    expect(during({ speed: 0.5 })).toBeCloseTo(0.5);
    expect(during({ out: 'broken' })).toBeCloseTo(0);
  });
  it('sur signal, rappelé en plein détour : il rentre', () => {
    const world = new World(hall({ mode: 'signal', on: 'levier' }, [box('levier', [-5, 1, -2.9], [0.2, 0.2, 0.1], { solid: false, mechanism: { type: 'switch', initial: false } })]));
    world.force('levier', true);
    const out = run(world, 5.5);
    expect(aside(out)).toBeGreaterThan(0.2);
    world.force('levier', false);
    const back = run(world, 14);
    expect(back.at(-1)![0]).toBeCloseTo(-3, 2);
    expect(back.at(-1)![1]).toBeCloseTo(0, 5);
  });
  it('sauvegardé en plein détour, il continue de la même façon', () => {
    const room = hall(), one = new World(room);
    for (let tick = 0; tick < 300 && Math.abs(agv(one)[2]) < 0.2; tick++) one.step(0, 0, 1 / 30);
    expect(Math.abs(agv(one)[2])).toBeGreaterThan(0.2);
    const saved = JSON.parse(JSON.stringify(one.snapshot()));
    expect(Object.keys(saved.detours)).toEqual(['agv']);
    const two = World.restore(room, saved)!;
    expect(run(two, 6)).toEqual(run(one, 6));
  });
  it('seul un robot du kit a ce réglage', () => {
    const room = hall();
    const bad = { ...room, entities: room.entities.map(item => { const { model: _model, ...rest } = item; void _model; return item.id === 'agv' ? rest : item; }) };
    expect(roomSchema.safeParse(bad).error?.issues.map(item => item.message).join()).toContain('robot mobile');
  });
});
