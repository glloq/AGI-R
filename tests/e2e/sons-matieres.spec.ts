import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Sons : onglet « Robot », n’importe quel son pour les chocs et le roulement par matière, et couche « Bruit au sol » (A9, SONS-8)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const slot = page.locator('.sound-right [data-sound-slot]');
  await left.locator(hooks.sons.tab.robot).click();
  const pane = left.locator('[data-material-sounds]');
  const knocks = pane.locator('[data-material-robot="impact"]');
  await expect(knocks.locator('[data-robot-slot]')).toHaveCount(7);
  await expect(knocks.locator('[data-robot-slot="family:metal:impact"]')).toContainText(/\d+ objets?/);
  await expect(knocks.locator('.changed')).toHaveCount(0);
  // Listening needs no setting: the engine's knock of the family.
  await knocks.locator('[data-slot-listen="family:metal:impact"]').click();
  // A composed sound of the library for the metal knock: chosen in the inspector, heard at once.
  const metal = knocks.locator('[data-robot-slot="family:metal:impact"]');
  await metal.click();
  await expect(slot).toHaveAttribute('data-sound-slot', 'family:metal:impact');
  await slot.locator('[data-library-shape="composite"]').click();
  const bolts = slot.locator('[data-library-group="IMP"] [data-library-pick="son-pret-choc-boulons"]');
  await bolts.click();
  await expect(metal).toContainText('Choc métal et boulons qui tombent');
  await expect(bolts).toHaveAttribute('aria-pressed', 'true');
  await expect(knocks.locator('.changed')).toHaveCount(1);
  // One step back undoes the choice and the sounds it brought.
  await page.locator('[data-edit-undo]').click();
  await expect(knocks.locator('.changed')).toHaveCount(0);
  // The rolling loop only offers what can turn in a loop: no composed sound.
  await pane.locator('[data-robot-slot="family:metal:roll"]').click();
  await expect(slot).toHaveAttribute('data-sound-slot', 'family:metal:roll');
  await expect(slot.locator('[data-library-shape="composite"] small')).toHaveText('0');
  await slot.locator('[data-library-shape="all"]').click();
  await slot.locator('[data-library-pick]').first().click();
  await expect(pane.locator('[data-material-robot="roll"] .changed')).toHaveCount(1);
  await slot.locator('[data-slot-origin]').click();
  await expect(pane.locator('[data-material-robot="roll"] .changed')).toHaveCount(0);
  // SONS-2 (note 65): the objects of a family, each its own choc; shown on the plan.
  await metal.click();
  await slot.locator('[data-slot-objects] summary').click();
  const first = slot.locator('[data-object-slot]').first();
  const id = await first.getAttribute('data-object-slot');
  await first.click();
  await expect(slot).toHaveAttribute('data-sound-slot', `object:${id}`);
  await slot.locator('[data-slot-silent]').click();
  await expect(slot.locator('[data-slot-silent]')).toHaveAttribute('aria-pressed', 'true');
  await slot.locator('[data-slot-locate]').click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id!);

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
