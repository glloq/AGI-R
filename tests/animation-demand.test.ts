import { expect, test } from 'vitest';
import { animationPresets } from '../src/content/animation/presets';
import { animationDemand } from '../src/rendering/animation/demand';
import { roomSchema } from '../src/content/room-migrations';
import { animatedRoom, prop } from './animation-helpers';

/** A room whose decor carries the given ready-made behaviours, each in its own clip. */
function level(presets: readonly string[], autoplay = true) {
  const entities = presets.map((_, index) => prop(`decor-${index}`, [index - 1, 1, 0], [0.5, 0.2, 0.5]));
  const room = animatedRoom({ entities });
  const clips = presets.map((id, index) => {
    const preset = animationPresets.find(item => item.id === id)!;
    const built = preset.build([room.entities.find(entity => entity.id === `decor-${index}`)!]);
    return { id: `clip-${index}`, label: preset.label, ...built, autoplay };
  });
  return roomSchema.parse({ ...room, animations: { clips, cameras: [] } });
}

test('un niveau sans animation, ou dont les animations attendent un signal, ne demande aucune image', () => {
  expect(animationDemand(roomSchema.parse(animatedRoom({ entities: [prop('decor', [0, 1, 0])] })))).toEqual({ start: 0, rest: 0, settled: 0, playing: 0 });
  const waiting = animationDemand(level(['fan', 'blink'], false));
  expect(waiting.start).toBe(0);
  expect(waiting.rest).toBe(0);
});

test('un mouvement continu tient la vue à 20 images par seconde ; un clignotement, à quelques-unes', () => {
  const fan = animationDemand(level(['fan']));
  expect(fan.start).toBeGreaterThan(19);
  expect(fan.rest).toBeGreaterThan(19);
  expect(fan.rest).toBeLessThanOrEqual(20);
  const blink = animationDemand(level(['blink']));
  expect(blink.rest).toBeGreaterThan(0);
  expect(blink.rest).toBeLessThan(5);
  // Pictures are shared: two behaviours that change at the same instants do not add up beyond the cap.
  expect(animationDemand(level(['fan', 'gears', 'blink'])).rest).toBeLessThanOrEqual(20);
});

test('un mouvement ponctuel coûte au départ, puis plus rien : le repos est mesuré après sa fin', () => {
  const lift = animationDemand(level(['lift']));
  expect(lift.start).toBeGreaterThan(0);
  expect(lift.rest).toBe(0);
  expect(lift.playing).toBe(0);
  expect(lift.settled).toBeGreaterThanOrEqual(4);
  expect(lift.settled).toBeLessThan(30);
});
