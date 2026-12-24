// ORCH-CLAIR (docs/174, greg 2026-12-24) : les réglages d'une réaction au centre. Dans « Schéma », la
// fiche s'ouvre sous les nœuds ; « Agrandir » (ou deux clics sur la réaction) lui donne tout le centre.
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';

test('Orchestrer · schéma : la fiche sous les nœuds, puis en grand', async ({ page }) => {
  test.setTimeout(90_000);
  await schemaMode(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  const graph = page.locator('[data-logic-graph]');
  const node = graph.locator('[data-mixed-line="reaction:bouton-rouge"]');
  await expect(node).toBeVisible({ timeout: 20_000 });
  await node.click();
  const slot = page.locator('.auto-body .auto-reaction-slot');
  await expect(slot).toBeVisible();
  await expect(slot).toContainText('Bouton de la salle rouge');
  await expect(node).toBeVisible();
  // Deux clics à moins de 0,6 s : un runner lent peut les espacer davantage, on les refait alors.
  await expect(async () => {
    await node.dblclick();
    await expect(slot).toHaveAttribute('data-full', '', { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(graph).toBeHidden();
  // Trois blocs pleine largeur, l'un sous l'autre : Quand, Seulement si, Faire.
  const box = async (block: string) => (await slot.locator(`.rx-block[data-block="${block}"]`).boundingBox())!;
  const [when, only, act] = [await box('when'), await box('if'), await box('do')];
  expect(when.y).toBeLessThan(only.y);
  expect(only.y).toBeLessThan(act.y);
  expect(when.width).toBeGreaterThan(500);
  expect(Math.abs(when.width - act.width)).toBeLessThan(4);
  const text = slot.locator('.rx-block[data-block="do"] input[type="text"]').first();
  await text.fill('La salle rouge est ouverte.');
  await text.press('Enter');
  await expect(slot.locator('[data-rx-sentence]')).toContainText('La salle rouge est ouverte.');
  // Échap rend le schéma ; le bouton aussi.
  await slot.locator('[data-auto-reaction-big]').focus();
  await page.keyboard.press('Escape');
  await expect(graph).toBeVisible();
  await slot.locator('[data-auto-reaction-big]').click();
  await expect(graph).toBeHidden();
  await slot.locator('[data-auto-reaction-big]').click();
  await expect(graph).toBeVisible();
});
