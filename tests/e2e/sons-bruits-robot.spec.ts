// Note 69 de greg : les bruits de R-01 et des interactions du système dans l'onglet « Robot » aussi.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Sons › Robot : bruits de R-01 et du système, écoutés et choisis dans toute la bibliothèque', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  await expect(page.locator(hooks.sons.dock)).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const slot = page.locator('.sound-right [data-sound-slot]');
  await left.locator(hooks.sons.tab.robot).click();
  const pane = left.locator('[data-material-sounds]');
  const robot = pane.locator('[data-material-robot="robot"]');
  const system = pane.locator('[data-material-robot="system"]');
  await expect(robot).toHaveAttribute('open', '');
  await expect(robot.locator('[data-robot-slot]')).toHaveCount(11);
  await system.locator('summary').click();
  await expect(system.locator('[data-robot-slot]')).toHaveCount(7);
  // A sound of the engine, then one of the ZzFX bank found by its words: the line says which.
  const jump = robot.locator('[data-robot-slot="action:jump"]');
  await jump.click();
  await slot.locator('[data-library-pick="chime"]').click();
  await expect(robot.locator('.changed [data-robot-slot="action:jump"]')).toHaveCount(1);
  await slot.locator('[data-library-search]').fill('métal résonance');
  await slot.locator('[data-library-pick]', { hasText: 'Métal résonance' }).first().click();
  await expect(jump).toContainText('Métal résonance');
  await expect(system).toHaveAttribute('open', '');
  await robot.locator('[data-slot-listen="action:jump"]').click();
  await page.locator('[data-edit-undo]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(robot.locator('.changed')).toHaveCount(0);
});

test('Sons › Bibliothèque : simples et composés, un clic sur le nom fait entendre le son sans rien ajouter au niveau', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  await expect(page.locator(hooks.sons.dock)).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await expect(left.locator('[data-library-group="IMP"]')).toBeVisible();
  await left.locator('[data-library-shape="composite"]').click();
  await expect(left.locator('.sound-library-row:not([data-composite])')).toHaveCount(0);
  await left.locator('[data-library-listen="son-pret-choc-boulons"]').click();
  await expect(page.locator('.sound-playback output')).toContainText('Choc métal et boulons');
  await expect(left.locator('[data-library-group="level"]')).toHaveCount(0);
  await expect(page.locator('[data-edit-undo]')).toBeDisabled();
});
