// « Simplifier » de l'atelier Meshs (docs/53 § 7.3 octies) : en Optimisation, part des triangles
// gardés et écart permis, une étape ; trop serré, rien n'est fait et c'est dit.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';

async function reveal(page: Page, control: Locator) {
  await showMeshControl(page, control);
  return control;
}

test('Meshs : Simplifier une icosphère, annuler, écart trop serré', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');
  const status = page.locator('[data-mesh-status]');

  await showMeshControl(page, page.locator('[data-mesh-primitive="icosphere"]'));
  await page.locator('[data-mesh-primitive="icosphere"]').dblclick();
  await expect(status).toHaveAttribute('data-triangles', '80');
  await page.locator('[data-mesh-mode="optimize"]').click();
  await (await reveal(page, page.locator('[data-mesh-simplify-ratio]'))).selectOption('0.5');
  await (await reveal(page, page.locator('[data-mesh-simplify-tolerance]'))).selectOption('0.08');
  await (await reveal(page, page.locator('[data-mesh-action="simplify"]'))).click();
  await expect(message).toContainText('Simplifier : 80 → ');
  const after = Number(await status.getAttribute('data-triangles'));
  expect(after).toBeLessThan(80);
  expect(after).toBeGreaterThanOrEqual(40);

  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '80');

  // Too tight: nothing moves that far, so nothing is done.
  await (await reveal(page, page.locator('[data-mesh-simplify-tolerance]'))).selectOption('0.002');
  await (await reveal(page, page.locator('[data-mesh-action="simplify"]'))).click();
  await expect(message).toContainText('Rien à simplifier');
  await expect(status).toHaveAttribute('data-triangles', '80');
});
