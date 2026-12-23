// Lots ZN (docs/166, greg 2026-12-23) : nœuds de logique, mots reconnus et vue globale de l'onglet ZIA.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1366, height: 768 } });
const room = (title: string, dialogues?: unknown) => ({ ...JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8')), title, ...(dialogues ? { dialogues } : {}) });

test('ZN : un outil par canal, boucle et réseau posés tout reliés, si → sinon si', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, room('Logique'), { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  await page.locator('[data-dlg-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  const nodes = graph.locator('[data-dlg-node]');
  await expect(nodes).toHaveCount(3);
  await graph.locator('[data-dlg-node="message"]').click();
  await page.locator('[data-dlg-palette-add="say-phone"]').click();
  await expect(graph.locator('[data-dlg-node="message-2"]')).toHaveAttribute('data-dlg-look', 'phone');
  // A loop comes with its turn, that comes back to it.
  await page.locator('[data-dlg-palette-add="loop"]').click();
  await expect(nodes).toHaveCount(6);
  await expect(graph.locator('[data-dlg-edge="tour:next"]')).toHaveAttribute('data-dlg-to', 'boucle');
  await page.locator('[data-dlg-inspector="boucle"] [data-term-key="dlg-loop-times"]').fill('5');
  await page.locator('[data-dlg-inspector="boucle"] [data-term-key="dlg-loop-times"]').press('Tab');
  await expect(graph.locator('[data-dlg-node="boucle"]')).toContainText('répète 5 fois');
  await graph.locator('[data-dlg-node="depart"]').click();
  await page.locator('[data-dlg-palette-add="net"]').click();
  await expect(nodes).toHaveCount(10);
  await expect(graph.locator('[data-dlg-look="speaker"]')).toHaveCount(1);
  // « Si » becomes « Cas » with « + Sinon si ».
  await page.locator('[data-dlg-palette-add="if"]').click();
  await page.locator('[data-dlg-to-cases]').click();
  await expect(graph.locator('[data-dlg-node="condition"]')).toHaveAttribute('data-dlg-look', 'cases');
  await expect(graph.locator('[data-dlg-node="condition"] .dlg-out-label')).toHaveText(['si', 'sinon si', 'sinon']);
  // From afar, the sign and the one thing that matters.
  await page.locator('[data-dlg-fit]').click();
  for (let i = 0; i < 4; i++) await page.locator('[data-dlg-zoom-out]').click();
  await expect(graph).toHaveClass(/is-far/);
  await expect(graph.locator('[data-dlg-node="boucle"] .dlg-far')).toContainText('× 5');
});

test('ZN : mots reconnus sans accents, plusieurs réponses au hasard, une phrase à essayer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, room('Mots', [{ id: 'mots', label: 'Mots', nodes: [
    { kind: 'start', id: 'depart', at: [0, 0], next: 'q' },
    { kind: 'typed', id: 'q', at: [240, 0], text: 'Où ?', outs: [{ label: 'cœur', words: ['cœur'], next: 'un' }] },
    { kind: 'say', id: 'un', at: [520, 0], channel: 'phone', text: 'Réponse un.' },
    { kind: 'say', id: 'deux', at: [520, 160], channel: 'phone', text: 'Réponse deux.' }] }]), { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await graph.locator('[data-dlg-node="q"]').click();
  const panel = page.locator('[data-dlg-inspector="q"]');
  await panel.locator('[data-term-key="dlg-words-0"]').fill('CŒUR, Été');
  await panel.locator('[data-term-key="dlg-words-0"]').press('Tab');
  await expect(panel.locator('[data-term-key="dlg-words-0"]')).toHaveValue('coeur, ete');
  await panel.locator('[data-term-key="dlg-family-0"]').selectOption('oui');
  await expect(graph.locator('[data-dlg-node="q"] .dlg-out-detail')).toContainText('coeur, ete, #Oui');
  await panel.locator('[data-dlg-try]').fill('Vive L’ÉTÉ !');
  await expect(panel.locator('[data-dlg-try-out]')).toContainText('→ cœur');
  // A second node dragged on the same answer: one of the two, at random.
  const from = (await graph.locator('[data-dlg-out="q:out.0"]').boundingBox())!;
  const to = (await graph.locator('[data-dlg-node="deux"] rect').first().boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 30, { steps: 6 });
  await page.mouse.up();
  await expect(graph.locator('[data-dlg-edge="q:out.0"]')).toHaveCount(2);
  await expect(graph.locator('[data-dlg-node="q"]')).toContainText('🎲 2');
  await panel.locator('[data-term-key="dlg-vary-out.0"]').selectOption('order');
  await panel.locator('[data-dlg-answer-drop="un"]').click();
  await expect(graph.locator('[data-dlg-edge="q:out.0"]')).toHaveCount(1);
});
