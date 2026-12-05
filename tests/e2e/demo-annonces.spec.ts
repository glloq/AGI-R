// Démo 3b « Annonces » (docs/45) : l'ordre annoncé par l'enceinte, puis la mélodie du pavillon
// tapée au clavier, joués au clavier dans le navigateur.
import { expect, test, type Page } from '@playwright/test';
import { face, followSignals, goTo, signalState, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};

test('Lab : la salle des annonces se résout au clavier, de l’ordre entendu à la mélodie tapée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-annonces');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await followSignals(page);
  await canvas.focus();
  const status = page.locator('[data-status]');
  const subtitle = page.locator('[data-announcement-hud]');

  // The speaker gives the order.
  await goTo(page, -0.75, 1.1);
  await face(page, 0, true);
  await expect(status).toContainText('E · Appel de l’enceinte');
  await page.keyboard.press('e');
  await page.clock.runFor(300);
  await expect(subtitle).toContainText('bouton 2, puis bouton 3, puis bouton 1');

  // Three buttons side by side: Tab picks the one to press.
  await goTo(page, 0.75, 1.1);
  await face(page, 0, true);
  for (const button of ['Bouton 2', 'Bouton 3', 'Bouton 1']) {
    for (let tries = 0; tries < 4 && !(await status.textContent())?.includes(`E · ${button}`); tries++) {
      await page.keyboard.press('Tab');
      await page.clock.runFor(100);
    }
    await expect(status).toContainText(`E · ${button}`);
    await page.keyboard.press('e');
    await page.clock.runFor(600);
  }
  await expect.poll(traced(page, 'speaker-order-1-order')).toBe('actif');
  await page.clock.runFor(1500);

  // Beyond the door, the horn plays its melody; it is typed on the keypad.
  await goTo(page, 0, 1.0);
  await goTo(page, 0, -0.6);
  await page.clock.runFor(500);
  await expect(subtitle).toContainText('mélodie');
  await goTo(page, 0.75, -1.3);
  await face(page, 0, true);
  await expect(status).toContainText('E · Clavier de la mélodie');
  await page.keyboard.press('e');
  const keypad = panel(page, 'Clavier de la mélodie');
  for (const digit of '3142') await keypad.locator(`[data-digit="${digit}"]`).click();
  await keypad.getByRole('button', { name: 'Valider' }).click();
  await page.keyboard.press('Escape');
  await canvas.focus();
  await expect.poll(traced(page, 'pa-tune-1-match')).toBe('actif');
  await page.clock.runFor(1500);
  await goTo(page, 0, -1.4);
  await goTo(page, 0, -2.9);
  await face(page, 0, true);
  await expect(status).toContainText('Vers le coffre et le sas');
});
