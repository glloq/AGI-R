// Lot PROJ-1 (greg 2026-12-21, docs/135) : l’outil « Projecteurs » pose un appareil qui projette
// aussitôt ; image, animation, aspect, largeur et commande se règlent dans l’inspecteur.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('projecteur : posé, il projette une image ; animation, autre aspect, puis sur commande (PROJ-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Projecteurs');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model^="projector:"]')).toHaveCount(7);
  await expect(side.locator('[data-equipment-model="kit:projection-screen"], [data-equipment-model="kit:tripod-canvas"]')).toHaveCount(2);
  await side.locator('[data-equipment-model="projector:desk-projector"]').click();
  const id = (await view.getAttribute('data-edit-selection'))!;
  expect(id).not.toBe('');
  const picture = page.locator('[data-screen-section]');
  const section = page.locator('[data-projector-section]');
  await expect(picture.locator('[data-screen-show]')).toHaveValue('image');
  await expect(section.locator('[data-projection-where]')).toContainText('Image de');
  await expect(view).toHaveAttribute('data-projectors', new RegExp(id));

  // An animation of the engine, said in the list of the tool.
  await picture.locator('[data-screen-show]').selectOption('clip');
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toContainText('Animation :');

  // Another look: same picture, same settings.
  await section.locator('[data-projector-model]').selectOption('film-projector');
  await expect(section.locator('[data-projector-model]')).toHaveValue('film-projector');
  await expect(picture.locator('[data-screen-show]')).toHaveValue('clip');
  await section.locator('[data-projector-format]').selectOption('4:3');
  await expect(section.locator('[data-projector-format]')).toHaveValue('4:3');

  // On command: it goes to Orchestrer like any commanded object; the Lab still shows its picture.
  await section.locator('[data-projector-power]').selectOption('signal');
  await expect(section.locator('[data-projector-power]')).toHaveValue('signal');
  await expect(view).toHaveAttribute('data-projectors', new RegExp(id));
  await page.screenshot({ path: test.info().outputPath('projecteur.png') });
});
