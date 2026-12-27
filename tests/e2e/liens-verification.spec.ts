// LIENS-1 (docs/140) : une seule liste « à vérifier » dans tout le Lab, dont chaque ligne s'ouvre
// dans l'atelier qui la règle.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('à vérifier : la même liste dans « Construire », les réglages et « Orchestrer » ; « Ouvrir » mène à la ligne', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/terminals'), { edit: true });
  const checks = page.locator('[data-room-checks]');
  await expect(checks).toContainText('À vérifier (3)');
  await expect(checks).toContainText('« porte-fermee » est envoyé, mais rien ne l’attend');

  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await expect(dialog.locator('.level-count')).toHaveText('3 avertissements');
  await dialog.locator(hooks.levelTab.verification).click();
  await expect(dialog.locator('.level-issues li')).toHaveCount(3);

  // La mémoire lue mais jamais écrite s'ouvre dans « Orchestrer », où la même liste l'attend.
  await dialog.locator('.level-issues [data-review-open="memory"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await expect(page.locator('[data-rx-memory][aria-current="true"]')).toContainText('Porte alimentée');
  await expect(page.locator('[data-logic-warnings]')).toContainText('(3)');
});

test('à vérifier : un niveau sans fin est dit « à finir », sans compter comme un problème', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/portes'), { edit: true });
  const checks = page.locator('[data-room-checks]');
  await expect(checks).toContainText('✓ Aucun problème détecté.');
  await expect(checks.locator('[data-review-todo]')).toContainText('Rien ne termine encore ce niveau');
  // Un clic pose la sortie, choisie ; la remarque disparaît.
  await checks.locator('[data-review-add="exit"]').click();
  await expect(page.locator('[data-tree-item][aria-selected="true"]')).toContainText('Fin du niveau');
  await page.keyboard.press('Escape');
  await expect(checks.locator('[data-review-todo]')).toHaveCount(0);
});
