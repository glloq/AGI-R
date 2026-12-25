// Sélecteur des modes du robot (ADR 0092) : icônes en haut à gauche, M et clic, refus expliqué,
// vue robot imposée et bridée en tank compact (tête repliée), « Réglages niveau » du Lab.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom } from './helpers';
import { hooks } from './ui';

test('jeu : trois modes en haut à gauche, M et clic, poutre basse, vue robot bridée en compact', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/modes'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const modes = page.locator('[data-mode-selector]');
  await expect(modes).toBeVisible();
  await expect(modes).toHaveAttribute('role', 'radiogroup');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active humanoid');
  await expect(modes.locator('[data-robot-mode="tall"]')).toHaveAttribute('aria-checked', 'true');
  // The same sprite as the capabilities: three more glyphs, and the arms (RIG-12); no notebook (CARNET-1).
  await expect(page.locator('#agir-capability-sprite symbol')).toHaveCount(14);
  const stage = (await page.locator('.stage').boundingBox())!;
  const area = (await modes.boundingBox())!;
  expect(area.x - stage.x).toBeLessThan(40);
  // HJ-2: the modes in a column under the capabilities' row.
  expect(area.y - stage.y).toBeLessThan(100);
  expect(area.height).toBeGreaterThan(area.width);
  const box = (await modes.locator('[data-robot-mode="compact"] .capability-glyph').boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(28);
  expect(box.width).toBeLessThanOrEqual(32);
  await modes.locator('[data-robot-mode="humanoid"]').hover();
  await expect(modes.locator('[data-robot-mode="humanoid"] .capability-tip')).toHaveText(/Humanoïde.*Disponible.*Touche : 3/);

  // 3: the humanoid (HJ-3); the head rises to table height.
  await canvas.focus();
  await page.keyboard.press('Digit3');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall humanoid:active');
  await expect(canvas).toHaveAttribute('data-head-height', '0.52');
  // RIG-15 (greg 2026-12-22): H and B move the humanoid's head again.
  await page.keyboard.press('h');
  await expect(canvas).toHaveAttribute('data-head-height', '0.54');
  await page.keyboard.press('b');
  await expect(canvas).toHaveAttribute('data-head-height', '0.52');
  // greg (2026-12-15): in humanoid the camera turns all the way round the robot (beyond ±90°).
  const middle = (await canvas.boundingBox())!;
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2);
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2 + 330, middle.y + middle.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-orbit-yaw')))).toBeGreaterThan(1.7);
  // Past the head's limits, the head comes back straight, slowly (greg, 2026-12-15).
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-head-yaw')))).toBeLessThan(0.05);
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-orbit-yaw')))).toBeLessThan(0.01);
  // Back within the limits, the head follows the camera again, eased (RB-BETA-11).
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2 + 150, middle.y + middle.height / 2, { steps: 6 });
  await page.mouse.up();
  const side = Number(await canvas.getAttribute('data-orbit-yaw'));
  expect(Math.abs(side)).toBeGreaterThan(0.8);
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-head-yaw')) - side)).toBeLessThan(0.05);
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(Number(await canvas.getAttribute('data-head-yaw')))).toBeLessThan(0.02);
  // A click: compact, the head in the chassis; the canvas keeps the keyboard.
  await modes.locator('[data-robot-mode="compact"]').click();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
  await expect(canvas).toHaveAttribute('data-head-height', '-0.10');
  await expect(canvas).toBeFocused();

  // Compact, the head folded on the front (ADR 0150): the robot view is held (A does not leave
  // it); V turns the head 5° per press (answer 342), 12° at most to a side.
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(200);
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('v');
  await expect(canvas).toHaveAttribute('data-head-yaw', '0.09');
  for (let press = 0; press < 3; press++) await page.keyboard.press('v');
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
  await page.keyboard.press('Digit2');
  await expect(page.locator('[data-status]')).toContainText('Tank debout : pas la place de se redresser ici');
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
});

test('le tank compact existe partout (réponse 343) ; les réglages du robot (inspecteur) autorisent les autres modes, l’essai les montre', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capacites'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // A level that sets no mode: the tall tank, and the compact one beside it.
  await expect(page.locator('[data-mode-selector]')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active');
  await page.locator(hooks.editer).click();
  const dialog = await openRobotSettings(page);
  await expect(dialog.locator('[data-robot-mode-icon="tall"]')).toHaveAttribute('data-state', 'active');
  await expect(dialog.locator('[data-robot-mode-icon="compact"]')).toHaveAttribute('data-state', 'available');
  // The compact box stays checked and cannot be unchecked.
  await expect(dialog.locator('[data-robot-mode-allowed="compact"]')).toBeChecked();
  await expect(dialog.locator('[data-robot-mode-allowed="compact"]')).toBeDisabled();
  await dialog.locator('[data-robot-mode-allowed="humanoid"]').check();
  await expect(dialog.locator('[data-robot-mode-icon="humanoid"]')).toHaveAttribute('data-state', 'available');
  // Unchecking the tall tank leaves the compact one as the start.
  await dialog.locator('[data-robot-mode-allowed="tall"]').uncheck();
  await expect(dialog.locator('[data-robot-mode-icon="compact"]')).toHaveAttribute('data-state', 'active');
  await dialog.locator('[data-robot-mode-allowed="tall"]').check();
  await dialog.locator('[data-robot-mode-start="tall"]').check();
  // ES-4: auto fold at ducts and stairwells, on by default, can be turned off (and kept with the modes).
  await expect(dialog.locator('[data-robot-auto-fold]')).toBeChecked();
  await dialog.locator('[data-robot-auto-fold]').uncheck();
  await expect(dialog.locator('[data-robot-auto-fold]')).not.toBeChecked();
  await dialog.locator('[data-robot-auto-fold]').check();
  await page.locator(hooks.tester).click();
  await expect(dialog).toBeHidden();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active humanoid');
  await expect(page.locator('[data-mode-selector]')).toBeVisible();
});

test('jeu : le clic molette replie R-01 en tank compact, le suivant lui rend son mode d’avant', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/modes'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active humanoid');
  await canvas.focus();
  await page.keyboard.press('Digit3');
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
  await expect(canvas).toHaveAttribute('data-head-height', '0.52');
});

// greg, 2026-12-25 (niveau 1 au téléphone) : la disquette débloque la tête levée pendant que R-01
// reste compact ; sans clavier, son bouton est le seul moyen de la lever.
test('jeu : un mode débloqué en cours de partie donne tout de suite son bouton', async ({ page }) => {
  const room = fixtureRoom('salles/modes') as ReturnType<typeof fixtureRoom> & { settings?: object };
  await openTestRoom(page, {
    ...room,
    settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact', locked: ['tall'] } },
    reactions: [{ id: 'tete', label: 'Tête débloquée', when: [{ on: 'level-starts' }], do: [{ do: 'wait', seconds: 1 }, { do: 'robot-mode', mode: 'tall', op: 'unlock' }] }],
  }, { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  const tall = page.locator('[data-mode-selector] [data-robot-mode="tall"]');
  await expect(tall).toBeVisible();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact:active tall');
  await tall.click();
  await expect(canvas).toHaveAttribute('data-robot-modes', 'compact tall:active');
});
