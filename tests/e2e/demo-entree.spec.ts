// Démo 3a « Entrée surveillée » (docs/45) : la salle jouée au clavier, du local technique (tête
// baissée) à la porte à cellule photoélectrique, journal du poste dans la console du navigateur.
import { expect, test, type Page } from '@playwright/test';
import { face, followSignals, goTo, signalState, untilPlayable, west } from './helpers';

/** The traced state of a signal, read while the paused clock moves on. */
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};
/** Head up [&] or down [é] (AZERTY keys; « é » is sent as a key event, the US layout has no such key). */
const head = async (page: Page, key: '&' | 'é', times: number) => {
  for (let i = 0; i < times; i++) {
    await page.locator('canvas[data-robot-model]').dispatchEvent('keydown', { key });
    await page.clock.runFor(100);
  }
};

test('Lab : l’entrée surveillée se résout au clavier, du disjoncteur à la cellule photoélectrique', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  const journal: string[] = [];
  page.on('console', message => journal.push(message.text()));
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-entree');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await followSignals(page);
  await canvas.focus();
  const status = page.locator('[data-status]');
  // The Browser Protocol writes the post's log in the console on arrival.
  await expect.poll(() => journal.some(line => line.includes('[POSTE DE GARDE] Journal'))).toBe(true);

  // The closet, head down: the camera breaker, then the fuse.
  await goTo(page, -2.8, 1.8);
  await head(page, 'é', 5);
  await goTo(page, -2.8, 3.2);
  await goTo(page, -2.2, 3.35);
  await face(page, Math.PI, true);
  await expect(status).toContainText('E · Disjoncteur de la caméra');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'breaker')).toBe('actif');
  await goTo(page, -3.15, 3.4);
  await face(page, west, true);
  await expect(status).toContainText('Fusible de la serrure');
  await page.keyboard.press('e');
  await page.clock.runFor(200);
  await goTo(page, -2.8, 3.2);
  await goTo(page, -2.8, 1.8);
  await head(page, '&', 10);

  // The fuse in its box, then R-01 faces the scanner: the door opens.
  await goTo(page, -1.0, 1.2);
  await goTo(page, 1.73, 0.75);
  await face(page, 0, true);
  await expect(status).toContainText('Boîte à fusibles de la porte');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'fuse-box')).toBe('actif');
  await goTo(page, 0.25, 1.0);
  await face(page, 0, true);
  await expect.poll(traced(page, 'hold', 200)).toBe('actif');
  await expect.poll(traced(page, 'open', 200)).toBe('actif');
  await page.clock.runFor(1500);

  // The photocell, lit by the robot lamp.
  await goTo(page, 1.0, 0.9);
  await goTo(page, 1.0, -0.9);
  await goTo(page, -0.75, -1.2);
  await face(page, 0, true);
  await page.keyboard.press('f');
  await expect.poll(traced(page, 'door-photocell-1-hold', 200)).toBe('actif');
  await page.clock.runFor(1500);
  await goTo(page, -1.5, -1.4);
  await goTo(page, -1.5, -2.9);
  await face(page, 0, true);
  await expect(status).toContainText('Vers la salle des annonces');
});
