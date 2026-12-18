// Les trois parties du Lab partout (q. 800) : Meshs et ZIA prennent les volets de Construire —
// un clic replie ou rouvre un côté ; glissé, le bouton de bord règle la largeur d'un côté ouvert
// (lot BUGS-1, greg 2026-12-16 : il repliait le volet) et ne le replie que poussé bien au-delà de
// son minimum ; la largeur se règle aussi au séparateur, tout est retrouvé au rechargement.
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Grabs the edge button and slides it `dx` pixels (negative: to the left). */
async function slide(page: Page, edge: Locator, dx: number) {
  const box = (await edge.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 6 });
  await page.mouse.up();
}

test('Meshs : volets repliés au clic et au glisser, largeur au séparateur, retrouvés au rechargement', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  const grid = page.locator('[data-panel-columns="meshs"]');
  const left = page.locator('.mesh-left');
  const right = page.locator('.mesh-right');
  const leftEdge = page.locator('button[data-cols-toggle="left"]');
  const rightEdge = page.locator('button[data-cols-toggle="right"]');
  await expect(left).toBeVisible();
  await expect(leftEdge).toHaveAttribute('data-open', 'true');

  // Slid away from its side: the library widens, still open (it used to fold).
  const opened = (await left.boundingBox())!.width;
  await slide(page, leftEdge, 60);
  await expect(left).toBeVisible();
  await expect.poll(async () => Math.round((await left.boundingBox())!.width - opened)).toBeGreaterThan(40);
  await slide(page, leftEdge, -60);
  await expect(left).toBeVisible();
  await expect.poll(async () => Math.abs(Math.round((await left.boundingBox())!.width - opened))).toBeLessThan(6);
  // Pushed far past its narrowest width: the library folds; the button turns into a handle.
  await slide(page, leftEdge, -600);
  await expect(left).toBeHidden();
  await expect(leftEdge).toHaveAttribute('aria-pressed', 'false');
  await expect(leftEdge).toHaveAttribute('data-open', 'false');
  // A short slide the wrong way changes nothing; pulled out, it opens again.
  await slide(page, leftEdge, -40);
  await expect(left).toBeHidden();
  await slide(page, leftEdge, 50);
  await expect(left).toBeVisible();
  // A click still folds and opens.
  await rightEdge.click();
  await expect(right).toBeHidden();
  await expect(grid).toHaveAttribute('data-cols-hide-right', '');
  // The view fills the room left by the inspector.
  const center = (await page.locator('.mesh-center').boundingBox())!;
  const dock = (await page.locator('[data-mesh-dock]').boundingBox())!;
  expect(dock.x + dock.width - (center.x + center.width)).toBeLessThan(12);

  // The splitter widens the library (arrows: 20 px a step).
  const before = (await left.boundingBox())!.width;
  await page.locator('[data-cols-splitter="left"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => Math.round((await left.boundingBox())!.width - before)).toBe(40);

  // All of it remembered on this machine.
  await page.reload();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await expect(right).toBeHidden();
  await expect(rightEdge).toHaveAttribute('data-open', 'false');
  await expect.poll(async () => Math.round((await left.boundingBox())!.width - before)).toBe(40);
});

test('ZIA : les mêmes volets ; Construire garde les siens, au glisser aussi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=terminaux');
  await expect(page.locator('[data-term-dock]')).toBeVisible({ timeout: 20_000 });
  const leftEdge = page.locator('[data-term-dock] button[data-cols-toggle="left"]');
  const left = page.locator('.term-left');
  await expect(left).toBeVisible();
  // Nothing wider than the column (the « + Échange » menu used to cut its texts).
  expect(await left.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await leftEdge.click();
  await expect(left).toBeHidden();
  await leftEdge.click();
  await expect(left).toBeVisible();
  const inspector = page.locator('.term-inspector');
  await page.locator('[data-term-dock] button[data-cols-toggle="right"]').click();
  await expect(inspector).toBeHidden();
  // The ZIA's work takes the whole width left.
  const main = (await page.locator('.term-main').boundingBox())!;
  expect(main.width).toBeGreaterThan(1000);

  // Construire: the inspector's button, slid to the right, narrows the inspector; far, it folds it.
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();
  const inspectorEdge = page.locator('[data-toggle-panel="right"]');
  const panel = page.locator('[data-panel="right"]');
  await expect(inspectorEdge).toBeVisible({ timeout: 20_000 });
  await expect(inspectorEdge).toHaveAttribute('data-open', 'true');
  const wide = (await panel.boundingBox())!.width;
  await slide(page, inspectorEdge, -50);
  await expect(panel).toBeVisible();
  await expect.poll(async () => Math.round((await panel.boundingBox())!.width - wide)).toBeGreaterThan(30);
  await slide(page, inspectorEdge, 800);
  await expect(panel).toBeHidden();
  await expect(inspectorEdge).toHaveAttribute('data-open', 'false');
  await slide(page, inspectorEdge, -50);
  await expect(page.locator('[data-panel="right"]')).toBeVisible();
});
