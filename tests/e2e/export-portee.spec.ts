import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

const salle = fixtureRoom('salles/portee');

// PORTEE-1 (docs/157): « Exporter » names what the player can never reach, and keeps it on request.
test('une réserve condamnée reste hors du jeu exporté, sauf si on coche « Garder »', async ({ page }) => {
  test.setTimeout(120_000);
  // Two rooms, a door whose authorisation is never given (Complexe's store left with what is validated, docs/178).
  await openTestRoom(page, salle, { edit: true });
  await expect(page.locator(hooks.tester)).toBeVisible({ timeout: 60_000 });
  const dialog = page.locator(hooks.dialog.exporter);
  const list = dialog.locator('[data-export-reach]');
  const keep = list.locator('[data-export-keep="reserve"]');
  const exported = async () => {
    const pending = page.waitForEvent('download');
    await dialog.locator(hooks.exportJeu).click();
    // Over the design budget, the first click only warns.
    const again = dialog.getByText('Exporter malgré le dépassement');
    await Promise.race([pending, again.waitFor().then(() => again.click())]);
    return readFileSync(await (await pending).path(), 'latin1');
  };
  await page.locator(hooks.open.exporter).click();
  await expect(list).toHaveAttribute('data-sealed', '1');
  await expect(list).toContainText('Réserve condamnée');
  await expect(list).toContainText('jamais accordé');
  await expect(keep).not.toBeChecked();
  if (process.env.AGI_R_SHOT) await page.screenshot({ path: process.env.AGI_R_SHOT });
  expect(await exported()).not.toContain('reserve-cuve');
  await keep.click();
  await expect(list).toHaveAttribute('data-sealed', '0');
  await expect(keep).toBeChecked();
  expect(await exported()).toContain('reserve-cuve');
});
