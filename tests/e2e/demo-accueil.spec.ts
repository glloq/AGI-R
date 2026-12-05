// Démo 1 « Accueil » (docs/45) : la salle de démonstration jouée au clavier, de l'entrée au
// monte-charge, comme un joueur la résout.
import { expect, test, type Page } from '@playwright/test';
import { face, faceTowards, followSignals, goTo, signalState, untilPlayable, west } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
/** The traced state of a signal, read while the paused clock moves on (the trace refreshes with it). */
const traced = (page: Page, id: string) => async () => {
  await page.clock.runFor(100);
  return signalState(page, id);
};

test('Lab : la démo de l’accueil se résout au clavier, de l’interphone au monte-charge', async ({ page }) => {
  test.setTimeout(process.env.CI ? 400_000 : 180_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-accueil');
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

  // Hall: the welcome, then the intercom gives the office code.
  await goTo(page, 0, 2.6);
  await expect(canvas).toHaveAttribute('data-announcement', 'welcome');
  await expect(subtitle).toContainText('sonnez à l’interphone');
  await goTo(page, -2.75, 0.7);
  await face(page, 0, true);
  await expect(status).toContainText('E · Interphone');
  await page.keyboard.press('e');
  await page.clock.runFor(300);
  await expect(subtitle).toContainText('4 0 9 1');
  await goTo(page, -1.25, 0.7);
  await face(page, 0, true);
  await expect(status).toContainText('E · Digicode');
  await page.keyboard.press('e');
  const keypad = panel(page, 'Digicode');
  await keypad.getByLabel('Réponse').fill('4091');
  await keypad.getByRole('button', { name: 'Valider' }).click();
  await expect(keypad.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await canvas.focus();
  await page.clock.runFor(1500);

  // Office: the floppy, then the console installs the lamp.
  await goTo(page, -2, 0.6);
  await goTo(page, -2, -1.6);
  await goTo(page, -3.9, -1.35);
  await faceTowards(page, -4.2, -1.0, 'Disquette « Module lampe »');
  await page.keyboard.press('e');
  await page.clock.runFor(200);
  await goTo(page, -2.5, -3.6);
  await face(page, 0, true);
  await expect(status).toContainText('E · Console AGI-R');
  await page.keyboard.press('e');
  const agir = panel(page, 'Console AGI-R');
  await agir.getByRole('button', { name: 'Allumer' }).click();
  await page.clock.runFor(2000);
  await agir.getByRole('button', { name: 'Insérer « Module lampe »' }).click();
  await page.clock.runFor(1000);
  await agir.getByRole('button', { name: 'Fermer' }).click();
  await canvas.focus();
  await expect.poll(traced(page, 'console')).toBe('actif');

  // The lamp shows the password painted low on the west wall.
  await goTo(page, -3.0, -2.0);
  await face(page, west, true);
  await page.keyboard.press('f');
  await page.clock.runFor(300);
  await expect.poll(traced(page, 'password')).toBe('actif');

  // Hall: the 1998 password is refused as a former code, the new one opens the glass door.
  await goTo(page, -2, -1.6);
  await goTo(page, -2, 0.8);
  await goTo(page, 3.5, 1.2);
  await face(page, 0, true);
  await expect(status).toContainText('E · Terminal du couloir de service');
  await page.keyboard.press('e');
  const terminal = panel(page, 'Terminal du couloir de service');
  await terminal.getByLabel('Réponse').fill('NEUTRON');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(terminal.locator('[data-answer-result]')).toContainText('1998');
  await terminal.getByLabel('Réponse').fill('PHOTON');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(terminal.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await canvas.focus();

  // Service corridor: the power switch, then the lift.
  await goTo(page, 2.4, 1.0);
  await page.clock.runFor(1000);
  await goTo(page, 2.4, -1.0);
  await goTo(page, 3.3, -0.75);
  await face(page, Math.PI, true);
  await expect(status).toContainText('E · Alimentation du couloir');
  await page.keyboard.press('e');
  await page.clock.runFor(300);
  await expect.poll(traced(page, 'corridor-switch')).toBe('actif');
  await expect(subtitle).toContainText('Monte-charge disponible');
  await goTo(page, 3.6, -3.25);
  await face(page, 0, true);
  await expect(status).toContainText('Monte-charge vers l’atelier');
});
