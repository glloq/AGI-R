// Barre de la vue 3D (greg, 2026-12-11) : à la sélection, trop d'encarts s'ouvraient dans le monde.
// Un bouton cache ou montre les infos de l'objet dans la vue (cotes de l'aide au saut), un autre les
// traits (liens, logique, aide au saut, animations). Le choix est gardé par le navigateur.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test.use({ viewport: { width: 1366, height: 800 } });

test('vue 3D : infos de la sélection et traits cachés ou montrés depuis la barre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  const info = page.locator('[data-view-aids] [data-aid="info"]');
  const lines = page.locator('[data-view-aids] [data-aid="lines"]');
  await expect(info).toHaveAttribute('aria-pressed', 'true');
  await expect(lines).toHaveAttribute('aria-pressed', 'true');

  // A crate of the jump course: its jump aid shows labels and lines.
  await selectEntity(page, 'saut-caisse');
  const labels = page.locator('[data-jump-labels]');
  await expect(labels).toBeVisible();
  await expect(labels.locator('.jump-label').first()).toBeVisible();
  await expect(canvas).toHaveAttribute('data-jump-guides', /^[1-9]/);

  // Infos off: the labels go, the lines stay.
  await info.click();
  await expect(info).toHaveAttribute('aria-pressed', 'false');
  await expect(labels).toBeHidden();
  await expect(canvas).toHaveAttribute('data-edit-info', 'false');
  await expect(canvas).toHaveAttribute('data-edit-lines', /^(true)?$/);

  // Lines off too; another selection keeps them hidden.
  await lines.click();
  await expect(lines).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAttribute('data-edit-lines', 'false');
  await selectEntity(page, 'plaque-rouge');
  await selectEntity(page, 'saut-caisse');
  await expect(labels).toBeHidden();

  // Kept for the next opening of the editor.
  await page.reload();
  await expect(page.locator('[data-view-aids] [data-aid="info"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-lines', 'false');
  await page.locator('[data-view-aids] [data-aid="info"]').click();
  await page.locator('[data-view-aids] [data-aid="lines"]').click();
  await selectEntity(page, 'saut-caisse');
  await expect(page.locator('[data-jump-labels]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-lines', 'true');
});
