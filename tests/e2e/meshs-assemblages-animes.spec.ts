// Lot MA-1 (greg 2026-12-18) : un assemblage animé, posé dans le niveau ou pris dans la bibliothèque
// de Meshs, s'ouvre en un mécanisme éditable : ses pièces en copies, ce qui bouge en pièce mobile.
import { expect, test } from '@playwright/test';
import { editorTool, selectEntity } from './helpers';
import { hooks } from './ui';

test('assemblage animé : de Construire vers Meshs, puis depuis la bibliothèque', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.open.nouvelleScene).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de niveau/).selectOption('empty');
  await page.locator(hooks.creerEtEditer).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('group', { name: 'Parties du catalogue' }).getByRole('button', { name: 'Assemblages' }).click();
  await left.locator('[data-catalog-section="assemblies/portes"] > summary').click();
  await left.locator('[data-catalog-item="prefab:door-office"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.5 } });
  await selectEntity(page, 'door-office-1-door');
  let previous = '';
  await expect.poll(async () => {
    const now = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === previous && /^\d+,\d+$/.test(now);
    previous = now;
    return stable;
  }, { intervals: [700], timeout: 15_000 }).toBe(true);
  const [x, y] = previous.split(',').map(Number) as [number, number];
  await selectEntity(page, '');
  await editorTool(page, 'Sélection');
  await page.mouse.click(x, y);
  const panel = page.locator('[data-assembly-panel]');
  await expect(panel).toBeVisible();

  // The whole assembly in Meshs: one mechanism, its leaf a moving part about its hinges.
  await panel.locator('[data-assembly-meshes-all="door-office-1"]').click();
  await expect(page.locator('[data-mesh-title]')).toContainText('Porte battante de bureau', { timeout: 20_000 });
  await expect(page.locator('.mesh-kind-badge')).toHaveAttribute('data-kind', 'mechanism');
  await expect(page.locator('[data-mesh-message]')).toContainText('1 pièce(s) mobile(s)');
  await expect(page.locator('[data-mesh-node]').filter({ hasText: 'Gonds' })).toHaveCount(1);
  // The level did not change: the assembly is still there, in its pieces.
  await expect(page.locator('[data-mesh-message]')).toContainText('Le niveau ne change pas');

  // From the library: « Assemblages animés », a double door, in a tab of its own.
  const tabs = page.locator('[data-mesh-tab]');
  const count = await tabs.count();
  await page.locator('[data-mesh-filter="kit"]').click();
  // Animated assemblies have a sub-tab of their own in the library (docs/106).
  await page.locator('[data-mesh-type="animated"]').click();
  const section = page.locator('[data-mesh-section="assemblies"]');
  await section.locator('summary').click();
  await section.locator('[data-mesh-assembly="door-double"]').click();
  await expect(tabs).toHaveCount(count + 1);
  await expect(page.locator('[data-mesh-message]')).toContainText('2 pièce(s) mobile(s)');
});

// Lot BRAS-JAUNE (greg 2026-12-21) : le bras jaune des animations du jeu, ouvert avec ses liaisons.
test('bras robotique jaune : depuis la bibliothèque de Meshs, six liaisons', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await page.locator('[data-mesh-filter="kit"]').click();
  await page.locator('[data-mesh-type="animated"]').click();
  const section = page.locator('[data-mesh-section="assemblies"]');
  if (!await section.locator('[data-mesh-yellow-arm]').isVisible()) await section.locator('summary').click();
  await section.locator('[data-mesh-yellow-arm]').click();
  await expect(page.locator('[data-mesh-title]')).toContainText('Bras robotique jaune', { timeout: 20_000 });
  await expect(page.locator('[data-mesh-message]')).toContainText('6 liaisons');
  await expect(page.locator('.mesh-kind-badge')).toHaveAttribute('data-kind', 'mechanism');
});
