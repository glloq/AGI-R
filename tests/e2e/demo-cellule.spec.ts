// Démo 2b « Cellule robotisée » (docs/45) : la cellule jouée au clavier, du bac poussé sur la
// plaque à la sortie ouverte par le code imprimé.
import { expect, test, type Page } from '@playwright/test';
import { east, face, followSignals, goTo, robotPosition, signalState, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
/** The traced state of a signal, read while the paused clock moves on. */
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};

test('Lab : la cellule se résout au clavier, du bac poussé au code imprimé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 400_000 : 200_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-cellule');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await followSignals(page);
  await canvas.focus();
  const status = page.locator('[data-status]');

  // The bin, pushed east onto the plate one step [E] at a time.
  await goTo(page, -3.35, 0.2);
  await goTo(page, -3.35, -0.7);
  for (let push = 0; push < 10 && await signalState(page, 'pick-plate') !== 'actif'; push++) {
    await face(page, east, true);
    await expect(status).toContainText('Bac de pièces brutes');
    await page.keyboard.press('e');
    await page.clock.runFor(300);
    const here = await robotPosition(page);
    await goTo(page, here.x + 0.25, -0.7);
  }
  await expect.poll(traced(page, 'pick-plate')).toBe('actif');

  // The arm validates three parts, the printer prints the code.
  await expect.poll(traced(page, 'made-3', 1000), { timeout: 90_000 }).toBe('actif');
  await expect.poll(traced(page, 'sheet', 500), { timeout: 60_000 }).toBe('actif');

  // The exit keypad, on the south wall behind R-01.
  await goTo(page, -2.5, 0.6);
  await goTo(page, 1.3, 2.8);
  await face(page, Math.PI, true);
  await expect(status).toContainText('E · Digicode de la sortie');
  await page.keyboard.press('e');
  const keypad = panel(page, 'Digicode de la sortie');
  await keypad.getByLabel('Réponse').fill('5308');
  await keypad.getByRole('button', { name: 'Valider' }).click();
  await expect(keypad.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await canvas.focus();
  await expect.poll(traced(page, 'keypad')).toBe('actif');
  await goTo(page, 3.0, 2.6);
  await face(page, Math.PI, true);
  await expect(status).toContainText('Vers le poste de sécurité');
});
