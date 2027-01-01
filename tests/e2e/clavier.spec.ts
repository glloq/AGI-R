import { expect, test } from '@playwright/test';

// CLAVIER-1 (greg, 2026-12-27): the letters of the player's keyboard, chosen in the gear.
test('le clavier se choisit dans l’engrenage et change les lettres, pas les commandes', async ({ page }) => {
  await page.goto('studio/?page=jouer&scene=vide');
  const canvas = page.locator('.stage > canvas').first();
  await expect(page.locator('[data-game-settings-button]')).toBeVisible({ timeout: 60_000 });
  await page.locator('[data-game-settings-button]').click();
  const kinds = page.locator('[data-keyboard]');
  await expect(kinds).toHaveValue('azerty');
  await expect(page.locator('.player-keyboard small')).toHaveText('Conduire : Z Q S D · Vue : A');
  await kinds.selectOption('qwerty');
  await expect(page.locator('.player-keyboard small')).toHaveText('Conduire : W A S D · Vue : Q');
  await page.locator('[data-commands-help]').click();
  await expect(page.locator('[data-commands-dialog] section').first().locator('p').first().locator('kbd')).toHaveText(['W', 'A', 'S', 'D']);
  await page.locator('[data-commands-dialog] [data-close]').click();
  await expect(page.locator('[data-robot-keys] kbd').first()).toHaveText('W');
  // The choice is kept, and the key of the view is still at the same place.
  expect(await page.evaluate(() => localStorage.getItem('agi-r-keyboard'))).toBe('qwerty');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.key-hints-left [data-key="Z"] kbd')).toHaveText('W');
  await expect(page.locator('.key-hints-left [data-key="A"] kbd')).toHaveText('Q');
});

test.describe('sans choix du joueur', () => {
  test.use({ storageState: { cookies: [], origins: [] }, locale: 'fr-CA' });
  test('le Neural Boot montre les lettres du clavier trouvé', async ({ page }) => {
    await page.goto('');
    const drive = page.locator('[data-code="KeyW"]');
    await expect(drive).toHaveText('W', { timeout: 30_000 });
    await expect(page.locator('[data-code="KeyA"]')).toHaveText('A');
  });
});
