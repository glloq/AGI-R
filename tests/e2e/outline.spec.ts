// Mode BD (rendering/outline.ts, rendering/bd-tones.ts) : contour noir et aplats, dessinés par
// défaut, visibles dans l'image, coupés par le réglage du joueur ou par `?bd=0` (mesures avec et sans).
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, settings } from './helpers';

/** Share of the pixels of the 3D view that are ink black. */
async function ink(page: Page) {
  const png = await page.locator('canvas[data-robot-model]').screenshot();
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let black = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! < 28 && pixels[i + 1]! < 28 && pixels[i + 2]! < 32) black++;
    return black / (pixels.length / 4);
  }, png.toString('base64'));
}

async function ready(page: Page) {
  await page.waitForFunction(() => {
    const view = document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]');
    return view?.dataset.shaderWarmup === 'done' && view.dataset.robotModel !== 'loading' && view.dataset.outline !== undefined;
    // Complexe prepares its programs for 25 to more than 60 s on a slow runner.
  }, null, { timeout: 120_000 });
  // The robot at rest, its first idle pose settled.
  await page.waitForTimeout(800);
}

test('chaque objet de la galerie du kit porte un trait noir, que le réglage du joueur retire', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await openTestRoom(page, fixtureRoom('salles/galerie-kit'));
  await ready(page);
  const canvas = page.locator('canvas[data-robot-model]');
  // One hull per outlined mesh: the robot, the merged decor, every mechanism.
  const hulls = Number(await canvas.getAttribute('data-outline'));
  expect(hulls).toBeGreaterThan(40);
  const drawn = await ink(page);
  await settings(page, dialog => dialog.getByLabel(/Mode BD/).uncheck());
  await expect(canvas).toHaveAttribute('data-outline', 'off');
  await page.waitForTimeout(400);
  const bare = await ink(page);
  // The line is several percent of the picture; without it only dark parts of objects remain.
  // Since RENDU-1 only the contour of each object is inked, no line inside it: the line still
  // adds several percent of the picture to its dark pixels.
  expect(drawn).toBeGreaterThan(0.03);
  expect(drawn - bare).toBeGreaterThan(0.03);
  // Drawn again as soon as asked: nothing is rebuilt.
  await settings(page, dialog => dialog.getByLabel(/Mode BD/).check());
  await expect(canvas).toHaveAttribute('data-outline', String(hulls));
  expect(errors).toEqual([]);
});

test('`?bd=0` ouvre la salle sans contour, pour mesurer avec et sans', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./?page=studio&scene=complexe&bd=0');
  await ready(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-outline', 'off');
});
