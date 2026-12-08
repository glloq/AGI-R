import { chromium } from '@playwright/test';
import { fixedResolution } from './engine-audit/fixed-resolution.mjs';

/**
 * Boot audit of a page (docs/32): time until the boot screen hides, time of the next frame,
 * long tasks, WebGL programs linked and WebGL contexts created, median of N runs.
 * Usage: npm run build && npm run preview, then
 *   node tools/boot-audit.mjs [url] [runs]
 * Software rendering (SwiftShader) gives orders of magnitude, never a hardware qualification.
 */
const url = process.argv[2] ?? 'http://127.0.0.1:4173/AGI-R/';
const runs = Number(process.argv[3] ?? 5);
const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
fixedResolution(browser);
const samples = [];
try {
  for (let run = 0; run < runs; run++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        const stats = { programs: 0, contexts: 0, longTasks: 0, longestTask: 0 };
        Object.defineProperty(window, '__bootAudit', { value: stats });
        const gl = WebGL2RenderingContext.prototype;
        const link = gl.linkProgram;
        gl.linkProgram = function (...args) { stats.programs++; return link.apply(this, args); };
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (/webgl/.test(type)) stats.contexts++;
          return getContext.call(this, type, ...args);
        };
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              stats.longTasks += entry.duration;
              stats.longestTask = Math.max(stats.longestTask, entry.duration);
            }
          }).observe({ type: 'longtask', buffered: true });
        } catch { /* longtask not supported */ }
      });
      await page.goto(url);
      await page.waitForFunction(() => document.querySelector('#boot')?.hidden === true, null, { timeout: 180_000 });
      const ready = await page.evaluate(() => performance.now());
      const painted = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => setTimeout(() => resolve(performance.now())))));
      await page.waitForTimeout(4000);
      samples.push({ ready, painted, ...await page.evaluate(() => ({ ...window.__bootAudit })) });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
const median = key => {
  const values = samples.map(sample => sample[key]).sort((a, b) => a - b);
  return Math.round(values[Math.floor(values.length / 2)]);
};
console.log(JSON.stringify({
  url, runs,
  readyMs: median('ready'), paintedMs: median('painted'), longTasksMs: median('longTasks'),
  longestTaskMs: median('longestTask'), programs: median('programs'), contexts: median('contexts'),
}, null, 2));
