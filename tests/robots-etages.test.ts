// ROBOTS-4 (docs/232, ADR 0304): a mobile robot changes floor, by a lift or in the air.
import { describe, expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { addCore, coreNeeds } from '../src/content/stair-cores';
import { World } from '../src/runtime/world';

const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, solid: true, color: '#333333', position, size, ...more });
const agv = (courier: object, at = [-3, 0.1, 0]) => box('agv', at, [0.6, 0.2, 0.6], { model: 'agv', courier });
const crate = (at: number[]) => box('caisse', at, [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 1 } });
const plate = (at: number[]) => box('plaque', at, [0.8, 0.05, 0.8], { solid: false, mechanism: { type: 'weight-plate', threshold: 1 } });
const lift = (more: object = {}, size = 1.2) => box('ascenseur', [0, 0.03, 0], [size, 0.06, size], { mechanism: { type: 'elevator', mode: 'auto', travel: 1.94, speed: 0.8, dwell: 2, ...more } });
const names = ['joins', 'loses', 'takes', 'delivers', 'stuck', 'home', 'waits', 'storey'];
const journal = {
  memories: names.map(id => ({ id, label: id, kind: 'counter', initial: 0, min: 0, max: 99 })),
  reactions: names.map(event => ({ id: `dit-${event}`, label: event, when: [{ on: 'courier', entity: 'agv', event }], do: [{ do: 'add-memory', memory: event, value: 1 }] })) as object[],
};
/** A floor, and another 2 m up from x 0.6 on. */
const floors = (entities: object[], spawn: number[], more: object = {}) => new World(roomSchema.parse({
  schemaVersion: complexeRoom().schemaVersion, id: 'etages', title: 'Étages', spawn, links: [], ...journal, ...more,
  entities: [box('sol', [0, -0.1, 0], [12, 0.2, 6]), box('dalle', [3.4, 1.9, 0], [5.5, 0.2, 6]), ...entities],
}));
const place = (world: World, id = 'agv') => world.position(world.room.entities.find((item: Entity) => item.id === id)!);
const run = (world: World, seconds: number, each?: () => void) => { for (let tick = 0; tick < seconds * 30; tick++) { world.step(0, 0, 1 / 30); each?.(); } };
const until = (world: World, done: () => boolean, most = 60) => { let time = 0; for (; time < most && !done(); time += 0.5) run(world, 0.5); return time; };
const feet = (world: World, tall = 0.2) => place(world)[1] - tall / 2;
const count = (world: World, event: string) => world.reactions!.memory(event);
const orders = (...steps: object[]) => ({ ...journal, reactions: [...journal.reactions, { id: 'ordre', label: 'ordre', when: [{ on: 'level-starts' }], do: steps }] });
const away = (world: World) => Math.hypot(place(world)[0] - world.player[0]!, place(world)[2] - world.player[2]!);

