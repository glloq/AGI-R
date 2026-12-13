// Lot Z-9 (greg 2026-12-12) : l'atelier ZIA prend toute la largeur (plus de vue 3D par défaut) en
// trois colonnes — outils à gauche, travail au centre, réglages à droite — et montre ses lieux sur
// le plan 2D : le réseau de chaque pièce (un clic le change), son terminal, ses haut-parleurs.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('atelier ZIA : pleine largeur, trois colonnes, lieux sur le plan, réseau d’une pièce changé d’un clic', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const shell = page.locator('.studio-shell');
  const dock = page.locator('[data-term-dock]');
  await expect(shell).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  // ZIA opens on her exchanges (ZA-1); a terminal section offers to program the terminal.
  await dock.locator('[data-term-tab="general"]').click();
  await dock.locator('[data-term-template]').selectOption('riddle');
  await dock.locator('[data-term-entity]').selectOption('terminal');
  await dock.locator('[data-term-create-program]').click();
  // The page covers the room: no 3D view beside it.
  const box = (await dock.boundingBox())!;
  expect(box.x).toBeLessThan(40);
  expect(box.width).toBeGreaterThan(1300);
  // Centre: the graph; right: the settings of the node chosen.
  await dock.locator('[data-term-tab="dialogues"]').click();
  const graph = (await dock.locator('.term-graph-box').boundingBox())!;
  expect(graph.height).toBeGreaterThan(400);
  await expect(dock.locator('[data-term-settings]')).toContainText('Sorties');
  // Commands: the list at the centre, the form on the right.
  await dock.locator('[data-term-tab="commands"]').click();
  await expect(dock.locator('[data-term-settings] [data-term-fiche^="commands:"]')).toBeVisible();
  await expect(dock.locator('[data-term-panel] [data-term-sentences="commands"]')).toBeVisible();
  // Her places: the rooms of the plan, her terminal.
  const places = dock.locator('[data-zia-places]');
  await expect(places.locator('[data-zia-place-room]').first()).toBeVisible();
  await expect(places.locator('[data-zia-place="terminal"]')).toHaveCount(1);
  const first = places.locator('[data-zia-place-room]').first();
  await expect(first).toHaveAttribute('data-network', '3');
  await first.click();
  await expect(places.locator('[data-zia-place-room]').first()).toHaveAttribute('data-network', '2');
  await expect(page.locator('[data-term-message]')).toContainText('moyen');
  await page.screenshot({ path: test.info().outputPath('zia-atelier.png') });
  // Undone with the room's history.
  await page.keyboard.press('Control+z');
  await expect(places.locator('[data-zia-place-room]').first()).toHaveAttribute('data-network', '3');
  // « Salle 3D » brings the room back on the left.
  await dock.locator('[data-term-wide]').click();
  await expect(shell).toHaveAttribute('data-terminals', 'room');
  expect((await dock.boundingBox())!.x).toBeGreaterThan(300);
});

// Lot Z-10 (greg, réponse 483) : ses répliques types, réutilisables, réécrites ou ajoutées pour le
// niveau, puis posées dans une conversation avec le bloc « ZIA répond ».
test('répliques de ZIA : les siennes, une réécrite, une nouvelle, puis « ZIA répond » dans le graphe', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const dock = page.locator('[data-term-dock]');
  // ZIA opens on her exchanges (ZA-1); a terminal section offers to program the terminal.
  await dock.locator('[data-term-tab="general"]').click();
  await dock.locator('[data-term-template]').selectOption('riddle');
  await dock.locator('[data-term-entity]').selectOption('terminal');
  await dock.locator('[data-term-create-program]').click();
  await dock.locator('[data-term-tab="replies"]').click();
  const cards = dock.locator('[data-zia-reply]');
  for (const id of ['yes', 'no', 'angry', 'sulk', 'direction', 'big-z']) await expect(dock.locator(`[data-zia-reply="${id}"]`)).toBeVisible();
  // Hers: her lines in each tone, read only; « Réécrire » copies them into the level.
  await dock.locator('[data-zia-reply="big-z"]').click();
  const settings = dock.locator('[data-term-settings]');
  await expect(settings.locator('[data-zia-reply-fiche="big-z"]')).toContainText('BIG Z');
  await settings.locator('[data-zia-reply-rewrite]').click();
  await expect(dock.locator('[data-zia-reply="big-z"]')).toContainText('réécrite');
  const lines = settings.locator('[data-zia-reply-lines]');
  await lines.fill('Pas moi : le formulaire de BIG Z.\nBIG Z vérifie, pas moi.');
  await lines.blur();
  await expect(dock.locator('[data-zia-reply="big-z"]')).toContainText('BIG Z vérifie');
  // A new one of the level.
  const before = await cards.count();
  await dock.locator('[data-zia-reply-add]').click();
  await expect(cards).toHaveCount(before + 1);
  await settings.getByLabel('Nom de la réplique').fill('Bien vu');
  await settings.getByLabel('Nom de la réplique').blur();
  await expect(dock.locator('[data-zia-reply="replique"]')).toContainText('Bien vu');
  // In a conversation: « ZIA répond », the reply chosen among hers and the level's.
  await dock.locator('[data-term-tab="dialogues"]').click();
  await dock.getByLabel('Type du nouveau nœud').selectOption('zia');
  await dock.locator('[data-term-add-node]').click();
  const say = settings.getByLabel('Réplique type');
  await expect(say).toBeVisible();
  await say.selectOption('replique');
  await expect(dock.locator('.term-graph-box')).toContainText('replique');
  await page.screenshot({ path: test.info().outputPath('zia-repliques.png') });
});

