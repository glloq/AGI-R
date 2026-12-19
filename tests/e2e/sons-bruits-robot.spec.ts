// Note 69 de greg : les bruits de R-01 et des interactions du système dans « Matières » aussi.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Sons › Matières : bruits de R-01 et du système, réglés et écoutés comme dans les réglages du robot', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  await expect(page.locator(hooks.sons.dock)).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.locator(hooks.sons.tab.matieres).click();
  const pane = left.locator('[data-material-sounds]');
  const robot = pane.locator('[data-material-robot="robot"]');
  const system = pane.locator('[data-material-robot="system"]');
  await expect(robot).toHaveAttribute('open', '');
  await expect(robot.locator('[data-action-sound]')).toHaveCount(11);
  await system.locator('summary').click();
  await expect(system.locator('[data-action-sound]')).toHaveCount(7);
  // A sound of the robot changed here is the level's: the select keeps it after the redraw.
  const jump = robot.locator('[data-action-sound="jump"]');
  await jump.selectOption('chime');
  await expect(robot.locator('[data-action-sound="jump"]')).toHaveValue('chime');
  await expect(system).toHaveAttribute('open', '');
  await robot.locator('[data-action-listen="jump"]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(robot.locator('[data-action-sound="jump"]')).not.toHaveValue('chime');
});
