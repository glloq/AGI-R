import { expect, test } from '@playwright/test';
import { fixtureRoom, openFiles, openTestRoom, selectEntity } from './helpers';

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

test('Mixte suit le rôle de la sélection, efface les filtres et crée une réaction annulable', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  const mixed = page.locator('[data-auto-mixed]');
  const role = mixed.getByRole('combobox', { name: 'Rôle de la sélection' });
  const cards = mixed.locator('[data-mixed-line]');
  await mixed.getByRole('searchbox').fill('Voyant du sas');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Agit sur · Voyant du sas, Porte du sas');
  await mixed.getByRole('searchbox').clear();
  await selectEntity(page, 'hall-door');
  await role.selectOption('commanded');
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveAttribute('data-mixed-line', 'reaction:open-hall');
  await expect(mixed.locator('[data-mixed-create="do"]')).toBeVisible();
  await selectEntity(page, 'hall-switch');
  await expect(mixed).toContainText('Aucun résultat');
  await expect(mixed.locator('[data-mixed-create="do"]')).toBeHidden();
  await expect(page.locator('[data-logic-new="do"]')).toHaveCount(0);
  await role.selectOption('starts');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Ouvrir le sas');
  await page.screenshot({ path: info.outputPath('sas.jpg') });
  await mixed.getByRole('searchbox').fill('absent');
  await mixed.getByRole('button', { name: 'Effacer', exact: true }).click();
  await expect(cards).toHaveCount(13);
  await expect(role).toHaveValue('');
  await expect(mixed.getByRole('searchbox')).toBeFocused();
  await mixed.locator('[data-mixed-create="when"]').click();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue('Quand Interrupteur du sas');
  await page.locator('[data-edit-undo]').click();
  await page.locator('[data-auto-back]').click();
  await expect(cards).toHaveCount(13);
});

test('Câblage distingue le nombre carré et la sortie oui/non ronde du comparateur', async ({ page }, info) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/combinaisons'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="wiring"]').click();
  await page.locator('[data-auto-dock] [data-auto-focus]').click();
  await page.locator('[data-auto-group]').selectOption({ index: 2 });
  const canvas = page.locator('[data-auto-graph]');
  await canvas.press('0');
  await expect(canvas).toHaveAttribute('data-edges', '4');
  await expect(canvas).toHaveAttribute('data-scale', '1.00');
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
    el.dispatchEvent(new Event('diagnostic'));
    const ports = JSON.parse(el.dataset.ports!) as Record<string, { out: [number, number]; in: Record<string, [number, number]> }>;
    const ctx = el.getContext('2d')!;
    const ratio = el.width / el.clientWidth;
    // At 100%, a square fills its four corners. A disc of the same radius does not.
    function corners([x, y]: [number, number]) {
      const sample = (dx: number, dy: number) => ctx.getImageData(Math.floor((x + dx) * ratio), Math.floor((y + dy) * ratio), 1, 1).data;
      const center = sample(0, 0);
      if (center[1]! < 120) return -1;
      return [[-4,-4], [3,-4], [-4,3], [3,3]].filter(([dx, dy]) => {
        const color = sample(dx!, dy!);
        return center.every((v, i) => Math.abs(color[i]! - v) < 10);
      }).length;
    }
    return [corners(ports.enough!.in.in!), corners(ports.enough!.out)];
  })).toEqual([4, 0]);
  await page.screenshot({ path: info.outputPath('ports.jpg') });
});
