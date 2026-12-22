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

test('R-01 redimensionné : poignée ou saisie, proportions gardées, un seul Ctrl+Z ; à cette taille en jeu', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await openRobotSettings(page);
  await frameSelection(page);
  await page.locator('[data-transform]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  const sizes = page.locator('[data-edit-size]');
  const read = async () => (await sizes.evaluateAll(fields => fields.map(field => Number((field as HTMLInputElement).value))));
  const before = await read();
  const percent = page.locator('input[data-robot-size]');
  await expect(percent).toHaveValue('100');
  await editorTool(page, 'Échelle');
  await expect(canvas).toHaveAttribute('data-edit-gizmo', /scale/);
  await canvas.focus();
  for (const key of ['s', 'x', '1', '.', '5', 'Enter']) await page.keyboard.press(key);
  await expect(percent).toHaveValue('150');
  const after = await read();
  after.forEach((value, axis) => expect(value).toBeCloseTo(before[axis]! * 1.5, 2));
  await shot(page, 'robot-objet-150');
  await page.keyboard.press('Control+z');
  await expect(percent).toHaveValue('100');
  // One dimension typed: the two others follow; past the limit, the largest size.
  await sizes.nth(1).fill('5');
  await sizes.nth(1).press('Enter');
  await expect(percent).toHaveValue('200');
  await shot(page, 'robot-objet-200');
  await percent.fill('50');
  await percent.press('Enter');
  await expect.poll(async () => (await read())[0]).toBeCloseTo(before[0]! / 2, 2);
  await expect(canvas).toHaveAttribute('data-edit-selection', '@robot');
  await percent.fill('200');
  await percent.press('Enter');
  await expect.poll(async () => (await read())[0]).toBeCloseTo(before[0]! * 2, 2);
  await page.locator(hooks.tester).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-mode', 'play');
  await expect(page.locator('canvas[data-robot-scale="2"]')).toBeVisible();
  await shot(page, 'robot-objet-jeu-200');
});

test('capsule de départ redimensionnée : R-01 suit', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capsule'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await openRobotSettings(page);
  await frameSelection(page);
  await canvas.focus();
  for (const key of ['s', '1', '.', '5', 'Enter']) await page.keyboard.press(key);
  await expect(page.locator('input[data-robot-size]')).toHaveValue('150');
  await expect(canvas).toHaveAttribute('data-robot-scale', '1.5');
  await shot(page, 'robot-objet-capsule-150');
});

test('R-01 trop grand pour un passage : « À vérifier » le dit, avec la taille maximale, et choisit le passage', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await openRobotSettings(page);
  const percent = page.locator('input[data-robot-size]');
  await percent.fill('200');
  await percent.press('Enter');
  await canvas.focus();
  await page.keyboard.press('Escape');
  const alert = page.locator('[data-room-checks] li', { hasText: 'R-01 à 200 % ne passe pas par le conduit' }).first();
  await expect(alert).toContainText('114 % au plus');
  await shot(page, 'robot-objet-passage');
  await alert.getByRole('button').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', /^plan-duct-/);
});