describe('robot qui prend l’ascenseur', () => {
  it('monte rejoindre R-01, puis redescend avec l’ascenseur qu’il rappelle', () => {
    const world = floors([agv({ start: 'follow', speed: 1 }), lift()], [4, 2, 0], journal);
    until(world, () => count(world, 'joins') === 1);
    expect(feet(world)).toBeCloseTo(2, 2);
    expect(away(world)).toBeLessThan(1.7);
    expect([count(world, 'waits'), count(world, 'storey'), count(world, 'loses')]).toEqual([0, 1, 0]);
    // The lift goes back down by itself; R-01 is below again.
    run(world, 8);
    expect(place(world, 'ascenseur')[1]).toBeCloseTo(0.03, 2);
    world.player.splice(0, 3, -4, 0, 1.5);
    until(world, () => count(world, 'joins') === 2);
    expect(feet(world)).toBeCloseTo(0, 2);
    expect(count(world, 'waits')).toBe(1);
  });
  it('à travers une sauvegarde faite pendant la montée', () => {
    const world = floors([agv({ start: 'follow', speed: 1 }), lift()], [4, 2, 0], journal);
    until(world, () => feet(world) > 0.8);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    const other = World.restore(world.room, saved)!;
    until(other, () => count(other, 'joins') === 1);
    expect(feet(other)).toBeCloseTo(2, 2);
  });
  it('livre une caisse en haut, la rapporte à sa place, rentre à la sienne', () => {
    const world = floors([agv({ load: 'caisse', to: 'plaque', speed: 1 }), crate([-3, 0.2, 2]), plate([4, 2.025, 1]), lift()], [-5, 0, -2],
      orders({ do: 'courier', entity: 'agv', order: 'carry' }));
    until(world, () => world.active('plaque'));
    expect(world.active('plaque')).toBe(true);
    expect(place(world, 'caisse')[1]).toBeCloseTo(2.25, 1);
    const back = floors([agv({ load: 'caisse', to: 'caisse', speed: 1, start: 'carry' }, [3, 2.1, -1]), crate([-3, 0.2, 2]), lift()], [-5, 0, -2], journal);
    back.step(0, 0, 1 / 30);
    until(back, () => Number(count(back, 'delivers')) > 0);
    until(back, () => Math.abs(feet(back) - 2) < 0.01 && Math.hypot(place(back)[0] - 3, place(back)[2] + 1) < 0.02);
    expect(place(back)[0]).toBeCloseTo(3, 1);
    expect(feet(back)).toBeCloseTo(2, 2);
  });
  it('avec un va-et-vient, il l’attend ; avec un ascenseur commandé, il le dit et attend le signal', () => {
    const cycle = floors([agv({ start: 'follow', speed: 1 }), lift({ mode: 'cycle' })], [4, 2, 0], journal);
    until(cycle, () => count(cycle, 'joins') === 1);
    expect(feet(cycle)).toBeCloseTo(2, 2);
    const wired = floors([agv({ start: 'follow', speed: 1 }), lift({ mode: 'signal' })], [4, 2, 0], journal);
    run(wired, 40);
    expect(feet(wired)).toBeLessThan(0.1);
    expect([count(wired, 'waits'), count(wired, 'loses')]).toEqual([1, 1]);
  });
  it('« attend un ascenseur » peut lui dire de rester là', () => {
    const world = floors([agv({ start: 'follow', speed: 1 }), lift({ mode: 'cycle', dwell: 1 })], [4, 2, 0], { ...journal,
      reactions: [...journal.reactions, { id: 'reste', label: 'reste', when: [{ on: 'courier', entity: 'agv', event: 'waits' }], do: [{ do: 'courier', entity: 'agv', order: 'stay' }] }] });
    run(world, 40);
    expect([count(world, 'waits'), count(world, 'storey')]).toEqual([1, 0]);
    expect(feet(world)).toBeLessThan(0.07);
  });
  it('trop large pour la plateforme, il ne la prend pas et le dit', () => {
    const world = floors([agv({ start: 'follow', speed: 1 }), lift({}, 0.5)], [4, 2, 0], journal);
    run(world, 12);
    expect(feet(world)).toBeCloseTo(0, 2);
    expect(count(world, 'loses')).toBe(1);
  });
  it('reste sans bouger tant que l’ascenseur est au même étage que R-01', () => {
    const world = floors([agv({ start: 'follow', speed: 1 }), lift()], [-5, 0, 0], journal);
    run(world, 10, () => expect(feet(world)).toBeLessThan(0.07));
    expect(count(world, 'storey')).toBe(0);
  });
});

