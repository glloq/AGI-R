// Atelier « Personnages » (docs/238) : la liste, la fiche, les mêmes données que Construire, un seul atelier ouvert.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

const DOG = 'chien-hall';

test('Personnages : choisir le chien, régler sa portée, annuler, le retrouver dans Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=personnages');
  const mode = page.locator(hooks.atelier.personnages);
  await expect(mode).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await expect(page.locator('[data-atelier-build]')).toHaveAttribute('aria-pressed', 'false');
  // Seven names on one line of the header at 1366 px.
  const bar = await page.locator(hooks.ateliers).boundingBox();
  expect(bar!.height).toBeLessThan(60);
  expect((await page.locator('.studio-top').boundingBox())!.height).toBeLessThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const list = page.locator('[data-character-list]');
  const sheet = page.locator('[data-character-sheet]');
  await list.locator('[data-character="@robot"]').click();
  await expect(sheet.locator('[data-robot-settings]')).toBeVisible();
  // The sheet holds in its panel, and the header on one line in narrower windows too,
  // whatever the font of the machine (the CI has a wider one than most).
  expect(await sheet.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 768 });
    await expect.poll(async () => (await page.locator('.studio-top').boundingBox())!.height, { message: `${width} px` }).toBeLessThan(60);
  }
  await page.setViewportSize({ width: 1366, height: 768 });

  await list.locator(`[data-character="${DOG}"]`).click();
  await expect(list.locator(`[data-character="${DOG}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-puppet-gestures="companion"]')).toBeVisible();
  await expect(sheet.locator('[data-character-logic]')).toBeVisible();
  const range = sheet.locator('[data-companion-range]');
  const before = await range.inputValue();
  await range.focus();
  await page.keyboard.press('ArrowRight');
  await expect(range).not.toHaveValue(before);
  const after = await range.inputValue();
  await page.locator('[data-edit-undo]').click();
  await expect(range).toHaveValue(before);
  await page.locator('[data-edit-redo]').click();
  await expect(range).toHaveValue(after);

  // The same value in « Construire », and the way back.
  await sheet.locator('[data-character-build]').click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-object-settings] [data-companion-range]')).toHaveValue(after);
  await page.locator(`[data-open-character="${DOG}"]`).click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(range).toHaveValue(after);

  // The search keeps the ones it names.
  await page.locator('[data-character-search]').fill('chien');
  await expect(list.locator('[data-character="@robot"]')).toHaveCount(0);
  await expect(list.locator(`[data-character="${DOG}"]`)).toBeVisible();
});

test('Personnages : deux ateliers demandés coup sur coup, le dernier s’ouvre seul ; le test rend l’écran au jeu', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=noir&edit=1');
  await expect(page.locator(hooks.tester)).toBeVisible({ timeout: 40_000 });
  await page.evaluate(([first, last]) => {
    document.querySelector<HTMLElement>(first!)!.click();
    document.querySelector<HTMLElement>(last!)!.click();
  }, [hooks.atelier.animer, hooks.atelier.personnages]);
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await expect(page.locator(hooks.atelier.animer)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-character-sheet]')).toBeVisible();
  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-character-sheet]')).toBeHidden();
  await page.locator(hooks.editer).click();
  await expect(page.locator('[data-character-sheet]')).toBeVisible({ timeout: 30_000 });
});
