// Retour de greg (2026-12-09) : la rotation à la souris suit le cercle de l'axe pendant qu'on glisse
// (libre au degré près, par crans du réglage Rotation sous Maj), au lieu de tourner d'un cran au relâchement ; un clic tourne encore d'un pas.
import { expect, test } from '@playwright/test';
import { editorTool, fixtureRoom, frameSelection, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('tourner à la souris : l’objet suit le cercle vertical pendant le glisser, une étape d’annulation', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'bureau');
  await frameSelection(page);
  await page.locator('[data-edit-turn]').selectOption('90');
  await editorTool(page, 'Tourner');
  await expect(canvas).toHaveAttribute('data-edit-gizmo', 'rotate');
  const field = page.locator('[data-edit-size]').first();
  const width = async () => Math.round(Number(await field.inputValue()) * 100) / 100;
  await expect.poll(width).toBe(1.4);

  // Points of the vertical ring (Y), found by hovering round the middle of the view; their middle is
  // the centre of the gizmo on the screen.
  const view = (await canvas.boundingBox())!;
  const hits: [number, number][] = [];
  for (let radius = 10; radius <= 260; radius += 10) {
    for (let angle = 0; angle < 360; angle += 20) {
      const point = [view.x + view.width / 2 + radius * Math.cos(angle * Math.PI / 180), view.y + view.height / 2 + radius * Math.sin(angle * Math.PI / 180)] as const;
      await page.mouse.move(...point);
      if ((await canvas.getAttribute('data-edit-gizmo')) === 'rotate:y') hits.push([point[0], point[1]]);
    }
  }
  expect(hits.length).toBeGreaterThan(4);
  const centre = [0, 1].map(i => hits.reduce((sum, hit) => sum + hit[i]!, 0) / hits.length) as [number, number];
  const press = hits[0]!;
  const start = Math.atan2(press[1] - centre[1], press[0] - centre[0]) * 180 / Math.PI;
  const reach = Math.hypot(press[0] - centre[0], press[1] - centre[1]);
  const at = (angle: number, radius: number) => [centre[0] + radius * Math.cos(angle * Math.PI / 180), centre[1] + radius * Math.sin(angle * Math.PI / 180)] as const;

  // Pressed on the ring, then moved round it, wider: the desk turns while the mouse goes round,
  // before the release.
  await page.mouse.move(...press);
  await page.mouse.down();
  const message = page.locator('[data-edit-message]');
  await page.mouse.move(...at(start, reach * 1.6), { steps: 4 });
  // Free, to the degree, while the mouse goes round (greg, 2026-12-09)…
  const angleShown = async () => Number(/Rotation Y : ([+-]?\d+)°/.exec((await message.textContent()) ?? '')?.[1] ?? 'NaN');
  const seen = new Set<number>();
  for (let step = 1; step <= 4; step++) {
    await page.mouse.move(...at(start + step * 7, reach * 1.6), { steps: 2 });
    seen.add(await angleShown());
  }
  expect([...seen].some(value => Number.isFinite(value) && value % 90 !== 0)).toBe(true);
  await expect(message).toContainText('Maj : par crans');
  // … and by steps of « Rotation » (90° here) with Shift held.
  await page.keyboard.down('Shift');
  let shown = NaN;
  for (let step = 5; step <= 40 && Math.abs(shown) !== 90; step++) {
    await page.mouse.move(...at(start + step * 6, reach * 1.6), { steps: 2 });
    shown = await angleShown();
    expect(Number.isNaN(shown) || shown % 90 === 0).toBe(true);
  }
  expect(Math.abs(shown)).toBe(90);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  // Turned by quarter turns: its width and depth swapped; one undo brings it back.
  await expect.poll(width).toBe(0.8);
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await expect.poll(width).toBe(1.4);

  // A click on the ring (no drag) still turns by one step.
  await page.mouse.click(...press);
  await expect.poll(width).toBe(0.8);
});
