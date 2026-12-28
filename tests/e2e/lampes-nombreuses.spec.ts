// docs/209 : un niveau de plus de seize lampes. Douze pièces de quatre lampes d'auteur ; R-01 part de la
// dernière, noire avant ce lot, et passe une porte sans qu'un programme soit lié ni qu'une lampe s'éteigne.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, untilPlayable } from './helpers';

/** Mean luminance (0..255) of the upper half of the game view: the walls, above R-01 and its LED. */
async function walls(page: Page) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(Math.round(image.width * 0.2), Math.round(image.height * 0.05), Math.round(image.width * 0.6), Math.round(image.height * 0.35)).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
    return sum / (pixels.length / 4);
  }, shot);
}

test('48 lampes : la dernière pièce est éclairée, et passer une porte ne change ni lampe ni programme', async ({ page }) => {
  test.setTimeout(200_000);
  await page.addInitScript(() => {
    const seen = { linked: 0 };
    Object.defineProperty(window, '__linked', { value: seen });
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram } = gl;
    // The game's own picture only: the catalogue draws its thumbnails on a canvas out of the page, whenever it is idle.
    gl.linkProgram = function (program) { if ((this.canvas as HTMLCanvasElement).isConnected) seen.linked++; return linkProgram.call(this, program); };
  });
  const failed: string[] = [];
  page.on('console', message => { if (/Shader Error|INVALID_OPERATION/.test(message.text())) failed.push(message.text()); });
  await openTestRoom(page, fixtureRoom('salles/enfilade-48-lampes'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  await expect(canvas).toHaveAttribute('data-fixed-lights', '48');
  await expect(canvas).toHaveAttribute('data-lights-culled', '0');
  // Black before (under 1): the sixteen first lamps of the level only lit the first four rooms.
  await expect.poll(() => walls(page), { timeout: 20_000 }).toBeGreaterThan(30);
  const linked = () => page.evaluate(() => (window as unknown as { __linked: { linked: number } }).__linked.linked);
  const x = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[0]);
  const before = await linked();
  // West, straight through the opening at x = 44 (R-01 starts at 46, facing it).
  await canvas.focus();
  await page.keyboard.down('ArrowUp');
  try {
    await expect.poll(x, { timeout: 60_000 }).toBeLessThan(43);
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  expect(await walls(page)).toBeGreaterThan(30);
  await expect(canvas).toHaveAttribute('data-fixed-lights', '48');
  expect(await linked()).toBe(before);
  expect(failed).toEqual([]);
});
