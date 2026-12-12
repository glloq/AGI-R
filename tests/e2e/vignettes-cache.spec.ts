// Lot OP-11 (docs/61 § 16) : les vignettes du catalogue d'un build sont gardées entre deux visites
// (IndexedDB) : la visite suivante les montre tout de suite, sans les redessiner.
import { expect, test } from '@playwright/test';

const storedCount = () => new Promise<number>(resolve => {
  const request = indexedDB.open('agi-r-assets');
  request.onerror = () => resolve(0);
  request.onsuccess = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains('thumbnails')) { db.close(); resolve(0); return; }
    const get = db.transaction('thumbnails').objectStore('thumbnails').get('pictures');
    get.onsuccess = () => { db.close(); resolve(Object.keys((get.result as { pictures?: object } | undefined)?.pictures ?? {}).length); };
    get.onerror = () => { db.close(); resolve(0); };
  };
});

test('vignettes du catalogue : gardées pour la visite suivante, montrées sans être redessinées', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 180_000);
  // The light example map, straight in « Construire »: the catalogue is shown at once.
  const lab = './?page=studio&scene=noir&edit=1&atelier=construire';
  await page.goto(lab);
  const left = page.locator('[data-panel="left"]');
  const open = () => left.locator('details[data-catalog-section] > summary').filter({ visible: true }).first().click();
  await open();
  const picture = left.locator('[data-catalog-item] img[src^="data:"]').filter({ visible: true }).first();
  await expect(picture).toBeVisible({ timeout: 60_000 });
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-thumbnails-kept', '0');
  // Written a moment after the last picture drawn: wait for the whole catalogue (the count settles).
  let last = -1;
  await expect.poll(async () => {
    const now = await page.evaluate(storedCount);
    const settled = now > 5 && now === last;
    last = now;
    return settled;
  }, { timeout: 120_000, intervals: [2500] }).toBe(true);
  const kept = last;

  await page.goto('about:blank');
  await page.goto(lab);
  await open();
  await expect(left.locator('[data-catalog-item] img[src^="data:"]').filter({ visible: true }).first()).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => Number(await html.getAttribute('data-thumbnails-kept')), { timeout: 30_000 }).toBeGreaterThanOrEqual(kept);
  // Everything was kept: nothing is drawn again (no second WebGL context in this visit).
  await page.waitForTimeout(1000);
  expect(Number(await html.getAttribute('data-thumbnails-drawn') ?? 0)).toBe(0);
});
