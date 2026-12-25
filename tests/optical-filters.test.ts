import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const room = () => insertPrefab(
  { ...createClosedRoom('filter-test', 'Banc optique', { width: 4, depth: 4, height: 2.4 }), spawn: [-0.4, 0, 1] },
  'filter', [0, 0, 0],
);

it('filtre le faisceau uniquement tant que le module est inséré', () => {
  const world = new World(room());
  expect(world.active('filter-1-receiver')).toBe(false);
  expect(world.beamColors).toEqual([[1, 1, 1]]);
  expect(use(world, 'filter-1-module')).toBe(true);
  world.player[2] = 0.4;
  expect(use(world, 'filter-1-socket')).toBe(true);
  expect(world.beamColors).toEqual([[1, 1, 1], [1, 0, 0]]);
  expect(world.active('filter-1-indicator')).toBe(true);
  expect(use(world, 'filter-1-socket')).toBe(true);
  expect(world.active('filter-1-indicator')).toBe(false);
});

it('absorbe un faisceau lorsque deux filtres successifs sont incompatibles', () => {
  const original = room();
  const world = new World({ ...original, entities: [...original.entities, {
    id: 'blue', label: 'Filtre bleu', position: [0, 0.44, -0.5], size: [0.2, 0.2, 0.04],
    color: '#3456ff', solid: false, mechanism: { type: 'optical-filter', spectrum: 'blue' },
  }] });
  expect(use(world, 'filter-1-module')).toBe(true);
  world.player[2] = 0.4;
  expect(use(world, 'filter-1-socket')).toBe(true);
  expect(world.active('filter-1-receiver')).toBe(false);
  expect(world.beams[1]?.[1][2]).toBeCloseTo(-0.48);
});

it('interdit une boucle immédiate entre détecteur et filtre commandé', () => {
  const original = room();
  expect(() => new World({ ...original, links: [
    { from: 'filter-1-receiver', to: 'filter-1-filter' },
  ] })).toThrow(/Cycle combinatoire/);
});
