import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Sons : onglet « Matières » (une ligne par famille, changée seulement si voulu) et couche « Bruit au sol » du plan (A9)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.locator(hooks.sons.tab.matieres).click();
  const pane = left.locator('[data-material-sounds]');
  await expect(pane.locator('[data-material-family]')).toHaveCount(7);
  await expect(pane.locator('[data-material-family="metal"]')).toContainText(/\d+ objets?/);
  await expect(pane.locator('.material-row.changed')).toHaveCount(0);
  // Listening needs no setting: the engine's knock of the family.
  await pane.locator('[data-material-listen="metal:impact"]').click();
  // A sound of the level for the metal knock: the line shows it is changed, Annuler takes it back.
  const select = pane.locator('[data-material-sound="metal:impact"]');
  const own = await select.locator('option').nth(1).getAttribute('value');
  await select.selectOption(own!);
  await expect(pane.locator('[data-material-family="metal"]')).toHaveClass(/changed/);
  await page.locator('[data-edit-undo]').click();
  await expect(pane.locator('.material-row.changed')).toHaveCount(0);
  // SONS-2 (note 65): the objects of a family, each its own choc; its name shows it on the plan.
  const objects = pane.locator('[data-material-objects]').first();
  await objects.locator('summary').click();
  const first = objects.locator('.material-object').first();
  const id = await first.locator('[data-object-impact]').getAttribute('data-object-impact');
  await first.locator('[data-object-impact]').selectOption('silent');
  await expect(pane.locator(`.material-object.changed [data-object-impact="${id}"]`)).toHaveCount(1);
  await pane.locator(`[data-object-locate="${id}"]`).click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id!);
  await page.locator('[data-edit-undo]').click();
  await expect(pane.locator('.material-object.changed')).toHaveCount(0);

  // The plan: « Bruit au sol » paints the rooms and the objects by family, with its legend.
  const ground = dock.locator('button[data-ground-noise]');
  await ground.click();
  await expect(ground).toHaveAttribute('aria-pressed', 'true');
  await expect(dock.locator('.sound-map canvas')).toHaveAttribute('data-ground-noise', /^[1-9]\d*:[1-9]\d*$/);
  await expect(dock.locator('.ground-legend .ground-chip[data-family="carpet"]')).toBeVisible();
  await ground.click();
  await expect(dock.locator('.ground-legend')).toBeHidden();
});

test('Jeu : un choc du robot contre un mur cogne avec la matière du mur (A9)', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await canvas.focus();
  await page.keyboard.down('KeyW');
  await expect(canvas).toHaveAttribute('data-knock', /^\d+:[a-z]+/, { timeout: 15_000 });
  await page.keyboard.up('KeyW');
});
