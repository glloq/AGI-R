import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { conditionText, ruleSentences, ruleText, sentenceOf, wiringWarnings } from '../src/content/wiring-reading';
import { animatedRoom, light, logic, toggle } from './animation-helpers';

const base = [
  { ...toggle('a'), label: 'Plaque' }, { ...toggle('b', [3, 0.5, 2]), label: 'Levier' }, { ...toggle('c', [3, 0.5, 1]), label: 'Bouton' },
  { ...light('lampe'), label: 'Lampe' }, { ...light('spot', [1, 2.6, 0]), label: 'Spot' },
  { id: 'tapis', label: 'Tapis', position: [0, 0.1, 2], size: [2, 0.2, 1], color: '#333333', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 1 } },
  { ...logic('cran', { type: 'lever', axis: 'x', detents: [0, 0.5, 1] }), label: 'Manette' },
];
const room = (blocks: unknown[], links: unknown[]) => roomSchema.parse(animatedRoom({ entities: [...base, ...blocks], links }));
const block = (id: string, label: string, mechanism: Record<string, unknown>) => ({ ...logic(id, mechanism), label });
const entity = (current: ReturnType<typeof room>, id: string) => current.entities.find(item => item.id === id)!;

test('une condition se lit à travers ses blocs : inverseur, portes, minuterie, comparateur, « N fois »', () => {
  const current = room([
    block('non', 'Inverse', { type: 'not' }), block('et', 'Les deux', { type: 'and' }), block('ou', 'L’un', { type: 'or' }), block('xor', 'Un seul', { type: 'xor' }),
    block('attente', 'Attente', { type: 'signal-timer', seconds: 3, mode: 'hold' }), block('seuil', 'Seuil', { type: 'compare', mode: 'at-least', value: 0.5 }),
    block('fois', 'Trois fois', { type: 'sequence', steps: ['a', 'a', 'a'] }), block('pas', 'Pas tout', { type: 'not' }),
    block('long', 'Longtemps', { type: 'signal-timer', seconds: 2, mode: 'hold' }), block('mixte', 'Mixte', { type: 'or' }),
  ], [
    { from: 'et', to: 'long' }, { from: 'seuil', to: 'mixte', input: 'a' }, { from: 'pas', to: 'mixte', input: 'b' },
    { from: 'b', to: 'non' }, { from: 'a', to: 'et', input: 'a' }, { from: 'non', to: 'et', input: 'b' },
    { from: 'et', to: 'ou', input: 'a' }, { from: 'c', to: 'ou', input: 'b' }, { from: 'a', to: 'xor', input: 'a' }, { from: 'c', to: 'xor', input: 'b' },
    { from: 'a', to: 'attente' }, { from: 'cran', to: 'seuil' }, { from: 'c', to: 'fois', input: 'a' }, { from: 'ou', to: 'pas' },
  ]);
  const read = (id: string, negate = false) => conditionText(current, entity(current, id), negate);
  expect(read('a')).toBe('« Plaque » est actif');
  expect(read('non')).toBe('« Levier » est inactif');
  expect(read('et')).toBe('« Plaque » est actif et « Levier » est inactif');
  // A gate of another kind keeps its brackets.
  expect(read('ou')).toBe('(« Plaque » est actif et « Levier » est inactif) ou « Bouton » est actif');
  expect(read('xor')).toBe('soit « Plaque » est actif, soit « Bouton » est actif (pas les deux)');
  expect(read('attente')).toBe('« Plaque » est actif depuis 3 s');
  expect(read('seuil')).toBe('« Manette » vaut au moins 0,5');
  expect(read('seuil', true)).toBe('« Manette » vaut moins de 0,5');
  expect(read('fois')).toBe('« Bouton » a été déclenché 3 fois');
  // The contrary of a gate: each side the other way round, « et » for « ou ».
  expect(read('pas')).toBe('(« Plaque » est inactif ou « Levier » est actif) et « Bouton » est inactif');
  // Several conditions said as one keep their brackets inside a longer sentence, whatever block joins them.
  expect(read('long')).toBe('(« Plaque » est actif et « Levier » est inactif) depuis 2 s');
  expect(read('mixte')).toBe('« Manette » vaut au moins 0,5 ou ((« Plaque » est inactif ou « Levier » est actif) et « Bouton » est inactif)');
  // What cannot be said shorter keeps the name of the block.
  expect(read('xor', true)).toBe('« Un seul » est inactif');
  expect(read('attente', true)).toBe('« Attente » est inactif');
});

