// Le jeu (lots G2, G7, G10 ; ADR 0101 DP1, DP10) : à la racine du site, le niveau 01 (greg, 2026-12-25) sans rien du Lab.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { enterThroughBoot, serveCampaignFixture, untilPlayable } from './helpers';

test('le jeu, à la racine, joue le niveau 01 : vue, progression, sans en-tête ni fichier du Lab', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  const scripts: string[] = [];
  page.on('request', request => { if (request.resourceType() === 'script') scripts.push(request.url()); });
  await page.goto('./');
  // No menu before the game (greg, 2026-12-27): the Neural Boot leads into it.
  await expect(page.locator('#neural-boot')).toBeVisible();
  await enterThroughBoot(page);
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Niveau 01 · Recrutement');
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/1');
  // R-01 starts folded, and has no other shape to choose before the raised head of the waiting room.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-modes', '');
  await expect(page.locator('#boot')).toBeHidden();
  // The game view alone, over the whole window (greg, 2026-12-27): its controls are in its gear.
  await expect(page.locator('.game-shell > :not(.stage, dialog) button')).toHaveCount(0);
  const { width, height } = page.viewportSize()!;
  expect(await page.locator('canvas[data-robot-model]').boundingBox()).toEqual({ x: 0, y: 0, width, height });
  await expect(page.locator('[data-game-settings-button]')).toBeVisible();
  for (const name of ['Exporter', 'Charger', 'Éditer', 'Studio']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(page.locator('a[href*="page="]')).toHaveCount(0);
  // No chunk of the Studio or the Lab is downloaded (the level's own objects aside: « lab-stool »).
  expect(scripts.filter(url => !/\/assets\/kit-[^/]+\//.test(url) && /\/(lab|studio|sandbox|benchmark|demo|object-panel|resource-monitor)[-.][^/]*\.js/.test(url))).toEqual([]);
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

test('le jeu : la pause arrête la partie, « Nouvelle partie » demande confirmation puis repart de zéro', async ({ page }) => {
  // A room whose start already changes the visit, so the first checkpoint is written at once.
  await serveCampaignFixture(page);
  await page.goto('./');
  await enterThroughBoot(page);
  await untilPlayable(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  const openMenu = async () => {
    await page.locator('[data-game-settings-button]').click();
    await page.locator('[data-open-menu]').click();
  };
  // Pause: the menu is modal, says where the visit is, the session waits, « Reprendre » gives the view back.
  await openMenu();
  const menu = page.getByRole('dialog', { name: 'Pause' });
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-checkpoint]')).toBeVisible();
  await menu.getByRole('button', { name: 'Aide' }).click();
  await expect(page.getByRole('dialog', { name: 'Aide' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Aide' }).getByRole('button', { name: 'Fermer' }).click();
  await menu.getByRole('button', { name: 'Reprendre' }).click();
  await expect(menu).toBeHidden();
  // Opened again, the page resumes the visit by itself: nothing to choose.
  await page.reload();
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
  // « Nouvelle partie » asks to confirm first; closing the menu forgets the first click.
  await openMenu();
  const fresh = menu.locator('[data-menu-new]');
  await fresh.click();
  await expect(fresh).toHaveText('Confirmer : effacer la partie sauvegardée');
  await menu.getByRole('button', { name: 'Reprendre' }).click();
  await openMenu();
  await expect(fresh).toHaveText('Nouvelle partie');
  await fresh.click();
  await Promise.all([page.waitForEvent('load'), fresh.click()]);
  // The page opened again without a save: the leaving page did not write the visit back.
  await expect(page.locator('[data-checkpoint]')).not.toHaveText('Lecture de la sauvegarde…');
  await expect(page.locator('[data-checkpoint]')).not.toHaveText('Progression restaurée.');
  await enterThroughBoot(page);
});

test('une sauvegarde d’un autre jeu ne bloque rien : une nouvelle partie la remplace (DP9)', async ({ page }) => {
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  await page.goto('./');
  // The database exists once the player has read it (behind the boot).
  await expect(page.locator('[data-checkpoint]')).not.toHaveText('Lecture de la sauvegarde…');
  // A save of another campaign in this browser (same site, another game).
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('agi-r', 2);
    request.onsuccess = () => {
      const transaction = request.result.transaction('checkpoints', 'readwrite');
      transaction.objectStore('checkpoints').put({ version: 3, campaign: 'autre-jeu', room: 'ailleurs', worlds: [] }, 'player');
      transaction.oncomplete = () => { request.result.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    };
    request.onerror = () => reject(request.error);
  }));
  await page.reload();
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

test('un jeu terminé recommence du début à l’ouverture suivante, au lieu de rouvrir sur sa fin', async ({ page }) => {
  // The light game, with a way out under R-01's start.
  const manifest = JSON.parse(readFileSync('tests/fixtures/jeu-n1/campaign.json', 'utf8')) as { levels: { file: string; bytes: number }[] };
  const level = manifest.levels[0]!;
  const room = JSON.parse(readFileSync(`tests/fixtures/jeu-n1/${level.file}`, 'utf8')) as { spawn: [number, number, number]; entities: { mechanism?: { type: string } }[] };
  const exit = { id: 'sortie', label: 'Sortie', position: [room.spawn[0], 0.02, room.spawn[2]], size: [3, 0.04, 3], color: '#7bd88f', solid: false, mechanism: { type: 'exit', walk: true } };
  const body = JSON.stringify({ ...room, entities: [...room.entities.filter(entity => entity.mechanism?.type !== 'capsule'), exit] });
  level.bytes = Buffer.byteLength(body);
  await page.route('**/game/campaign.json', route => route.fulfill({ json: manifest }));
  await page.route(`**/game/${level.file}`, route => route.fulfill({ contentType: 'application/json', body }));
  await page.goto('./');
  await enterThroughBoot(page);
  await expect(page.locator('[data-end-table]')).toContainText('NIVEAU TERMINÉ', { timeout: 60_000 });
  await page.reload();
  await expect(page.locator('[data-checkpoint]')).toHaveText('Nouvelle partie.');
});

test('les anciens liens du Studio et du Lab mènent sous studio/, avec leur scène', async ({ page }) => {
  await page.goto('./?page=studio&scene=complexe');
  await expect(page).toHaveURL(/\/studio\/\?page=studio&scene=complexe$/);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await page.goto('./#/play');
  await expect(page).toHaveURL(/\/studio\/#\/play$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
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
  await page.goto('./Lab/Camisole');
  await expect(page).toHaveURL(/\/AGI-R\/studio\/\?page=studio&scene=Camisole&edit=1$/);
  await expect(page.locator('[data-scene]')).toHaveValue('camisole');
  // A map taken out of the Lab (greg, 2027-01-01): its old address opens the empty room.
  await page.goto('./lab/noir/');
  await expect(page.locator('[data-scene]')).toHaveValue('vide');
});
