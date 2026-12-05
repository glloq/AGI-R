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

it('migre une sauvegarde v1 sans perdre les interrupteurs ni la position', () => {
  const journey = new Journey(campaignRooms, manifest);
  const legacy = {
    version: 1, campaign: 'atelier-annexe-v1', room: 'annex', position: [0.4, 0, 0.2],
    switches: [{ room: 'reference', values: { control: true } }, { room: 'annex', values: {} }],
  };
  expect(journey.restore(legacy)).toBe(true);
  expect(journey.active.room.id).toBe('annex');
  expect(journey.active.player).toEqual([0.4, 0, 0.2]);
  expect(journey.checkpoint().version).toBe(3);
  expect(journey.enter('return')?.active('plan-door-gate')).toBe(true);
  expect(new Journey(campaignRooms, manifest).restore({ ...legacy, campaign: 'inconnue' })).toBe(false);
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
