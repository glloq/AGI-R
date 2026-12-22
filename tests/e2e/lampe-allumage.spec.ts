// LAMPE-1 (docs/155) : le premier allumage de la lampe ne fige pas l'image. Ses programmes sont liés
// ET dessinés une fois pendant le préchauffage ; l'allumage n'en lie plus aucun de matériau éclairé.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('lampe : programmes prêts et déjà dessinés avant le premier allumage', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const seen = { warm: 0, lit: 0 };
    Object.defineProperty(window, '__lampe', { value: seen });
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram, scissor } = gl;
    gl.linkProgram = function (program) {
      const sources = (this.getAttachedShaders(program) ?? []).map(shader => this.getShaderSource(shader) ?? '').join('\n');
      if (/spotLights\[ [1-9]/.test(sources)) seen.lit++;
      return linkProgram.call(this, program);
    };
    gl.scissor = function (x, y, width, height) {
      if (width === 1 && height === 1) seen.warm++;
      return scissor.call(this, x, y, width, height);
    };
  });
  await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-skin', 'beta', { timeout: 60_000 });
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 60_000 });
  const read = () => page.evaluate(() => ({ ...(window as unknown as { __lampe: { warm: number; lit: number } }).__lampe }));
  const before = await read();
  expect(before.warm).toBeGreaterThan(5);
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  await page.waitForTimeout(1000);
  expect((await read()).lit).toBe(before.lit);
});
