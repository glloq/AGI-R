import { beforeAll, describe, expect, it } from 'vitest';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { routeClips } from '../src/content/route-clips';
import type { Entity } from '../src/content/room';
import { AnimationEngine } from '../src/runtime/animation/engine';
import { familiesOf, registerFamily } from '../src/runtime/families';
import { World } from '../src/runtime/world';

beforeAll(() => registerFamily('animation', AnimationEngine));

const shell = () => createClosedRoom('t', 'T', { width: 8, depth: 8, height: 2.6 });
const deck = (spin: number, kind = 1, extra: Partial<Entity> = {}): Entity => {
  let entity = createFormPiece({ entities: [] }, 'platform', 0, 0);
  for (const [key, value] of [['kind', kind], ['w', 3], ['d', 3], ['h', 0.12]] as const) entity = withFormChange(entity, { param: [key, value] });
  return { ...entity, id: 'plateau', spin, ...extra } as Entity;
};
const room = (entity: Entity) => roomSchema.parse({ ...shell(), spawn: [3, 0, 3], entities: [...shell().entities, entity] });

/** The turntable (docs/183): a round platform that turns on itself and takes R-01 round. */
describe('plateau tournant', () => {
  it('emporte R-01 et tourne sa tête avec lui, sans l’écarter du centre', () => {
    const world = new World(room(deck(30)));
    Object.assign(world.player, [1, 0.12, 0]);
    const heading = world.heading;
    for (let i = 0; i < 90; i++) world.step(0, 0, 1 / 30);
    // 30 degrees a second for three seconds: a quarter turn to the left, from the east to the north.
    expect(world.player[0]).toBeCloseTo(0, 1);
    expect(world.player[2]).toBeCloseTo(-1, 1);
    expect(Math.hypot(world.player[0], world.player[2])).toBeCloseTo(1, 1);
    expect(world.heading - heading).toBeCloseTo(Math.PI / 2, 1);
  });

  it('laisse R-01 en place à côté du plateau', () => {
    const world = new World(room(deck(30)));
    Object.assign(world.player, [2.5, 0, 0]);
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    expect(world.player[0]).toBeCloseTo(2.5);
    expect(world.player[2]).toBeCloseTo(0);
  });

  it('a son mouvement en boucle, dans son sens, et se lit dans Orchestrer', () => {
    const made = room(deck(-24));
    expect(familiesOf(made)).toContain('animation');
    const [clip] = routeClips(made);
    expect(clip).toMatchObject({ duration: 15, loop: 'loop', autoplay: true });
    expect(JSON.stringify(clip!.tracks)).toContain('-360');
    expect(JSON.stringify([...builtinBehaviours(made.entities, id => id)])).toContain('tourne sur lui-même en 15');
  });

  it('n’existe que sur une plateforme ronde qui reste en place', () => {
    expect(() => room(deck(30))).not.toThrow();
    expect(() => room(deck(30, 0))).toThrow(/ronde et fixe/);
    expect(() => room(deck(30, 1, { spring: { height: 1 } }))).toThrow(/ronde et fixe/);
    expect(() => room(deck(30, 1, { route: { points: [[1, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 1 } } as Partial<Entity>))).toThrow(/ronde et fixe/);
  });
});
