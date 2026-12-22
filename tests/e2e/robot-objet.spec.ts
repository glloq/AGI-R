// R-01 est un objet comme un autre dans Construire (greg 2026-12-22) : même boîte, mêmes poignées et
// mêmes touches ; ses réglages (mode, batterie, capacités) s'appliquent sans refaire la vue ni animer.
import { expect, test, type Page } from '@playwright/test';
import { editorTool, fixtureRoom, frameSelection, openRobotSettings, openTestRoom } from './helpers';
import { hooks } from './ui';

const shot = async (page: Page, name: string) => { if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/${name}.png` }); };

test('R-01 choisi : boîte et poignées, déplacé et tourné au clavier et par ses champs, une étape d’annulation à la fois ; en jeu il part tourné', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  const at = async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number);
  const robot = await openRobotSettings(page);
  await expect(canvas).toHaveAttribute('data-edit-selection', '@robot');
  await editorTool(page, 'Tourner');
  await expect(canvas).toHaveAttribute('data-edit-gizmo', /rotate/);
  await frameSelection(page);
  await shot(page, 'robot-objet-tourner');
  await editorTool(page, 'Déplacer');
  await expect(canvas).toHaveAttribute('data-edit-gizmo', /move/);
  // Arrows, as for any object.
  const [x, , z] = await at();
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await at())[0]!).toBeGreaterThan(x!);
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  // « r 90 »: typed turn; its field says the same.
  for (const key of ['r', '9', '0', 'Enter']) await page.keyboard.press(key);
  const heading = page.locator('[data-robot-start-heading]');
  await expect(heading).toHaveValue('90');
  // Neither deleted nor copied: said, nothing changes.
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-edit-message]')).toContainText('ne se supprime pas');
  await expect(canvas).toHaveAttribute('data-edit-selection', '@robot');
  // Nor resized by a typed scale.
  for (const key of ['s', '2', 'Enter']) await page.keyboard.press(key);
  await expect(page.locator('[data-edit-message]')).toContainText('garde sa taille');
  // One step back each time, R-01 still chosen.
  await page.keyboard.press('Control+z');
  await expect(heading).toHaveValue('0');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await at())[0]!).toBeCloseTo(x!, 2);
  expect((await at())[2]).toBeCloseTo(z!, 2);
  await expect(robot).toBeVisible();
  // Its place typed in « Place et taille ».
  await page.locator('[data-transform]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  const field = page.locator('[data-edit-position]').first();
  await field.fill('0.5');
  await field.press('Enter');
  await expect.poll(async () => (await at())[0]!).toBeCloseTo(0.5, 2);
  await heading.fill('90');
  await heading.press('Enter');
  await shot(page, 'robot-objet-tourne');
  await page.locator(hooks.tester).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-mode', 'play');
  await canvas.focus();
  await page.keyboard.down('ArrowUp');
  // Facing −X.
  await expect.poll(async () => (await at())[0]!, { timeout: 20_000 }).toBeLessThan(0.4);
  await page.keyboard.up('ArrowUp');
});

test('régler R-01 garde la même vue : mode, camisole, batterie, capacités', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await openRobotSettings(page);
  await frameSelection(page);
  await canvas.evaluate(element => { (element as HTMLCanvasElement & { keptView?: boolean }).keptView = true; });
  await page.locator('[data-robot-mode-allowed="humanoid"]').check();
  await page.locator('[data-robot-mode-start="humanoid"]').check();
  await expect(page.locator('[data-robot-mode-icon="humanoid"]')).toHaveAttribute('data-state', 'active');
  await shot(page, 'robot-objet-humanoide');
  await page.locator('input[data-robot-trainee]').check();
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'true');
  await page.locator('[data-robot-group="battery"] > summary').click();
  await page.locator('input[data-robot-battery]').check();
  await page.locator('[data-robot-group="capabilities"] > summary').click();
  await page.locator('[data-robot-capability="gripper"] select').selectOption('off');
  await page.locator('input[data-robot-trainee]').uncheck();
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'false');
  expect(await canvas.evaluate(element => (element as HTMLCanvasElement & { keptView?: boolean }).keptView === true)).toBe(true);
  // Out of the capsule row and back: the same object.
  await expect(canvas).toHaveAttribute('data-edit-selection', '@robot');
});
