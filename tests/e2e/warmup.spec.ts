// Préchauffage des shaders (ADR 0035, docs/engine/11 § 7) : aucun programme n'est lié deux fois
// avec la même source. Un doublon est un programme que nulle image n'utilisera.
import { expect, test } from '@playwright/test';

test('préchauffage : aucune source de shader liée deux fois dans la vitrine', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 180_000);
  await page.addInitScript(() => {
    const hashes: string[] = [];
    Object.defineProperty(window, '__linked', { value: hashes });
    const gl = WebGL2RenderingContext.prototype;
    const link = gl.linkProgram;
    gl.linkProgram = function (program) {
      const sources = (this.getAttachedShaders(program) ?? []).map(shader => this.getShaderSource(shader) ?? '').join('\n');
      let hash = 2166136261;
      for (let index = 0; index < sources.length; index++) hash = Math.imul(hash ^ sources.charCodeAt(index), 16777619);
      hashes.push((hash >>> 0).toString(16));
      return link.call(this, program);
    };
  });
  // The warm-up draws at least one object per picture (LAMPE-1): over a minute without a graphics card.
  // One visit of the example map, straight from its link: every program it needs, once.
  await page.goto('./?page=studio&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  const linked = await page.evaluate(() => (window as unknown as { __linked: string[] }).__linked);
  // The first frame and every set of lights of the warm-up: about twenty programs for Complexe.
  expect(linked.length).toBeGreaterThan(10);
  expect(linked.length - new Set(linked).size).toBe(0);
});
