import { expect, it } from 'vitest';
import { loadLabScenes } from './lab-scenes';
import { sandboxObjectives } from '../src/content/sandbox-objectives';
import { SandboxCheck } from '../src/core/sandbox-check';
import { World } from '../src/runtime/world';
import { labEntries } from '../src/content/lab-catalog';

// Objectives are per entry to try: each station, and each scene without stations.
const entryKeys = new Set(labEntries.map(entry => entry.key));
const labScenes = (await loadLabScenes()).filter(scene => entryKeys.has(scene.key));

it('attend les étapes dans l’ordre et garde les impulsions après leur disparition', () => {
  const check = new SandboxCheck([['door', true], ['angle', 0.5], ['door', false]], id => id === 'door' ? false : 0);
  check.observe('angle', 0.5);
  check.observe('angle', 0.8);
  expect(check.evidence).toHaveLength(0);
  check.observe('door', true);
  expect(check.evidence).toHaveLength(1);
  check.observe('angle', 0.5001);
  check.observe('door', false);
  expect(check.evidence).toEqual([
    { entity: 'door', expected: true, observed: true },
    { entity: 'angle', expected: 0.5, observed: 0.5001 },
    { entity: 'door', expected: false, observed: false },
  ]);
});

it('référence des signaux typés existants pour chaque scène sans valider dès le départ', () => {
  expect(Object.keys(sandboxObjectives).sort()).toEqual(labScenes.map(scene => scene.key).sort());
  for (const scene of labScenes) {
    const objective = sandboxObjectives[scene.key]!;
    const world = new World(scene.room);
    expect(objective.steps.length, scene.key).toBeGreaterThan(0);
    for (const [entity, value] of objective.steps) {
      expect(typeof world.signalValue(entity), `${scene.key}/${entity}`).toBe(typeof value);
    }
    const check = new SandboxCheck(objective.steps, id => world.signalValue(id));
    expect(check.evidence.length, scene.key).toBeLessThan(objective.steps.length);
  }
});
