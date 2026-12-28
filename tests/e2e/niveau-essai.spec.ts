// docs/219 : ce qu'un niveau construit en entier dans le Lab a montré.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('Orchestrer : « R-01 entre dans une pièce » se choisit sans poser de zone d’abord', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-mode-new]').click();
  const when = page.locator('[data-rx-picker="when"]');
  await when.locator('[data-rx-pick^="room:"]').last().click();
  await when.locator('[data-rx-option="turns-on"]').click();
  // La zone de la pièce est créée avec le déclencheur, et nommée d'après elle.
  await expect(page.locator('[data-key="when.0.subject"] option:checked')).toHaveText(/^Pièce · /);
  await expect(page.locator('[data-rx-picker="do"]')).toBeVisible();
});
