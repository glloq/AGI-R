// Le jeu (lots G2, G7, G10 ; ADR 0101 DP1, DP10) : à la racine du site, le niveau N1 (greg, 2026-12-14) sans rien du Lab.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { enterThroughBoot, serveCampaignFixture, untilPlayable } from './helpers';

test('le jeu, à la racine, joue le niveau N1 : vue, progression, carnet, sans en-tête ni fichier du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  const scripts: string[] = [];
  page.on('request', request => { if (request.resourceType() === 'script') scripts.push(request.url()); });
  await page.goto('./');
  // A fresh browser has nothing to continue: no home screen, the Neural Boot leads into the game (lot NB).
  await expect(page.locator('#neural-boot')).toBeVisible();
  await expect(page.locator('[data-game-home]')).toBeHidden();
  await enterThroughBoot(page);
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('N1');
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/1');
  // R-01 starts folded (« Tank compact »).
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-modes', 'compact:active tall humanoid');
  await expect(page.locator('#boot')).toBeHidden();
  // The player's own controls only: help, settings, notebook.
  await expect(page.getByRole('button', { name: 'Aide' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réglages', exact: true })).toBeVisible();
  for (const name of ['Exporter', 'Charger', 'Éditer', 'Studio']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(page.locator('a[href*="page="]')).toHaveCount(0);
  // No chunk of the Studio or the Lab is downloaded.
  expect(scripts.filter(url => /\/(lab|studio|sandbox|benchmark|demo|object-panel|resource-monitor)[-.][^/]*\.js/.test(url))).toEqual([]);
  // The notebook opens with N, like in the Lab's Player.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('m');
  await expect(page.getByRole('dialog', { name: /Carnet/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('le jeu refuse un paquet d’une autre version, avec un message et « Réessayer »', async ({ page }) => {
  await page.route('**/game/campaign.json', async route => {
    const manifest = await (await route.fetch()).json();
    await route.fulfill({ json: { ...manifest, schemaVersion: manifest.schemaVersion - 1 } });
  });
  await page.goto('./');
  await expect(page.locator('[data-boot-message]')).toHaveText(/réexportez le paquet depuis le Studio/);
  await expect(page.locator('[data-boot-message]')).toHaveAttribute('role', 'alert');
  await expect(page.locator('[data-boot-retry]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
});

test('le jeu : la pause arrête la partie, l’accueil propose de continuer puis confirme une nouvelle partie', async ({ page }) => {
  // A room whose start already changes the visit, so the first checkpoint is written at once (N1's
  // empty room has nothing to save yet).
  await serveCampaignFixture(page);
  await page.goto('./');
  await enterThroughBoot(page);
  await untilPlayable(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  // Pause: the menu is modal, the session waits, « Reprendre » gives the view back.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Pause' });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Aide' }).click();
  await expect(page.getByRole('dialog', { name: 'Aide' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Aide' }).getByRole('button', { name: 'Fermer' }).click();
  await menu.getByRole('button', { name: 'Reprendre' }).click();
  await expect(menu).toBeHidden();
  // An explicit return to the home screen still offers « Continuer » and a confirmed restart.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await menu.getByRole('button', { name: 'Retour à l’accueil' }).click();
  const home = page.locator('[data-game-home]');
  await expect(home.getByRole('button', { name: 'Continuer' })).toBeVisible();
  await expect(page).not.toHaveURL(/accueil=1/);
  await expect(home.locator('[data-home-note]')).toHaveText('Une partie est sauvegardée dans ce navigateur.');
  // « Nouvelle partie » over a save asks to confirm first.
  const fresh = home.locator('[data-home-new]');
  await fresh.click();
  await expect(fresh).toHaveText('Confirmer : effacer la partie sauvegardée');
  await expect(home).toBeVisible();
  // The home screen is over the Neural Boot, whose ball and camera wait meanwhile (lot NB).
  await expect(page.locator('#neural-boot [data-game-home]')).toBeVisible();
  await home.getByRole('button', { name: 'Continuer' }).click();
  await expect(home).toBeHidden();
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
});

/** Seed the save on the same origin without a player that could overwrite it on pagehide. */
async function seedIncompatibleSave(page: Page) {
  await page.goto('./AI_README.md');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('agi-r', 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('checkpoints')) database.createObjectStore('checkpoints');
      if (!database.objectStoreNames.contains('photos')) database.createObjectStore('photos');
    };
    request.onsuccess = () => {
      const transaction = request.result.transaction('checkpoints', 'readwrite');
      transaction.objectStore('checkpoints').put({ version: 3, campaign: 'autre-jeu', room: 'ailleurs', worlds: [] }, 'player');
      transaction.oncomplete = () => { request.result.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    };
    request.onerror = () => reject(request.error);
  }));
}

test('une sauvegarde incompatible ne bloque pas le démarrage automatique (DP9)', async ({ page }) => {
  await seedIncompatibleSave(page);
  await page.goto('./');
  await expect(page.locator('[data-checkpoint]')).toHaveText(/Sauvegarde .*nouvelle visite/);
  await expect(page.locator('[data-game-home]')).toBeHidden();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'true', { timeout: 60_000 });
  await enterThroughBoot(page);
});

test('une sauvegarde incompatible : remplacement explicite depuis l’accueil (DP9)', async ({ page }) => {
  await seedIncompatibleSave(page);
  await page.goto('./?accueil=1');
  const home = page.locator('[data-game-home]');
  await expect(home).toBeVisible();
  await expect(home.getByRole('button', { name: 'Continuer' })).toBeHidden();
  await expect(home.locator('[data-home-note]')).toContainText('vient d’un autre jeu ou d’une version qui ne correspond plus');
  const fresh = home.locator('[data-home-new]');
  await fresh.click();
  await expect(fresh).toHaveText('Confirmer : effacer la partie sauvegardée');
  await fresh.click();
  await enterThroughBoot(page);
  // The new game is written at once, over the other game's save.
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  expect(await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('agi-r', 2);
    request.onsuccess = () => {
      const read = request.result.transaction('checkpoints').objectStore('checkpoints').get('player');
      read.onsuccess = () => { request.result.close(); resolve((read.result as { campaign?: string }).campaign); };
      read.onerror = () => reject(read.error);
    };
    request.onerror = () => reject(request.error);
  }))).toBe('agi-r-n1');
});

test('les anciens liens du Studio et du Lab mènent sous studio/, avec leur scène', async ({ page }) => {
  await page.goto('./?page=studio&scene=complexe');
  await expect(page).toHaveURL(/\/studio\/\?page=studio&scene=complexe$/);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await page.goto('./#/play');
  await expect(page).toHaveURL(/\/studio\/#\/play$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  // The Lab's Player starts at once: no home screen there.
  await expect(page.locator('[data-game-home]')).toHaveCount(0);
});

test('le site publié sert AI_README.md (G.H.O.S.T. PROTOCOL) à sa racine et dans game/, comme le jeu exporté', async ({ request }) => {
  const expected = readFileSync('AI_README.md', 'utf8');
  for (const path of ['./AI_README.md', './game/AI_README.md']) {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
    expect(await response.text(), path).toBe(expected);
  }
});

test('les adresses courtes du Lab : /Lab ouvre une pièce vide, /Lab/<nom> le niveau, majuscules ignorées', async ({ page }) => {
  await page.goto('./Lab');
  await expect(page).toHaveURL(/\/AGI-R\/studio\/\?page=studio&scene=vide&edit=1$/);
  await expect(page.locator('[data-scene]')).toHaveValue('vide');
  await page.goto('./Lab/N1');
  await expect(page).toHaveURL(/\/AGI-R\/studio\/\?page=studio&scene=N1&edit=1$/);
  await expect(page.locator('[data-scene]')).toHaveValue('n1');
  await page.goto('./lab/noir/');
  await expect(page.locator('[data-scene]')).toHaveValue('noir');
});