test('une règle se lit du fil qui commande l’objet : durée, mémoire, valeur, « toujours », « toutes les »', () => {
  const current = room([
    block('dure', 'Dure', { type: 'signal-timer', seconds: 5, mode: 'pulse' }), block('garde', 'Garde', { type: 'latch', initial: false }),
    block('bascule', 'Bascule', { type: 'latch', initial: false }), block('valeur', 'Valeur', { type: 'to-number', low: 0, high: 2 }),
    block('fixe', 'Fixe', { type: 'to-number', low: 1.5, high: 1 }), block('tic', 'Tic', { type: 'signal-timer', seconds: 2, mode: 'repeat' }),
    block('somme', 'Somme', { type: 'sum', operation: 'add' }),
  ], [
    { from: 'a', to: 'dure' }, { from: 'dure', to: 'lampe' },
    { from: 'b', to: 'garde', input: 'set' }, { from: 'c', to: 'garde', input: 'reset' }, { from: 'garde', to: 'spot' },
    { from: 'a', to: 'valeur' }, { from: 'valeur', to: 'tapis', input: 'speed' },
    { from: 'fixe', to: 'somme', input: 'a' }, { from: 'c', to: 'bascule', input: 'toggle' }, { from: 'bascule', to: 'tapis', input: 'reverse' },
    { from: 'tic', to: 'tapis', input: 'in' },
  ]);
  const read = (from: string, to: string, input = 'in') => ruleText(current, { from, to, input });
  expect(read('dure', 'lampe')).toBe('Quand « Plaque » est actif : Allumer « Lampe » pendant 5 s');
  expect(read('garde', 'spot')).toBe('Quand « Levier » est actif : Allumer « Spot » et le garder (effacé quand « Bouton » est actif)');
  expect(read('valeur', 'tapis', 'speed')).toBe('Quand « Plaque » est actif : Régler la vitesse de « Tapis » à 2 (sinon 0)');
  expect(read('fixe', 'somme', 'a')).toBe('Toujours : Régler « Somme » (a) à 1,5');
  expect(read('bascule', 'tapis', 'reverse')).toBe('Quand « Bouton » est actif : Inverser le sens de « Tapis » en l’inversant à chaque fois');
  expect(read('tic', 'tapis')).toBe('Toutes les 2 s : Faire tourner « Tapis »');
  expect(read('cran', 'somme', 'b')).toBe('« Manette » : Régler « Somme » (b)');
  // The parts of a sentence, and the entity whose signal decides.
  expect(sentenceOf(current, { from: 'dure', to: 'lampe', input: 'in' })).toMatchObject({ source: 'a', when: 'Quand « Plaque » est actif', does: 'Allumer « Lampe » pendant 5 s' });
  expect(sentenceOf(current, { from: 'rien', to: 'lampe', input: 'in' })).toBeUndefined();

  // The list of the atelier: one sentence per wire that commands something of the room, by puzzle.
  const groups = ruleSentences(current);
  expect(groups.flatMap(group => group.sentences.map(sentence => sentence.text))).toEqual(expect.arrayContaining([
    'Quand « Plaque » est actif : Allumer « Lampe » pendant 5 s', 'Toutes les 2 s : Faire tourner « Tapis »',
    'Quand « Plaque » est actif : Régler la vitesse de « Tapis » à 2 (sinon 0)',
  ]));
  expect(groups.flatMap(group => group.sentences)).toHaveLength(5);
  // Wires between blocks are not rules.
  expect(groups.flatMap(group => group.sentences).some(sentence => sentence.edge.to === 'somme')).toBe(false);
  for (const group of groups) expect(group.label.length).toBeGreaterThan(0);
});

