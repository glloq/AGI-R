// Lot DG-2 (docs/98, greg 2026-12-17) : l'onglet ZIA montre les dialogues des IA en nœuds ;
// Automatiser les lance. Un dialogue par onglet, ses nœuds reliés en glissant une sortie.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('onglet ZIA, Dialogues : créer un dialogue, ajouter une question, relier, régler, annuler', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Dialogues' }, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await expect(page.locator('[data-dlg-add]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-dlg-new-who]').selectOption('gris');
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(3);
  await expect(page.locator('[data-dlg-tab]')).toHaveCount(1);
  // Choose the message, then add a question after it: it takes the place before the end.
  await graph.locator('[data-dlg-node="message"]').click();
  await expect(page.locator('[data-dlg-inspector="message"]')).toBeVisible();
  await page.locator('[data-dlg-palette-add="choice"]').click();
  await expect(graph.locator('[data-dlg-node]')).toHaveCount(4);
  await expect(graph.locator('[data-dlg-edge="message:next"]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-inspector="question"]')).toBeVisible();
  await expect(graph.locator('[data-dlg-edge="question:choice.0"]')).toHaveCount(1);
  // Drag the free output « Non » onto the end node.
  const port = graph.locator('[data-dlg-out="question:choice.1"]');
  const end = graph.locator('[data-dlg-node="fin"] rect').first();
  const from = (await port.boundingBox())!;
  const to = (await end.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 30, to.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(graph.locator('[data-dlg-edge="question:choice.1"]')).toHaveCount(1);
  // The answer « Oui » sends a message to the logic.
  await page.locator('[data-dlg-inspector="question"] [data-term-key="dlg-send-choice.0"]').fill('dit-oui');
  await page.locator('[data-dlg-inspector="question"] [data-term-key="dlg-send-choice.0"]').press('Tab');
  await expect(page.locator('[data-dlg-out="question:choice.0"]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-node="question"] .dlg-out-label').first()).toContainText('✉');
  // Nothing chosen: the dialogue's settings say what it sends.
  await page.keyboard.press('Escape');
  const box = (await graph.boundingBox())!;
  await page.mouse.click(box.x + box.width - 20, box.y + box.height - 20);
  await expect(page.locator('[data-dlg-dialogue]')).toContainText('dit-oui');
  await page.screenshot({ path: test.info().outputPath('zia-dialogues.png') });
  // One undo step takes the message back.
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-dlg-dialogue]')).not.toContainText('dit-oui');
});