test('échanges de ZIA (ZA-1, ZA-2) : un échange créé, sa phrase, une question oui/non et sa suite, un modèle en un clic', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const dock = page.locator('[data-term-dock]');
  await expect(dock.locator('[data-term-tab="exchanges"]')).toHaveAttribute('aria-current', 'true');
  // A new exchange: one line, edited in place.
  await dock.locator('[data-zia-add-exchange]').click();
  const thread = dock.locator('[data-zia-thread]');
  await expect(thread.locator('[data-zia-text]')).toHaveValue('Bonjour, R-01.');
  await thread.locator('[data-zia-text]').fill('Salut, petit robot.');
  await thread.locator('[data-zia-text]').blur();
  await expect(dock.locator('[data-zia-phone]')).toContainText('Salut, petit robot.');
  // A yes/no question: two buttons, each leading to ZIA's reply (listed under the exchange).
  await dock.locator('[data-zia-add-question]').click();
  await expect(thread.locator('[data-zia-answer]')).toHaveCount(2);
  await expect(dock.locator('[data-zia-exchange]')).toHaveCount(3);
  await thread.locator('[data-zia-follow]').first().click();
  await expect(thread.locator('[data-zia-text]')).toHaveValue('Parfait !');
  // ZA-5: the arrows go through the list of exchanges.
  await dock.locator('[data-zia-exchange][aria-current="true"]').focus();
  await page.keyboard.press('ArrowUp');
  await expect(thread.locator('[data-zia-text]').first()).toHaveValue('Salut, petit robot.');
  await expect(dock.locator('[data-zia-exchange][aria-current="true"]')).toBeFocused();
  // A template in one click opens as an exchange.
  await dock.locator('[data-term-tab="templates"]').click();
  await dock.locator('[data-zia-template="sulk"]').click();
  await expect(dock.locator('[data-term-tab="exchanges"]')).toHaveAttribute('aria-current', 'true');
  await expect(thread.locator('[data-zia-text]').first()).toHaveValue('Je te suis utile, au moins ?');
  // Undo: one step per change.
  await page.keyboard.press('Control+z');
  await expect(dock.locator('[data-zia-exchange]')).toHaveCount(3);
});

test('mots-clés de ZIA (ZA-3) : les courants en un clic, une phrase essayée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const dock = page.locator('[data-term-dock]');
  await dock.locator('[data-term-tab="keywords"]').click();
  await dock.locator('[data-zia-common-keywords]').click();
  await expect(dock.locator('[data-zia-keyword]')).toHaveCount(21);
  await dock.locator('[data-zia-keyword-try]').fill('Merci ZIA');
  await expect(dock.locator('[data-zia-keyword-result]')).toContainText('mot-clé « merci »');
  // ZA-6: a conversation as the player: insults escalate (one answer each, in turn).
  for (const text of ['nul', 'idiot', 'crétin']) {
    await dock.locator('[data-zia-keyword-try]').fill(text);
    await dock.locator('[data-zia-keyword-try]').press('Enter');
  }
  await expect(dock.locator('[data-zia-keyword-log]')).toContainText('Encore une et je boude.');
  await expect(dock.locator('.zia-trial-state')).toContainText('Affection 20');
  await dock.locator('[data-zia-keyword-try]').fill('rien à voir');
  await expect(dock.locator('[data-zia-keyword-result]')).toContainText('aucun mot-clé');
  // A code in one click: the exact words, and a message to the logic.
  await dock.locator('[data-zia-add-code]').click();
  await expect(dock.locator('[data-zia-keyword-match="code"]')).toHaveValue('code');
  await dock.locator('[data-zia-keyword-try]').fill('1234');
  await expect(dock.locator('[data-zia-keyword-result]')).toContainText('code-accepte');
});

test('humeurs et affection (ZA-4) : ses visages, une bulle qui fait monter l’affection, le résumé la montre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const dock = page.locator('[data-term-dock]');
  await dock.locator('[data-zia-add-exchange]').click();
  await dock.locator('[data-zia-affection="0"]').selectOption('10');
  await dock.locator('[data-term-tab="moods"]').click();
  await expect(dock.locator('[data-zia-mood-card]')).toHaveCount(9);
  await expect(dock.locator('[data-zia-affection-summary]')).toContainText('♥ +10');
});
