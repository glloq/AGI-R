// Clic molette maintenu dans la vue 3D du Lab (greg, 2026-12-11) : il tourne la vue autour de son
// pivot, avec la caméra au sol comme avec la caméra libre, quel que soit l'outil (Sélection,
// Déplacer…), et dans Meshs avec l'outil « Vue » comme avec « Sélection ». Le clic droit glisse
// toujours la vue ; un clic molette ne choisit rien.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { editorTool, selectEntity } from './helpers';

/** The turn of the navigation cube, which follows the camera (yaw and pitch). */
const turn = (cube: Locator) => cube.evaluate(element => (element as HTMLElement).style.transform);

async function drag(page: Page, area: Locator, button: 'middle' | 'right', dx: number, dy: number) {
  const box = (await area.boundingBox())!;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up({ button });
}

test('Construire : le clic molette tourne la vue, caméra au sol et caméra libre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  const cube = page.locator('.editor-camera [data-view-cube]');
  await expect(cube).toBeVisible();
  const camera = page.getByRole('group', { name: 'Aides de la vue' }).getByRole('button', { name: 'Caméra libre' });

  for (const free of [false, true]) {
    if ((await camera.getAttribute('aria-pressed') === 'true') !== free) await camera.click();
    await expect(camera).toHaveAttribute('aria-pressed', String(free));
    for (const tool of ['Sélection', 'Déplacer'] as const) {
      await editorTool(page, tool);
      // Turns: the cube follows, the pivot stays where it was, nothing gets chosen.
      const focus = await canvas.getAttribute('data-edit-focus');
      const before = await turn(cube);
      await drag(page, canvas, 'middle', 160, 50);
      await expect.poll(() => turn(cube), `${tool}, caméra ${free ? 'libre' : 'au sol'}`).not.toBe(before);
      await expect(canvas).toHaveAttribute('data-edit-focus', focus!);
      await expect(canvas).toHaveAttribute('data-edit-selection', '');
    }
    await editorTool(page, 'Sélection');
  }

  // A middle click without a move chooses nothing, where a left click does.
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6, { button: 'middle' });
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', '');
  await selectEntity(page, '');

  // The right button still slides the view: the pivot moves, the turn stays.
  const focus = await canvas.getAttribute('data-edit-focus');
  const before = await turn(cube);
  await drag(page, canvas, 'right', 120, -80);
  await expect(canvas).not.toHaveAttribute('data-edit-focus', focus!);
  expect(await turn(cube)).toBe(before);
  // A plain right drag stays on the ground: the pivot keeps (about) its height.
  const height = (value: string | null) => Number(value!.split(',')[1]);
  const flat = await canvas.getAttribute('data-edit-focus');
  expect(Math.abs(height(flat) - height(focus))).toBeLessThan(0.3);
});

test('Construire : Maj au début du clic droit prend l’autre mode de « Caméra au sol / libre »', async ({ page }) => {
  // greg, 2026-12-12 : caméra au sol, la hauteur est bloquée sauf avec Maj ; caméra libre, l'inverse.
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  const camera = page.getByRole('group', { name: 'Aides de la vue' }).getByRole('button', { name: 'Caméra libre' });
  await expect(camera).toBeVisible();
  const height = async () => Number((await canvas.getAttribute('data-edit-focus'))!.split(',')[1]);
  /** How much a vertical right drag (Maj held at its start or not) changes the height of the pivot. */
  const rise = async (shift: boolean) => {
    const from = await height();
    if (shift) await page.keyboard.down('Shift');
    await drag(page, canvas, 'right', 0, 120);
    if (shift) await page.keyboard.up('Shift');
    return Math.abs((await height()) - from);
  };
  for (const free of [false, true]) {
    if ((await camera.getAttribute('aria-pressed') === 'true') !== free) await camera.click();
    await expect(camera).toHaveAttribute('aria-pressed', String(free));
    expect(await rise(false), `clic droit, caméra ${free ? 'libre' : 'au sol'}`)[free ? 'toBeGreaterThan' : 'toBeLessThan'](free ? 0.5 : 0.3);
    expect(await rise(true), `Maj + clic droit, caméra ${free ? 'libre' : 'au sol'}`)[free ? 'toBeLessThan' : 'toBeGreaterThan'](free ? 0.3 : 0.5);
  }
});

test('Meshs : le clic molette tourne autour de l’asset, outil Vue comme Sélection', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./?page=sandbox');
  // The shaders of the first frame can take several seconds on a software renderer.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const viewport = page.locator('[data-mesh-viewport]');
  const cube = viewport.locator('.editor-camera [data-view-cube]');
  await expect(cube).toBeVisible();

  for (const tool of ['Vue', 'Sélection']) {
    await viewport.getByRole('button', { name: tool, exact: true }).first().click();
    const before = await turn(cube);
    await drag(page, viewport, 'middle', 150, 40);
    await expect.poll(() => turn(cube), tool).not.toBe(before);
  }
});
