import { expect, it } from 'vitest';
import fixture from './fixtures/scenes/sequence-lab.json';
import { Sequence } from '../src/runtime/sequence';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

it('reconnaît les fronts, préserve le préfixe utile et respecte le reset', () => {
  const sequence = new Sequence(['a', 'a', 'c'], () => false);
  let active = false;
  const sample = (...inputs: string[]) => sequence.sample(
    port => inputs.includes(port),
    value => { active = value; return true; },
  );
  sample('a');
  sample('a');
  sample('c');
  expect(active).toBe(false);
  for (let i = 0; i < 3; i++) { sample(); sample('a'); }
  sample();
  sample('c');
  expect(active).toBe(true);
  sample('reset');
  expect(active).toBe(false);
  sample();
  sample('a', 'c');
  sample('a');
  sample();
  sample('c');
  expect(active).toBe(false);
});

it('combine des impulsions du monde pour ouvrir la porte après A, C, B', () => {
  const world = new World(fixture);
  for (const [key, x] of [['a', -0.75], ['c', 0.75], ['b', 0]] as const) {
    world.player[0] = x;
    expect(use(world, `button-${key}`)).toBe(true);
    expect(world.active('gate')).toBe(false);
    world.step(0, 0, 1 / 30);
  }
  expect(world.active('gate')).toBe(true);
  for (let i = 0; i < 12; i++) world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(true);
});
