import { expect, test } from 'vitest';
import { labCatalog } from '../src/content/lab-catalog';
import type { Entity } from '../src/content/room';
import { showcaseRoom } from '../src/content/showcase-room';
import { panelTokens } from '../src/rendering/surfaces/artworks';
import { World } from '../src/runtime/world';

const room = showcaseRoom();
const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 2e-3);

test('la vitrine est la salle du lien public, valide et sous le plafond d’entités', () => {
  expect(labCatalog[0]!.key).toBe('showcase');
  expect(room.entities.length).toBeLessThanOrEqual(150);
  // Every station of the brief is present.
  const ids = room.entities.map(entity => entity.id);
  for (const station of ['weighted-gate-1-door', 'key-lock-1-lock', 'code-safe-1-keypad', 'photo-lock-1-reader', 'transmission-1-lever',
    'ramp-1-slope', 'low-passage-1-lintel', 'light-sensor', 'hidden-eye', 'beam-mirror', 'console']) expect(ids).toContain(station);
});

test('aucun solide n’en chevauche un autre et le départ du robot est libre', () => {
  const solids = room.entities.filter(entity => entity.solid && !entity.colliders);
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) expect(overlap(solids[i]!, solids[j]!), `${solids[i]!.id} / ${solids[j]!.id}`).toBe(false);
  }
  const robot = { id: 'r', position: [room.spawn[0], 0.2, room.spawn[2]], size: [0.5, 0.38, 0.5] } as unknown as Entity;
  for (const solid of solids) expect(overlap(robot, solid), solid.id).toBe(false);
});

test('les panneaux de commandes dessinent les touches et restent des indices garantis', () => {
  const panels = room.entities.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.document?.style === 'panel');
  expect(panels.length).toBeGreaterThanOrEqual(11);
  for (const entity of panels) expect(entity.mechanism).toMatchObject({ clue: true });
  expect(panelTokens('[Z][Q] conduire · [Page↑] angle')).toEqual([
    { key: true, text: 'Z' }, { key: true, text: 'Q' }, { key: false, text: ' conduire · ' }, { key: true, text: 'Page↑' }, { key: false, text: ' angle' },
  ]);
  expect(panelTokens('sans touche')).toEqual([{ key: false, text: 'sans touche' }]);
});

test('les stations fonctionnent : rayon dévié par la manivelle, interrupteur de la plateforme', () => {
  const world = new World(room);
  expect(world.active('beam-lamp')).toBe(false);
  world.player.splice(0, 3, -1.8, 0, 2.0);
  world.heading = 0;
  expect(world.apply({ type: 'interact', entity: 'beam-crank' })).toBe(true);
  for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
  expect(world.active('beam-lamp')).toBe(true);
  // On the platform (0.3 m high), the switch lights its lamp.
  world.player.splice(0, 3, -5.0, 0.3, 1.9);
  world.heading = 0;
  expect(world.apply({ type: 'interact', entity: 'ramp-switch' })).toBe(true);
  for (let i = 0; i < 5; i++) world.step(0, 0, 1 / 30);
  expect(world.active('ramp-lamp')).toBe(true);
});
