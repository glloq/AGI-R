// « Parcours du joueur » d'Orchestrer (docs/230) : les pièces dans l'ordre du joueur, ce qui ouvre
// chaque passage, et la clé enfermée derrière sa propre porte, dite aussi dans « À vérifier ».
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('Orchestrer · le parcours montre les étapes et la clé enfermée derrière sa porte', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/cle-enfermee'), { edit: true, atelier: 'automatiser' });
  const journey = page.locator('[data-logic-journey]');
  await expect(page.locator('[data-summary="journey"]')).toBeVisible();
  // La ligne « À vérifier » mène au parcours.
  const alert = page.locator('li:visible', { hasText: 'ne s’ouvrira jamais' }).first();
  await alert.locator('button').first().click();
  await expect(page.locator('[data-sheet-tab="journey"]')).toHaveAttribute('aria-selected', 'true');
  await expect(journey).toBeVisible();
  await expect(journey.locator('[data-journey-room="a"]')).toHaveAttribute('data-journey-step', '1');
  await expect(journey.locator('[data-journey-room="b"]')).toHaveAttribute('data-journey-step', '2');
  await expect(journey.locator('[data-journey-group="never"] [data-journey-room]')).toHaveCount(2);
  await expect(journey.locator('[data-journey-arrow="b>c"]')).toHaveAttribute('data-kind', 'stuck');
  const shut = journey.locator('[data-journey-gate="plan-door-vers-c"]');
  await expect(shut).toHaveAttribute('data-stuck', '');
  // Un clic choisit la clé enfermée ; un clic sur la pièce ouvre sa feuille.
  await shut.locator('[data-journey-source="cle"]').click();
  await expect(page.locator('[data-summary-chosen="cle"]')).toBeVisible();
  await expect(journey).toBeVisible();
  await journey.locator('[data-journey-room="a"] .journey-name').click();
  await expect(page.locator('[data-sheet-tab="piece:a"]')).toHaveAttribute('aria-selected', 'true');
  await expect(journey).toBeHidden();
});