describe('ascenseur fermé, à portes', () => {
  const tower = (more: object, climber: 'human' | 'robot' = 'robot') => {
    let base = singleRoomPlan(6, 5, 2.6);
    for (let storey = 1; storey <= 2; storey++) {
      const added = addStoreyOnTop(base);
      if ('reason' in added) throw new Error(added.reason);
      base = added.plan;
    }
    const first = base.rooms[0]!, need = coreNeeds('lift', climber);
    const made = addCore(base, { kind: 'lift', climber, from: 0, to: 2, rect: { x: first.x + first.width, z: first.z + 1, width: need.length, depth: need.across }, link: 'passage' } as never);
    if ('reason' in made) throw new Error(made.reason);
    const level = floorPlanRoom(made.plan, 'tour', 'Tour') as unknown as { entities: object[] };
    const world = new World(roomSchema.parse({ ...level, ...journal, entities: [...level.entities, agv({ start: 'follow', speed: 1, ...more }, [first.x + 2, 0.1, first.z + 1.5])] }));
    const cabin = world.room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
    return { world, cabin, up: storeyElevation(made.plan, 2) };
  };
  it('l’appelle, attend ses portes, monte au 2e où est R-01', () => {
    const { world, up, cabin } = tower({});
    world.player.splice(0, 3, cabin.position[0] - 4, up, cabin.position[2]);
    until(world, () => count(world, 'joins') === 1, 90);
    expect(feet(world)).toBeCloseTo(up, 1);
  });
  it('monte dans une grande cabine à côté de R-01, et sort avec lui', () => {
    const { world, up, cabin } = tower({ gap: 0.4 }, 'human');
    world.player.splice(0, 3, cabin.position[0] + 0.35, cabin.position[1] + cabin.size[1] / 2, cabin.position[2] + 0.35);
    until(world, () => Math.abs(place(world)[0] - cabin.position[0]) < 0.45 && Math.abs(place(world)[2] - cabin.position[2]) < 0.45, 40);
    expect(world.apply({ type: 'call-lift', entity: cabin.id, stop: 2 })).toBe(true);
    run(world, 25);
    expect(world.player[1]).toBeCloseTo(up + 0.06, 1);
    expect(feet(world)).toBeCloseTo(up + 0.06, 1);
    world.player.splice(0, 3, cabin.position[0] - 4, up, cabin.position[2]);
    run(world, 12);
    expect(feet(world)).toBeCloseTo(up, 1);
    expect(away(world)).toBeLessThan(1.4);
  });
});

describe('drone', () => {
  const drone = (courier: object, at = [-3, 0.15, 0]) => box('agv', at, [0.5, 0.3, 0.5], { model: 'drone', courier });
  it('passe au-dessus du vide jusqu’à l’étage de R-01, puis redescend', () => {
    const world = floors([drone({ start: 'follow', speed: 1 })], [4, 2, 0], journal);
    until(world, () => count(world, 'joins') === 1);
    expect(place(world)[1]).toBeCloseTo(2 + 1.2 + 0.15, 1);
    world.player.splice(0, 3, -4, 0, 1.5);
    until(world, () => count(world, 'joins') === 2);
    expect(place(world)[1]).toBeCloseTo(1.35, 1);
    expect(count(world, 'storey')).toBe(2);
  });
  it('de sous la dalle, il sort d’abord à découvert ; rien ne le traverse', () => {
    const world = floors([drone({ start: 'follow', speed: 1 }, [3, 0.15, 1])], [4, 2, 0], journal);
    until(world, () => {
      const [x, y, z] = place(world);
      expect(Math.min(x - 0.4, 3.25 - z) > 0.01 && y + 0.15 > 1.81 && y - 0.15 < 1.99).toBe(false);
      return count(world, 'joins') === 1;
    });
    expect(count(world, 'joins')).toBe(1);
  });
  it('monte une caisse à l’étage', () => {
    const world = floors([drone({ start: 'carry', load: 'caisse', to: 'plaque', speed: 1 }), crate([-3, 0.2, 2]), plate([3, 2.025, 1])], [-5, 0, -2], journal);
    until(world, () => world.active('plaque'));
    expect(world.active('plaque')).toBe(true);
    expect(place(world, 'caisse')[1]).toBeCloseTo(2.25, 1);
  });
});
