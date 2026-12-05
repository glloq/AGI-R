// Démo 2a « Ligne de production » (docs/45) : la ligne jouée au clavier, du survol passé à la
// trappe ouverte par le bac livré.
import { expect, test, type Page } from '@playwright/test';
import { face, followSignals, goTo, signalState, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
/** The traced state of a signal, read while the paused clock moves on. */
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};

test('Lab : la ligne se résout au clavier, de la mise en route au bac livré', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-ligne');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await followSignals(page);
  await canvas.focus();
  const status = page.locator('[data-status]');

  // The fly-over plays on arrival; Entrée skips it and gives the controls back.
  await page.keyboard.press('Enter');
  await page.clock.runFor(300);

  // Desk: start, then the guard (the line waits for it).
  await goTo(page, -2.8, 2.45);
  await face(page, 0, true);
  await expect(status).toContainText('E · Départ cycle');
  await page.keyboard.press('e');
  await page.clock.runFor(2500);
  await goTo(page, -1.8, 2.45);
  await face(page, 0, true);
  await expect(status).toContainText('E · Carter (ouvrir ou fermer)');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'guard')).toBe('actif');
  await expect.poll(traced(page, 'line-run')).toBe('actif');

  // The crank gives the belt its speed: three notches.
  await goTo(page, -0.8, 2.45);
  await face(page, 0, true);
  await expect(status).toContainText('E · Vitesse du tapis');
  await page.keyboard.press('e');
  const crank = panel(page, 'Vitesse du tapis');
  for (let notch = 0; notch < 3; notch++) await crank.getByRole('button', { name: 'Cran suivant' }).click();
  await page.keyboard.press('Escape');
  await canvas.focus();

  // The bin reaches the plate: the hatch towards the cell opens.
  await expect.poll(traced(page, 'pick-plate', 500), { timeout: 60_000 }).toBe('actif');
  await expect.poll(traced(page, 'delivered')).toBe('actif');
  await goTo(page, 3.0, 2.45);
  await goTo(page, 3.2, -2.5);
  await face(page, 0, true);
  await expect(status).toContainText('Vers la cellule robotisée');
});
