// Lot C3 (onglet Construire) : le catalogue en trois parties — Objets, Assemblages, Tracés. Un modèle
// de « Tracés » lance l'outil de tracé dans la vue ; la colonne d'outils n'a plus de bouton « Tracé ».
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

// The « Tracés » window sits over the left of the view: a wider page keeps the clicked points clear of it.
test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('catalogue : objets, assemblages et tracés ; un tuyau du catalogue se pose point par point', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  const parts = left.getByRole('group', { name: 'Parties du catalogue' });
  await expect(parts.locator('[data-catalog-part="objects"]')).toHaveAttribute('aria-pressed', 'true');
  // Objects: families as chips, without the assemblies.
  await expect(left.locator('[data-catalog-family="construction"]')).toBeVisible();
  await expect(left.locator('[data-catalog-family="assemblies"]')).toBeHidden();
  // Assemblies: their own part, no family chips.
  await parts.getByRole('button', { name: 'Assemblages' }).click();
  await expect(left.locator('[data-catalog-section="assemblies/portes"]')).toBeVisible();
  await expect(left.locator('[data-catalog-family="construction"]')).toBeHidden();
  // Routes: markings, cables, pipes, barriers and glows (15 + 5 + 4); no « Tracé » button left in the tools of the view.
  await parts.getByRole('button', { name: 'Tracés' }).click();
  await expect(left.locator('[data-catalog-route]')).toHaveCount(24);
  await expect(page.locator('.editor-tools [data-tool-mode="line"]')).toHaveCount(0);
  await left.locator('[data-catalog-route="pipe:incendie"]').click();
  await expect(view).toHaveAttribute('data-edit-tool', 'line');
  await expect(view).toHaveAttribute('data-route-profile', 'pipe');
  const win = page.locator('[data-window="routes"]');
  await expect(win).toBeVisible();
  await expect(win.locator('[data-route-preset="incendie"]')).toHaveAttribute('aria-pressed', 'true');
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, -2.925]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', /^tuyau-/);
  await expect.poll(async () => Number(await view.getAttribute('data-tubes'))).toBeGreaterThan(828);
  // × closes the tool: back to « Sélection ».
  await win.getByRole('button', { name: /Fermer|×/ }).first().click();
  await expect(view).toHaveAttribute('data-edit-tool', 'select');
});
