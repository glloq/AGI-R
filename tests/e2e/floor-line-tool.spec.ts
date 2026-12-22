// Outil « Ligne au sol » (docs/54 § 5, lot L1) : tracer une ligne d'un clic par point, la choisir,
// déplacer un point, changer sa couleur, annuler, la supprimer, dans la vue 3D de « Construire ».
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

async function open(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/lignes-au-sol'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-floor-lines', '183');
  await page.locator(hooks.editer).click();
  await expect(page.locator('.editor-tools')).toBeVisible();
  return view;
}

/** Screen points (page coordinates) of ground points, through the tool's diagnostic. */
async function screen(view: Locator, points: readonly (readonly [number, number])[]) {
  const asked = points.map(([x, z]) => `${x},${z}`).join(';');
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.lineProbeScreen;
    canvas.parentElement!.dataset.lineProbe = value;
  }, asked);
  await expect(view).toHaveAttribute('data-line-probe-screen', /;|,/);
  const text = (await view.getAttribute('data-line-probe-screen'))!;
  // project() gives client (page) coordinates.
  return text.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

const triangles = async (view: Locator) => Number(await view.getAttribute('data-floor-lines'));

test('ligne au sol : tracer, choisir, déplacer un point, recolorer, annuler, supprimer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await expect(view).toHaveAttribute('data-edit-tool', 'line');
  await expect(page.locator('.line-bar[aria-label="Ligne au sol"]')).toBeVisible();

  // Blue, then three clicks on the quay's floor, Entrée: a new blue line, chosen.
  await page.locator('[data-line-color="blue"]').click();
  // Legs in L (no avoidance): the anchors may sit in the machine.
  await page.locator('[data-line-avoid]').uncheck();
  const points = await screen(view, [[3, 2], [6, 2], [6, -1]]);
  for (const [x, y] of points) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-line-draft', '3');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-line-selected', 'ligne-1');
  await expect(view).toHaveAttribute('data-line-draft', '0');
  await expect.poll(() => triangles(view)).toBeGreaterThan(183);
  const drawn = await triangles(view);
  await expect(page.locator('[data-line-color="blue"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-line-info]')).toContainText('3 points');
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/floor-line-tool.png` });

  // Drag the last anchor further: the line gets longer, one step of undo.
  const [[fromX, fromY], [toX, toY]] = await screen(view, [[6, -1], [6, -2.5]]) as [[number, number], [number, number]];
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move((fromX + toX) / 2, (fromY + toY) / 2, { steps: 3 });
  await page.mouse.move(toX, toY, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('[data-line-info]')).toContainText('7,5 m');

  // The bar recolours the chosen line; Ctrl+Z undoes it, then the drag.
  await page.locator('[data-line-color="red"]').click();
  await expect(page.locator('[data-line-color="red"]')).toHaveAttribute('aria-pressed', 'true');
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-line-color="blue"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-line-info]')).toContainText('6 m');

  // Suppr removes the anchor last dragged (3 → 2 points); the bar's button the whole line.
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-line-info]')).toContainText('2 points');
  // Alt+click on the line (now (3,2)–(6,2)): a new anchor in the middle.
  const [[midX, midY]] = await screen(view, [[4.5, 2]]) as [[number, number]];
  await page.keyboard.down('Alt');
  await page.mouse.click(midX, midY);
  await page.keyboard.up('Alt');
  await expect(page.locator('[data-line-info]')).toContainText('3 points');
  // The marking's settings as pictures (lot TR-7): dashes, 12 cm, two arrows as chevrons; one step of undo each.
  await page.getByRole('group', { name: 'Type de marquage' }).getByRole('button', { name: 'Tirets' }).click();
  await page.getByRole('group', { name: 'Largeur' }).getByRole('button', { name: '12 cm' }).click();
  await expect(page.locator('[data-line-head="chevron"]')).toBeDisabled();
  await page.getByRole('button', { name: 'Flèches ↔' }).click();
  await page.locator('[data-line-head="chevron"]').click();
  for (const pressed of ['[data-line-style="dashed"]', '[data-line-width="0.12"]', '[data-line-arrows="both"]', '[data-line-head="chevron"]']) await expect(page.locator(pressed)).toHaveAttribute('aria-pressed', 'true');
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-line-head="triangle"]')).toHaveAttribute('aria-pressed', 'true');
  // « Supprimer le tracé » of the window's edit bar (lot TR-6) removes the whole line.
  await page.locator('[data-route-panel] [data-route-delete]').click();
  await expect(view).not.toHaveAttribute('data-line-selected', /./);
  await expect.poll(() => triangles(view)).toBe(183);
  expect(drawn).toBeGreaterThan(183);

  // Escape leaves the tool.
  await view.focus();
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-edit-tool', 'line');
});

const pathOf = async (view: Locator) => ((await view.getAttribute('data-line-path')) ?? '').split(';').map(pair => pair.split(',').map(Number) as [number, number]);

test('ligne au sol : contourne la machine, se recalcule quand elle bouge, dans le même pas d’annulation', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await expect(page.locator('[data-line-avoid]')).toBeChecked();

  // A click inside the machine is refused (red cursor, a word in the hint).
  const [[insideX, insideY]] = await screen(view, [[5, 2]]) as [[number, number]];
  await page.mouse.click(insideX, insideY);
  await expect(view).toHaveAttribute('data-line-draft', '0');
  await expect(page.locator('[data-line-hint]')).toContainText('sous « Machine »');

  // From one side of the machine to the other: the line goes round it.
  const points = await screen(view, [[3, 2], [7, 2]]);
  for (const [x, y] of points) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-line-selected', 'ligne-1');
  const round = await pathOf(view);
  expect(round.length).toBeGreaterThan(2);
  expect(round[0]).toEqual([3, 2]);
  expect(round.at(-1)).toEqual([7, 2]);
  // Machine: x 3.6–6.4, z 1.5–2.6; no point of the path inside it.
  for (const [x, z] of round) expect(x > 3.5 && x < 6.5 && z > 1.4 && z < 2.7).toBe(false);
  await expect.poll(() => triangles(view)).toBeGreaterThan(183);
  const roundTriangles = await triangles(view);

  // The machine moves away (chosen in the tree, then « Place et taille »): the line goes straight,
  // in the same change.
  await page.locator('[data-tool-mode="select"]').click();
  await selectEntity(page, 'machine');
  const panel = page.locator('[data-sandbox-editor]');
  await panel.locator('[data-transform] > summary').click();
  await panel.getByLabel('Z (m)').fill('-1.6');
  await panel.getByLabel('Z (m)').press('Tab');
  await expect(panel.getByLabel('Z (m)')).toHaveValue('-1.6');
  // Straight now: one band, no corner (the triangles of a straight 4 m line, docs/54 § 4.1).
  await expect.poll(() => triangles(view)).toBeLessThan(roundTriangles);
  const straightTriangles = await triangles(view);
  expect(straightTriangles - 183).toBe(2);

  // One Ctrl+Z: the machine is back and the line goes round it again.
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(panel.getByLabel('Z (m)')).not.toHaveValue('-1.6');
  await expect.poll(() => triangles(view)).toBe(roundTriangles);
});

test('usure au sol : un modèle, trois clics, puis sa largeur et sa force', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await expect(view).toHaveAttribute('data-floor-wear', '0');
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-route-preset="usure-chenilles"]').click();
  // A wear has a strength, neither colour nor arrows.
  await expect(page.locator('[data-line-strength="1"]')).toBeVisible();
  await expect(page.locator('[data-line-color="blue"]')).toBeHidden();
  await expect(page.locator('[data-line-arrows="forward"]')).toBeHidden();
  await page.locator('[data-line-avoid]').uncheck();
  for (const [x, y] of await screen(view, [[3, 2], [6, 2], [6, -1]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-line-selected', 'usure-1');
  await expect.poll(async () => Number(await view.getAttribute('data-floor-wear'))).toBeGreaterThan(10);
  // The painted lines are as before: the wear is a mesh of its own.
  expect(await triangles(view)).toBe(183);

  await page.locator('[data-line-strength="1"]').click();
  await expect(page.locator('[data-line-strength="1"]')).toHaveAttribute('aria-pressed', 'true');
  // From the tracks to people: the width of a passage; back to paint: a band, its colours again.
  await page.locator('button[data-line-style="steps"]').click();
  await expect(page.locator('[data-line-width="0.6"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('button[data-line-style="solid"]').click();
  await expect(page.locator('[data-line-width="0.08"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-line-color="blue"]')).toBeVisible();
  await expect(view).toHaveAttribute('data-floor-wear', '0');
});

test('usure au sol : couleur, angles et transparence par style, une branche accrochée à une autre usure', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-route-preset="usure-passage"]').click();
  await page.locator('[data-line-avoid]').uncheck();
  for (const [x, y] of await screen(view, [[3, 2], [6, 2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-line-selected', 'usure-1');

  await page.locator('[data-line-tint="#c9bfa8"]').click();
  await expect(page.locator('[data-line-tint="#c9bfa8"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-line-fine] > summary').click();
  await page.locator('[data-line-fine-bend]').fill('0');
  await expect(page.locator('[data-line-fine-bend] + output')).toHaveText('vifs');
  await page.locator('[data-line-fine-clear]').fill('60');
  await expect(page.locator('[data-line-strength="0.4"]')).toHaveAttribute('aria-pressed', 'true');
  // The tracks have settings of their own; back to people, theirs are there again.
  await page.locator('button[data-line-style="tracks"]').click();
  await expect(page.locator('[data-line-tint=""]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('button[data-line-style="steps"]').click();
  await expect(page.locator('[data-line-tint="#c9bfa8"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-line-fine-bend] + output')).toHaveText('vifs');

  // A branch: its last point, 15 cm off the way, lies on its middle.
  await view.focus();
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-line-selected', /./);
  await page.locator('[data-route-preset="usure-sentier"]').click();
  await page.locator('[data-line-avoid]').uncheck();
  const [[fromX, fromY], [toX, toY]] = await screen(view, [[4.5, -1], [4.5, 1.85]]) as [[number, number], [number, number]];
  await page.mouse.click(fromX, fromY);
  await page.mouse.move(toX, toY);
  await expect(view).toHaveAttribute('data-line-joins', 'usure-1');
  await page.mouse.click(toX, toY);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-line-selected', 'usure-2');
  await expect(view).toHaveAttribute('data-line-path', /,2$/);
});
