// Barre des capacités du robot (ADR 0087) : états, infobulle, changements en jeu, synchronisation
// avec « Réglages niveau » du Lab et l'atelier « Automatiser ».
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

// Only what the level offers: the zoom is offered but unknown, the jump forbidden, the rest default.
const START = 'gripper:available camera:locked lamp:faulty';

test('jeu : états au départ, infobulle, refus expliqué, terminal qui installe ; aucune écriture au repos', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capacites'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const bar = page.locator('[data-capability-hud]');
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute('aria-label', 'Capacités du robot');
  await expect(canvas).toHaveAttribute('data-capabilities', START);
  // Unknown or forbidden or not offered: not in the bar. Locked: a padlock. One sprite for every glyph.
  await expect(bar.locator('[data-capability="zoom"]')).toBeHidden();
  await expect(bar.locator('[data-capability="jump"]')).toBeHidden();
  await expect(bar.locator('[data-capability="notebook"]')).toBeHidden();
  await expect(bar.locator('[data-capability="camera"] .capability-lock')).toBeVisible();
  await expect(bar.locator('[data-capability="lamp"] .capability-lock')).toBeHidden();
  await expect(page.locator('#agir-capability-sprite')).toHaveCount(1);
  await expect(page.locator('#agir-capability-sprite symbol')).toHaveCount(13);
  const box = await bar.locator('[data-capability="lamp"] .capability-glyph').boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(28);
  expect(box!.width).toBeLessThanOrEqual(32);
  // Top left of the view.
  const stage = (await page.locator('.stage').boundingBox())!;
  const area = (await bar.boundingBox())!;
  expect(area.x - stage.x).toBeLessThan(40);
  expect(area.y - stage.y).toBeLessThan(40);

  // Hover: name, state, why, keys.
  const lamp = bar.locator('[data-capability="lamp"]');
  await expect(lamp.locator('.capability-tip')).toBeHidden();
  await lamp.hover();
  await expect(lamp.locator('.capability-tip')).toBeVisible();
  await expect(lamp.locator('.capability-tip')).toHaveText(/Lampe.*Défaillante.*En panne.*Touche : F/);
  await expect(lamp).toHaveAttribute('aria-label', 'Lampe : défaillante');
  await bar.locator('[data-capability="camera"]').hover();
  await expect(bar.locator('[data-capability="camera"] .capability-tip')).toHaveText(/Appareil photo.*Verrouillée.*Module à installer.*Touche : A puis E/);

  // The bar is written on changes only: nothing between them, whatever the frames do.
  await canvas.focus();
  const writes = await page.evaluate(() => new Promise<number>(resolve => {
    let count = 0;
    const observer = new MutationObserver(records => { count += records.length; });
    observer.observe(document.querySelector('[data-capability-hud]')!, { subtree: true, attributes: true, childList: true, characterData: true });
    setTimeout(() => { observer.disconnect(); resolve(count); }, 1200);
  }));
  expect(writes).toBe(0);

  // A faulty lamp refuses F with its reason.
  await page.keyboard.press('f');
  await expect(page.locator('[data-status]')).toContainText('Lampe : en panne');

  // The terminal: the zoom becomes known, the camera is installed.
  await expect(page.locator('[data-status]')).toContainText('Terminal des modules');
  await page.keyboard.press('e');
  const terminal = page.getByRole('dialog', { name: 'Terminal des modules' });
  await terminal.getByLabel('Réponse').fill('zoom');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(canvas).toHaveAttribute('data-capabilities', /zoom:available/);
  await expect(canvas).toHaveAttribute('data-capabilities', /camera:available/);
  await expect(bar.locator('[data-capability="zoom"]')).toBeVisible();
  await expect(bar.locator('[data-capability="camera"] .capability-lock')).toBeHidden();
  await page.keyboard.press('Escape');

  // The robot view: the camera is in use (orange) while it is open.
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(bar.locator('[data-capability="camera"]')).toHaveAttribute('data-state', 'active');
  await page.keyboard.press('KeyQ');
  await expect(bar.locator('[data-capability="camera"]')).toHaveAttribute('data-state', 'available');
});

test('Lab : « Réglages niveau » règle les états de départ, l’essai les montre ; l’atelier lit l’action', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/capacites'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-capabilities', START);
  await page.getByRole('button', { name: 'Éditer' }).click();
  // Editing: the bar steps aside with the other play controls.
  await expect(page.locator('[data-capability-hud]')).toBeHidden();
  await page.getByRole('button', { name: 'Réglages niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await dialog.getByRole('tab', { name: 'Robot' }).click();
  const block = dialog.locator('[data-level-capabilities]');
  // The same glyphs and states as the player's bar.
  await expect(block.locator('[data-capability-icon="lamp"]')).toHaveAttribute('data-state', 'faulty');
  await expect(block.locator('[data-capability-icon="zoom"]')).toHaveAttribute('data-state', 'hidden');
  await expect(block.locator('[data-capability-icon="camera"]')).toHaveAttribute('data-state', 'locked');
  await expect(block.locator('[data-capability-state="lamp"]')).toHaveText('Au départ : en panne');
  // Left to default: usable, not in the bar.
  await expect(block.locator('[data-capability-icon="notebook"]')).toHaveAttribute('data-state', 'hidden');
  // Repair the lamp at the start, hide the gripper.
  await block.locator('[data-capability-flag="lamp.faulty"]').uncheck();
  await expect(block.locator('[data-capability-icon="lamp"]')).toHaveAttribute('data-state', 'available');
  await block.locator('[data-capability-flag="gripper.hidden"]').check();
  await expect(block.locator('[data-capability-icon="gripper"]')).toHaveAttribute('data-state', 'hidden');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  expect(room.settings.capabilityStates).toEqual({ zoom: { hidden: true }, gripper: { hidden: true } });

  // The reaction that repairs the lamp reads as a sentence in « Automatiser ».
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Automatiser' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-rx-reaction="repair-lamp"]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Réparer la capacité « Lampe »');
  await expect(page.locator('[data-rx-card] [data-key="do.0.subject"]')).toHaveValue('k:lamp');
  await expect(page.locator('[data-rx-card] [data-key="do.0.verb"] option')).toHaveText(['Faire connaître', 'Cacher', 'Mettre en panne', 'Réparer', 'Couper', 'Rétablir', 'Installer']);
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();

  // Testing the level: the same runtime, the edited start states.
  await page.getByRole('button', { name: 'Réglages niveau', exact: true }).click();
  await dialog.getByRole('button', { name: 'Tester le niveau' }).click();
  await expect(dialog).toBeHidden();
  await expect(canvas).toHaveAttribute('data-capabilities', 'camera:locked lamp:available');
  await expect(page.locator('[data-capability-hud] [data-capability="gripper"]')).toBeHidden();
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(page.locator('[data-capability-hud] [data-capability="lamp"]')).toHaveAttribute('data-state', 'active');
});
