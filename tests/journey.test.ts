import { expect, it } from 'vitest';
import room from '../src/content/reference.json';
import annex from '../src/content/connection.json';
import manifest from '../src/content/connection-campaign.json';
import overlay from '../src/content/connection-overlay.json';
import { Journey } from '../src/runtime/journey';
import { campaignRooms } from '../src/content/campaign';

const landing = { ...room, entities: [...room.entities, ...overlay.entities], links: [...room.links, ...overlay.links] };

it('valide le passage, place le robot et conserve l’état au retour', () => {
  const journey = new Journey(campaignRooms, manifest);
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
  expect(first.active('plan-door-gate')).toBe(true);
});

it('refuse une destination manquante ou un point d’arrivée bloqué', () => {
  expect(() => new Journey([landing], manifest)).toThrow(/Liaison invalide/);
  expect(() => new Journey([landing, annex], {
    ...manifest, routes: [{ from: 'annex', exit: 'return', to: 'reference', spawn: [0, 0, -0.9] }],
  })).toThrow(/Liaison invalide/);
});

it('recharge un point de reprise et ignore atomiquement un état incompatible', () => {
  const source = new Journey(campaignRooms, manifest);
  source.active.player.splice(0, 3, 1.075, 0, 0.85);
  expect(source.active.interact('control')).toBe(true);
  source.active.player.splice(0, 3, 0, 0, -1.4);
  expect(source.enter('annex-exit')).toBeDefined();
  const saved = source.checkpoint();
  const restored = new Journey(campaignRooms, manifest);
  const initial = restored.checkpoint();
  expect(restored.restore({ ...saved, version: 4 })).toBe(false);
  expect(restored.restore({ ...saved, campaign: 'autre-campagne' })).toBe(false);
  const blocked = structuredClone(saved);
  blocked.worlds.find(world => world.room === 'annex')!.snapshot.player = [2, 0, 0];
  expect(restored.restore(blocked)).toBe(false);
  expect(restored.checkpoint()).toEqual(initial);
  expect(restored.restore(saved)).toBe(true);
  expect(restored.checkpoint()).toEqual(saved);
  expect(restored.enter('return')?.active('plan-door-gate')).toBe(true);
});

it('migre une sauvegarde v1 sans perdre les interrupteurs ni la position', async () => {
  const journey = new Journey(campaignRooms, manifest);
  const legacy = {
    version: 1, campaign: 'atelier-annexe-v1', room: 'annex', position: [0.4, 0, 0.2],
    switches: [{ room: 'reference', values: { control: true } }, { room: 'annex', values: {} }],
  };
  // v1 and v2 are read by a module loaded on demand (DP9): `restore` takes the current format only.
  expect(journey.restore(legacy)).toBe(false);
  expect(await journey.resume(legacy)).toEqual({ state: 'migrated', from: 'atelier-annexe-v1', reset: [] });
  expect(journey.active.room.id).toBe('annex');
  expect(journey.active.player).toEqual([0.4, 0, 0.2]);
  expect(journey.checkpoint().version).toBe(3);
  expect(journey.enter('return')?.active('plan-door-gate')).toBe(true);
  expect(await new Journey(campaignRooms, manifest).resume({ ...legacy, campaign: 'inconnue' })).toEqual({ state: 'other-game', campaign: 'inconnue' });
});

it('conserve les objets transportés et les terminaux validés dans la sauvegarde v2', () => {
  const journey = new Journey(campaignRooms, manifest);
  const saved = journey.checkpoint();
  const reference = saved.worlds.find(world => world.room === 'reference')!;
  reference.snapshot.outputs.control = true;
  const restored = new Journey(campaignRooms, manifest);
  expect(restored.restore(saved)).toBe(true);
  expect(restored.active.active('plan-door-gate')).toBe(true);
});

