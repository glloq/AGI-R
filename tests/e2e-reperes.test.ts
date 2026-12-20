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
  [/page\.getByRole\('tab', \{ name: 'Arborescence'/, 'hooks.leftTab.arborescence'],
  [/getByRole\('dialog', \{ name: \/Réglages du niveau\//, 'hooks.dialog.reglagesNiveau'],
  [/\b(dialog|level|settings)\.getByRole\('tab', \{ name: ('(Général|Ambiance|Objectifs|Chargement|Moteur & performances|Statistiques)'|\/\^Vérification\/ )/, 'hooks.levelTab.<nom>'],
  [/getByRole\('region', \{ name: 'Sons' \}/, 'hooks.sons.dock'],
  [/getByRole\('dialog', \{ name: 'Atelier ZzFX'/, 'hooks.sons.zzfx'],
];
/** Rules that hold only in the scenarios of the Sons workshop (other panels have tabs of the same name). */
const BY_NAME_SONS: readonly [RegExp, string][] = [
  [/(\bstudio|\bleft|\blibrary|\.sound-left'\))\.getByRole\('tab', \{ name: '(Sources|Bibliothèque|Création|Matières)'/, 'hooks.sons.tab.<nom>'],
];

/** The one file that checks the words themselves. */
const WORDS = 'libelles.spec.ts';
// After a merge of main, `node tools/e2e-reperes.mjs` rewrites what this test refuses.

test('les scénarios e2e visent les contrôles convertis par leurs repères data-*, pas par leurs mots', () => {
  const found: string[] = [];
  for (const name of readdirSync('tests/e2e').filter(file => file.endsWith('.ts') && file !== WORDS)) {
    const text = readFileSync(`tests/e2e/${name}`, 'utf8');
    const rules = text.includes('.sound-left') || text.includes('hooks.sons.') ? [...BY_NAME, ...BY_NAME_SONS] : BY_NAME;
    text.split('\n').forEach((line, index) => {
      for (const [pattern, hook] of rules) if (pattern.test(line)) found.push(`${name}:${index + 1} → ${hook}`);
    });
  }
  expect(found, 'Utiliser les repères de tests/e2e/ui.ts (docs/114)').toEqual([]);
});
