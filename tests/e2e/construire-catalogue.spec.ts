// Lot C3 (onglet Construire) : le catalogue en trois parties — Objets, Assemblages, En mouvement (OU-2) ; les tracés sont dans
// l'onglet « Outils » (lot OU-1). Un modèle lance l'outil de tracé dans la vue ; la colonne d'outils
// n'a plus de bouton « Tracé ».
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

test('catalogue : objets et assemblages ; outils : un tuyau se pose point par point', async ({ page }) => {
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
  await expect(parts.getByRole('button')).toHaveText(['Objets', 'Assemblages', 'En mouvement']);
  // « En mouvement » (lot OU-2): what moves once placed, by what moves; a lift is added from it.
  await parts.getByRole('button', { name: 'En mouvement' }).click();
  await expect(left.locator('[data-catalog-section]:not([hidden]) > summary > span:first-child')).toHaveText(['Portes, trappes et coulisses', 'Portes prêtes (assemblages)', 'Ascenseurs et plateformes', 'Machines et bras']);
  await expect(left.locator('[data-catalog-family="construction"]')).toBeHidden();
  await left.locator('[data-catalog-section="moving/ascenseurs"] > summary').click();
  await expect(left.locator('[data-catalog-section="moving/ascenseurs"] [data-catalog-item="lift"]')).toBeVisible();
  // « Outils » (lot OU-1): named tiles by group, the tools to come greyed.
  await left.getByRole('tab', { name: 'Outils' }).click();
  const home = left.locator('[data-tools-home]');
  // greg's 4 families (lot OUTILS-1, notes 18, 22, 24 to 27).
  await expect(home.locator('.tools-group h4')).toHaveText(['Architecture', 'Affichage et médias', 'Interactions', 'Déco et construction']);
  await expect(home.locator('.tools-group').first().getByRole('button')).toHaveText(['Pièces', 'Portes et trappes', 'Conduits', 'Lampes', 'Tracés lumineux']);
  await expect(home.locator('.tools-group').nth(2).getByRole('button')).toHaveText(['Actionneurs', 'Plateformes', 'Mini-jeux', 'Pièges de téléportation']);
  await expect(home.locator('.tools-group').last().getByRole('button')).toHaveText(['Industrie', 'Électrique', 'Tuyaux', 'Bordures et rambardes', 'Marquage']);
  // AMBIANCES-1 (note 25): the last tool to come is there; nothing greyed any more.
  await expect(home.locator('.tools-group').nth(1).getByRole('button')).toHaveText(['Affiches et papiers', 'Écrans', 'Haut-parleurs', 'Caméras', 'Ambiances sonores']);
  await expect(home.locator('.tools-soon')).toHaveCount(0);
  // A tile opens the tool's panel (lots TR-5, TR-11): a rail of small tool pictures, the family shown
  // with its free drawing and its models (marking first: 5 on the floor, 4 painted on the walls and
  // ceiling), the routes of the room at the bottom; no « Tracé » button left in the tools of the view.
  await home.locator('[data-tool-tile="marking"]').click();
  await expect(home).toBeHidden();
  await expect(left.locator('[data-tools-back]')).toBeVisible();
  await expect(left.locator('[data-route-tool]')).toHaveCount(5);
  await expect(left.locator('[data-route-tool="cable"]')).toHaveAttribute('aria-label', 'Électrique');
  await expect(left.locator('[data-route-tool] svg')).toHaveCount(5);
  expect((await left.locator('[data-route-tool="cable"]').boundingBox())!.height).toBeLessThanOrEqual(32);
  await expect(left.locator('[data-route-family]')).toHaveText('Marquage');
  await expect(left.locator('[data-route-free]')).toHaveCount(2);
  await expect(left.locator('[data-catalog-route]')).toHaveCount(9);
  await expect(left.locator('.route-group')).toHaveText(['Au sol', 'Murs et plafond']);
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (24)');
  await expect(left.locator('[data-route-item]').first().locator('svg')).toBeVisible();
  await expect(page.locator('.editor-tools [data-tool-mode="line"]')).toHaveCount(0);
  await left.locator('[data-route-tool="pipe"]').click();
  await expect(view).toHaveAttribute('data-edit-tool', 'line');
  await expect(left.locator('[data-route-tool="pipe"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-route-family]')).toHaveText('Tuyaux');
  await expect(left.locator('[data-catalog-route]')).toHaveCount(5);
  await left.locator('[data-catalog-route="pipe:incendie"]').click();
  await expect(view).toHaveAttribute('data-route-profile', 'pipe');
  const win = page.locator('[data-route-panel]');
  await expect(win).toBeVisible();
  await expect(page.locator('[data-route-side] [data-route-preset="incendie"]')).toHaveAttribute('aria-pressed', 'true');
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, -2.925]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', /^tuyau-/);
  await expect.poll(async () => Number(await view.getAttribute('data-tubes'))).toBeGreaterThan(828);
  // « Ranger l’outil » (lot TT-1, no window any more): back to « Sélection ».
  await win.locator('[data-route-leave]').click();
  await expect(view).toHaveAttribute('data-edit-tool', 'select');
});
