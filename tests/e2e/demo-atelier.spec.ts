// Démo 2 « Atelier de production » (docs/45) : la salle des automatismes jouée au clavier, du
// survol passé à la sortie ouverte par le code imprimé.
import { expect, test, type Page } from '@playwright/test';
import { face, followSignals, goTo, signalState, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
/** The traced state of a signal, read while the paused clock moves on. */
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};

test('Lab : l’atelier se résout au clavier, de la mise en route de la ligne au code imprimé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 400_000 : 200_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-atelier');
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

  // The bin reaches the plate, the arm validates three parts, the printer prints the code.
  await expect.poll(traced(page, 'pick-plate', 500), { timeout: 60_000 }).toBe('actif');
  await expect.poll(traced(page, 'made-3', 1000), { timeout: 90_000 }).toBe('actif');
  await expect.poll(traced(page, 'printer-code-1-sheet', 500), { timeout: 60_000 }).toBe('actif');

  // The exit keypad, behind the line.
  await goTo(page, 2.6, 2.45);
  await goTo(page, 2.9, 1.0);
  await goTo(page, 1.85, -1.6);
  await goTo(page, -1.25, -1.8);
  await face(page, 0, true);
  await expect(status).toContainText('E · Digicode de la sortie');
  await page.keyboard.press('e');
  const keypad = panel(page, 'Digicode de la sortie');
  await keypad.getByLabel('Réponse').fill('5308');
  await keypad.getByRole('button', { name: 'Valider' }).click();
  await expect(keypad.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await canvas.focus();
  await expect.poll(traced(page, 'printer-code-1-keypad')).toBe('actif');
});
