// Capacités du robot réglées par niveau (docs/30-parametres-niveau.md § 3 bis).
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('démo Hangar : lampe et saut attendent leur disquette, appareil photo désactivé', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/hangar'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  const status = page.locator('[data-status]');
  await page.keyboard.press('f');
  await expect(status).toContainText('Lampe : module à installer (disquette)');
  await page.keyboard.press(' ');
  await expect(status).toContainText('Saut : module à installer (disquette)');
  // Robot view: a camera forbidden by the level has no shutter (docs/69); E explains why.
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(page.locator('[data-robot-head]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prendre la photo' })).toBeHidden();
  await page.keyboard.press('e');
  await expect(status).toContainText('Appareil photo : désactivé dans cette salle');
});

test('Studio : les réglages du robot (inspecteur) règlent une capacité, exportée et appliquée en jeu', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  // « Réglages niveau » no longer has a Robot tab: the robot is set in the inspector.
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await expect(dialog.getByRole('tab', { name: 'Robot' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const robot = await openRobotSettings(page);
  const block = robot.locator('[data-level-capabilities]');
  await expect(block).toBeVisible();
  await block.getByLabel(/^Lampe/).selectOption('off');
  await expect(block.locator('[data-capability-state="lamp"]')).toHaveText('Au départ : interdite');
  await block.getByLabel(/^Saut/).selectOption('disk');
  await expect(block.locator('[data-capability-state="jump"]')).toHaveText('Au départ : à installer');
  // The check tab warns: no floppy of the room grants the jump; its button comes back to the robot.
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await expect(dialog.getByRole('tab', { name: /^Vérification \(\d+\)$/ })).toBeVisible();
  await dialog.getByRole('tab', { name: /^Vérification/ }).click();
  const issue = dialog.locator('.level-issues li', { hasText: 'Saut « par disquette » : aucune disquette de la salle ne l’accorde' });
  await issue.getByRole('button', { name: 'Régler le robot (inspecteur)' }).click();
  await expect(dialog).toBeHidden();
  await expect(block).toBeVisible();
  const room = await downloadRoom(page);
  expect(room.settings).toEqual({ capabilities: { lamp: 'off', jump: 'disk' } });
  // Back to « Défaut » removes the key; an empty block disappears.
  await block.getByLabel(/^Saut/).selectOption('');
  expect((await downloadRoom(page)).settings).toEqual({ capabilities: { lamp: 'off' } });
  // The modal reopens on the last tab used (« Vérification »).
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await expect(dialog.getByRole('tab', { name: /^Vérification/ })).toHaveAttribute('aria-selected', 'true');
  // Play from the modal: the edited room forbids the lamp.
  await dialog.getByRole('button', { name: 'Tester le niveau' }).click();
  await expect(dialog).toBeHidden();
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(page.locator('[data-status]')).toContainText('Lampe : désactivé dans cette salle');
});
