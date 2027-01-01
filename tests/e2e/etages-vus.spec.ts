// ETAGES-VUS-1 (greg, 2027-01-01 : « quand j'en ajoute je dois jouer avec tous les boutons pour voir apparaître
// les autres étages ») : un étage ajouté se voit avec son sol, « Masquer les plafonds » resté allumé.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('Pièces : chaque étage ajouté se voit tout de suite, les boutons de la vue inchangés', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const ceilings = page.locator('[data-aid="ceilings"]');
  const alone = page.locator('[data-aid="storey"]');
  await expect(ceilings).toHaveAttribute('aria-pressed', 'true');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  const marks = page.locator('[data-room-marks]');
  const hidden = async () => Number(await view.getAttribute('data-edit-hidden'));

  // « Étages + » of the room: the view goes up to the new storey, all its floors in sight.
  await side.locator('[data-room-item="hall"]').click();
  for (const storey of ['1', '2']) {
    await marks.locator('[data-room-more]').click();
    await expect(view).toHaveAttribute('data-room-storey', storey);
    await expect(ceilings).toHaveAttribute('aria-pressed', 'true');
    await expect(alone).toHaveAttribute('aria-pressed', 'false');
  }
  // On the ground floor the floors over it are away, to see into it; back with the storey above.
  await expect.poll(hidden).toBeGreaterThan(0);
  const top = await hidden();
  await side.locator('[data-room-storey-pick="0"]').click();
  await expect.poll(hidden).toBeGreaterThan(top);
  await side.locator('[data-room-storey-pick="2"]').click();
  await expect.poll(hidden).toBe(top);
  // The camera's own height does the same, without the tool.
  await side.locator('[data-room-storey-pick="0"]').click();
  await left.locator(hooks.leftTab.arborescence).click();
  await expect.poll(hidden).toBeGreaterThan(top);
  await page.locator('[data-view-height]').fill('5.6');
  await expect.poll(hidden).toBe(top);

  // « Étage seul » on: the storey added is the one shown.
  await left.locator(hooks.leftTab.outils).click();
  await alone.click();
  await side.locator('[data-room-storey-add]').click();
  await expect(alone).toHaveAttribute('data-storey', '3');
});
