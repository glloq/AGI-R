// Entrée du jeu séparée (lot G2, ADR 0101 DP1) : game.html joue la campagne sans rien du Lab.
import { expect, test } from '@playwright/test';
import { untilPlayable } from './helpers';

test('game.html joue la campagne : vue, progression, carnet, sans en-tête ni fichier du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  const scripts: string[] = [];
  page.on('request', request => { if (request.resourceType() === 'script') scripts.push(request.url()); });
  await page.goto('./game.html');
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/7');
  await expect(page.locator('#boot')).toBeHidden();
  // The player's own controls only: help, settings, notebook.
  await expect(page.getByRole('button', { name: 'Aide' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réglages' })).toBeVisible();
  for (const name of ['Exporter', 'Charger', 'Éditer', 'Studio']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(page.locator('a[href*="page="]')).toHaveCount(0);
  // No chunk of the Studio or the Lab is downloaded.
  expect(scripts.filter(url => /\/(lab|studio|sandbox|benchmark|demo|object-panel|resource-monitor)[-.][^/]*\.js/.test(url))).toEqual([]);
  // The notebook opens with N, like in the Lab's Player.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog', { name: /Carnet/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('game.html refuse un paquet d’une autre version, avec un message et « Réessayer »', async ({ page }) => {
  await page.route('**/game/campaign.json', async route => {
    const manifest = await (await route.fetch()).json();
    await route.fulfill({ json: { ...manifest, schemaVersion: manifest.schemaVersion - 1 } });
  });
  await page.goto('./game.html');
  await expect(page.locator('[data-boot-message]')).toHaveText(/réexportez le paquet depuis le Studio/);
  await expect(page.locator('[data-boot-message]')).toHaveAttribute('role', 'alert');
  await expect(page.locator('[data-boot-retry]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
});
