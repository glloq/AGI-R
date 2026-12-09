// Vue des collisions de « Construire » (greg, 2026-12-09) : un bouton des aides de la vue montre
// ce qui arrête le robot, coloré selon le nombre de boîtes testées, et ce qui n'a pas de collision ;
// une légende compte chaque sorte ; le bouton de « Config Mesh » suit le même état.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('collisions : bouton des aides de la vue, couleurs par complexité, légende, même état que Config Mesh', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const button = page.locator('[data-view-aids] [data-aid="collisions"]');
  const legend = page.locator('[data-collision-legend]');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(legend).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-debug-layers', /^[1-9]\d*,/);
  // One box for a plain block, many for the solid routes; objects without collision in grey.
  await expect(legend).toBeVisible();
  await expect(legend.locator('[data-collision-tier="one"]')).toContainText('1 boîte');
  await expect(legend.locator('[data-collision-tier="none"]')).toContainText('sans collision');
  await expect(legend.locator('[data-collision-tier]')).not.toHaveCount(0);

  // « Config Mesh » shows the same state, and turns it off for both.
  await selectEntity(page, 'bureau');
  const section = page.locator('[data-mesh-config]');
  await section.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await section.getByRole('button', { name: 'Masquer les collisions' }).click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(legend).toBeHidden();
  await expect(canvas).toHaveAttribute('data-debug-layers', /^0,/);
});
