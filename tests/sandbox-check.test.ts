import { expect, it } from 'vitest';
import { loadLabScenes } from './lab-scenes';
import { labObjectives, sandboxObjectives } from './fixtures/scenes/sandbox-objectives';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { SandboxCheck } from '../src/core/sandbox-check';
import { World } from '../src/runtime/world';
import { labEntries } from './fixtures/scenes/catalog';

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

it('prouve dans n’importe quel ordre, avec une tolérance par étape, et reprend un état sauvegardé', () => {
  const steps = [['a', true], ['level', 2, 0.5], ['b', true]] as const;
  const any = new SandboxCheck(steps, () => undefined, 'any');
  expect(any.observe('b', true)).toBe(true);
  expect(any.observe('level', 2.6)).toBe(false);
  expect(any.observe('level', 2.4)).toBe(true);
  // A proven step stays proven once its signal has gone.
  any.observe('b', false);
  expect(any.proven).toEqual([2, 1]);
  expect(any.complete).toBe(false);
  expect(any.observe('a', true)).toBe(true);
  expect(any.complete).toBe(true);
  // The same observations in sequence prove nothing before the first step.
  const sequence = new SandboxCheck(steps, () => undefined);
  sequence.observe('b', true);
  sequence.observe('level', 2.4);
  expect(sequence.proven).toEqual([]);
  sequence.observe('a', true);
  expect(sequence.proven).toEqual([0, 1, 2]);
  // Restored: the proven steps are kept whatever the signals are now.
  const restored = new SandboxCheck(steps, () => false, 'any', [2, 1]);
  expect(restored.proven).toEqual([2, 1]);
  expect(restored.observe('a', true)).toBe(true);
  expect(restored.complete).toBe(true);
  expect(SandboxCheck.valid(steps, 'any', [2, 1])).toBe(true);
  expect(SandboxCheck.valid(steps, 'sequence', [0, 1])).toBe(true);
  expect(SandboxCheck.valid(steps, 'sequence', [1])).toBe(false);
  expect(SandboxCheck.valid(steps, 'any', [1, 1])).toBe(false);
  expect(SandboxCheck.valid(steps, 'any', [3])).toBe(false);
});

it('chaque scène du Lab porte ses objectifs dans son document, valides et suivis par le monde', () => {
  for (const scene of labScenes) {
    const room = roomSchema.parse(scene.room);
    // A demo writes its own (labels, order, note): the same signals and values, in the same order.
    const essence = (objectives: Room['objectives']) => objectives && { order: objectives.order, steps: objectives.steps.map(step => [step.signal, step.expected]) };
    expect(essence(room.objectives), scene.key).toEqual(essence(labObjectives(scene.key)));
    const world = new World(room);
    const progress = world.objectiveProgress!;
    expect(progress.complete, scene.key).toBe(false);
    // What the world follows is what a check of the same steps proves from the same signals.
    const check = new SandboxCheck(sandboxObjectives[scene.key]!.steps, id => world.signalValue(id), sandboxObjectives[scene.key]!.order);
    expect(progress.proven, scene.key).toEqual(check.proven);
    expect(world.snapshot().objectives, scene.key).toEqual(check.proven);
  }
});
