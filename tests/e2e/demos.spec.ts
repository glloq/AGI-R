// Démos joueur (ADR 0080) : chaque démo s'ouvre sur la page joueur ; la première se joue au clavier.
import { expect, test } from '@playwright/test';
import { faceTowards, goTo, untilPlayable } from './helpers';

test('les quatre démos s’ouvrent sur la page joueur, sans outil du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  for (const [key, title] of [['reveil', 'Démo 1 · Réveil'], ['bureaux', 'Démo 2 · Bureaux'], ['laboratoire', 'Démo 3 · Laboratoire'], ['hangar', 'Démo 4 · Hangar']]) {
    await page.goto(`./?page=jouer&scene=${key}`);
    await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
    await expect(page.locator('[data-edit-pivot], [data-plan-canvas]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('Démo 1 · Réveil : l’interrupteur ouvre la réserve par une réaction, la lampe révèle le code', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=reveil');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  await expect(page.locator('.announcement-message')).toContainText('R-01 se réveille');
  await goTo(page, -1.2, -1.75);
  await faceTowards(page, -1.2, -2.4, 'Interrupteur de la réserve');
  await page.keyboard.press('e');
  await page.clock.runFor(500);
  await expect(page.locator('.announcement-message')).toContainText('La réserve s’ouvre');
  // Through the opened door to the code on the storeroom floor: hidden until the lamp is on.
  await page.clock.runFor(1500);
  await goTo(page, 0.2, 0);
  // About a metre from the code: well inside the lamp's cone once facing it.
  await goTo(page, 1.7, -0.25);
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
  await page.keyboard.press('f');
  await page.clock.runFor(300);
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  await faceTowards(page, 1.7, -1.3);
  await page.clock.runFor(300);
  await expect(page.locator('[data-status]')).toContainText('Code peint au sol');
});
