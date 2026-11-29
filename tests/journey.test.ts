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
