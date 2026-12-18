// Apparence de l'atelier Meshs (docs/59 § 5) : « Matériaux industriels » n'est plus un rayon de la
// bibliothèque ; des faces choisies dans la vue deviennent une zone (lumineuse) ; finition et
// styles industriels d'une zone ; ce que le jeu dessine.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs › Apparence : une face choisie devient une zone lumineuse, style industriel d’une zone', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible();
  await expect(page.locator('[data-mesh-section="materials"]')).toHaveCount(0);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(page.locator('[data-mesh-mode="paint"]')).toHaveText('Apparence');
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('[data-mesh-view-tool="select"]').click();
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('[data-mesh-status]')).toContainText('1 face(s)');
  await page.locator('[data-mesh-new-glow]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('lumineuse en jeu');
  await expect(page.locator('[data-mesh-fact="game-glow"]')).toHaveText('1');
  await expect(page.locator('[data-mesh-material]')).toHaveCount(2);
  // The first zone takes « Cuivre » (colour and finish), then a « Mat » finish.
  const first = page.locator('[data-mesh-material="0"]');
  if (!await first.evaluate(element => (element as HTMLDetailsElement).open)) await first.locator('summary').first().click();
  await first.locator('[data-mesh-zone-style="#b87333"]').click();
  await expect(page.locator('[data-mesh-zone-finish="0"]')).toHaveValue('');
  await page.locator('[data-mesh-zone-finish="0"]').selectOption('matte');
  await expect(page.locator('[data-mesh-zone-finish="0"]')).toHaveValue('matte');
  await expect(page.locator('[data-mesh-zone-color="0"]')).toHaveValue('#b87333');
});
