// ORCH-G2 (docs/131, greg 2026-12-21) : « Quand / Faire », la fiche d'une réaction en grand au-dessus
// du graphe, en trois colonnes (Quand, Seulement si, Faire) ; deux clics sur la réaction l'ouvrent.
import { expect, test } from '@playwright/test';

test('Orchestrer · fenêtre Quand / Faire en trois colonnes', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  const graph = page.locator('[data-logic-graph]');
  const node = graph.locator('[data-mixed-line="reaction:bouton-rouge"]');
  await expect(node).toBeVisible({ timeout: 20_000 });
  const big = page.locator('[data-quand-faire]');
  // Un clic : la fiche à droite, avec « ⤢ Quand / Faire » ; un second clic sur la même réaction : la fenêtre.
  await node.click();
  const slot = page.locator('.auto-reaction-slot');
  await expect(slot.locator('[data-auto-reaction-big]')).toBeVisible();
  // Deux clics à moins de 0,6 s : un runner lent peut les espacer davantage, on les refait alors.
  await expect(async () => {
    await node.dblclick();
    await expect(big).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(big).toContainText('Bouton de la salle rouge');
  await expect(slot.locator('[data-auto-reaction-big]')).toBeHidden();
  // Trois colonnes côte à côte : Quand, puis Seulement si, puis Faire.
  const box = async (block: string) => (await big.locator(`.rx-block[data-block="${block}"]`).boundingBox())!;
  const [when, only, act] = [await box('when'), await box('if'), await box('do')];
  expect(when.x).toBeLessThan(only.x);
  expect(only.x).toBeLessThan(act.x);
  expect(Math.abs(when.y - act.y)).toBeLessThan(4);
  // On y écrit comme dans la fiche : la phrase suit.
  const text = big.locator('.rx-block[data-block="do"] input[type="text"]').first();
  await text.fill('La salle rouge est ouverte.');
  await text.press('Enter');
  await expect(big.locator('[data-rx-sentence]')).toContainText('La salle rouge est ouverte.');
  // Échap la ferme ; la fiche revient à droite ; le bouton la rouvre.
  await big.locator('[data-quand-faire-close]').focus();
  await page.keyboard.press('Escape');
  await expect(big).toBeHidden();
  await expect(slot.locator('[data-rx-sentence]')).toContainText('La salle rouge est ouverte.');
  await slot.locator('[data-auto-reaction-big]').click();
  await expect(big).toBeVisible();
  await big.locator('[data-quand-faire-close]').click();
  await expect(big).toBeHidden();
});
