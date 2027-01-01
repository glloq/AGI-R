// Lot PIECES-23 (greg, 2026-12-27 : « placer une pièce très haute avec 2 à 3 étages qui donnent sur la
// pièce […] ou placer une pièce en hauteur par rapport à une autre ») : tout depuis l'outil « Pièces ».
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, openMeasures } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

async function drag(page: Page, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) {
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
}

test('Pièces : un hall monte sur deux étages et une pièce d’étage donne dessus ; une pièce posée en hauteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  // Hall (x −3..3, z 0..6) and Local technique (x −3..3, z −4..0).
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await left.locator('[data-tool-tile="rooms"]').click();
  const side = page.locator('[data-room-side], [data-room-inspector]');

  // Set in the air first, no storey: a room drawn east of the hall, joined to it, 2 m up in one stroke.
  await side.locator('[data-room-mode="room"]').click();
  await side.locator('[data-room-link]').selectOption('passage');
  await side.locator('[data-room-new-elevation]').selectOption('2');
  const [from, to] = await screen(view, [[7, 0, 1], [2.8, 0, 5]]) as [[number, number], [number, number]];
  await drag(page, from, to);
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  await expect(side.locator('[data-room-message]')).toContainText('posée à 2 m');
  await expect(side.locator('[data-room-message]')).toContainText('Plafond de « Hall » monté');
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(1);
  const high = (await view.getAttribute('data-room-selected'))!;
  await expect(view).toHaveAttribute('data-room-heights', new RegExp(`${high} [\\d.]+ 0 2(;|$)`));
  // The same place in figures, in the inspector; back on the floor, one Ctrl+Z.
  await side.locator('[data-room-mode="pick"]').click();
  await expect(side.locator('[data-room-elevation]')).toHaveValue('2');
  await openMeasures(page);
  await side.locator('[data-room-elevation-value]').fill('1.4');
  await side.locator('[data-room-elevation-value]').press('Enter');
  await expect(view).toHaveAttribute('data-room-heights', new RegExp(`${high} [\\d.]+ 0 1.4(;|$)`));

  // The hall up to a storey that does not exist yet: added, one volume.
  await side.locator('[data-room-item="hall"]').click();
  await openMeasures(page);
  await side.locator('[data-room-volume-kind="tall"]').click();
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(2);
  await expect(side.locator('[data-room-size]')).toContainText('monte jusqu’à « Étage 1 »');
  // Upstairs, its upper part is in the list and leads back to it.
  await side.locator('[data-room-storey-pick="1"]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(1);
  await side.locator('[data-room-item]').click();
  await expect(view).toHaveAttribute('data-room-storey', '0');
  await expect(view).toHaveAttribute('data-room-selected', 'hall');

  // A room of storey 1 drawn west of the hall opens onto it.
  await side.locator('[data-room-storey-pick="1"]').click();
  await side.locator('[data-room-mode="room"]').click();
  await side.locator('[data-room-new-elevation]').selectOption('0');
  const floor = Number((await view.getAttribute('data-room-floor')) ?? '0');
  expect(floor).toBeGreaterThan(2.5);
  const [a, b] = await screen(view, [[-6.5, floor, 1], [-2.8, floor, 5]]) as [[number, number], [number, number]];
  await drag(page, a, b);
  await expect(side.locator('[data-room-message]')).toContainText('reliée par un passage à « Hall »');
  await expect(side.locator('[data-room-item]')).toHaveCount(2);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/outil.png` });
});

// PIECES-24 (greg, 2026-12-28 : « on doit rendre ça optionnel »): the steps of an opening towards a lower floor.
for (const link of ['passage', 'door'] as const) {
  test(`une ouverture (${link}) vers une pièce plus basse n’a pas de marches ; une case les pose et les retire`, async ({ page }) => {
    await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
    const view = page.locator('canvas[data-robot-model]');
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await left.locator('[data-tool-tile="rooms"]').click();
    const side = page.locator('[data-room-side], [data-room-inspector]');
    await side.locator('[data-room-mode="room"]').click();
    await side.locator('[data-room-link]').selectOption(link);
    await side.locator('[data-room-new-elevation]').selectOption('1');
    const [from, to] = await screen(view, [[7, 0, 1], [2.8, 0, 5]]) as [[number, number], [number, number]];
    await drag(page, from, to);
    await expect(side.locator('[data-room-item]')).toHaveCount(3);
    await left.locator(hooks.leftTab.arborescence).click();
    await expect(page.locator('[data-tree-item*="plan-step-"]')).toHaveCount(0);
    // The frame of the opening is enough to reach it.
    await selectEntity(page, `plan-${link === 'door' ? 'door' : 'lintel'}-porte-2`);
    const box = page.locator('[data-inspector-door-climb]');
    await expect(box).not.toBeChecked();
    await box.check();
    await expect(page.locator('[data-inspector-door-climb]')).toBeChecked();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/marches-${link}.png` });
    await page.locator('[data-inspector-door-climb]').uncheck();
    await expect(page.locator('[data-inspector-door-climb]')).not.toBeChecked();
  });
}
