// Bibliothèque de Meshs en images et fenêtre de réglage d'une forme (docs/128) : un clic pose la
// forme dans la vue, ses réglages la changent en direct, « Valider » la garde, « Annuler » la retire,
// un double-clic n'en pose qu'une.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs › forme : posée au clic, réglée en direct dans sa fenêtre, Valider / Annuler', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible({ timeout: 20_000 });
  const status = page.locator('[data-mesh-status]');
  const shape = page.locator('[data-mesh-shape-window]');
  // The library shows pictures: each shape has one (drawn once, then kept).
  await expect(page.locator('[data-mesh-primitive="box"] img[data-catalog-picture="shape:box"]')).toHaveAttribute('src', /^data:image/, { timeout: 15_000 });

  // A click: the cube is in the view at once, its window open over the view.
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').click();
  await expect(shape).toBeVisible();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A setting changes it live (the base stays on the ground).
  await shape.locator('[data-mesh-param="h"]').fill('1.2');
  await shape.locator('[data-mesh-param="h"]').dispatchEvent('change');
  await expect(page.locator('[data-mesh-fact="size"]')).toHaveText('0.40 × 1.20 × 0.40 m');
  await shape.locator('[data-mesh-add-primitive]').click();
  await expect(shape).toBeHidden();
  await expect(page.locator('[data-mesh-fact="size"]')).toHaveText('0.40 × 1.20 × 0.40 m');

  // « Annuler » takes the new shape away; the cube kept stays.
  await page.locator('[data-mesh-primitive="cylinder"]').click();
  await expect(shape).toBeVisible();
  await expect(status).not.toHaveAttribute('data-triangles', '12');
  await shape.locator('[data-mesh-shape-cancel]').click();
  await expect(shape).toBeHidden();
  await expect(status).toHaveAttribute('data-triangles', '12');

  // A double-click adds one shape, as it is, window closed; the next cube starts from the values used.
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(shape).toBeHidden();
  await expect(status).toHaveAttribute('data-triangles', '24');
  await page.locator('[data-mesh-primitive="box"]').click();
  await expect(shape.locator('[data-mesh-param="h"]')).toHaveValue('1.2');
  await page.keyboard.press('Escape');
  await expect(shape).toBeHidden();
  await expect(status).toHaveAttribute('data-triangles', '24');
});

test('Meshs › meuble réglable : le style par son nom, le fond par une case (INSPECTEUR-12)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible({ timeout: 20_000 });
  const status = page.locator('[data-mesh-status]');
  const shape = page.locator('[data-mesh-shape-window]');
  const card = page.locator('[data-mesh-primitive="shelving"]');
  // The parametric furniture is found by the search.
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-search]').fill('étagère réglable');
  await card.click();
  await expect(shape).toBeVisible();
  const style = shape.locator('[data-mesh-param="style"]');
  await expect(style.locator('option')).toHaveText(['Gris', 'Lourd', 'Bois', 'Noir']);
  await style.selectOption({ label: 'Bois' });
  const triangles = async () => Number(await status.getAttribute('data-triangles'));
  const open = await triangles();
  await shape.locator('[data-mesh-param="back"]').check();
  await expect.poll(triangles).toBeGreaterThan(open);
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/meshs-etagere.png` });
  // The next shelf starts from these choices.
  await shape.locator('[data-mesh-add-primitive]').click();
  await card.click();
  await expect(style).toHaveValue('2');
  await expect(shape.locator('[data-mesh-param="back"]')).toBeChecked();
});
