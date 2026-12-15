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

test('Focus et retour préservent les colonnes et le zoom du câblage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const focus = dock.locator('[data-auto-focus]');
  await expect(focus).toBeVisible();
  const width = () => dock.evaluate(el => el.clientWidth);
  const initial = await width();
  await focus.press('Enter');
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect(page.locator('[data-panel="right"]')).toBeHidden();
  expect(await width()).toBeGreaterThan(initial);
  await focus.press('Space');
  expect(await width()).toBe(initial);
  await page.locator('[data-auto-view="wiring"]').click();
  await page.locator('[data-auto-zoom="in"]').click();
  const percent = page.locator('[data-auto-zoom="reset"]');
  await expect(percent).not.toHaveText('100 %');
  const zoom = await percent.innerText();
  await page.locator('[data-auto-view="reactions"]').click();
  await page.locator('[data-auto-back]').click();
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  await expect(percent).toHaveText(zoom);
  await expect(page.locator('[data-auto-view="wiring"]')).toBeFocused();
  await focus.click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();
  await expect(dock).toBeHidden();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  await expect(page.locator('[data-panel="right"]')).toBeVisible();
});

test('les accès temporaires rouvrent les fiches et se ferment sans supprimer', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const first = page.locator('[data-logic-line="reaction:open-hall"]');
  await first.click();
  await page.locator('[data-logic-line="memory:presses"]').click();
  const tabs = page.getByRole('navigation', { name: 'Accès temporaires de cette révision' });
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
  await tabs.locator('[data-logic-go="reaction:open-hall"]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Interrupteur du sas');
  await tabs.getByRole('button', { name: /Fermer l’accès/ }).first().press('Enter');
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(1);
  await expect(first).toBeVisible();
  await first.click();
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
});
