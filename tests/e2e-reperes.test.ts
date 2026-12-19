import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/**
 * Lot TESTS-5 (docs/114, ADR 0186): the e2e scenarios reach the Lab's controls by their `data-*`
 * hooks (tests/e2e/ui.ts), not by the words they show, so that renaming a button changes one line
 * of tests/e2e/libelles.spec.ts instead of a dozen files. This test refuses the controls already
 * converted when a scenario reaches them again by their name. Add a control here once it has a hook.
 */
const BY_NAME: readonly [RegExp, string][] = [
  [/getByRole\('group', \{ name: 'Ateliers'/, 'hooks.ateliers / hooks.atelier.<nom>'],
  [/getByRole\('button', \{ name: '(Éditer|Tester)'/, 'hooks.editer / hooks.tester'],
  [/page\.getByRole\('button', \{ name: '(Charger|Exporter|Nouvelle scène|Plan|Réglages du niveau)'(, exact: true)? \}/, 'hooks.open.<nom>'],
  [/getByRole\('dialog', \{ name: ('(Exporter la scène|Plan d’étage|Charger une scène|Nouvelle scène)'|\/\^Réglages du niveau\/)/, 'hooks.dialog.<nom>'],
  [/getByRole\('button', \{ name: '(Exporter le niveau|Exporter pour le jeu|Créer et éditer)'/, 'hooks.exportNiveau / exportJeu / creerEtEditer'],
  [/\bleft\.getByRole\('tab', \{ name: '(Outils|Catalogue|Arborescence)'/, 'hooks.leftTab.<nom>'],
];

/** The one file that checks the words themselves. */
const WORDS = 'libelles.spec.ts';

test('les scénarios e2e visent les contrôles convertis par leurs repères data-*, pas par leurs mots', () => {
  const found: string[] = [];
  for (const name of readdirSync('tests/e2e').filter(file => file.endsWith('.ts') && file !== WORDS)) {
    readFileSync(`tests/e2e/${name}`, 'utf8').split('\n').forEach((line, index) => {
      for (const [pattern, hook] of BY_NAME) if (pattern.test(line)) found.push(`${name}:${index + 1} → ${hook}`);
    });
  }
  expect(found, 'Utiliser les repères de tests/e2e/ui.ts (docs/114)').toEqual([]);
});
