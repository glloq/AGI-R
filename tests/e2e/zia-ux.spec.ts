// Lots ZUX (docs/126, greg 2026-12-20) : l'onglet ZIA plus simple à utiliser. ZUX-1 : le graphe
// s'ouvre lisible, zoom ± en bas à droite, double clic = un message, Ctrl+D copie, Suppr retire.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1366, height: 768 } });

test('ZUX-1 : graphe lisible à 1366 px, zoom, double clic, copie et retrait au clavier', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Graphe lisible' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  // Opened readable: never under 85 %.
  const zoom = page.locator('[data-dlg-zoom]');
  await expect.poll(async () => parseInt(await zoom.textContent() ?? '0', 10)).toBeGreaterThanOrEqual(85);
  const before = parseInt(await zoom.textContent() ?? '0', 10);
  await page.locator('[data-dlg-zoom-in]').click();
  await expect.poll(async () => parseInt(await zoom.textContent() ?? '0', 10)).toBeGreaterThan(before);
  await zoom.click();
  await expect(zoom).toHaveText('100 %');
  // A double click on the background: a message there, chosen.
  const box = (await graph.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height - 60);
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  const made = await page.locator('[data-dlg-inspector]').getAttribute('data-dlg-inspector');
  expect(made).toMatch(/^message-/);
  // The chosen node has the keyboard: Ctrl+D copies it, Suppr takes the copy away, Échap un-chooses.
  await page.keyboard.press('Control+d');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await page.keyboard.press('Delete');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await graph.locator(`[data-dlg-node="${made}"]`).click();
  await page.locator('[data-dlg-tool-copy]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-dlg-dialogue]')).toBeVisible();
  // Ranger puts the moved nodes back in columns (one undo step).
  await expect(page.locator('[data-dlg-tool-tidy]')).toBeEnabled();
  await page.locator('[data-dlg-tool-tidy]').click();
  await expect(page.locator('[data-dlg-tool-tidy]')).toBeDisabled();
});