it('recommence une salle à son point d’arrivée, compte les essais et les sauvegarde', () => {
  const journey = new Journey(campaignRooms, manifest);
  journey.active.player.splice(0, 3, 1.075, 0, 0.85);
  expect(journey.active.interact('control')).toBe(true);
  journey.active.player.splice(0, 3, 0, 0, -1.4);
  const annex = journey.enter('annex-exit')!;
  annex.player.splice(0, 3, 0.5, 0, 0.5);
  expect(journey.attempt).toBe(1);
  const fresh = journey.restartActive();
  expect(fresh).not.toBe(annex);
  expect(fresh.player).toEqual([0, 0, 1.1]);
  expect(journey.attempt).toBe(2);
  const saved = journey.checkpoint();
  expect(saved.attempts).toEqual({ annex: 2 });
  const restored = new Journey(campaignRooms, manifest);
  expect(restored.restore(saved)).toBe(true);
  expect(restored.attempt).toBe(2);
  expect(restored.enter('return')?.active('plan-door-gate')).toBe(true);
});

it('sauvegarde liée à la campagne (DP9) : reprise, reprise d’une version précédente, refus expliqués', async () => {
  const source = new Journey(campaignRooms, manifest);
  source.active.player.splice(0, 3, 1.075, 0, 0.85);
  expect(source.active.interact('control')).toBe(true);
  source.active.player.splice(0, 3, 0, 0, -1.4);
  expect(source.enter('annex-exit')).toBeDefined();
  const saved = source.checkpoint();
  const next = { ...manifest, id: 'complexe-r01-v2', migratesFrom: [...manifest.migratesFrom, manifest.id] };

  const fresh = new Journey(campaignRooms, manifest).checkpoint();
  // The same version: resumed exactly.
  const same = new Journey(campaignRooms, manifest);
  expect(await same.resume(saved)).toEqual({ state: 'restored' });
  expect(same.checkpoint()).toEqual(saved);

  // An earlier version the campaign declares: resumed as is when everything fits.
  const updated = new Journey(campaignRooms, next);
  expect(await updated.resume(saved)).toEqual({ state: 'migrated', from: 'complexe-r01-v1', reset: [] });
  expect(updated.active.room.id).toBe('annex');
  expect(updated.checkpoint().campaign).toBe('complexe-r01-v2');

  // A room that no longer fits starts again as authored; a room since removed is ignored.
  const drifted = structuredClone(saved);
  drifted.worlds.find(world => world.room === 'annex')!.snapshot.player = [2, 0, 0];
  drifted.worlds.push({ room: 'salle-retiree', snapshot: drifted.worlds[0]!.snapshot });
  const partial = new Journey(campaignRooms, next);
  expect(await partial.resume(drifted)).toEqual({ state: 'migrated', from: 'complexe-r01-v1', reset: ['annex'] });
  expect(partial.active.room.id).toBe('annex');
  expect(partial.active.player).toEqual([...partial.active.room.spawn]);

  // The same campaign must fit exactly; another campaign, or no save at all, changes nothing.
  const strict = new Journey(campaignRooms, manifest);
  expect(await strict.resume(drifted)).toEqual({ state: 'changed' });
  expect(await strict.resume({ ...saved, campaign: 'autre-jeu' })).toEqual({ state: 'other-game', campaign: 'autre-jeu' });
  expect(await strict.resume({ version: 9 })).toEqual({ state: 'unreadable' });
  expect(await strict.resume('texte')).toEqual({ state: 'unreadable' });
  expect(strict.checkpoint()).toEqual(fresh);
  // A version that does not declare the earlier one refuses its saves.
  expect(await new Journey(campaignRooms, { ...manifest, id: 'complexe-r02-v1', migratesFrom: [] }).resume(saved)).toEqual({ state: 'other-game', campaign: 'complexe-r01-v1' });
});

it('un jeu est fini quand R-01 prend une sortie qui ne mène à aucune autre salle', () => {
  const alone = new Journey(campaignRooms.slice(0, 1), { ...manifest, routes: [], goal: undefined });
  expect(alone.finished).toBe(false);
  alone.active.won = true;
  expect(alone.finished).toBe(true);
  // Started again, there is something to save.
  alone.restartActive();
  expect(alone.finished).toBe(false);
  // An exit that leads on ends nothing.
  const visit = new Journey(campaignRooms, manifest);
  visit.active.won = true;
  expect(visit.finished).toBe(false);
});
