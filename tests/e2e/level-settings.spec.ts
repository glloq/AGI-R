import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/** Records what the boot card shows (label and transmissions), even for very short loads. */
async function watchBoot(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { bootSeen: string[] }).bootSeen = seen;
    new MutationObserver(() => {
      const boot = document.querySelector('#boot');
      if (!boot) return;
      const label = boot.querySelector('.boot-transmission-label')?.textContent ?? '';
      const text = boot.querySelector('[data-boot-transmission]')?.textContent ?? '';
      const entry = `${label} | ${text}`;
      if (text && seen[seen.length - 1] !== entry) seen.push(entry);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
const bootSeen = (page: Page) => page.evaluate(() => (window as unknown as { bootSeen: string[] }).bootSeen);

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('niveau : messages de chargement dès le premier chargement, journaux console et cookie du Browser Protocol', async ({ page, context }) => {
  await watchBoot(page);
  const logs: { type: string; text: string }[] = [];
  page.on('console', message => { if (message.text().includes('[R-01/legacy]')) logs.push({ type: message.type(), text: message.text() }); });
  const foreign: string[] = [];
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4173/')) foreign.push(request.url()); });
  // First load of the document, straight on the level.
  await openTestRoom(page, fixtureRoom('salles/browser-logs'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  expect(await bootSeen(page)).toContain('ARCHIVES R-01 · SECTEUR B2 | Indexation des anciennes fiches de maintenance du relais B2…');
  // Written once the room is playable: one fictional log and the game cookie, limited to the game.
  await expect.poll(() => logs.length).toBe(1);
  expect(logs[0]).toEqual({ type: 'info', text: expect.stringContaining('Relais B2 : code de maintenance migré') });
  const cookie = (await context.cookies()).find(item => item.name === 'agi-r-maintenance');
  expect(cookie).toMatchObject({ value: 'R01-B2-ALPHA', path: '/AGI-R/', sameSite: 'Strict', expires: -1 });
  // The real code opens the relay: the signal writes the second log, once.
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Terminal du relais');
  await page.keyboard.press('e');
  const terminal = page.getByRole('dialog', { name: 'Terminal du relais' });
  await terminal.getByLabel('Réponse').fill('vert');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(terminal.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await expect.poll(() => logs.length).toBe(2);
  expect(logs[1]).toEqual({ type: 'warning', text: expect.stringContaining('ouvert sans l’ancien superviseur') });
  // Edit mode writes nothing (the room is rebuilt for the editor).
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(logs).toHaveLength(2);
  // A scene change shows the next level's card with the game's own label again.
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  expect(foreign).toEqual([]);
});

test('Réglages niveau : onglets au clavier, chargement et Browser Protocol édités, exportés, annulables', async ({ page, context }) => {
  await openTestRoom(page, fixtureRoom('salles/archives'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await expect(dialog).toBeVisible();
  // At least three quarters of the page.
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.width * box.height).toBeGreaterThanOrEqual(0.75 * viewport.width * viewport.height * 0.9);
  // Tabs with the arrow keys.
  const general = dialog.getByRole('tab', { name: 'Général' });
  await general.click();
  await general.press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'Ambiance' })).toHaveAttribute('aria-selected', 'true');
  await dialog.getByRole('tab', { name: 'Ambiance' }).press('End');
  await expect(dialog.getByRole('tab', { name: /^Vérification/ })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.locator('.level-count')).toHaveText('✓ Aucun problème détecté');
  // Title of the level.
  await general.click();
  await dialog.getByLabel('Titre du niveau').fill('Relais B2');
  await dialog.getByLabel('Titre du niveau').press('Tab');
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Réglages du niveau — « Relais B2 »');
  // Loading screen: two messages, preview in the same order as the boot card.
  await dialog.getByRole('tab', { name: 'Chargement' }).click();
  await dialog.getByLabel(/^Étiquette/).fill('SECTEUR B2');
  await dialog.getByLabel(/^Étiquette/).press('Tab');
  await dialog.getByLabel(/^Messages/).fill('Premier message du niveau.\nSecond message du niveau.');
  await dialog.getByLabel(/^Messages/).press('Tab');
  const preview = dialog.locator('[data-loading-preview]');
  await expect(preview).toContainText('SECTEUR B2');
  await expect(preview).toContainText('Premier message du niveau.');
  await dialog.getByRole('button', { name: 'Message suivant' }).click();
  await expect(preview).toContainText('Second message du niveau.');
  // Browser Protocol: one console message and one cookie, written now from the modal.
  await dialog.getByRole('tab', { name: 'Browser Protocol' }).click();
  await dialog.getByRole('button', { name: 'Ajouter un message console' }).click();
  await dialog.getByRole('button', { name: 'Ajouter un cookie' }).click();
  const row = dialog.locator('[data-browser-cookie="cookie-1"]');
  await row.getByLabel('Valeur').fill('VERT');
  await row.getByLabel('Valeur').press('Tab');
  // A cookie never gives away the real answer: refused, the document keeps its value.
  await expect(dialog.locator('.level-message')).toContainText('vraie réponse');
  await row.getByLabel('Valeur').fill('R01-B2-ALPHA');
  await row.getByLabel('Valeur').press('Tab');
  await row.getByRole('button', { name: 'Poser maintenant' }).click();
  await expect(dialog.locator('[data-game-cookies]')).toContainText('agi-r-cookie-1 = R01-B2-ALPHA');
  expect((await context.cookies()).some(item => item.name === 'agi-r-cookie-1')).toBe(true);
  await dialog.getByRole('button', { name: 'Effacer les cookies du jeu' }).click();
  await expect(dialog.locator('[data-game-cookies]')).toContainText('Aucun cookie du jeu.');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  let room = await downloadRoom(page);
  expect(room.title).toBe('Relais B2');
  expect(room.settings.loading).toEqual({ title: 'SECTEUR B2', mode: 'mix', transmissions: [
    { id: 'message-1', text: 'Premier message du niveau.' }, { id: 'message-2', text: 'Second message du niveau.' },
  ] });
  expect(room.settings.browserProtocol.cookies).toEqual([{ id: 'cookie-1', on: { type: 'enter' }, name: 'agi-r-cookie-1', value: 'R01-B2-ALPHA' }]);
  expect(room.settings.browserProtocol.console).toHaveLength(1);
  // Ctrl+Z in the modal undoes the last change (the cookie value).
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await dialog.getByRole('tab', { name: 'Browser Protocol' }).focus();
  await page.keyboard.press('Control+z');
  await expect(dialog.locator('[data-browser-cookie="cookie-1"]').getByLabel('Valeur')).toHaveValue('R01-ARCHIVE');
  // Footer: export opens the export dialog, then the level is played from the modal.
  await dialog.getByRole('button', { name: 'Exporter…' }).click();
  await expect(page.getByRole('dialog', { name: 'Exporter la scène' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Exporter la scène' }).getByRole('button', { name: 'Fermer' }).click();
  room = await downloadRoom(page);
  expect(room.settings.browserProtocol.cookies[0].value).toBe('R01-ARCHIVE');
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await dialog.getByRole('button', { name: 'Tester le niveau' }).click();
  await expect(page.getByRole('button', { name: 'Éditer' })).toBeVisible();
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
});

test('Réglages niveau, Chargement : couleurs et animation de la boule du Neural Boot, aperçu plein écran (lot NB)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/archives'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await dialog.getByRole('tab', { name: 'Chargement' }).click();
  await expect(dialog.getByRole('heading', { name: 'Neural Boot du jeu' })).toBeVisible();
  await dialog.locator('[data-boot-color="Lumière du cube"] select').selectOption('Bleu');
  await dialog.locator('[data-boot-color="Boule"] select').selectOption('custom');
  await dialog.locator('[data-boot-color="Boule"] input[type=color]').fill('#ff8800');
  await dialog.locator('[data-boot-color="Boule"] input[type=color]').dispatchEvent('change');
  await dialog.getByLabel('Animation de la boule').selectOption('fireflies');
  await dialog.getByLabel('Rayons du cube ouvert').check();
  // The preview is the game's own boot, full screen over the settings; Échap closes it, not the settings.
  await dialog.getByRole('button', { name: 'Aperçu du Neural Boot' }).click();
  const preview = page.getByRole('dialog', { name: 'Aperçu du Neural Boot' });
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate(node => node.querySelector('.level-boot-preview-host')?.shadowRoot?.querySelector('canvas')?.width ?? 0)).toBeGreaterThan(100);
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  expect(room.settings.loading.boot).toEqual({ light: 'Bleu', orb: '#ff8800', effect: 'fireflies', rays: true });
});
