// Terminaux programmables côté joueur (docs/47, docs/50) : approche automatique, écran partagé,
// messagerie (visage et ✕ seuls en tête, bulles, 💡 et envoyer en bas), demande à Automatiser
// puis confirmation, sortie par un clic à côté ou par Échap.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { faceTowards, fixtureRoom, goTo, openTestRoom, untilPlayable } from './helpers';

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
  await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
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
  // The shot (docs/47 § 13): from behind the robot, the robot in the picture, the 3D view alone on
  // the right (no camera frame, no label of the view: docs/50); the messenger theme; the robot's head turns to the screen (it
  // is below its eyes: the head looks down).
  await expect(overlay).toHaveAttribute('data-terminal-view', 'shoulder');
  await expect(overlay).toHaveAttribute('data-terminal-robot', 'shown');
  await expect(overlay).toHaveAttribute('data-terminal-theme', 'chat-green');
  // The header holds the console's face, its name and ✕ only; no view button any more.
  await expect(overlay.locator('header button')).toHaveCount(1);
  await expect(overlay.getByRole('button', { name: 'Fermer le terminal' })).toBeVisible();
  await expect(overlay.locator('.terminal-avatar')).toBeVisible();
  await expect(overlay.locator('footer')).not.toContainText('vue');
  await expect(input).toHaveAttribute('placeholder', 'Écris un message…');
  await expect(page.locator('.terminal-feed')).toHaveCount(0);
  await expect(page.getByText('VUE ARRIÈRE')).toHaveCount(0);
  const canvas = page.locator('canvas[data-robot-model]');
  await until(page, async () => Number((await canvas.getAttribute('data-head-aim'))?.split(',')[1]) < -0.08);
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
  // Send, as in a messenger: the round button does what Entrée does.
  await input.fill('aurore');
  await overlay.getByRole('button', { name: 'Envoyer' }).click();
  await expect(history.locator('li[data-from="player"]').last()).toHaveText('> aurore');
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
  // A picture on the screen: the view turns to face it, and back once it is gone.
  await input.fill('plan');
  await input.press('Enter');
  await until(page, async () => (await overlay.getAttribute('data-terminal-view')) === 'screen');
  await page.clock.runFor(1500);
  await shot(page, testInfo, 'terminal-image');
  await input.fill('effacer');
  await input.press('Enter');
  await until(page, async () => (await overlay.getAttribute('data-terminal-view')) === 'shoulder');
  await input.focus();
  // A dialogue with choices, chosen with the number keys.
  await input.fill('parler');
  await input.press('Enter');
  await until(page, async () => (await overlay.locator('.terminal-choices button').count()) === 3);
  await expect(overlay.locator('.terminal-choices button').first()).toBeFocused();
  await page.keyboard.press('3');
  await until(page, async () => (await overlay.locator('.terminal-choices button').count()) === 0);
  // A click beside the text (on the 3D view): the session closes, the controls and the camera
  // come back — and the same click picks nothing in the room.
  await page.mouse.click(1100, 380);
  await expect(overlay).toBeHidden();
  await expect(host).toHaveAttribute('data-terminal', '');
  await expect(page.locator('canvas[data-robot-model]')).toBeFocused();
  await page.clock.runFor(500);
  await expect(overlay).toBeHidden();
  await expect(host).toHaveAttribute('data-terminal', '');
});

test('une approche annulée rend la main ; la suivante va jusqu’au bout', async ({ page }) => {
  await openScene(page);
  const overlay = page.locator('.terminal-overlay');
  // The test clock only moves when told: the walk is still on when the key is pressed.
  await goTo(page, -1.6, -2.0);
  await faceTowards(page, -1.6, -2.7, 'Console de maintenance');
  await page.keyboard.press('e');
  await expect(page.locator('[data-terminal]').first()).toHaveAttribute('data-terminal', 'approaching:console-main');
  // A movement key during the walk: the player takes the robot back.
  await page.keyboard.down('s');
  await page.clock.runFor(100);
  await page.keyboard.up('s');
  await page.clock.runFor(500);
  await expect(overlay).toBeHidden();
  await expect(page.locator('[data-terminal]').first()).toHaveAttribute('data-terminal', '');
  // Again, to the end: the level's terminal opens.
  await goTo(page, -1.6, -2.0);
  await faceTowards(page, -1.6, -2.7, 'Console de maintenance');
  await page.keyboard.press('e');
  await until(page, async () => overlay.isVisible());
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
});