test('ce qui semble inachevé est signalé avant l’essai, sans être une erreur', () => {
  const current = room([
    block('et', 'Les deux', { type: 'and' }), block('non', 'Inverse', { type: 'not' }), block('ordre', 'Ordre', { type: 'sequence', steps: ['a', 'b'] }),
    block('attente', 'Attente', { type: 'signal-timer', seconds: 3, mode: 'hold' }), block('tic', 'Tic', { type: 'signal-timer', seconds: 1, mode: 'repeat' }),
    block('garde', 'Garde', { type: 'latch', initial: false }),
  ], [
    { from: 'a', to: 'et', input: 'a' }, { from: 'et', to: 'lampe' },
    { from: 'a', to: 'ordre', input: 'a' }, { from: 'ordre', to: 'spot' }, { from: 'tic', to: 'tapis' },
    { from: 'attente', to: 'garde', input: 'reset' },
  ]);
  expect(wiringWarnings(current).map(item => [item.id, item.text])).toEqual([
    ['et', '« Les deux » : son entrée « b » n’est pas reliée.'],
    ['non', '« Inverse » : son entrée « entrée » n’est pas reliée.'],
    ['non', '« Inverse » ne commande rien : son résultat ne sert à aucune règle.'],
    ['ordre', '« Ordre » attend l’entrée « b », que rien ne commande : l’ordre ne peut pas être fait.'],
    ['attente', '« Attente » : son entrée n’est pas reliée, il ne se déclenchera jamais.'],
    ['garde', '« Garde » : aucune de ses entrées « mémoriser », « inverser » n’est reliée.'],
    ['garde', '« Garde » ne commande rien : son résultat ne sert à aucune règle.'],
  ]);
  // A room with nothing open says nothing.
  expect(wiringWarnings(room([], [{ from: 'a', to: 'lampe' }]))).toEqual([]);
});

test('portes larges et comparaison de deux nombres (v32) : trois conditions, « au moins N », « une seule », « autant que »', () => {
  const wire = (to: string, inputs: string) => [...inputs].map(input => ({ from: input, to, input }));
  const current = room([
    block('tous', 'Tous', { type: 'and' }), block('deux', 'Deux', { type: 'or', atLeast: 2 }), block('seul', 'Seul', { type: 'xor' }), block('plein', 'Plein', { type: 'or', atLeast: 3 }),
    block('jamais', 'Jamais', { type: 'or', atLeast: 3 }), block('fixe', 'Seuil', { type: 'to-number', low: 2, high: 2 }), block('plus', 'Plus', { type: 'compare', mode: 'at-least', value: 0 }),
    block('dans', 'Dans', { type: 'and' }),
  ], [
    ...wire('tous', 'abc'), ...wire('deux', 'abc'), ...wire('seul', 'abc'), ...wire('plein', 'abc'), ...wire('jamais', 'ab'),
    { from: 'cran', to: 'plus', input: 'in' }, { from: 'fixe', to: 'plus', input: 'with' }, { from: 'deux', to: 'dans', input: 'a' }, { from: 'plus', to: 'dans', input: 'b' },
  ]);
  const read = (id: string, negate = false) => conditionText(current, entity(current, id), negate);
  expect(read('tous')).toBe('« Plaque » est actif et « Levier » est actif et « Bouton » est actif');
  expect(read('tous', true)).toBe('« Plaque » est inactif ou « Levier » est inactif ou « Bouton » est inactif');
  expect(read('deux')).toBe('au moins 2 de ces 3 conditions sont vraies : « Plaque » est actif, « Levier » est actif, « Bouton » est actif');
  expect(read('deux', true)).toBe('moins de 2 de ces 3 conditions sont vraies : « Plaque » est actif, « Levier » est actif, « Bouton » est actif');
  expect(read('seul')).toBe('une seule de ces 3 conditions est vraie : « Plaque » est actif, « Levier » est actif, « Bouton » est actif');
  // « Au moins 3 » of three inputs is « toutes ».
  expect(read('plein')).toBe('« Plaque » est actif et « Levier » est actif et « Bouton » est actif');
  expect(read('plus')).toBe('« Manette » vaut au moins autant que « Seuil »');
  expect(read('plus', true)).toBe('« Manette » vaut moins que « Seuil »');
  // Inside another gate, the list keeps its brackets.
  expect(read('dans')).toBe('(au moins 2 de ces 3 conditions sont vraies : « Plaque » est actif, « Levier » est actif, « Bouton » est actif) et « Manette » vaut au moins autant que « Seuil »');
  expect(wiringWarnings(current).map(item => item.text)).toContain('« Jamais » demande 3 entrées actives et n’en a que 2 de reliées : il ne sera jamais actif.');
});
