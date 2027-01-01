// ORCH-G3 (docs/131, greg 2026-12-21) : les feuilles de logique en onglets, chacune une toile de nœuds
// qui se lit Quand → Seulement si → Faire ; un clic ouvre la fiche, deux clics la donnent en grand.
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';

test.beforeEach(({ page }) => schemaMode(page));

test('Orchestrer · feuille d’une pièce en nœuds, onglets, zoom, nœud déplacé puis rangé', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-graph] [data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  // Trois onglets fixes (Vue d'ensemble, Parcours du joueur, Tout le niveau ; la ligne de la perceuse a quitté Complexe, COMPLEXE-7) tant qu'aucune feuille n'est ouverte (ORCH-G6).
  await expect(page.locator('[data-sheet-tabs] [data-sheet-tab]')).toHaveCount(3);
  await expect(page.locator('[data-sheet-tab=""]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-summary-piece="accueil"]').click();
  const sheet = page.locator('[data-sheet-canvas]');
  await expect(sheet).toBeVisible();
  // La chaîne du bouton de la salle rouge (posé dans l'Accueil) : Quand, Seulement si, Faire, de gauche à droite.
  await expect(sheet.locator('[data-sheet-node="reaction:bouton-rouge/when/0"]')).toContainText('Bouton de la salle rouge');
  const x = async (kind: string) => (await sheet.locator(`[data-sheet-node="reaction:bouton-rouge/${kind}"]`).boundingBox())!.x;
  const [a, b, c] = [await x('when/0'), await x('if'), await x('do')];
  expect(a).toBeLessThan(b);
  expect(b).toBeLessThan(c);
  expect(await sheet.locator('.sheet-wires path').count()).toBeGreaterThan(1);
  // Un clic : la fiche sous la feuille ; deux clics : en grand.
  const act = sheet.locator('[data-sheet-node="reaction:bouton-rouge/do"]');
  await act.click();
  await expect(page.locator('.auto-reaction-slot [data-rx-sentence]')).toContainText('La salle rouge');
  await expect(act).toHaveAttribute('data-chosen', '');
  // Deux clics rapprochés (moins de 600 ms) : un double clic à part, car sur une machine lente les attentes ci-dessus durent plus.
  await page.waitForTimeout(700);
  await act.dblclick();
  await expect(page.locator('.auto-reaction-slot')).toHaveAttribute('data-full', '');
  await page.locator('[data-auto-reaction-close]').click();
  // Zoom : − puis la taille réelle.
  const zoom = sheet.locator('[data-sheet-zoom]');
  const before = await zoom.textContent();
  await sheet.locator('[data-sheet-zoom-out]').click();
  await expect(zoom).not.toHaveText(before!);
  // Un nœud glissé garde sa place ; « Ranger » le remet dans sa colonne.
  const node = sheet.locator('[data-sheet-node="reaction:bouton-rouge/if"]');
  const start = (await node.boundingBox())!;
  await page.mouse.move(start.x + 20, start.y + 8);
  await page.mouse.down();
  await page.mouse.move(start.x + 80, start.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await node.boundingBox())!.y).toBeGreaterThan(start.y + 40);
  await sheet.locator('[data-sheet-tidy]').click();
  await expect.poll(async () => Math.round((await node.boundingBox())!.x)).toBe(Math.round(start.x));
  // Une seconde feuille : un onglet de plus ; fermer un onglet rend le graphe des liens.
  await page.locator('[data-summary-puzzles] > summary').click();
  await page.locator('[data-summary-topic="ZIA"]').click();
  await expect(page.locator('[data-sheet-tab]')).toHaveCount(5);
  await page.locator('[data-sheet-tab-close="topic:ZIA"]').click();
  await page.locator('[data-sheet-tab-close="piece:accueil"]').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-logic-graph]')).toBeVisible();
});

test('Orchestrer · une porte de la feuille mène à l’autre bout du message (ORCH-G4)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-graph] [data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  // Salle rouge : R-01 qui entre prévient Bleu par un message, attendu hors de la pièce (énigme « Portes »).
  await page.locator('[data-summary-piece="rouge"]').click();
  const sheet = page.locator('[data-sheet-canvas]');
  const door = sheet.locator('[data-sheet-node="reaction:feuille-rouge-message/do"] [data-sheet-door="reaction:feuille-bleu-repond"]');
  await expect(door).toContainText('rouge-visitee');
  await door.click();
  await expect(page.locator('[data-sheet-tab="topic:Portes"]')).toHaveAttribute('aria-selected', 'true');
  await expect(sheet.locator('[data-sheet-node="reaction:feuille-bleu-repond/when/0"]')).toHaveAttribute('data-chosen', '');
  // Dans l'énigme « Portes », les deux chaînes sont sur la feuille : un fil de message, plus de porte.
  await expect(sheet.locator('.sheet-wires path[data-kind="message"]')).toHaveCount(1);
  await expect(sheet.locator('[data-sheet-door="reaction:feuille-rouge-message"]')).toHaveCount(0);
});

test('Orchestrer · la palette d’une feuille ajoute un compteur, marqué Σ, à la feuille (ORCH-G5)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-graph] [data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-summary-sheet="f-salle-rouge"]').click();
  const sheet = page.locator('[data-sheet-canvas]');
  await expect(page.locator('[data-sheet-tab="sheet:f-salle-rouge"]')).toHaveAttribute('aria-selected', 'true');
  const before = await sheet.locator('[data-sheet-node][data-kind="do"]').count();
  await sheet.locator('[data-sheet-palette] [data-sheet-make^="model:"]', { hasText: 'Compteur' }).click();
  // Le compteur est fait de vraies réactions (compter, puis agir à trois), ajoutées à la feuille auteur.
  await expect(sheet.locator('[data-sheet-node][data-kind="do"]')).toHaveCount(before + 2);
  await expect(sheet.locator('[data-sheet-calc="count"]')).toHaveCount(2);
});
