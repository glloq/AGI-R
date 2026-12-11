// Vue des collisions de « Construire » (greg, 2026-12-09) : un bouton des aides de la vue montre
// ce qui arrête le robot, coloré selon le nombre de boîtes testées, et ce qui n'a pas de collision ;
// une légende compte chaque sorte ; le bouton de « Config Mesh » suit le même état.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

/** Share of the pixels of the 3D view that differ between two pictures of it. */
async function changed(page: Page, before: Buffer, after: Buffer) {
  return page.evaluate(async ([a, b]) => {
    const pixels = await Promise.all([a, b].map(async data => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    }));
    const [one, two] = pixels as [Uint8ClampedArray, Uint8ClampedArray];
    let count = 0;
    for (let i = 0; i < one.length; i += 4) {
      if (Math.abs(one[i]! - two[i]!) + Math.abs(one[i + 1]! - two[i + 1]!) + Math.abs(one[i + 2]! - two[i + 2]!) > 30) count++;
    }
    return count / (one.length / 4);
  }, [before.toString('base64'), after.toString('base64')] as const);
}

test('collisions : bouton des aides de la vue, couleurs par complexité, légende, même état que Config Mesh', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const button = page.locator('[data-view-aids] [data-aid="collisions"]');
  const legend = page.locator('[data-collision-legend]');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(legend).toBeHidden();
  const before = await canvas.screenshot();

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-debug-layers', /^[1-9]\d*,/);
  // The boxes are drawn tinted (greg, 2026-12-11: 1 px lines alone did not change the view):
  // the objects are coloured, and the picture really changes.
  await expect(canvas).toHaveAttribute('data-collision-fill', /^[1-9]\d*$/);
  await expect.poll(async () => changed(page, before, await canvas.screenshot()), { timeout: 15_000 }).toBeGreaterThan(0.04);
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
  await expect(canvas).toHaveAttribute('data-collision-fill', '0');
});
