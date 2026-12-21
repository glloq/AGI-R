// ORCH-G1 (docs/131, greg 2026-12-21) : le Sommaire de la logique à gauche (niveau, pièces, énigmes,
// feuilles), l'objet choisi dans Construire qui ne grise plus le graphe en arrivant, un clic sans saut.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';
import { hooks } from './ui';

test('Orchestrer · sommaire, arrivée depuis Construire sans grisage, clic sans saut', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator(hooks.atelier.orchestrer)).toBeVisible({ timeout: 20_000 });
  // Un objet choisi dans Construire, puis Orchestrer : rien n'est grisé, l'objet attend dans le sommaire.
  await selectEntity(page, 'caisse');
  await page.locator(hooks.atelier.orchestrer).click();
  const graph = page.locator('[data-logic-graph]');
  await expect(graph.locator('[data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  const summary = page.locator('[data-logic-sommaire]');
  await expect(summary).toBeVisible();
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  await expect(summary.locator('[data-summary-chosen="caisse"]')).toBeVisible();
  // « Voir » éclaire sa chaîne, comme un choix fait dans Orchestrer.
  await summary.locator('[data-summary-object]').click();
  await expect(graph.locator('[data-chosen]')).toHaveCount(1);
  await expect.poll(() => graph.locator('.logic-node[data-dim]').count()).toBeGreaterThan(5);
  await expect(summary.locator('[data-summary-object]')).toHaveCount(0);
  // Une pièce du sommaire ne garde que sa bande ; « Tout le niveau » rend tout, sans grisage.
  const all = page.locator('[data-summary="level"]');
  const piece = summary.locator('[data-summary-piece]').first();
  await piece.click();
  await expect(piece).toHaveAttribute('aria-current', 'true');
  await expect(graph.locator('[data-graph-lane]')).toHaveCount(1);
  await all.click();
  await expect(all).toHaveAttribute('aria-current', 'true');
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  expect(await graph.locator('[data-graph-lane]').count()).toBeGreaterThan(2);
  // Une énigme (le groupe des réactions) ne montre que ses réactions et ce qu'elles partagent.
  const before = await graph.locator('[data-graph-node]').count();
  const topic = summary.locator('[data-summary-topic="ZIA"]');
  await topic.click();
  await expect(topic).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => graph.locator('[data-graph-node]').count()).toBeLessThan(before);
  await expect(graph.locator('[data-mixed-line^="reaction:"]').first()).toBeVisible();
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
