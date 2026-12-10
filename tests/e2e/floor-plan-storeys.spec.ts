// Plan sur plusieurs étages (PL-5, docs/57 § 2.6) : onglets d'étages, « + Étage » avec les pièces
// du dessous, filigrane, appliqué à la salle puis rouvert.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('plan : un étage ajouté au-dessus, dessiné sur le filigrane du rez-de-chaussée, gardé par la salle', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  const storeys = dialog.getByRole('group', { name: 'Étages' });
  // One storey: no tabs, only « + Étage ».
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(0);
  await storeys.getByRole('button', { name: '+ Étage' }).click();
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(2);
  await expect(storeys.getByRole('button', { name: 'Étage 1' })).toHaveAttribute('aria-pressed', 'true');
  // The new storey starts with the rooms of the one under it.
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await expect(storeys.getByRole('button', { name: 'Retirer l’étage' })).toBeVisible();
  await storeys.getByRole('button', { name: 'Rez-de-chaussée' }).click();
  await expect(storeys.getByRole('button', { name: 'Retirer l’étage' })).toBeHidden();
  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  // Opened again: the two storeys are there.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(2);
  await storeys.getByRole('button', { name: 'Étage 1' }).click();
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
});
