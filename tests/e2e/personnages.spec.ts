// Atelier « Personnages » (docs/238) : la liste, la fiche, les mêmes données que Construire, un seul atelier ouvert.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

const DOG = 'chien-hall';

test('Personnages : le chien seul, ses degrés de liberté, ses animations par type, puis leurs déclencheurs dans Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=personnages');
  const mode = page.locator(hooks.atelier.personnages);
  await expect(mode).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await expect(page.locator('[data-atelier-build]')).toHaveAttribute('aria-pressed', 'false');
  // Seven names on one line of the header at 1366 px.
  const bar = await page.locator(hooks.ateliers).boundingBox();
  expect(bar!.height).toBeLessThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const list = page.locator('[data-character-list]');
  const sheet = page.locator('[data-character-sheet]');
  await list.locator('[data-character="@robot"]').click();
  await expect(sheet.locator('[data-robot-settings]')).toBeVisible();
  // The sheet holds in its panel, and the header on one line in narrower windows too,
  // whatever the font of the machine (the CI has a wider one than most).
  expect(await sheet.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  for (const width of [1366, 1280, 1024]) {
    await page.setViewportSize({ width, height: 768 });
    await expect.poll(async () => (await page.locator('.studio-top').boundingBox())!.height, { message: `${width} px` }).toBeLessThan(60);
  }
  await page.setViewportSize({ width: 1366, height: 768 });

  // Alone in the view, then with the level around it.
  const masked = async () => Number(await page.locator('canvas[data-edit-hidden]').first().getAttribute('data-edit-hidden'));
  await list.locator(`[data-character="${DOG}"]`).click();
  await expect(list.locator(`[data-character="${DOG}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(masked).toBeGreaterThan(100);
  await page.locator('[data-character-scenery]').check();
  await expect.poll(masked).toBeLessThan(100);
  await page.locator('[data-character-scenery]').uncheck();

  // Its degrees of freedom: a limit of its own, kept within its model, one step of the history.
  await page.locator('[data-character-tab="sheet"]').click();
  const limit = sheet.locator('[data-character-limit="tete-penche:to"]');
  await expect(limit).toHaveValue('30');
  await limit.fill('90');
  await limit.press('Enter');
  await expect(limit).toHaveValue('30');
  await limit.fill('12');
  await limit.press('Enter');
  await expect(sheet.locator('[data-character-joint="tete-penche"]')).toHaveAttribute('data-limited', '');
  await sheet.locator('[data-character-sweep="tete-penche"]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(limit).toHaveValue('30');
  await page.locator('[data-edit-redo]').click();
  await expect(limit).toHaveValue('12');

  // Its animations by role: the one of its route, and a new one, on the sliders of its joints.
  const moves = page.locator('[data-character-move]');
  await expect(moves).toHaveCount(1);
  await moves.first().click();
  await expect(page.locator('[data-character-tab="joints"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-character-move-role]')).toHaveValue('move');
  await expect(page.locator('[data-character-move-starts]')).toContainText('au point 1');
  // The slider stops where the joint does.
  expect(Number(await page.locator('[data-anim-joint="tete-penche"]').getAttribute('max'))).toBeCloseTo(0.7, 3);
  await page.locator('[data-character-move-from]').selectOption('dance');
  await expect(moves).toHaveCount(2);
  await expect(page.locator('[data-character-move-role]')).toHaveValue('action');
  await page.locator('[data-character-move-role]').selectOption('behaviour');
  await expect(page.locator('[data-character-move-starts]')).toHaveAttribute('data-character-move-starts', '0');

  // What starts it: the inspector of « Construire », beside its points; and back to the animation.
  await page.locator('[data-character-build]').click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(masked).toBeLessThan(100);
  const stage = (key: string) => page.locator(`[data-object-settings] [data-character-moment="${key}"]`);
  await expect(page.locator('[data-object-settings] [data-puppet-gestures="companion"]')).toBeVisible();
  await expect(stage('0')).toHaveValue('chien-ecoute');
  await stage('home').selectOption({ label: 'Danser (Robot chien)' });
  await page.locator('[data-object-settings] [data-character-moment-open="home"]').click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-character-move-starts]')).toContainText('à son départ');
  await expect(page.locator('[data-character-tab="joints"]')).toHaveAttribute('aria-selected', 'true');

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
