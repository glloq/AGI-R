// ORCH-1 à ORCH-4 (docs/125, greg 2026-12-20) : Orchestrer sans plan 2D ni vue 3D au centre, graphe
// en colonnes nommées et en bandes par pièce, couleur et renvoi ↗ par onglet, sélection navigable.
import { expect, test } from '@playwright/test';
import { selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('Orchestrer · en-tête allégé, bandes par pièce, sélection qui reste navigable, renvoi vers ZIA', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  const dock = page.locator('[data-auto-dock]');
  const graph = page.locator('[data-logic-graph]');
  await expect(graph.locator('[data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  // ORCH-1 : ni retour, ni onglet Graphe, ni plan 2D, ni « Vue 3D », ni flèche ; la 3D reste dans l'inspecteur.
  await expect(dock.locator('.auto-views')).toBeHidden();
  await expect(dock.locator('[data-auto-back], [data-auto-collapse]')).toHaveCount(2);
  for (const selector of ['[data-auto-back]', '[data-auto-collapse]']) await expect(dock.locator(selector)).toBeHidden();
  await expect(dock.locator('[data-auto-plan-toggle], [data-auto-camera]')).toHaveCount(0);
  await expect(page.locator('.studio-right .auto-preview .stage')).toBeVisible();
  // ORCH-2 : le volet gauche de Complexe (63 lignes) s'ouvre replié.
  await expect(page.locator('details[data-logic-section][open]')).toHaveCount(0);
  // ORCH-3 : colonnes nommées, une bande par pièce, « Tout le niveau » en tête.
  await expect(graph.locator('.logic-columns')).toContainText('Agit sur');
  const lanes = graph.locator('[data-graph-lane]');
  await expect(lanes.first()).toHaveAttribute('data-graph-lane', '');
  // ORCH-12 : « Tout le niveau » est découpé par énigme ; ces bandes n'ont pas « Seulement cette pièce ».
  await expect(graph.locator('[data-graph-lane="topic:ZIA"]')).toContainText('Tout le niveau · ZIA');
  await expect(graph.locator('[data-graph-lane="topic:ZIA"] [data-graph-lane-only]')).toHaveCount(0);
  expect(await lanes.count()).toBeGreaterThan(2);
  const all = await graph.locator('[data-graph-node]').count();
  // Une bande repliée cache ses nœuds, un second clic les rend.
  await lanes.first().locator('[data-graph-lane-fold]').click();
  await expect.poll(() => graph.locator('[data-graph-node]').count()).toBeLessThan(all);
  await graph.locator('[data-graph-lane-fold=""]').click();
  await expect.poll(() => graph.locator('[data-graph-node]').count()).toBe(all);
  // « Seulement cette pièce » ne garde que sa bande, et revient au niveau entier.
  await graph.locator('[data-graph-lane-only]').first().click();
  await expect(lanes).toHaveCount(1);
  await lanes.first().locator('[data-graph-lane-only]').click();
  await expect.poll(() => graph.locator('[data-graph-node]').count()).toBe(all);
  // ORCH-4 : l'objet choisi éclaire sa chaîne, le reste est grisé mais un clic reste possible.
  await selectEntity(page, 'rouge-presence');
  await expect(graph.locator('[data-chosen]')).toHaveCount(1);
  await expect.poll(() => graph.locator('.logic-node[data-dim]').count()).toBeGreaterThan(5);
  // ORCH-8, ORCH-G7 : la pièce de l'objet, dans la barre, ouvre la feuille de cette pièce ;
  // « Tout le niveau » revient au graphe entier, sans grisage (l'objet attend dans le sommaire) ;
  // « Voir » l'éclaire de nouveau, « Voir tout le niveau » rend tout.
  await page.locator('[data-mixed-piece="rouge"]').click();
  await expect(page.locator('[data-sheet-tab="piece:rouge"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-sheet-canvas] [data-mixed-line="reaction:feuille-rouge-message"]').first()).toBeVisible();
  await page.locator('[data-sheet-tab=""]').click();
  await page.locator('[data-summary-object]').click();
  await page.locator('[data-mixed-all]').click();
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  await expect.poll(() => graph.locator('[data-graph-node]').count()).toBe(all);
  // ORCH-5 : les IA d'un nœud, dans leur couleur (Bleu demande un coup de main).
  await expect(graph.locator('[data-graph-voice="bleu"]').first()).toBeVisible();
  // ORCH-6 : le volet gauche se range aussi par pièce, « Tout le niveau » en tête.
  await page.locator('[data-logic-group="piece"]').click();
  await expect(page.locator('details[data-logic-piece]').first()).toHaveAttribute('data-logic-piece', '');
  expect(await page.locator('details[data-logic-piece]').count()).toBeGreaterThan(2);
  await page.locator('[data-logic-group="type"]').click();
  await expect(page.locator('details[data-logic-section="reaction"]')).toBeVisible();
  // ORCH-7 : sur le graphe, « Focus » est dans la première barre et l'en-tête est replié.
  await expect(dock.locator('[data-mode-bar] [data-auto-focus]')).toBeVisible();
  await expect(dock.locator('.auto-head')).toBeHidden();
  // ORCH-9 : un message cliqué éclaire sa chaîne (le dialogue qui l'envoie, la réaction qui l'attend) ; Échap rend tout.
  const message = graph.locator('[data-mixed-line^="message:"]').first();
  await message.click();
  await expect(message).toHaveAttribute('data-chosen', '');
  await expect(page.locator('[data-mixed-lit]')).toBeVisible();
  await expect.poll(() => graph.locator('.logic-node[data-dim]').count()).toBeGreaterThan(5);
  await graph.locator('[data-mixed-line^="message:"][data-chosen]').press('Escape');
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  await expect(page.locator('[data-mixed-lit]')).toBeHidden();
  // ORCH-11 : les déclencheurs sans objet (début du niveau…) ont leur carte dans « Quand… », reliée à la réaction.
  const start = graph.locator('[data-graph-event="event:level-starts"]');
  await expect(start).toBeVisible();
  await start.click();
  await expect(page.locator('[data-mixed-lit]')).toBeVisible();
  await expect.poll(() => graph.locator('.logic-node[data-dim]').count()).toBeGreaterThan(3);
  await page.locator('[data-mixed-unlit]').click();
  await expect(graph.locator('.logic-node[data-dim]')).toHaveCount(0);
  // Renvoi ↗ ZIA d'une réaction qui lance un dialogue : l'onglet ZIA s'ouvre.
  const chip = graph.locator('[data-mixed-line^="reaction:"] [data-graph-jump="zia"]').first();
  await chip.scrollIntoViewIfNeeded();
  await chip.click();
  await expect(page.locator(hooks.atelier.zia)).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
});
