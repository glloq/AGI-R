// TRAJETS-3 (greg, 2027-01-01, docs/191) : dans Construire, le trajet de chaque personnage se voit dans la
// vue 3D, un trait avec ses points, et chaque point se tire, même quand son personnage n'est pas choisi.
import { expect, test, type Page } from '@playwright/test';
import { selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1600, height: 900 } });

async function pull(page: Page, selector: string, by: readonly [number, number]) {
  const box = (await page.locator(selector).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by[0], y + by[1], { steps: 5 });
  await page.mouse.up();
}

test('Construire : les trajets des personnages se voient et leurs points se tirent dans la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  // Nobody chosen: the ways of the dog and of the vacuum, thin.
  const others = page.locator('.way-other'), own = page.locator('.way-own');
  await expect(others).toHaveCount(2);
  await expect(own).toHaveCount(0);

  // A point taken there chooses its character and moves at once.
  await pull(page, '[data-way-stop="chien:0"]', [20, -30]);
  await expect(canvas).toHaveAttribute('data-edit-selection', 'chien');
  await expect(own).toHaveAttribute('data-way-line', 'chien');
  const sheet = page.locator('[data-panel="right"]');
  await sheet.locator('.platform-figures > summary').click();
  await expect(sheet.locator('[data-route-point="0:x"]')).not.toHaveValue('2.2');
  await expect(page.locator('[data-route-handle]')).toHaveCount(1);

  // The « + » past the last point goes on with the way.
  await pull(page, '[data-route-plus="1"]', [-60, 10]);
  await expect(page.locator('[data-route-handle]')).toHaveCount(2);
  await expect(own).toHaveAttribute('data-way-parts', '2');

  // A slime without a patrol is offered its first point.
  await selectEntity(page, 'slime');
  await expect(own).toHaveClass(/way-offered/);
  await expect(page.locator('[data-route-handle]')).toHaveCount(0);
  await pull(page, '[data-route-plus="0"]', [-60, 40]);
  await expect(page.locator('[data-route-handle]')).toHaveCount(1);
  await expect(own).not.toHaveClass(/way-offered/);
  await expect(sheet.locator('[data-slime-patrol="back"]')).toHaveAttribute('aria-pressed', 'true');

  // « Traits » and « Infos » off: the chosen one's way stays, to edit.
  await page.locator('[data-aid="lines"]').click();
  await page.locator('[data-aid="info"]').click();
  await expect(others).toHaveCount(0);
  await expect(page.locator('[data-route-handle="0"]')).toBeVisible();
  await page.locator('[data-aid="lines"]').click();
  await expect(others).toHaveCount(2);

  // « Personnages » shows the character alone; its way is back with « Construire ».
  await page.locator(hooks.atelier.personnages).click();
  await expect(page.locator('[data-way-layer]')).toBeHidden();
  await page.locator(hooks.atelier.construire).click();
  await expect(own).toHaveAttribute('data-way-line', 'slime');
});
