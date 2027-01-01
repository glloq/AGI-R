// Cartes d'exemple (docs/63) : chacune s'ouvre sur la page joueur ; « Complexe » se joue au clavier,
// la salle de test « Noir » n'a aucune lumière en dehors de la lampe du robot.
import { expect, test } from '@playwright/test';
import { face, faceTowards, fixtureRoom, goTo, openSettings, openTestRoom, robotPosition, untilPlayable } from './helpers';

test('les cartes d’exemple s’ouvrent sur la page joueur, sans outil du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  // A shader of the room mask that does not compile (halos of the openings, RENDU-3) only logs.
  page.on('console', message => { if (message.type() === 'error' && /shader|WebGLProgram/i.test(message.text())) errors.push(message.text().slice(0, 300)); });
  for (const [key, title] of [['complexe', 'Complexe'], ['usine', 'Usine'], ['cubes', 'Atelier des cubes']]) {
    await page.goto(`./?page=jouer&scene=${key}`);
    await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
    await expect(page.locator('[data-edit-pivot], [data-plan-canvas]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('Complexe : départ dans la capsule ouverte devant, les yeux de R-01 démarrent, puis E sur un bouton ouvre la salle rouge', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  await expect(page.locator('.announcement-message')).toContainText('Station technique');
  // The boot of its eyes (CX-2) plays over the robot view, then goes.
  await expect(canvas).toHaveAttribute('data-robot-boot', /on|done/);
  await page.clock.runFor(3000);
  await expect(canvas).toHaveAttribute('data-robot-boot', 'done');
  // The capsule opened under the boot: its door ends its move as the game's view arrives
  // (greg, 2026-12-20), nothing left to wait for with the controls in hand.
  await expect(canvas).toHaveAttribute('data-capsule-under-boot', 'true');
  await page.clock.runFor(200);
  await expect(page.locator('[data-status]')).not.toHaveText(/Ouverture de la capsule/);
  // R-01 drives out east and stands up (the tall tank, CX-2):
  // the outside view comes back, where the status names what E reaches.
  await goTo(page, 2.2, 4);
  await expect(canvas).toHaveAttribute('data-robot-modes', /tall:active/);
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-sortie-capsule.png` });
  await goTo(page, 8.3, 2.65);
  await faceTowards(page, 8.9, 2.65, 'Bouton de la salle rouge');
  await page.keyboard.press('e');
  await page.clock.runFor(1200);
  await expect(page.locator('.announcement-message')).toContainText('La salle rouge s’ouvre');
  await page.clock.runFor(1000);
  // The door is up: R-01 drives into the red room.
  await goTo(page, 8.3, 1.75);
  await goTo(page, 9.8, 1.75);
  expect((await robotPosition(page)).x).toBeGreaterThan(9.3);
  await expect(canvas).toHaveAttribute('data-room-mask', /^[1-9]\d*$/);
});

test('Complexe : replié, R-01 passe de l’accueil à la pièce sombre par le conduit', async ({ page }) => {
  // The longest drive of the suite: up to 369 s at full size on the slowest runners (2026-12-28).
  test.setTimeout(process.env.CI ? 360_000 : 120_000);
  // Drawing takes nearly all of that time (software rendering), and nothing here looks at the picture:
  // a small view more than halves it. The test above plays the same map at full size.
  if (!process.env.AGI_R_SAVE_PHOTOS) await page.setViewportSize({ width: 640, height: 360 });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  await goTo(page, 2.2, 4);
  // CLERK holds the hatch (CLERK-1): the form of the west wall first, then its stamp at the counter.
  await goTo(page, 0.5, 4.68);
  await faceTowards(page, 0.095, 4.72, 'Formulaire de transit');
  await page.keyboard.press('e');
  await page.clock.runFor(300);
  await goTo(page, 1.43, 4.7);
  // CLERK waits for R-01 to present itself (CLERK-2).
  await page.clock.runFor(300);
  await page.keyboard.press('e');
  if (process.env.AGI_R_SAVE_PHOTOS) await face(page, Math.PI, true);
  await page.clock.runFor(5000);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-clerk.png` });
  // CLERK opens its hatch while R-01 drives there. Past the counter, south of the low table, then to the mouth of the duct (from x 7.2 east through the wall).
  await goTo(page, 2.6, 4.3);
  await goTo(page, 3.05, 5.75);
  await goTo(page, 5.8, 5.83);
  await goTo(page, 6.5, 6.3);
  await page.keyboard.press('Digit1');
  await page.clock.runFor(800);
  // CLERK has opened its hatch; along the duct, out in the dark room.
  await goTo(page, 12.4, 6.3, 12000);
  expect((await robotPosition(page)).x).toBeGreaterThan(12);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/complexe-piece-sombre.png` });
});

test('Noir : la lampe du robot révèle le code au mur de la salle des pompes', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/noir'));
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

test('le Lab joue aussi le démarrage de R-01 quand « Réglages du Lab » le garde coché (q. 613), et plus une fois décoché', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.addInitScript(() => { if (!sessionStorage.getItem('rb-set')) { localStorage.setItem('agi-r-lab-robot-boot', 'on'); sessionStorage.setItem('rb-set', '1'); } });
  await page.goto('./?page=studio&scene=vide');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-boot', /wait|on|done/);
  await expect(canvas).toHaveAttribute('data-robot-boot', 'done', { timeout: 30_000 });
  await openSettings(page);
  const box = page.locator('[data-lab-robot-boot]');
  await expect(box).toBeChecked();
  await box.uncheck();
  await page.reload();
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).not.toHaveAttribute('data-robot-boot', /./);
});
