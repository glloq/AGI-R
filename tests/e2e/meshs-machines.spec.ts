// MESHS-9 (docs/169) : les machines et robots du kit s'ouvrent en pièces qui bougent, leur cycle
// joué dans la vue ; les boîtes de collision ne se voient que dans « Collisions ».
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';
import { hooks } from './ui';

test('Meshs : une machine de la bibliothèque bouge, une boîte de collision ne gêne pas', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.editer).click();
  await page.locator(hooks.atelier.meshs).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const view = page.locator('[data-mesh-boxes]');
  const inspector = page.locator('[data-mesh-inspector]');

  // « Animés »: the press opens as a mechanism, in Mouvement, its cycle playing until « Arrêter ».
  await showMeshControl(page, page.locator('[data-mesh-type="animated"]'));
  await page.locator('[data-mesh-type="animated"]').click();
  const machines = page.locator('[data-mesh-section="machines"]');
  if (!(await machines.evaluate(node => (node as HTMLDetailsElement).open))) await machines.locator('summary').click();
  await page.locator('[data-mesh-machine="cube-press"]').click();
  await expect(page.locator('[data-mesh-mode="configure"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(inspector).toHaveAttribute('data-mesh-clip-playing', 'cycle');
  await expect(view).toHaveAttribute('data-mesh-posed', 'true');
  await page.waitForTimeout(2500);
  await expect(inspector).toHaveAttribute('data-mesh-clip-playing', 'cycle');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/presse.png` });
  await page.locator('[data-mesh-clip-play="cycle"]').click();
  await expect(inspector).not.toHaveAttribute('data-mesh-clip-playing', 'cycle');

  // From « Objets » too, while nothing is begun; added to a work in progress, it is one still piece.
  await page.locator('[data-mesh-new]').click();
  await page.locator('[data-mesh-mode="assemble"]').click();
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-type="object"]').click();
  await page.locator('[data-mesh-search]').fill('Broyeur');
  await page.locator('[data-mesh-kit="part-grinder"]').click();
  await expect(inspector).toHaveAttribute('data-mesh-clip-playing', 'cycle');

  // A piece that stays still: a copy with its collision boxes, seen in « Collisions » only.
  await page.locator('[data-mesh-new]').click();
  await page.locator('[data-mesh-mode="assemble"]').click();
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-type="object"]').click();
  await page.locator('[data-mesh-search]').fill('Table de conférence');
  await page.locator('[data-mesh-kit="conference-table"]').click();
  await expect(page.locator('.mesh-tree-meta', { hasText: /^collision$/ })).not.toHaveCount(0);
  await expect(view).toHaveAttribute('data-mesh-boxes', '0');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/table.png` });
  await page.locator('[data-mesh-mode="game"]').click();
  await expect(view).not.toHaveAttribute('data-mesh-boxes', '0');
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(view).toHaveAttribute('data-mesh-boxes', '0');
});
