import { expect, it } from 'vitest';
import room from '../src/content/reference.json';
import annex from '../src/content/connection.json';
import manifest from '../src/content/connection-campaign.json';
import overlay from '../src/content/connection-overlay.json';
import { Journey } from '../src/runtime/journey';

const landing = { ...room, entities: [...room.entities, ...overlay.entities], links: [...room.links, ...overlay.links] };

it('valide le passage, place le robot et conserve l’état au retour', () => {
  const journey = new Journey([landing, annex], manifest);
  const first = journey.active;
  first.player.splice(0, 3, 0, 0, -1.4);
  expect(journey.enter('annex-exit')).toBeUndefined();
  first.player.splice(0, 3, 1.075, 0, 0.85);
  expect(first.interact('control')).toBe(true);
  expect(journey.enter('annex-exit')).toBeUndefined();
  first.player.splice(0, 3, 0, 0, -1.4);
  expect(journey.enter('annex-exit')?.room.id).toBe('annex');
  expect(journey.active.player).toEqual([0, 0, 1.1]);
  expect(journey.enter('return')).toBe(first);
  expect(first.player).toEqual([0, 0, -0.5]);
  expect(first.active('gate')).toBe(true);
});

it('refuse une destination manquante ou un point d’arrivée bloqué', () => {
  expect(() => new Journey([landing], manifest)).toThrow(/Liaison invalide/);
  expect(() => new Journey([landing, annex], {
    ...manifest, routes: [{ from: 'annex', exit: 'return', to: 'reference', spawn: [0, 0, -0.9] }],
  })).toThrow(/Liaison invalide/);
});

it('recharge un point de reprise et ignore atomiquement un état incompatible', () => {
  const source = new Journey([landing, annex], manifest);
  source.active.player.splice(0, 3, 1.075, 0, 0.85);
  expect(source.active.interact('control')).toBe(true);
  source.active.player.splice(0, 3, 0, 0, -1.4);
  expect(source.enter('annex-exit')).toBeDefined();
  const saved = source.checkpoint();
  const restored = new Journey([landing, annex], manifest);
  const initial = restored.checkpoint();
  expect(restored.restore({ ...saved, version: 2 })).toBe(false);
  expect(restored.restore({ ...saved, position: [2, 0, 0] })).toBe(false);
  expect(restored.checkpoint()).toEqual(initial);
  expect(restored.restore(saved)).toBe(true);
  expect(restored.checkpoint()).toEqual(saved);
  expect(restored.enter('return')?.active('gate')).toBe(true);
});
