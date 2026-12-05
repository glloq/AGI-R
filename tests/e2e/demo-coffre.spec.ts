// Démo 3c « Coffre et sas » (docs/45) : le coffre ouvert de jour (molette et levier), le badge,
// le sas inversé et une zone d'alarme désarmée, joués au clavier dans le navigateur.
import { expect, test, type Page } from '@playwright/test';
import { face, followSignals, goTo, signalState, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });
const traced = (page: Page, id: string, step = 100) => async () => {
  await page.clock.runFor(step);
  return signalState(page, id);
};

test('Lab : le coffre et le sas se résolvent au clavier, du code de jour à la sortie', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  await page.goto('./?page=lab&scene=demo-coffre');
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
  const use = async (x: number, label: string, times = 1) => {
    await goTo(page, x, 3.6);
    await face(page, Math.PI, true);
    await expect(status).toContainText(`E · ${label}`);
    for (let i = 0; i < times; i++) {
      await page.keyboard.press('e');
      await page.clock.runFor(300);
    }
  };

  // Day mode, then wheel 3 + lever 2 = 5: the chest opens.
  await use(-0.5, 'Mode nuit du poste');
  await use(-1.8, 'Molette du coffre', 2);
  await use(-1.2, 'Levier du coffre');
  const lever = panel(page, 'Levier du coffre');
  await lever.getByRole('button', { name: 'Cran suivant' }).click();
  await page.keyboard.press('Escape');
  await canvas.focus();
  await expect.poll(traced(page, 'chest')).toBe('actif');
  await page.clock.runFor(1500);
  await goTo(page, -2.8, 3.55);
  await face(page, Math.PI, true);
  await expect(status).toContainText('Badge du sas');
  await page.keyboard.press('e');
  await page.clock.runFor(200);

  // The badge in the reader, then the airlock swapped from inside.
  await goTo(page, 1.73, 1.65);
  await face(page, 0, true);
  await expect(status).toContainText('Lecteur de badge du sas');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'outer-open')).toBe('actif');
  await page.clock.runFor(2500);
  await goTo(page, 1.0, 1.65);
  await goTo(page, 1.0, 0.2);
  await goTo(page, 2.3, -0.8);
  await face(page, 0, true);
  await expect(status).toContainText('E · Inverser le sas');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'cycle')).toBe('actif');
  await expect(subtitle).toContainText('Passage enregistré');
  await page.clock.runFor(2500);

  // One alarm zone disarmed: the exit opens.
  await goTo(page, 1.0, -0.8);
  await goTo(page, 1.0, -2.3);
  await goTo(page, 1.5, -3.8);
  await face(page, 0, true);
  await expect(status).toContainText('E · Alarme zone 1');
  await page.keyboard.press('e');
  await expect.poll(traced(page, 'exit-ok')).toBe('actif');
  await goTo(page, -2.5, -3.4);
  await face(page, 0, true);
  await expect(status).toContainText('Vers le laboratoire optique');
});
