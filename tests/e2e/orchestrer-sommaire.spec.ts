// ORCH-G1 (docs/131, greg 2026-12-21) : le Sommaire de la logique à gauche (niveau, pièces, énigmes,
// feuilles), l'objet choisi dans Construire qui ne grise plus le graphe en arrivant, un clic sans saut.
import { expect, test } from '@playwright/test';
import { selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('Orchestrer · sommaire, arrivée depuis Construire sans grisage, clic sans saut', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator(hooks.atelier.orchestrer)).toBeVisible({ timeout: 20_000 });
  // Un objet choisi dans Construire, puis Orchestrer : rien n'est grisé, l'objet attend dans le sommaire.
  await selectEntity(page, 'rouge-presence');
  await page.locator(hooks.atelier.orchestrer).click();
  const graph = page.locator('[data-logic-graph]');
  await expect(graph.locator('[data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  const summary = page.locator('[data-logic-sommaire]');
  await expect(summary).toBeVisible();
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  await expect(summary.locator('[data-summary-chosen="rouge-presence"]')).toBeVisible();
  // « Voir » éclaire sa chaîne, comme un choix fait dans Orchestrer.
  await summary.locator('[data-summary-object]').click();
  await expect(graph.locator('[data-chosen]')).toHaveCount(1);
  await expect.poll(() => graph.locator('.logic-node[data-dim]').count()).toBeGreaterThan(5);
  await expect(summary.locator('[data-summary-object]')).toHaveCount(0);
  // Une pièce du sommaire s'ouvre en feuille de nœuds (ORCH-G3) ; « Tout le niveau » rend le graphe des liens.
  const all = page.locator('[data-summary="level"]');
  const piece = summary.locator('[data-summary-piece]').first();
  const pieceId = await piece.getAttribute('data-summary-piece');
  await piece.click();
  await expect(piece).toHaveAttribute('aria-current', 'true');
  const sheet = page.locator('[data-sheet-canvas]');
  await expect(sheet).toBeVisible();
  await expect(page.locator(`[data-sheet-tab="piece:${pieceId}"]`)).toHaveAttribute('aria-selected', 'true');
  await expect(sheet.locator('.sheet-node').first()).toBeVisible();
  await all.click();
  await expect(all).toHaveAttribute('aria-current', 'true');
  await expect(sheet).toBeHidden();
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  expect(await graph.locator('[data-graph-lane]').count()).toBeGreaterThan(2);
  // Une énigme (le groupe des réactions) : sa feuille, un onglet de plus.
  const topic = summary.locator('[data-summary-topic="ZIA"]');
  await summary.locator('[data-summary-puzzles] > summary').click();
  await topic.click();
  await expect(topic).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-sheet-tab="topic:ZIA"]')).toHaveAttribute('aria-selected', 'true');
  await expect(sheet.locator('.sheet-node[data-kind="when"]').first()).toBeVisible();
  await all.click();
  // Un clic sur une réaction loin dans le graphe la laisse à l'écran (le graphe ne remonte plus en haut).
  const id = await graph.locator('[data-mixed-line^="reaction:"]').last().getAttribute('data-mixed-line');
  const far = graph.locator(`[data-mixed-line="${id}"]`);
  await far.scrollIntoViewIfNeeded();
  const scroller = page.locator('[data-auto-mixed]');
  const kept = await scroller.evaluate(element => element.scrollTop);
  expect(kept).toBeGreaterThan(200);
  await far.click();
  await expect(far).toHaveAttribute('data-chosen', '');
  await expect(far).toBeInViewport();
});
