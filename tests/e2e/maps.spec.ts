// Cartes d'exemple (docs/63) : chacune s'ouvre sur la page joueur ; « Complexe » se joue au clavier,
// « Noir » n'a aucune lumière en dehors de la lampe du robot.
import { expect, test } from '@playwright/test';
import { faceTowards, goTo, robotPosition, untilPlayable } from './helpers';

test('les cartes d’exemple s’ouvrent sur la page joueur, sans outil du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  for (const [key, title] of [['complexe', 'Complexe'], ['noir', 'Noir']]) {
    await page.goto(`./?page=jouer&scene=${key}`);
    await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
    await expect(page.locator('[data-edit-pivot], [data-plan-canvas]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('Complexe : l’interrupteur de l’accueil ouvre le couloir par une réaction', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  await expect(page.locator('.announcement-message')).toContainText('Station technique');
  await goTo(page, -0.6, -2.3);
  await faceTowards(page, -0.6, -2.9, 'Interrupteur du couloir');
  await page.keyboard.press('e');
  await page.clock.runFor(500);
  await expect(page.locator('.announcement-message')).toContainText('Le couloir s’ouvre');
  // The plan mask is on: six rooms, four of them tinted or dark.
  await expect(canvas).toHaveAttribute('data-room-mask', /^[1-9]\d*$/);
});

test('Noir : la lampe du robot révèle le code au mur de la salle des pompes', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=noir');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  await goTo(page, -0.8, 2.3);
  await faceTowards(page, -0.8, 2.9, 'Interrupteur du câble guide');
  await page.keyboard.press('e');
  await page.clock.runFor(2500);
  await goTo(page, 0.8, 0);
  await goTo(page, 3, -0.6);
  await goTo(page, 3, -2.4);
  await goTo(page, 1.5, -6.2);
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
  await page.keyboard.press('f');
  await page.clock.runFor(300);
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  await faceTowards(page, 1.5, -7.4);
  await page.clock.runFor(300);
  await expect(page.locator('[data-status]')).toContainText('Code écrit au mur');
});

test('Complexe : replié, R-01 passe de l’accueil à la réserve noire par le conduit du dehors', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // Folded up (M: tall, humanoid, then compact since the humanoid climbs the hall's stairs, answer
  // 287), in front of the mouth of the duct (x −0.8, from z 2.4 out through the south wall).
  for (let press = 0; press < 3 && !/compact:active/.test(await canvas.getAttribute('data-robot-modes') ?? ''); press++) {
    await page.keyboard.press('m');
    await page.clock.runFor(800);
  }
  await expect(canvas).toHaveAttribute('data-robot-modes', /compact:active/);
  // Round the high end of the stairs (x −1,05), along the hall's east wall.
  await goTo(page, -0.55, -0.9);
  await goTo(page, -0.55, 1);
  await goTo(page, -0.8, 1.4);
  await goTo(page, -0.8, 2);
  // Down the duct, out of the hall, then east along the outside into the storeroom.
  await goTo(page, -0.8, 4.5);
  expect((await robotPosition(page)).z).toBeGreaterThan(4.1);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-duct-in.png` });
  // Clear of the duct's end (x 1.3) before turning north: the folded body must not brush its corner.
  await goTo(page, 2, 4.55);
  await goTo(page, 2, 3.6);
  const here = await robotPosition(page);
  expect(here.x > 0 && here.z < 5, `dans la réserve (${here.x}, ${here.z})`).toBe(true);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-duct-out.png` });
});

test('Complexe : de l’accueil, R-01 passe par la pièce verte et revient par son conduit sans lumière (point 308)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // West between the tank's stairwell and the stairs, past the foot of the stairs, then through the green arch.
  await goTo(page, -8.2, -1.05);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-ouest.png` });
  await goTo(page, -8.2, 1.9);
  await goTo(page, -10.5, 1.7);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-verte.png` });
  // Folded up (M: tall, humanoid, then compact, answer 287), into the duct, out in the hall.
  for (let press = 0; press < 3 && !/compact:active/.test(await canvas.getAttribute('data-robot-modes') ?? ''); press++) {
    await page.keyboard.press('m');
    await page.clock.runFor(800);
  }
  await expect(canvas).toHaveAttribute('data-robot-modes', /compact:active/);
  await goTo(page, -10.5, 3.3);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-conduit-vert.png` });
  await goTo(page, -6.3, 3.3);
  expect((await robotPosition(page)).x).toBeGreaterThan(-6.6);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-retour-accueil.png` });
});
