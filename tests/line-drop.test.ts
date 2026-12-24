import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { withDrop } from '../src/content/line-drop';
import { withStopper } from '../src/content/line-stopper';
import { additionsOf, withoutAddition } from '../src/content/machine-additions';
import { usineRoom } from '../src/content/maps/usine';
import { insertPrefab } from '../src/content/prefabs';
import { productionLines } from '../src/content/production-line';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const room = (entities: object[], links: object[] = []): Room => roomSchema.parse({
  schemaVersion: usineRoom().schemaVersion, id: 'essai', title: 'Essai', spawn: [0, 0, 6],
  entities: [{ id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true }, ...entities], links,
});
/** A belt the way it goes, an arrival at its start, a machine further on. */
const line = (axis: 'x' | 'z', way: 1 | -1, machine: object, every = 2): Room => {
  const at = (x: number, y: number) => (axis === 'x' ? [way * x, y, 0] : [0, y, way * x]);
  return room([
    { id: 'tapis', label: 'Tapis', position: at(0, 0.4), size: axis === 'x' ? [9, 0.2, 0.6] : [0.6, 0.2, 9], color: '#444444', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis, speed: way * 0.6 } },
    { id: 'arrivee', label: 'Arrivée', model: 'part-chute', position: at(-4, 2), size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff'], count: 8, every, size: 0.24 } },
    { id: 'machine', label: 'Machine', position: at(1.6, 1.15), size: [1.4, 2.3, 1.4], ...(axis === 'z' ? { yaw: 3 } : {}), color: '#d0492f', solid: true, ...machine },
  ]);
};
const press = { model: 'cube-press', mechanism: { type: 'part-station', seconds: 2 } };
const grinder = { model: 'part-grinder', mechanism: { type: 'part-station', seconds: 2, shape: 'granules' } };
const id = (from: Room, name: string) => from.entities.find(entity => entity.id === name)!;

describe('a belt that climbs before a machine (USINE-3)', () => {
  for (const [axis, way] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]] as const) it(`${way > 0 ? 'towards' : 'against'} ${axis}: the pieces fall before the machine, and go through it`, () => {
    const made = roomSchema.parse(withDrop(line(axis, way, press), 'machine'));
    const world = new World(made);
    const k = axis === 'x' ? 0 : 2;
    let high = 0, worked = 0, past = 0;
    for (let tick = 0; tick < 60 * 40; tick++) {
      world.step(0, 0, 1 / 60);
      if (world.active('machine')) worked++;
      for (const part of world.parts!.parts) if (part.state !== 'waiting') {
        if (part.state === 'belt') high = Math.max(high, part.at[1]);
        if (part.state === 'floor') past += part.at[k]! * way > 4 ? 0 : 100;
      }
    }
    expect(high).toBeCloseTo(0.5 + 0.9 + 0.12, 1);
    expect(worked).toBeGreaterThan(60 * 6);
    expect(past).toBe(0);
    expect(productionLines(made)[0]!.sections.flatMap(section => section.steps).map(step => step.id)).toContain('machine');
  });

  it('into the mouth of a grinder, that is then fed from above', () => {
    const made = roomSchema.parse(withDrop(line('x', 1, grinder), 'machine'));
    expect(id(made, 'machine').mechanism).toMatchObject({ passage: 'top' });
    const world = new World(made);
    let ground = 0;
    for (let tick = 0; tick < 60 * 40; tick++) { world.step(0, 0, 1 / 60); if (world.parts!.parts.some(part => part.shape === 'granules' && part.state === 'belt' && part.at[0] > 2.3 && part.at[1] < 0.7)) ground++; }
    expect(ground).toBeGreaterThan(60);
  });

  it('no piece hangs in the air when the line is full', () => {
    const base = withStopper(line('x', 1, { ...press, mechanism: { type: 'part-station', seconds: 30 } }, 0.8), 'machine') as { room: Room };
    const world = new World(roomSchema.parse(withDrop(base.room, 'machine')));
    let longest = 0, now = 0;
    for (let tick = 0; tick < 60 * 40; tick++) { world.step(0, 0, 1 / 60); now = world.parts!.parts.some(part => part.state === 'falling' && part.at[0] > -3) ? now + 1 : 0; longest = Math.max(longest, now); }
    expect(longest).toBeLessThan(60);
  });

  it('is taken off as it came, and says what is missing when there is no room', () => {
    for (const machine of [press, grinder]) {
      const before = line('x', 1, machine);
      const made = withDrop(before, 'machine') as Room;
      expect(additionsOf(made, id(made, 'machine')).drop).toBeDefined();
      expect(withDrop(made, 'machine')).toMatch(/déjà/);
      const back = withoutAddition(made, id(made, 'machine'), 'drop') as Room;
      expect(back.entities.map(entity => entity.id)).toEqual(before.entities.map(entity => entity.id));
      expect(id(back, 'tapis').size[0]).toBeCloseTo(9, 3);
      expect(id(back, 'tapis').position[0]).toBeCloseTo(0, 3);
      expect(id(back, 'machine').mechanism).toEqual(id(before, 'machine').mechanism);
    }
    const near = line('x', 1, press);
    expect(withDrop({ ...near, entities: near.entities.map(entity => (entity.id === 'arrivee' ? { ...entity, position: [0, 2, 0] } : entity)) } as Room, 'machine')).toMatch(/Il manque [\d,]+ m/);
  });
});

it('« Broyer et presser », ready to lay: what falls in the grinder leaves as cubes, one load at a time in the press', () => {
  const laid = roomSchema.parse(insertPrefab(room([]), 'recycle-line', [0, 0, 0]));
  const [own, ...others] = productionLines(laid);
  expect(others).toEqual([]);
  expect(own!.warnings).toEqual([]);
  const world = new World(laid);
  const press = laid.entities.find(entity => entity.model === 'cube-press')!;
  const gate = laid.entities.find(entity => entity.model === 'part-gate')!;
  let out = 0, most = 0;
  for (let tick = 0; tick < 60 * 60; tick++) {
    world.step(0, 0, 1 / 60);
    const parts = world.parts!.parts.filter(part => part.state === 'belt' || part.state === 'station');
    if (parts.some(part => part.shape === 'cube' && part.at[0] > 3.4)) out++;
    most = Math.max(most, parts.filter(part => part.shape === 'granules' && part.at[0] > gate.position[0] + 0.05 && part.at[0] <= press.position[0]).length);
    expect(world.parts!.parts.filter(part => part.state === 'floor')).toHaveLength(0);
  }
  expect(out).toBeGreaterThan(300);
  expect(most).toBe(1);
});
