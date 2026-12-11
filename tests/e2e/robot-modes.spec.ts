// Sélecteur des modes du robot (ADR 0092) : icônes en haut à gauche, M et clic, refus expliqué,
// vue robot imposée et bridée en tank compact (tête repliée), « Réglages niveau » du Lab.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('jeu : trois modes en haut à gauche, M et clic, poutre basse, vue robot bridée en compact', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/modes'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const modes = page.locator('[data-mode-selector]');
  await expect(modes).toBeVisible();
  await expect(modes).toHaveAttribute('role', 'radiogroup');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active humanoid');
  await expect(modes.locator('[data-robot-mode="tall"]')).toHaveAttribute('aria-checked', 'true');
  // The same sprite as the capabilities: three more glyphs.
  await expect(page.locator('#agir-capability-sprite symbol')).toHaveCount(13);
  const stage = (await page.locator('.stage').boundingBox())!;
  const area = (await modes.boundingBox())!;
  expect(area.x - stage.x).toBeLessThan(40);
  expect(area.y - stage.y).toBeLessThan(40);
  const box = (await modes.locator('[data-robot-mode="compact"] .capability-glyph').boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(28);
  expect(box.width).toBeLessThanOrEqual(32);
  await modes.locator('[data-robot-mode="humanoid"]').hover();
  await expect(modes.locator('[data-robot-mode="humanoid"] .capability-tip')).toHaveText(/Humanoïde.*Disponible.*Touche : M/);

  // M: the next mode; the head rises to table height.
  await canvas.focus();
  await page.keyboard.press('m');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall humanoid:active');
  await expect(canvas).toHaveAttribute('data-head-height', '0.42');
  // A click: compact, the head in the chassis; the canvas keeps the keyboard.
  await modes.locator('[data-robot-mode="compact"]').click();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
  await expect(canvas).toHaveAttribute('data-head-height', '-0.10');
  await expect(canvas).toBeFocused();

  // Compact, the head folded on the front (ADR 0150): the robot view is held (A does not leave
  // it) and the head turns only 12° to a side.
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(200);
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('Digit4');
  await page.keyboard.press('Digit4');
  await expect(canvas).toHaveAttribute('data-head-yaw', '0.21');

  // Under the beam, standing up is refused, and the status line says why.
  const depth = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[2]);
  // Short pushes forward, so the robot stops under the beam instead of running past it.
  // The robot view (folded head) draws slower on a loaded machine: more, still short, pushes.
  for (let push = 0; push < 120 && await depth() > 0.15; push++) {
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(await depth() > 0.8 ? 250 : 60);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(80);
  }
  // Under the beam: 20 cm deep plus the robot's 20 cm radius on each side.
  expect(Math.abs(await depth())).toBeLessThan(0.3);
  await page.keyboard.press('m');
  await expect(page.locator('[data-status]')).toContainText('Tank debout : pas la place de se redresser ici');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
});

test('une salle à un seul mode n’a pas de sélecteur ; « Réglages niveau » autorise les modes, l’essai les montre', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capacites'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(page.locator('[data-mode-selector]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-robot-modes', '');
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await dialog.getByRole('tab', { name: 'Robot' }).click();
  await expect(dialog.locator('[data-robot-mode-icon="tall"]')).toHaveAttribute('data-state', 'active');
  await expect(dialog.locator('[data-robot-mode-icon="compact"]')).toHaveAttribute('data-state', 'hidden');
  await dialog.locator('[data-robot-mode-allowed="compact"]').check();
  await expect(dialog.locator('[data-robot-mode-icon="compact"]')).toHaveAttribute('data-state', 'available');
  // The last mode cannot go: unchecking the tall tank then the compact one keeps the compact one.
  await dialog.locator('[data-robot-mode-allowed="tall"]').uncheck();
  await expect(dialog.locator('[data-robot-mode-icon="compact"]')).toHaveAttribute('data-state', 'active');
  await dialog.locator('[data-robot-mode-allowed="compact"]').click();
  await expect(dialog.locator('[data-robot-mode-allowed="compact"]')).toBeChecked();
  await dialog.locator('[data-robot-mode-allowed="tall"]').check();
  await dialog.locator('[data-robot-mode-start="tall"]').check();
  // ES-4: auto fold at ducts and stairwells, on by default, can be turned off (and kept with the modes).
  await expect(dialog.locator('[data-robot-auto-fold]')).toBeChecked();
  await dialog.locator('[data-robot-auto-fold]').uncheck();
  await expect(dialog.locator('[data-robot-auto-fold]')).not.toBeChecked();
  await dialog.locator('[data-robot-auto-fold]').check();
  await dialog.getByRole('button', { name: 'Tester le niveau' }).click();
  await expect(dialog).toBeHidden();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active');
  await expect(page.locator('[data-mode-selector]')).toBeVisible();
});

test('jeu : le clic molette replie R-01 en tank compact, le suivant lui rend son mode d’avant', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/modes'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active humanoid');
  await canvas.focus();
  await page.keyboard.press('m');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall humanoid:active');
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  // A middle click: the compact tank (greg, 2026-12-11).
  await page.mouse.click(x, y, { button: 'middle' });
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
  await expect(canvas).toHaveAttribute('data-head-height', '-0.10');
  // A middle drag only turns the view: still compact.
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x + 80, y, { steps: 6 });
  await page.mouse.up({ button: 'middle' });
  await page.waitForTimeout(300);
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
  // The next middle click: back to the mode it had, humanoid (not the first of the list).
  await page.mouse.click(x, y, { button: 'middle' });
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall humanoid:active');
  await expect(canvas).toHaveAttribute('data-head-height', '0.42');
});
