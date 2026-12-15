import { expect, test } from '@playwright/test';
import { fixtureRoom, openFiles, openTestRoom } from './helpers';

test('Mixte et Focus sur quatre formats, panneau replié et retour sans vue résiduelle', async ({ page }, info) => {
  test.setTimeout(180000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const mixed = dock.locator('[data-auto-mixed]');
  const focus = dock.locator('[data-auto-focus]');
  await expect(mixed.locator('button')).toHaveCount(0);
  await page.locator('[data-auto-view="mixed"]').click();
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(13);
  for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath('mixte-' + width + '.jpg') });
    const dimensions = () => mixed.evaluate(el => [el.clientWidth, el.clientHeight, el.scrollWidth, document.documentElement.scrollWidth]);
    const initial = await dimensions();
    await expect(mixed.locator('.mixed-filters output')).toHaveCSS('position', 'static');
    expect(initial[0]).toBe(initial[2]);
    expect(initial[3]).toBe(width);
    await focus.click();
    await expect.poll(async () => (await dimensions())[0]).toBeGreaterThan(initial[0]!);
    const wide = await dimensions();
    console.log(width, initial, wide);
    await expect(page.locator('[data-auto-plan-toggle]')).toBeInViewport();
    await focus.click();
    await expect.poll(dimensions).toEqual(initial);
  }
  await page.locator('[data-auto-collapse]').click();
  await expect(mixed).toBeHidden();
  await page.locator('[data-auto-collapse]').click();
  await expect(mixed).toBeVisible();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();
  await expect(mixed.locator('button')).toHaveCount(0);
  await expect(page.locator('.stage canvas[data-robot-model]')).toHaveCount(1);
});

test('les feuilles survivent au fichier, la recherche et les raccourcis ne suivent pas un réimport du même id', async ({ page }) => {
  test.setTimeout(180000);
  const scene = fixtureRoom('salles/reactions');
  const sheets = [{ id: 'portes', label: 'Portes', refs: [{ at: 'reaction', id: 'open-hall' }] }];
  await openTestRoom(page, { ...scene, logicSheets: sheets }, { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-logic-line="reaction:open-hall"]').click();
  const recent = page.locator('[data-logic-go="reaction:open-hall"]');
  const label = page.locator('[data-rx-card] [data-key="label"]');
  await label.fill('Accès au sas');
  await label.press('Tab');
  await expect(recent).toHaveText('Accès au sas');
  await page.locator('[data-edit-undo]').click();
  await expect(recent).toHaveText('Ouvrir le sas');
  await page.locator('[data-logic-search]').fill('sas');
  const files = await openFiles(page, 'Exporter');
  const download = page.waitForEvent('download');
  await files.locator('[data-room-export]').click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const saved = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(saved.logicSheets).toEqual(sheets);
  await files.getByRole('button', { name: 'Fermer' }).click();
  await openTestRoom(page, saved, { atelier: 'automatiser', start: 'sandbox' });
  await expect(recent).toHaveCount(0);
  await expect(page.locator('[data-logic-search]')).toHaveValue('');
  await page.locator('[data-auto-view="mixed"]').click();
  await page.getByRole('combobox', { name: 'Feuille auteur' }).selectOption('portes');
  await expect(page.locator('[data-mixed-line]')).toHaveCount(1);
  await expect(page.locator('[data-mixed-line="reaction:open-hall"]')).toBeVisible();
});

test('Complexe conserve ses lignes après un aller-retour par une pièce du plan', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await page.locator('[data-auto-view="mixed"]').click();
  const lines = page.locator('[data-mixed-line]');
  const keys = () => lines.evaluateAll(items => items.map(item => item.getAttribute('data-mixed-line')));
  await expect(lines.first()).toBeVisible();
  const all = await keys();
  const part = page.getByRole('combobox', { name: 'Pièce du plan' });
  await part.selectOption({ index: 1 });
  const selected = await keys();
  console.log(await part.inputValue(), selected.length, all.length);
  expect(selected.length).toBeGreaterThan(0);
  expect(selected.length).toBeLessThan(all.length);
  expect(all).toEqual(expect.arrayContaining(selected));
  await page.screenshot({ path: info.outputPath('complexe.jpg') });
  await part.selectOption('');
  expect(await keys()).toEqual(all);
});
