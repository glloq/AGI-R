// Lot C3 (onglet Construire) : le catalogue en trois parties — Objets, Assemblages, En mouvement (OU-2) ; les tracés sont dans
// l'onglet « Outils » (lot OU-1). Un modèle lance l'outil de tracé dans la vue ; la colonne d'outils
// n'a plus de bouton « Tracé ».
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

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
  // RANGEMENT-1 (docs/182): the enemy is with what R-01 meets, not in the decor; other words find it.
  await parts.getByRole('button', { name: 'Objets' }).click();
  await left.locator('[data-catalog-family="course"]').click();
  await left.locator('[data-catalog-section="course/personnages"] > summary').click();
  await expect(left.locator('[data-catalog-section="course/personnages"] [data-catalog-item="slime"]')).toBeVisible();
  await left.locator('[data-catalog-search]').fill('ennemi');
  await expect(left.locator('[data-catalog-item]:visible')).toHaveCount(1);
  await left.locator('[data-catalog-search]').fill('');
  // « Outils » (lot OU-1): named tiles by group, the tools to come greyed.
  await left.locator(hooks.leftTab.outils).click();
  const home = left.locator('[data-tools-home]');
  // greg's 4 families (lot OUTILS-1, notes 18, 22, 24 to 27), always on the left (OUTILS-2, 2026-12-18).
  const families = left.locator('[data-tool-family]');
  await expect(families).toHaveCount(4);
  for (const [index, name] of ['Architecture', 'Affichage et médias', 'Interactions', 'Déco et construction'].entries()) await expect(families.nth(index)).toHaveAccessibleName(name);
  const [first, last] = [(await families.first().boundingBox())!, (await families.last().boundingBox())!];
  expect(last.y).toBeGreaterThan(first.y);
  expect(Math.abs(last.x - first.x)).toBeLessThan(2);
  // A family shows its tools on top, the others hidden; the glowing lines are in « Lampes ».
  const row = home.locator('.tools-group:visible');
  await expect(row.getByRole('button')).toHaveText(['Pièces', 'Murets', 'Lampes', 'Conduits', 'Portes et trappes', 'Fenêtres', 'Escaliers et ascenseurs']);
  await families.nth(2).click();
  await expect(row.getByRole('button')).toHaveText(['Départ et sortie', 'Actionneurs', 'Plateformes', 'Mini-jeux', 'Personnages', 'Pièges de téléportation']);
  await families.nth(3).click();
  await expect(row.getByRole('button')).toHaveText(['Garniture', 'Industrie', 'Électrique', 'Tuyaux', 'Rambardes et cordons', 'Marquage']);
  // AMBIANCES-1 (note 25): the last tool to come is there; nothing greyed any more.
  await families.nth(1).click();
  await expect(row.getByRole('button')).toHaveText(['Affiches et papiers', 'Écrans', 'Projecteurs', 'Haut-parleurs', 'Caméras', 'Ambiances sonores', 'Notes d’auteur']);
  await expect(home.locator('.tools-soon')).toHaveCount(0);
  await expect(left.locator('[data-tools-hint]')).toBeVisible();
  // A tool opens its panel below (lots TR-5, TR-11, OUTILS-2): its family lit, the tool lit in the row,
  // its free drawing and its models (marking first: 5 on the floor, 3 wears, 4 painted on the walls and
  // ceiling), the routes of the room at the bottom; no « Tracé » button left in the tools of the view.
  await openTool(left, 'marking');
  await expect(families.nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-tool-tile="marking"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-tools-hint]')).toBeHidden();
  await expect(left.locator('.route-rail')).toBeHidden();
  await expect(left.locator('[data-route-tool]')).toHaveCount(6);
  await expect(left.locator('[data-route-tool="cable"]')).toHaveAttribute('aria-label', 'Électrique');
  await expect(left.locator('[data-route-family]')).toHaveText('Marquage');
  await expect(left.locator('[data-route-free]')).toHaveCount(2);
  await expect(left.locator('[data-catalog-route]')).toHaveCount(12);
  await expect(left.locator('.route-group')).toHaveText(['Au sol', 'Usure au sol', 'Murs et plafond']);
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés du niveau (24)');
  // INSPECTEUR-7: the routes of the other tools wait in one line until asked.
  await expect(left.locator('[data-route-others]')).toHaveAttribute('aria-expanded', 'false');
  await left.locator('[data-route-others]').click();
  await expect(left.locator('[data-route-item]').first().locator('svg')).toBeVisible();
  await expect(page.locator('.editor-tools [data-tool-mode="line"]')).toHaveCount(0);
  await openTool(left, 'pipe');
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
  await page.locator('[data-route-leave]').click();
  await expect(view).toHaveAttribute('data-edit-tool', 'select');
});
