import { expect, test } from 'vitest';
import { mechanismSchema } from '../src/content/room';
import { portDescription } from '../src/apps/automation-editor/port-description';

test('le catalogue du Lab distingue entrées, sorties et entrées optionnelles', () => {
  const describe = (type: string, extra = {}) => portDescription(mechanismSchema.parse({ type, ...extra }));
  expect(describe('door', { travel: [0, 1, 0] }).output).toBe('boolean');
  expect(describe('lamp').output).toBeUndefined();
  expect(describe('capsule').inputs).toEqual([]);
  const conveyor = describe('conveyor', { axis: 'x', speed: 1 });
  expect(conveyor.delayed).toBe(true);
  expect(conveyor.inputs.find(input => input.id === 'speed')).toMatchObject({ type: 'number', range: 'en m/s, de −3 à 3' });
  expect(describe('compare', { mode: 'equal', value: 2 }).inputs.find(input => input.id === 'with')).toMatchObject({ type: 'number', optional: true });
  const animation = describe('animation', { clip: 'porte' });
  expect(animation.inputs.map(input => input.id)).toEqual(['start', 'stop', 'reset', 'pause', 'enable', 'reverse', 'speed', 'progress']);
  expect(animation.inputs.at(-1)?.range).toBe('de 0 (début) à 1 (fin)');
});
