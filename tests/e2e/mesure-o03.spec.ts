import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('mesures Automatiser sur la salle réactions', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const start = Date.now();
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  await expect(dock).toBeVisible();
  console.log('Ouverture avec chargement (ms)', Date.now() - start);
  for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath(width + '.jpg') });
    console.log(width, await dock.evaluate(el => [el.clientWidth, el.clientHeight, document.documentElement.scrollWidth]));
  }
  const before = Date.now();
  await page.locator('[data-auto-view="wiring"]').click();
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  console.log('Câblage (ms)', Date.now() - before);
  const search = page.locator('[data-logic-search]');
  const time = Date.now();
  await search.fill('alarme');
  await expect(page.locator('[data-logic-line="message:alarme"]')).toBeVisible();
  console.log('Recherche (ms)', Date.now() - time);
});
