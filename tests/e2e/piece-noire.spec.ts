// Une pièce sans lampe, porte fermée, reste noire (greg, 2026-12-12, docs/61 § 20) : la lumière
// qui déborde par une ouverture ne va que dans la pièce où elle mène, pas à travers les murs.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/** Mean luminance (0..255) of a band of the game view, given in fractions of its width and height. */
async function bandLuminance(page: Page, band: { x0: number; x1: number; y0: number; y1: number }) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async ({ data, band }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const x0 = Math.round(band.x0 * image.width);
    const y0 = Math.round(band.y0 * image.height);
    const pixels = context.getImageData(x0, y0, Math.round(band.x1 * image.width) - x0, Math.round(band.y1 * image.height) - y0).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
    return sum / (pixels.length / 4);
  }, { data: shot, band });
}

test('une pièce sans lampe, porte fermée, reste noire : la lumière d’un passage voisin ne traverse pas ses murs', async ({ page }) => {
  // Hangar: the hall (lit) opens on the reserve (no lamp) by a crawl passage, always open. The
  // office beside the reserve loses its lamps and its passage becomes a door (shut, no leaf):
  // only the reserve gets the light of the crawl passage, the office stays black.
  const room = fixtureRoom('salles/hangar') as { title: string; floorPlan: { doors: { id: string; kind?: string }[] }; entities: { id: string }[] };
  const dark = {
    ...room,
    title: 'Bureau noir',
    spawn: [8, 0, 3.4],
    floorPlan: { ...room.floorPlan, doors: room.floorPlan.doors.map(door => door.id === 'porte-bureau' ? { ...door, kind: 'door' } : door) },
    entities: room.entities.filter(entity => !entity.id.startsWith('plan-light-bureau')),
  };
  await openTestRoom(page, dark);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.waitForTimeout(1500);
  // Above the robot (out of its LED), on the floor and the wall towards the reserve: before the
  // fix, the light of the crawl passage reached them through the wall (mean ≈ 2.8 of 255).
  const band = await bandLuminance(page, { x0: 0.15, x1: 0.7, y0: 0.25, y1: 0.45 });
  test.info().annotations.push({ type: 'image', description: `luminance du bureau noir ${band.toFixed(2)}` });
  expect(band).toBeLessThan(0.8);
});
