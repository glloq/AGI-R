import { chromium } from '@playwright/test';
import { fixedResolution } from './engine-audit/fixed-resolution.mjs';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/AGI-R/#/benchmark';
const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
fixedResolution(browser);
const samples = [];
try {
  for (const mode of ['eco', 'auto', 'fast']) {
    for (let trial = 1; trial <= 3; trial++) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      try {
        await context.addInitScript(value => localStorage.setItem('agi-r-loading-v1', value), mode);
        const page = await context.newPage();
        for (const cache of ['cold', 'reload']) {
          if (cache === 'cold') await page.goto(url);
          else await page.reload();
          await page.locator('canvas[data-robot-model="lowpoly"]').waitFor();
          await page.waitForFunction(() => {
            const text = document.querySelector('[data-metrics]')?.textContent;
            return text && JSON.parse(text).firstPlayableMs > 0;
          });
          const data = JSON.parse(await page.locator('[data-metrics]').textContent());
          samples.push({ mode, trial, cache, ...data });
        }
      } finally {
        await context.close();
      }
    }
  }
  console.log(JSON.stringify({ chromium: browser.version(), samples }, null, 2));
} finally {
  await browser.close();
}
