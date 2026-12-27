import { expect, it } from 'vitest';
import { capAt, controlKey, identifyKeyboard, keyboardOfLanguage, keyCap, keyText } from '../src/core/keyboard';

const caps = (letters: string, kind: Parameters<typeof keyCap>[1]) => [...letters].map(letter => keyCap(letter, kind)).join('');

it('écrit la lettre de chaque commande selon le clavier du joueur', () => {
  expect(caps('ZQSDA', 'azerty')).toBe('ZQSDA');
  expect(caps('ZQSDA', 'qwerty')).toBe('WASDQ');
  expect(caps('ZQSDA', 'qwertz')).toBe('WASDQ');
  expect(caps('ZQSDA', 'bepo')).toBe('ÉAUIB');
  // The other commands have the same letter on AZERTY, QWERTY and QWERTZ.
  expect(caps('ERTFGHBVNXCP', 'qwerty')).toBe('ERTFGHBVNXCP');
  expect(keyCap('Tab', 'qwerty')).toBe('Tab');
  expect(keyCap('1', 'bepo')).toBe('1');
  expect(capAt('KeyW', 'qwerty')).toBe('W');
});

it('reconnaît le clavier à ses lettres, ou à une seule touche', () => {
  const press = (code: string, key: string) => (asked: string) => asked === code ? key : undefined;
  expect(identifyKeyboard(press('KeyW', 'z'))).toBe('azerty');
  expect(identifyKeyboard(press('KeyW', 'w'), 'azerty')).toBe('qwerty');
  expect(identifyKeyboard(press('KeyW', 'w'), 'qwertz')).toBe('qwertz');
  expect(identifyKeyboard(press('KeyQ', 'b'))).toBe('bepo');
  expect(identifyKeyboard(press('KeyE', 'e'))).toBeUndefined();
  const swiss: Record<string, string> = { KeyQ: 'q', KeyW: 'w', KeyA: 'a', KeyY: 'z' };
  expect(identifyKeyboard(code => swiss[code])).toBe('qwertz');
});

it('part de la langue du navigateur', () => {
  expect(['fr', 'fr-FR', 'fr-BE', 'fr-CA', 'fr-CH', 'de-DE', 'en-CA'].map(keyboardOfLanguage))
    .toEqual(['azerty', 'azerty', 'azerty', 'qwerty', 'qwertz', 'qwertz', 'qwerty']);
});

it('récrit « touche X » dans un message, et rien d’autre', () => {
  expect(keyText('Lampe : touche F. R-01 touche R-01, touche A !', 'bepo')).toBe('Lampe : touche E. R-01 touche R-01, touche B !');
  expect(keyText('[Z] avancer, [A] vue, [2] tank, [E, Tab], [Page↑], Bloc A', 'qwerty')).toBe('[W] avancer, [Q] vue, [2] tank, [E, Tab], [Page↑], Bloc A');
  expect(keyText('Ouvre le téléphone : touche C, ou l’icône.', 'qwerty')).toBe('Ouvre le téléphone : touche C, ou l’icône.');
});

it('garde la place des commandes : la touche du bas à gauche n’avance plus sur un QWERTY', () => {
  expect(controlKey({ code: 'KeyZ', key: 'z' })).toBe('w');
  expect(controlKey({ code: 'KeyE', key: 'p' })).toBe('e');
  expect(controlKey({ code: 'Digit6', key: '-' })).toBe('-');
});
