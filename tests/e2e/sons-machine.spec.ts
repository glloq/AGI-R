import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('Sons : un son de machine en trois phases, fait d’un composant industriel, enregistré sur l’objet (audio v2, A5)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/acoustic-lab'), { atelier: 'sons' });
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const right = page.locator('[data-panel="right"] .sound-right');
  await dock.locator('.sound-pins button[data-sound-source="verin-2"]').click();
  await expect(right.getByRole('heading', { level: 3, name: 'Son de machine' })).toBeVisible();
  await right.locator('[data-sound-field="machine"]').click();
  const dialog = page.locator('dialog[open] [data-machine-sounds]');
  await expect(dialog).toBeVisible();
  // A slider suggests a cylinder; a hydraulic one has its three phases, each heard on demand.
  await expect(dialog.locator('[data-machine-family]')).toHaveValue('verin');
  await dialog.locator('[data-machine-control="type"]').selectOption('hydraulique');
  await expect(dialog.locator('[data-machine-phase]')).toHaveCount(3);
  await dialog.locator('[data-machine-listen="start"]').click();
  await dialog.locator('[data-machine-family]').selectOption('moteur');
  await dialog.locator('[data-machine-control="regime"]').fill('80');
  await dialog.locator('[data-machine-control="regime"]').dispatchEvent('change');
  await dialog.getByRole('button', { name: 'Enregistrer sur l’objet' }).click();
  await expect(dialog).toBeHidden();
  await expect(right.locator('[data-sound-field="machine"]')).toHaveText(/Modifier le son de machine/);
  await expect(right).toContainText('3 phases');
  // Reopened: the saved phases open in the ZzFX designer to be touched up.
  await right.locator('[data-sound-field="machine"]').click();
  await dialog.getByRole('button', { name: 'Marche (en boucle)' }).click();
  await expect(page.locator('dialog[open] [data-zzfx-designer]')).toBeVisible();
  await expect(page.locator('dialog[open]').getByLabel('Nom du son')).toHaveValue('Moteur électrique · Marche (en boucle)');
});
