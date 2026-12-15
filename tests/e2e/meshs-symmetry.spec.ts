// « Symétrie X » de la Modélisation (docs/53 § 7.2 bis) : choisir la face droite d'un cube et la
// déplacer de 10 cm élargit le cube des deux côtés quand la symétrie est mise ; une étape.
import { expect, test } from '@playwright/test';

test('Meshs : Symétrie X en Modélisation — déplacer ou extruder la face droite fait de même à gauche, une étape', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const size = page.locator('[data-mesh-fact="size"]');
  const width = async () => Number((await size.textContent())!.split('×')[0]!.trim());
  // The box's size shows a moment after the double-click: read it once it is there (0 before).
  await expect.poll(width).toBeGreaterThan(0);
  const start = await width();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const rect = (await view.boundingBox())!;
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de droite' }).press('Enter');
  // The right face (its centre at x = 0.2 in the element's space), once the camera has turned.
  await expect(async () => {
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(page.locator('[data-mesh-fact="selection"]')).toHaveText('1 face(s)', { timeout: 500 });
    await expect(page.locator('[data-mesh-fact="pivot"]')).toHaveText('0.200 · 0.000 · 0.000', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const toggle = page.locator('[data-mesh-model-mirror]');
  if (!await toggle.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  const moveX = page.locator('[data-mesh-field="move-elements-0"]');
  // Off: only the right side moves.
  await moveX.fill('0.1');
  await moveX.press('Enter');
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect.poll(width).toBeCloseTo(start + 0.1, 2);
  await page.locator('[data-edit-undo]').click();
  await expect.poll(width).toBeCloseTo(start, 2);
  // On: the left face follows, the box grows on both sides.
  await page.locator('[data-mesh-mode="model"]').click();
  if (!await toggle.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mesh-message]')).toContainText('Symétrie X');
  await moveX.fill('0.1');
  await moveX.press('Enter');
  await expect(page.locator('[data-mesh-message]')).toContainText('4 point(s) suivi(s)');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Déplacer la sélection/);
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect.poll(width).toBeCloseTo(start + 0.2, 2);
  // One undo takes both sides back.
  await page.locator('[data-edit-undo]').click();
  await expect.poll(width).toBeCloseTo(start, 2);
  // E (Extruder, 5 cm) on the right face: the left one is extruded too, in the same step.
  await page.locator('[data-mesh-mode="model"]').click();
  await page.locator('[data-mesh-view]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-mesh-message]')).toContainText('image comprise');
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '28');
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect.poll(width).toBeCloseTo(start + 0.1, 2);
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '12');
  // « Image » adds the left face to the choice; « Symétriser » finds nothing to do on a cube.
  await page.locator('[data-mesh-mode="model"]').click();
  const press = async (action: string) => {
    const control = page.locator(`[data-mesh-action="${action}"]`);
    if (!await control.isVisible()) await page.locator('[data-mesh-more] summary').click();
    await control.click();
  };
  await press('select-mirror');
  await expect(page.locator('[data-mesh-fact="selection"]')).toHaveText('2 face(s)');
  await press('symmetrize');
  await expect(page.locator('[data-mesh-message]')).toContainText('déjà symétrique');
});

test('Meshs : le plan de la symétrie se choisit (X, Y, Z) — en Z, extruder la face avant extrude l’arrière ; la Peinture garde le plan', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const rect = (await view.boundingBox())!;
  const message = page.locator('[data-mesh-message]');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  // The front face (its centre at z = 0.2 in the element's space).
  await expect(async () => {
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(page.locator('[data-mesh-fact="selection"]')).toHaveText('1 face(s)', { timeout: 500 });
    await expect(page.locator('[data-mesh-fact="pivot"]')).toHaveText('0.000 · 0.000 · 0.200', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const axis = page.locator('[data-mesh-mirror-axis]');
  const toggle = page.locator('[data-mesh-model-mirror]');
  if (!await axis.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await expect(axis).toHaveValue('0');
  await axis.selectOption('2');
  await expect(message).toContainText('plan Z = 0');
  await expect(toggle).toHaveText('Symétrie Z');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await view.focus();
  await page.keyboard.press('e');
  await expect(message).toContainText('de l’autre côté de Z = 0 (Symétrie Z : 1 de plus)');
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '28');
  // The depth grew on both sides (0.4 + 2 × 5 cm).
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect(page.locator('[data-mesh-fact="size"]')).toContainText('× 0.50 m');
  // Peinture: the same plane, its toggle named after it.
  await page.locator('[data-mesh-mode="paint"]').click();
  const paintToggle = page.locator('[data-mesh-paint-mirror]');
  if (!await paintToggle.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await expect(paintToggle).toHaveText('Symétrie Z');
  await expect(page.locator('[data-mesh-mirror-axis]')).toHaveValue('2');
});
