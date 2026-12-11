// Haut-parleurs et interphone (docs/engine/30) : une annonce s'affiche en sous-titre, avec sa
// mélodie écrite en chiffres, et reste dans le carnet du robot.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('Lab : le pavillon annonce sa mélodie en sous-titre et le carnet la garde', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const subtitle = page.locator('[data-announcement-hud]');
  await expect(subtitle).toBeHidden();
  await canvas.focus();
  // Straight north: the welcome from the ceiling, then the horn in front of the middle door.
  await page.keyboard.down('w');
  await expect(canvas).toHaveAttribute('data-announcement', 'welcome', { timeout: 10_000 });
  await expect(subtitle).toContainText('Haut-parleur de plafond');
  await expect(canvas).toHaveAttribute('data-announcement', 'pa-tune-1-horn', { timeout: 10_000 });
  await page.keyboard.up('w');
  await expect(subtitle).toBeVisible();
  await expect(subtitle).toHaveAttribute('role', 'status');
  await expect(subtitle).toContainText('tapez la mélodie');
  await expect(subtitle.locator('.announcement-tune')).toHaveText('♪ 3 · 1 · 4 · 2');
  await page.keyboard.press('m');
  const notebook = page.getByRole('dialog', { name: 'Carnet du robot' });
  await expect(notebook).toContainText('Annonce · Pavillon de sonorisation');
  await expect(notebook).toContainText('Notes : 3 1 4 2');
});
