// « UV (option) » d'Apparence (docs/181) : déplier, couper et recoller des arêtes dans la vue 3D,
// placer les morceaux dans la fenêtre « Dépliage ».
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';
import { hooks } from './ui';

test('Meshs : déplier un cube, recoller une arête cliquée, glisser un morceau dans « Dépliage »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await page.locator(hooks.editer).click();
  await page.locator(hooks.atelier.meshs).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const host = page.locator('[data-mesh-viewport]');
  const map = page.locator('[data-mesh-uv-map]');
  const pieces = page.locator('[data-mesh-uv-window] [data-mesh-fact="uv-pieces"]');
  await expect(map).toBeHidden();

  // Open: edges are chosen, the window stands over the view; unfolded, twelve seams show.
  await page.locator('[data-mesh-uv] > summary').click();
  await expect(host).toHaveAttribute('data-mesh-tool', 'select');
  await expect(page.locator('[data-mesh-view-bar] [data-mesh-action="element-edge"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(pieces).toHaveAttribute('data-pieces', '0');
  await page.locator('[data-mesh-action="uv-unwrap"]').click();
  await expect(pieces).toHaveAttribute('data-pieces', '6');
  await expect(host).toHaveAttribute('data-mesh-seams', '12');

  // An edge met by a pointer leaving the centre of the front view, joined: two faces hold together.
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
  const at = await view.evaluate(layer => {
    const rect = layer.getBoundingClientRect();
    const lit = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
    for (let k = 0; k < 400; k++) {
      layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x + k, clientY: y, buttons: 0, bubbles: true }));
      if (lit.dataset.meshHoverEdge) return { x: x + k + 6, y };
    }
    return undefined;
  });
  expect(at, 'arête éclairée au survol').toBeDefined();
  await page.mouse.click(at!.x, at!.y);
  await expect(page.locator('[data-mesh-status]')).toContainText('1 arête(s)');
  await page.locator('[data-mesh-action="uv-join"]').click();
  await expect(pieces).toHaveAttribute('data-pieces', '5');
  await expect(host).toHaveAttribute('data-mesh-seams', '11');

  // A piece dragged in the map: its faces are chosen, one step of history.
  const box = (await map.boundingBox())!;
  const undo = page.locator('[data-edit-undo]');
  const found = await map.evaluate(canvas => {
    // The middle of the first filled piece, read from the picture itself: any point of it will do.
    const context = (canvas as HTMLCanvasElement).getContext('2d')!;
    const { width, height } = canvas as HTMLCanvasElement;
    const { data } = context.getImageData(0, 0, width, height);
    for (let y = 30; y < height - 30; y += 4) for (let x = 30; x < width - 30; x += 4) {
      const blue = (dx: number, dy: number) => data[((y + dy) * width + x + dx) * 4 + 2]! > 95;
      if (blue(0, 0) && blue(16, 0) && blue(0, 16) && blue(16, 16) && blue(8, 8)) return { x: (x + 8) / width, y: (y + 8) / height };
    }
    return undefined;
  });
  expect(found, 'un morceau dessiné').toBeDefined();
  const point = { x: box.x + found!.x * box.width, y: box.y + found!.y * box.height };
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 20, point.y + 10, { steps: 4 });
  await page.mouse.up();
  await expect(undo).toHaveAttribute('title', /Placer des morceaux/);
  await undo.click();
  await expect(undo).toHaveAttribute('title', /Recoller/);

  // Closed by its cross: the colours, the brush and the game's look are back.
  await page.locator('[data-mesh-uv-window] [data-window-close]').click();
  await expect(map).toBeHidden();
  await expect(host).toHaveAttribute('data-mesh-tool', 'brush');
  await expect(host).toHaveAttribute('data-mesh-display-mode', 'solid');
  await expect(host).not.toHaveAttribute('data-mesh-seams', /.*/);
});
