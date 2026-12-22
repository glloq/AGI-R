import { expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { capabilityCatalog } from '../src/content/capability-catalog';
import { levelIssues } from '../src/content/level-checks';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { Journey } from '../src/runtime/journey';
import { World } from '../src/runtime/world';

// The notebook left the game (greg, 2026-12-22, docs/142): what names it still opens.
it('un niveau qui règle, accorde ou change le carnet s’ouvre encore, sans carnet ni alerte', () => {
  const plain = createClosedRoom('old', 'Ancienne', { width: 4, depth: 4, height: 2.4 });
  const room = roomSchema.parse({
    ...plain,
    settings: { capabilities: { notebook: 'disk', lamp: 'start' }, capabilityStates: { notebook: { faulty: true } } },
    entities: [...plain.entities, {
      id: 'disk', label: 'Disquette', position: [0, 0.2, 0], size: [0.1, 0.02, 0.1], color: '#000000', solid: false,
      mechanism: { type: 'item', disk: { kind: 'capability', label: 'Carnet', grants: 'notebook' } },
    }],
  });
  const world = new World(room);
  expect(world.can('notebook')).toBe(false);
  expect(world.capabilities.views().map(view => view.id)).not.toContain('notebook');
  expect(capabilityCatalog.map(item => item.id as string)).not.toContain('notebook');
  expect(levelIssues(room).filter(issue => /Carnet/.test(issue.text))).toEqual([]);
});

it('une sauvegarde qui contient des notes se lit encore, et les notes ne sont plus écrites', () => {
  const saved = JSON.parse(JSON.stringify(new Journey(campaignRooms, campaignManifest).checkpoint()));
  expect(saved).not.toHaveProperty('notes');
  const old = { ...saved, notes: [{ id: 'vault/terminal/question', room: 'vault', kind: 'question', title: 'Terminal', text: 'Combien de voyants ?' }] };
  const restored = new Journey(campaignRooms, campaignManifest);
  expect(restored.restore(old)).toBe(true);
  expect(restored.checkpoint()).not.toHaveProperty('notes');
});
