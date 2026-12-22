import { expect, it } from 'vitest';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import { stepText } from '../src/content/reaction-words';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { TICK_SECONDS } from '../src/core/clock';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const lost = (text?: string) => roomSchema.parse({ ...animatedRoom({ entities: [toggle('s')], links: [] }),
  reactions: [{ id: 'piege', label: 'Piège', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'lose', ...(text ? { text } : {}) }] }] }) as Room;
function pressed(world: World) {
  const entity = world.room.entities.find(item => item.id === 's')!;
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  const done = world.apply({ type: 'interact', entity: 's' });
  ticks(world, 3);
  return done;
}

it('LIENS-15 : une réaction fait perdre la partie, R-01 ne fait plus rien, une sauvegarde le garde', () => {
  const room = lost('Repéré');
  const world = new World(room);
  expect(world.failure).toBeUndefined();
  expect(pressed(world)).toBe(true);
  expect(world.failure).toBe('Repéré');
  expect(pressed(world)).toBe(false);
  const before = [...world.player];
  for (let i = 0; i < 30; i++) world.drive(1, 0, 1 / 60);
  expect(world.player[0]).toBeCloseTo(before[0]!, 3);
  expect(world.player[2]).toBeCloseTo(before[2]!, 3);
  expect(World.restore(room, JSON.parse(JSON.stringify(world.snapshot())))?.failure).toBe('Repéré');
  expect(stepText(room, { do: 'lose', text: 'Repéré' })).toBe('Faire perdre la partie (« Repéré »)');
});

it('LIENS-15 : une partie gagnée ne se perd plus', () => {
  const world = new World(lost());
  world.won = true;
  pressed(world);
  expect(world.failure).toBeUndefined();
});

it('LIENS-15 : « Un compte à rebours » perd la partie au bout d’une minute', () => {
  const made = applyModel(roomSchema.parse(animatedRoom({ entities: [toggle('s')], links: [] })) as Room, reactionModels.find(item => item.id === 'countdown')!);
  if ('refusal' in made) throw new Error(made.refusal);
  const world = new World(roomSchema.parse(made.room));
  ticks(world, Math.round(58 / TICK_SECONDS));
  expect(world.failure).toBeUndefined();
  ticks(world, Math.round(3 / TICK_SECONDS));
  expect(world.failure).toBe('Temps écoulé');
});
