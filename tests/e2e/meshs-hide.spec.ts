// « Cacher » des faces dans la vue de Meshs (docs/53 § 5.4 bis) : la face de droite d'un cube
// cachée (Maj + H) n'est plus dessinée ni choisie ; « Tout » en prend cinq ; « Tout montrer ».
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs : cacher une face, « Tout » sans elle, Tout montrer', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const triangles = page.locator('[data-mesh-status]');
  await expect(triangles).toHaveAttribute('data-triangles', '12');
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-hidden-faces]');
  const selection = page.locator('[data-mesh-fact="selection"]');
  const rect = (await view.boundingBox())!;
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de droite' }).press('Enter');
  await expect(async () => {
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(selection).toHaveText('1 face(s)', { timeout: 500 });
    await expect(page.locator('[data-mesh-fact="pivot"]')).toHaveText('0.200 · 0.000 · 0.000', { timeout: 500 });
  }).toPass({ timeout: 10_000 });

  // Maj + H: hidden from the view only; the asset keeps its 12 triangles.
  await page.keyboard.press('Shift+H');
  await expect(host).toHaveAttribute('data-mesh-hidden-faces', '1');
  await expect(page.locator('[data-mesh-message]')).toContainText('1 face(s) cachée(s)');
  await expect(triangles).toHaveAttribute('data-triangles', '12');
  // « Tout » takes the five others.
  await page.keyboard.press('a');
  await expect(selection).toHaveText('5 face(s)');
  // A click where it was no longer takes it (what is behind, or nothing).
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  const pivot = page.locator('[data-mesh-fact="pivot"]');
  await expect.poll(async () => ((await pivot.count()) ? await pivot.textContent() : 'rien')).not.toBe('0.200 · 0.000 · 0.000');
  // The element chosen again from the tree: its hidden face is still hidden.
  await showMeshControl(page, page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first());
  await page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first().click();
  await expect(page.locator('[data-mesh-hidden-faces]')).toHaveAttribute('data-mesh-hidden-faces', '1');

  // « Tout montrer (1) » in the bar.
  const reveal = page.locator('[data-mesh-action="reveal-faces"]');
  await showMeshControl(page, reveal);
  await expect(reveal).toHaveText('Tout montrer (1)');
  await reveal.click();
  await expect(page.locator('[data-mesh-hidden-faces]')).toHaveCount(0);
  await page.keyboard.press('a');
  await expect(selection).toHaveText('6 face(s)');
});
