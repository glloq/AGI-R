// Câbles et tuyaux (docs/55, lot T0) : un seul appel de dessin pour tous les tubes du niveau, et
// une salle qui s'ouvre quand même si leur module ne se télécharge pas.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/** Opens the qualification scene and returns its view once a frame is drawn. */
async function open(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await expect(view).toHaveAttribute('data-draw-calls', /\d+/);
  return view;
}

test('câbles et tuyaux : la salle chargée en un appel de dessin, la salle tient sans leur module', async ({ page, browser }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const view = await open(page);
  // 17 cables (a busbar and a conduit among them) and 6 pipes: the triangles of the generator (tests/tubes.test.ts), no floor line.
  await expect(view).toHaveAttribute('data-tubes', '828');
  await expect(view).toHaveAttribute('data-floor-lines', '0');
  await page.waitForTimeout(500);
  const withTubes = Number(await view.getAttribute('data-draw-calls'));
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/tubes.png` });

  // Same scene, the module refused: no tube, two draw calls less (the tubes, the signal cable), nothing broken.
  const context = await browser.newContext();
  const bare = await context.newPage();
  await bare.route(/\/floor-lines-(?!loader|lab)[^/]*\.js$/, route => route.abort());
  const without = await open(bare);
  await expect(without).not.toHaveAttribute('data-tubes', /./);
  await bare.waitForTimeout(500);
  expect(Number(await without.getAttribute('data-draw-calls'))).toBe(withTubes - 2);
  await context.close();

  // Edit view: the tubes are drawn too.
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(view).toHaveAttribute('data-tubes', '828');
});

test('câble de signal : il s’allume en vert avec l’interrupteur, lisible à l’image (lot T3b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  // From under the switch, along the floor to the north wall, then up it: in front of the robot.
  const room = {
    ...fixture, spawn: [-0.5, 0, 1.25], lighting: undefined,
    routes: [{ id: 'cable-signal', profile: 'cable', color: 'black', radius: 0.02, signal: 'interrupteur', points: [[-0.3, 0.02, 0.55, 3], [-0.3, 0.02, -2.98, 3], [-0.3, 1.4, -2.98, 5]] }],
  };
  const canvas = page.locator('canvas[data-robot-model]');
  await page.goto('./?page=studio');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Charger' }).click();
  await page.locator('[data-room-file]').setInputFiles({ name: 'signal.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(room)) });
  await expect(canvas).toHaveAttribute('data-tubes', /^[1-9]/);
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Interrupteur');
  await page.waitForTimeout(400);
  // Green pixels: what the glow adds, counted on the image (a readability test, not game logic).
  // The 3D view alone: the guide and the HUD drawn over it (the gear is green) stay out of the count.
  const green = async () => {
    const shot = await canvas.screenshot({ style: '* { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    return page.evaluate(async bytes => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, image.width, image.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > data[i]! + 40 && data[i + 1]! > data[i + 2]! + 15) count++;
      return count;
    }, [...shot]);
  };
  const off = await green();
  await expect(canvas).not.toHaveAttribute('data-signal-cables', /./);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-signal-cables', 'cable-signal');
  await page.waitForTimeout(400);
  const on = await green();
  console.log(`câble de signal ${JSON.stringify({ off, on })}`);
  expect(on).toBeGreaterThan(off + 150);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/signal-cable.png` });
  // Off again: the glow goes.
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-signal-cables', '');
});
