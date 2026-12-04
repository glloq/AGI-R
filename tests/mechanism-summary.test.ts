import { expect, test } from 'vitest';
import type { Mechanism } from '../src/content/room';
import { comparisonSummary, inputRange, mechanismSummary, plainNumber, plainSeconds } from '../src/content/mechanism-summary';

const say = (mechanism: Record<string, unknown>) => mechanismSummary(mechanism as Mechanism);

test('un nombre s’écrit comme un auteur l’écrit : virgule, trois décimales au plus, vrai signe moins', () => {
  expect([0.5, 3, 1.23456, -2, 0.1 + 0.2].map(plainNumber)).toEqual(['0,5', '3', '1,235', '−2', '0,3']);
  expect(plainSeconds(2.5)).toBe('2,5 s');
});

test('le réglage d’un bloc tient en quelques caractères, écrits sur son nœud', () => {
  expect([
    say({ type: 'and' }), say({ type: 'or' }), say({ type: 'xor' }), say({ type: 'not' }),
    say({ type: 'signal-timer', seconds: 3, mode: 'hold' }), say({ type: 'signal-timer', seconds: 5, mode: 'pulse' }), say({ type: 'signal-timer', seconds: 0.5, mode: 'repeat' }),
    say({ type: 'sum', operation: 'multiply' }), say({ type: 'to-number', low: 0.2, high: 0.8 }),
    say({ type: 'count', min: 0, max: 9, wrap: true }), say({ type: 'count', min: 0, max: 3, wrap: false }),
    say({ type: 'sequence', steps: ['a', 'a', 'a'] }), say({ type: 'sequence', steps: ['a', 'b', 'c'] }), say({ type: 'sequence', steps: ['a', 'b', 'c', 'a', 'b', 'c', 'a', 'b'] }),
    say({ type: 'game-state', read: 'complete' }), say({ type: 'game-state', read: 'objective', step: 'porte' }),
    say({ type: 'timed-button', seconds: 4 }), say({ type: 'weight-plate', threshold: 2 }),
  ]).toEqual([
    'toutes', 'au moins une', 'une seule', 'le contraire',
    'après 3 s', 'pendant 5 s', 'toutes les 0,5 s',
    'A × B', '0,8 si actif, sinon 0,2',
    '0 … 9, reboucle', '0 … 3',
    '3 fois', 'A → B → C', '8 pas dans l’ordre',
    'objectifs atteints', 'étape « porte »',
    'actif 4 s', 'à partir de 2',
  ]);
  // Nothing to add to the name of the type.
  expect(say({ type: 'switch', initial: false })).toBeUndefined();
  expect(mechanismSummary(undefined)).toBeUndefined();
});

test('une comparaison se résume par son signe', () => {
  const compare = (more: Record<string, unknown>) => comparisonSummary({ type: 'compare', ...more } as Extract<Mechanism, { type: 'compare' }>);
  expect([
    compare({ mode: 'equal', value: 3 }), compare({ mode: 'equal', value: 3, tolerance: 0.5 }), compare({ mode: 'at-least', value: 3 }),
    compare({ mode: 'at-most', value: -1 }), compare({ mode: 'between', value: 2, max: 4 }), compare({ mode: 'one-of', values: [1, 3, 5] }),
  ]).toEqual(['= 3', '= 3 ± 0,5', '≥ 3', '≤ −1', '2 … 4', '1, 3 ou 5']);
});

test('ce qu’attend une entrée nombre : son unité et sa plage quand le moteur en a une', () => {
  const range = (mechanism: Record<string, unknown>, input: string) => inputRange({ mechanism: mechanism as Mechanism }, input);
  expect(range({ type: 'conveyor', axis: 'x', speed: 1 }, 'speed')).toBe('en m/s, de −3 à 3');
  expect(range({ type: 'animation', clip: 'c', mode: 'trigger' }, 'progress')).toBe('de 0 (début) à 1 (fin)');
  expect(range({ type: 'animation', clip: 'c', mode: 'trigger' }, 'speed')).toBe('un facteur : 1 = vitesse normale');
  expect(range({ type: 'compare', mode: 'at-least', value: 2 }, 'in')).toBe('comparé : ≥ 2');
  expect(range({ type: 'sum', operation: 'add' }, 'a')).toBe('un nombre');
  expect(inputRange(undefined, 'in')).toBe('un nombre');
});
