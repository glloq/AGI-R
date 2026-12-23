import { expect, test } from 'vitest';
import '../src/runtime/families-all';
import { levelReview } from '../src/content/level-review';
import { cubesRoom } from '../src/content/maps/cubes';
import { productionLines } from '../src/content/production-line';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const room = roomSchema.parse(cubesRoom());

test('« À vérifier » n’a rien à redire à l’atelier des cubes, ni ses lignes', () => {
  expect(levelReview(room).filter(item => item.severity !== 'todo').map(item => item.text)).toEqual([]);
  expect(productionLines(room).flatMap(line => line.warnings)).toEqual([]);
});

test('three minutes of it: one piece at a time under the torches, both lines go on, nothing falls on the floor', () => {
  const world = new World(room);
  const lift = room.entities.find(entity => entity.id === 'elevateur')!;
  const lifted = new Set<number>(), late = new Set<number>();
  for (let k = 0; k < 60 * 180; k++) {
    world.step(0, 0, 1 / 60);
    const moving = world.parts!.parts.map((part, index) => ({ part, index })).filter(({ part }) => part.state !== 'waiting');
    const near = moving.filter(({ part }) => part.at[2] > 1 && part.at[2] < 3 && part.at[0] > -3.9 && part.at[0] < -2.7);
    expect(near.length).toBeLessThan(2);
    for (const { part } of moving) if (part.state === 'floor') throw new Error(`une pièce au sol en ${part.at.map(value => value.toFixed(2)).join(' ')}`);
    for (const { part, index } of moving) if (part.at[0] > lift.position[0] + 1 && part.at[1] > 1.8 && part.at[2] > 1 && part.at[2] < 3) { lifted.add(index); if (k > 60 * 120) late.add(index); }
  }
  expect(lifted.size).toBeGreaterThan(5);
  expect(late.size).toBeGreaterThan(3);
});

test('the cartons leave by four on their vehicle, that comes back for more', () => {
  const world = new World(room);
  const agv = room.entities.find(entity => entity.id === 'agv-cartons')!;
  let trips = 0, away = false;
  for (let k = 0; k < 60 * 300; k++) {
    world.step(0, 0, 1 / 60);
    const gone = world.position(agv)[2]! > 2;
    if (gone && !away) { trips++; expect(world.parts!.parts.filter(part => part.state === 'carried')).toHaveLength(4); }
    away = gone;
  }
  expect(trips).toBeGreaterThan(1);
});
