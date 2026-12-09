// Cartes d'exemple (docs/63) : chacune s'ouvre sur la page joueur ; « Complexe » se joue au clavier,
// « Noir » n'a aucune lumière en dehors de la lampe du robot.
import { expect, test } from '@playwright/test';
import { faceTowards, goTo, untilPlayable } from './helpers';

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
