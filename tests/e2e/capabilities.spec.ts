// Capacités du robot réglées par niveau (docs/30-parametres-niveau.md § 3 bis).
import { expect, test, type Page } from '@playwright/test';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Salle JSON' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('salle des modules : lampe et saut attendent leur disquette, appareil photo désactivé', async ({ page }) => {
  await page.goto('./?page=sandbox&scene=modules');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  const status = page.locator('[data-status]');
  await page.keyboard.press('f');
  await expect(status).toContainText('Lampe : module à installer (disquette)');
  await page.keyboard.press(' ');
  await expect(status).toContainText('Saut : module à installer (disquette)');
  // Robot view: the shutter is disabled and E explains why.
  await page.keyboard.press('KeyQ');
  await expect(page.getByRole('button', { name: 'Prendre la photo' })).toBeDisabled();
  await page.keyboard.press('e');
  await expect(status).toContainText('Appareil photo : désactivé dans cette salle');
});

test('Studio : le bouton Niveau règle une capacité, exportée et appliquée en jeu', async ({ page }) => {
  await page.goto('./?page=studio&scene=switch');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Niveau', exact: true }).click();
  const block = page.locator('[data-level-capabilities]');
  await expect(block).toBeVisible();
  await block.getByLabel(/^Lampe/).selectOption('off');
  await block.getByLabel(/^Saut/).selectOption('disk');
  const room = await downloadRoom(page);
  expect(room.settings).toEqual({ capabilities: { lamp: 'off', jump: 'disk' } });
  // Back to « Défaut » removes the key; an empty block disappears.
  await block.getByLabel(/^Saut/).selectOption('');
  expect((await downloadRoom(page)).settings).toEqual({ capabilities: { lamp: 'off' } });
  // Play: the edited room forbids the lamp.
  await page.getByRole('button', { name: 'Tester' }).click();
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(page.locator('[data-status]')).toContainText('Lampe : désactivé dans cette salle');
});
