// LIENS-15 (docs/140) : l'auteur fait perdre la partie depuis Orchestrer.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

const losing = (text: string) => ({ ...fixtureRoom('salles/lighting'), reactions: [
  { id: 'perdu', label: 'Perdu', when: [{ on: 'level-starts' }], do: [{ do: 'wait', seconds: 2 }, { do: 'lose', text }] },
] });

test('partie perdue : l’écran dit la raison de l’auteur, « Recommencer » relance le niveau', async ({ page }) => {
  await openTestRoom(page, losing('Le temps est écoulé'), { start: 'sandbox' });
  const over = page.locator('[data-game-over]');
  await expect(over).toBeVisible({ timeout: 20_000 });
  await expect(over).toContainText('PARTIE PERDUE');
  await expect(over).toContainText('Le temps est écoulé');
  await over.locator('[data-game-over-restart]').click();
  await expect(over).toBeHidden();
});

test('Orchestrer : « Un compte à rebours » s’écrit en un clic, sa raison se change dans la fiche', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator(hooks.atelier.orchestrer).click();
  await page.locator('[data-mixed-first-model="countdown"]').click();
  const reason = page.getByLabel('Raison affichée').first();
  await expect(reason).toHaveValue('Temps écoulé');
  await reason.fill('Trop tard');
  await reason.press('Enter');
  await expect(page.locator('[data-auto-mixed]')).toContainText('Compte à rebours');
  await expect(page.getByLabel('Raison affichée').first()).toHaveValue('Trop tard');
});
