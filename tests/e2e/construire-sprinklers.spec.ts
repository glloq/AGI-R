// Lot TR-9 (docs/67) : depuis une conduite incendie, « Générer les sprinklers » pose une branche
// sous le plafond de chaque pièce voisine, une tête pour environ 9 m² ; régénérer remplace,
// « Retirer » enlève ; chaque fois une étape d'annulation.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('sprinklers : générés depuis un tuyau, régénérés, annulés puis retirés (TR-9)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'pipe');
  await left.locator('[data-route-item="sud-1"]').click();
  await expect(view).toHaveAttribute('data-tube-selected', 'sud-1');
  const window = page.locator('[data-route-panel]');
  const generate = window.locator('[data-tube-sprinklers]');
  await expect(generate).toHaveText('Générer les sprinklers');
  await expect(window.locator('[data-tube-sprinklers-off]')).toBeHidden();
  const tubes = async () => Number(await view.getAttribute('data-tubes'));

  // One room of 8 × 6 m: one branch, two rows of three heads.
  await generate.click();
  await expect(window.locator('[data-tube-hint]')).toHaveText('Sprinklers : 1 branche, 6 têtes.');
  await expect(generate).toHaveText('Régénérer les sprinklers (1)');
  await expect(left.locator('[data-route-item="sud-1-sp1"]')).toBeVisible();
  await expect.poll(tubes).toBeGreaterThan(828);
  const withHeads = await tubes();

  // Again: the same branch, replaced (not doubled).
  await generate.click();
  await expect(generate).toHaveText('Régénérer les sprinklers (1)');
  expect(await tubes()).toBe(withHeads);

  // A branch says where it comes from.
  await left.locator('[data-route-item="sud-1-sp1"]').click();
  await expect(window.locator('[data-tube-hint]')).toContainText('générée depuis le tuyau sud-1');
  await expect(window.locator('[data-tube-sprinklers-box]')).toBeHidden();

  // Removed with the main pipe's « Retirer », in one step of undo.
  await left.locator('[data-route-item="sud-1"]').click();
  await window.locator('[data-tube-sprinklers-off]').click();
  await expect(left.locator('[data-route-item="sud-1-sp1"]')).toHaveCount(0);
  await expect.poll(tubes).toBe(828);
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(left.locator('[data-route-item="sud-1-sp1"]')).toBeVisible();
  await expect.poll(tubes).toBe(withHeads);
});
