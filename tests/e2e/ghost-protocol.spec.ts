// Ghost Protocol (docs/29-ghost-protocol.md) : anciens codes, archives statiques jamais chargées.
import { expect, test, type Page } from '@playwright/test';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Salle JSON' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('un ancien code reçoit le message du niveau ; aucune requête vers les archives', async ({ page }) => {
  const archives: string[] = [];
  page.on('request', request => { if (request.url().includes('/archives/')) archives.push(request.url()); });
  await page.goto('./?page=sandbox&scene=archives');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Terminal du relais');
  await page.keyboard.press('e');
  const terminal = page.getByRole('dialog', { name: 'Terminal du relais' });
  const answer = terminal.getByLabel('Réponse');
  const result = terminal.locator('[data-answer-result]');
  await answer.fill('r01-b2-alpha');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(result).toHaveText('Code d’une ancienne installation : ce relais a été remplacé depuis. Le bon code est dans cette salle.');
  await expect(page.locator('[data-trace]')).not.toContainText('indicator · actif');
  await answer.fill('vert');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(result).toHaveText('Réponse acceptée.');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  // Another scene, then back: still nothing requested from the archives.
  await page.goto('./?page=sandbox&scene=switch');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  expect(archives).toEqual([]);
  // The archive is a published static file: reachable by hand, unrelated to the game.
  const response = await page.request.get('./archives/r01/maintenance/relais-b2.txt');
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('R01-B2-ALPHA');
});

test('Studio : Ghost Protocol se règle dans Niveau et les anciens codes dans le terminal', async ({ page }) => {
  await page.goto('./?page=studio&scene=archives');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Niveau', exact: true }).click();
  const block = page.locator('[data-level-ghost]');
  await expect(block).toContainText('Terminaux configurés : Terminal du relais.');
  await block.getByLabel('Activer pour ce niveau').uncheck();
  const room = await downloadRoom(page);
  expect(room.settings.ghostProtocol.enabled).toBe(false);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'terminal').mechanism.ghost.answers).toEqual(['R01-B2-ALPHA', 'RELAIS-7741']);
});
