// Lot AF-1 (docs/77, demande de greg du 2026-12-11) : un clic du catalogue pose un affichage sur la
// face que la caméra regarde, jamais couché au sol ; « Déplacer » fait glisser une affiche d'un mur
// à l'autre, tournée vers la pièce, en une étape d'annulation.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { editorTool, fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

const fields = async (page: Page, kind: 'position' | 'size') =>
  Promise.all((await page.locator(`[data-edit-${kind}]`).all()).slice(0, 3).map(async field => Number(await field.inputValue())));

test('AF-1 : clic du catalogue sur la face visée, puis une affiche glisse d’un mur à l’autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  // The camera looks down at the floor from above: a marking (any face) clicked in the catalogue: upright on a wall, not lying on the floor.
  await left.locator('[data-catalog-item="decal"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^decal-/);
  const size = await fields(page, 'size');
  expect(size[1]).toBeGreaterThan(0.1);
  expect(Math.min(size[0]!, size[2]!)).toBeLessThan(0.02);
  // A poster (walls only) clicked too: on a wall, at a height.
  await left.locator('[data-catalog-item="poster"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^poster-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  const [x, y, z] = await fields(page, 'position');
  expect(y).toBeGreaterThan(0.3);
  // « Déplacer »: pressed on the poster, released over the west wall (x = −3.925, inner face, seen from inside).
  await editorTool(page, 'Déplacer');
  // Taken by its left side: beside the marking (LIENS-39), its centre is behind a pipe.
  const [from, to] = await screen(view, [[x! - 0.2, y! + 0.15, z!], [-3.92, 1.4, 0.5]]);
  await page.mouse.move(...from!);
  await page.mouse.down();
  await page.mouse.move(...to!, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await fields(page, 'position'))[0]).toBeCloseTo(-3.925 + 0.006, 2);
  await expect(view).toHaveAttribute('data-edit-selection', id);
  const turned = await fields(page, 'size');
  // Facing east now: thin along x, its width along z.
  expect(turned[0]).toBeLessThan(0.02);
  expect(turned[2]).toBeCloseTo(0.6, 2);
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await fields(page, 'position'))[0]).toBeCloseTo(x!, 2);
});
