// Meubler une pièce par thème (docs/241) : un clic la remplit, un autre tirage la change, le retrait et Ctrl+Z la rendent.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openFiles, openFold, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

const message = (page: Page) => page.locator('[data-room-message]');

test('une pièce meublée en bureau, un autre tirage, puis rendue vide', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await page.locator('[data-room-list] button').first().click();
  const part = side.locator('[data-room-card-part="furnish"]');
  await openFold(page, 'data-room-card-part="furnish"');
  await expect(part.locator('[data-room-furnish-again]')).toBeHidden();
  await part.locator('[data-room-furnish="office"]').click();
  await expect(message(page)).toHaveText(/^Pièce meublée : \d+ meubles?, \d+ objets? en tout, sol et murs assortis/);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('bureau-1.png') });
  await part.locator('[data-room-furnish-again]').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('bureau-2.png') });
  // The furniture only, when the author asks for it.
  await part.locator('[data-room-furnish-dress]').uncheck();
  await part.locator('[data-room-furnish="archives"]').click();
  await expect(message(page)).toHaveText(/objets? en tout \(Ctrl/);
  await part.locator('[data-room-furnish-clear]').click();
  await expect(message(page)).toHaveText(/^Meubles retirés/);
  await expect(part.locator('[data-room-furnish-clear]')).toBeHidden();
  // Undone: the furniture is back, and still known as the draw's.
  await page.keyboard.press('Control+z');
  await expect(part.locator('[data-room-furnish-clear]')).toBeVisible();
});

test('les meubles d’un tirage sont reconnus dans le Lab rouvert', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  const part = page.locator('[data-room-side], [data-room-inspector]').locator('[data-room-card-part="furnish"]');
  const chooseRoom = async () => {
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'rooms');
    await page.locator('[data-room-list] button').first().click();
    await openFold(page, 'data-room-card-part="furnish"');
  };
  await chooseRoom();
  await part.locator('[data-room-furnish="office"]').click();
  await expect(message(page)).toHaveText(/^Pièce meublée/);
  // The level saved to a file, as the author does, then opened in a new visit.
  const files = await openFiles(page, 'Exporter');
  const [download] = await Promise.all([page.waitForEvent('download'), files.locator(hooks.exportNiveau).click()]);
  const saved = JSON.parse(await readFile((await download.path())!, 'utf8')) as { title: string } & Record<string, unknown>;
  await page.goto('about:blank');
  await openTestRoom(page, saved, { atelier: 'construire' });
  await chooseRoom();
  // The other theme takes the place of the first, known again: no desk is left.
  await part.locator('[data-room-furnish="break"]').click();
  await expect(message(page)).toHaveText(/^Pièce meublée/);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('pause.png') });
  await part.locator('[data-room-furnish-clear]').click();
  await expect(message(page)).toHaveText(/^Meubles retirés/);
  await expect(page.locator('[data-room-furnish-clear]')).toBeHidden();
});
