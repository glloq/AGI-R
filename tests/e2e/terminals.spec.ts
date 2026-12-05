// Terminaux programmables côté joueur (docs/47) : approche automatique, écran partagé, saisie,
// demande à Automatiser puis confirmation, sortie par Échap.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { faceTowards, goTo, untilPlayable } from './helpers';

const shots = process.env.AGI_R_TERMINAL_SHOTS;
async function shot(page: Page, testInfo: { outputPath: (name: string) => string }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
}

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=sandbox&scene=terminals');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  return canvas;
}

/** Runs the paused clock until `check` holds (the session ticks and renders on it). */
async function until(page: Page, check: () => Promise<boolean>, limit = 6000) {
  for (let elapsed = 0; elapsed < limit; elapsed += 100) {
    if (await check()) return;
    await page.clock.runFor(100);
  }
  expect(await check()).toBe(true);
}

test('console de maintenance : approche, écran partagé, commandes, demande confirmée, Échap', async ({ page }, testInfo) => {
  await openScene(page);
  const overlay = page.locator('.terminal-overlay');
  const history = overlay.locator('.terminal-history');
  const host = page.locator('[data-terminal]').first();
  await goTo(page, -1.6, -2.0);
  await faceTowards(page, -1.6, -2.7, 'Console de maintenance');
  await page.keyboard.press('e');
  // The robot walks to its place, turns to the screen, then the session opens.
  await until(page, async () => overlay.isVisible());
  await expect(overlay).toHaveAttribute('data-terminal', 'console-main');
  await expect(overlay.getByRole('heading')).toHaveText('Console de maintenance');
  const input = overlay.getByRole('textbox', { name: 'Saisie du terminal' });
  await expect(input).toBeFocused();
  // The split: the text covers 60 % of the width, the canvas stays visible on the right.
  const box = (await overlay.boundingBox())!;
  expect(box.width / 1280).toBeGreaterThan(0.55);
  expect(box.width / 1280).toBeLessThan(0.65);
  // Progressive display, completed by the clock.
  await until(page, async () => (await history.textContent())?.includes('Bonjour R-01') ?? false);
  await input.fill('help');
  await input.press('Enter');
  await until(page, async () => (await history.textContent())?.includes('TERMINAL DE MAINTENANCE') ?? false);
  await page.clock.runFor(3000);
  await expect(history).toContainText('[VERROUILLÉ]');
  await expect(history).not.toContainText('aurore');
  // What the player types is shown as text, never read as HTML.
  await input.fill('<b>gras</b>');
  await input.press('Enter');
  await expect(history.locator('li[data-from="player"]').last()).toHaveText('> <b>gras</b>');
  await expect(history.locator('li b', { hasText: 'gras' })).toHaveCount(0);
  // ↑ recalls the previous command.
  await input.press('ArrowUp');
  await expect(input).toHaveValue('<b>gras</b>');
  await input.fill('aurore');
  await input.press('Enter');
  await input.fill('open');
  await input.press('Enter');
  await until(page, async () => (await overlay.getAttribute('data-terminal-waiting')) === 'confirmation');
  await expect(overlay.locator('.terminal-waiting')).toHaveText('En attente de confirmation…');
  await shot(page, testInfo, 'terminal-attente');
  // Automatiser opens the door, then confirms: only then does the terminal say so.
  await until(page, async () => (await history.textContent())?.includes('Confirmation : la porte est ouverte') ?? false);
  await expect(overlay.locator('.terminal-waiting')).toBeHidden();
  await page.clock.runFor(2000);
  await shot(page, testInfo, 'terminal-confirmation');
  // A dialogue with choices, chosen with the number keys.
  await input.fill('parler');
  await input.press('Enter');
  await until(page, async () => (await overlay.locator('.terminal-choices button').count()) === 3);
  await expect(overlay.locator('.terminal-choices button').first()).toBeFocused();
  await page.keyboard.press('3');
  await until(page, async () => (await overlay.locator('.terminal-choices button').count()) === 0);
  // Échap: the session closes, the controls and the camera come back.
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
  await expect(host).toHaveAttribute('data-terminal', '');
  await expect(page.locator('canvas[data-robot-model]')).toBeFocused();
});

test('une approche annulée rend la main ; le terminal des archives s’ouvre sur son sommaire', async ({ page }) => {
  await openScene(page);
  const overlay = page.locator('.terminal-overlay');
  await goTo(page, 2.8, 0.6);
  await faceTowards(page, 3.4, 0.6, 'Terminal des archives');
  await page.keyboard.press('e');
  await expect(page.locator('[data-terminal]').first()).toHaveAttribute('data-terminal', 'approaching:archive-term');
  // A movement key during the walk: the player takes the robot back.
  await page.keyboard.down('s');
  await page.clock.runFor(100);
  await page.keyboard.up('s');
  await page.clock.runFor(500);
  await expect(overlay).toBeHidden();
  await expect(page.locator('[data-terminal]').first()).toHaveAttribute('data-terminal', '');
  // Again, to the end: the archives open on their menu (reading mode, no input).
  await goTo(page, 2.8, 0.6);
  await faceTowards(page, 3.4, 0.6, 'Terminal des archives');
  await page.keyboard.press('e');
  await until(page, async () => overlay.isVisible());
  await expect(overlay.locator('.terminal-choices button')).toHaveCount(3);
  await expect(overlay.locator('.terminal-input')).toBeHidden();
  await overlay.getByRole('button', { name: 'Quitter', exact: true }).click();
  await expect(overlay).toBeHidden();
});
