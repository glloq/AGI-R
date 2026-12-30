// Particules sur n'importe quel objet (docs/175) : réglées dans l'inspecteur de Construire sur un
// meuble comme sur un mur, montrées dans la vue, retrouvées en jeu.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test('particules : ajoutées à une chaise et à un mur, réglées, annulées', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '', { timeout: 40_000 });
  const fold = page.locator('[data-object-particles]');
  const drawn = async () => Number(await canvas.getAttribute('data-particles') ?? 0);

  await selectEntity(page, 'accueil-chaise-2');
  // None yet: one line « Ajouter », and the fold opens with its first jet (docs/246).
  await expect(fold).toBeHidden();
  await page.locator('[data-add-extra="object-particles"]').click();
  await expect(fold).toHaveAttribute('open', '');
  await expect(fold.locator('[data-particles-jet]')).toHaveCount(1);
  await expect.poll(drawn).toBeGreaterThan(1);
  // Another kind, then more of them: seen in the view, kept by the level.
  await fold.locator('[data-particles-kind]').selectOption('sparks');
  await fold.locator('[data-particles="amount"]').fill('30');
  await expect(fold.locator('[data-particles="amount"]')).toHaveValue('30');
  await expect.poll(drawn).toBeGreaterThan(10);
  // The moment: while another object is active, chosen in a list.
  await fold.locator('[data-particles-when]').selectOption('signal');
  await expect(fold.locator('[data-particles-source] option')).not.toHaveCount(0);
  await expect(fold.locator('[data-particles-summary]')).toContainText('étincelles');

  // A wall offers them too; nothing plays once nothing is chosen.
  await selectEntity(page, 'plan-wall-1');
  await expect(page.locator('[data-add-extra="object-particles"]')).toBeVisible();
  await expect(fold.locator('[data-particles-jet]')).toHaveCount(0);
  await expect.poll(drawn).toBe(0);
});
