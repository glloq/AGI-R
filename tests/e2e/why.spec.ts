// Diagnostic « Pourquoi ? » du Lab (docs/engine/18-diagnostic-pourquoi.md) : ce que reçoit un objet
// et ce qui le bloque, lu dans le monde en cours d'essai, puis au départ du niveau en édition.
import { expect, test } from '@playwright/test';
import { approachPrompt, fixtureRoom, openTestControls, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

test('Lab : « Pourquoi ? » nomme ce qui bloque une porte, en essai puis en édition', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);

  // While testing: the door waits for its switch.
  await openTestControls(page);
  const open = page.locator(hooks.open.pourquoi);
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Pourquoi ?' });
  // Five cells, five doors of the same name: the list tells them apart; the first one waiting is proposed.
  await expect(dialog.locator('[data-why-target]')).toHaveValue('switch-1-gate');
  await expect(dialog.locator('[data-why-target] option').first()).toHaveText('Porte de test · Porte (switch-1-gate)');
  await expect(dialog.locator('[data-why-summary]')).toHaveAttribute('data-why-summary', 'blocking');
  await expect(dialog.locator('[data-why-summary]')).toHaveText('Un point bloque, marqué « à faire ».');
  const cause = dialog.locator('[data-why-state="cause"]');
  await expect(cause).toHaveCount(1);
  await expect(cause).toHaveAttribute('data-why-entity', 'switch-1-control');
  await expect(cause).toHaveText(/Interrupteur : inactif — attendu : actif ← à faire$/);
  await dialog.getByRole('button', { name: 'Fermer' }).click();

  // The switch pressed: the same question finds nothing in the way.
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await open.click();
  await dialog.locator('[data-why-target]').selectOption('switch-1-gate');
  await expect(dialog.locator('[data-why-summary]')).toHaveAttribute('data-why-summary', 'ok');
  await expect(dialog.locator('[data-why-state="cause"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fermer' }).click();

  // In the editor the question is asked of the level as it starts, for the selection.
  await page.locator(hooks.editer).click();
  await expect(open).toBeHidden();
  await selectEntity(page, 'switch-1-gate');
  const start = page.locator('[data-why]');
  await expect(start).toBeVisible();
  await start.locator('summary').click();
  await expect(start.locator('[data-why-state="cause"]')).toHaveText(/Interrupteur : inactif — attendu : actif ← à faire$/);
  // A cause is a link to its object.
  await start.locator('[data-why-state="cause"] button').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'switch-1-control');
  // The switch receives nothing: no question to ask.
  await expect(start).toBeHidden();
});

test('Lab : « Pourquoi ? » dit ce qu’une plaque de poids pèse et ce qu’elle attend', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/weight'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await openTestControls(page);
  await page.locator(hooks.open.pourquoi).click();
  const dialog = page.getByRole('dialog', { name: 'Pourquoi ?' });
  await dialog.locator('[data-why-target]').selectOption('weight-1-gate');
  await expect(dialog.locator('[data-why-summary]')).toHaveAttribute('data-why-summary', 'blocking');
  // The plate is where to act, and the line under it says by how much.
  const causes = dialog.locator('[data-why-state="cause"]');
  await expect(causes).toHaveCount(2);
  await expect(causes.first()).toHaveAttribute('data-why-entity', 'weight-1-weigh');
  await expect(causes.nth(1)).toHaveText('aucun bloc posé (poids attendu : 2)');
});
