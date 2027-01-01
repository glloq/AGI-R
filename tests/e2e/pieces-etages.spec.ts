// Lots PIECES-4 à PIECES-6 (greg, 2026-12-18 : « impossible de créer des étages ou de gérer la hauteur
// de chaque pièce ; du mal pour créer une map avec plusieurs pièces au même niveau ») : tout depuis
// l'outil « Pièces » de la vue 3D, sans ouvrir le plan 2D.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { entityCount, fixtureRoom, fromAbove, openTestRoom, openTool, selectEntity, openMeasures } from './helpers';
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

test('Pièces : pièce collée reliée par un passage, hauteur libre, étage ajouté puis retiré', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  // Hall (x −3..3, z 0..6) and Local technique (x −3..3, z −4..0).
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await left.locator('[data-tool-tile="rooms"]').click();
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await expect(side).toBeVisible();
  // The storeys always shown, one for now.
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(1);
  await expect(side.locator('[data-room-storey-add]')).toBeVisible();

  // « Nouvelle pièce » drawn from outside up to just behind the hall's east wall (x = 3): set on
  // that wall, not a notch of the hall, and joined to it by a passage.
  await side.locator('[data-room-mode="room"]').click();
  // Full walls by default (PIECES-21); a passage when asked for.
  await expect(side.locator('[data-room-link]')).toHaveValue('none');
  await side.locator('[data-room-link]').selectOption('passage');
  const [from, to] = await screen(view, [[7, 0, 1], [2.8, 0, 5]]) as [[number, number], [number, number]];
  await drag(page, from, to);
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  const made = await view.getAttribute('data-room-selected');
  expect(made).toBeTruthy();
  await expect(view).toHaveAttribute('data-room-boxes', new RegExp(`${made} 3 1 4 4`));
  await expect(view).toHaveAttribute('data-room-boxes', /hall -3 0 6 6/);
  await expect(side.locator('[data-room-message]')).toContainText('reliée par un passage');

  // A storey added on top of the hall: chosen, its first room over the hall.
  await side.locator(`[data-room-item="hall"]`).click();
  await side.locator('[data-room-mode="pick"]').click();
  await side.locator('[data-room-storey-add]').click();
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(2);
  await expect(view).toHaveAttribute('data-room-storey', '1');
  await expect(side.locator('[data-room-item]')).toHaveCount(1);
  await expect(view).toHaveAttribute('data-room-boxes', /-3 0 6 6/);
  // Stairs now possible from the ground floor (CONSTRUIRE-4: in « Escaliers et ascenseurs »).
  await openTool(left, 'stairs');
  await side.locator('[data-room-storey-pick="0"]').click();
  await side.locator('[data-room-mode="stairs"]').click();
  const [[sx, sy]] = await screen(view, [[-2.5, 0, 1.5]]) as [[number, number]];
  await page.mouse.click(sx, sy);
  await expect(view).toHaveAttribute('data-room-stairs', /escalier-\d+ 0/);

  // The top storey removed (with the stairs up to it), then back with Ctrl+Z.
  await side.locator('[data-room-storey-pick="1"]').click();
  await side.locator('[data-room-storey-remove]').click();
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(1);
  await expect(view).toHaveAttribute('data-room-stairs', '');

  // Free height: 3.4 m typed for the new room only.
  await openTool(left, 'rooms');
  await side.locator('[data-room-mode="pick"]').click();
  await side.locator(`[data-room-item="${made}"]`).click();
  await openMeasures(page);
  await side.locator('[data-room-height-value]').fill('3.4');
  await side.locator('[data-room-height-value]').press('Enter');
  await expect(view).toHaveAttribute('data-room-heights', new RegExp(`${made} 3\\.4 0`));
  await expect(view).toHaveAttribute('data-room-heights', /hall 2\.\d+ 0/);
  // Its blue ball dragged upwards: higher still.
  const [ball, above] = await screen(view, [[5, 3.25, 3], [5, 4.6, 3]]) as [[number, number], [number, number]];
  await drag(page, ball, above);
  await expect.poll(async () => Number((await view.getAttribute('data-room-heights'))!.split(';').find(item => item.startsWith(`${made} `))!.split(' ')[1])).toBeGreaterThan(3.6);

});

// PIECES-21 et PIECES-22 (greg, 2026-12-22 : « à l'ajout d'une pièce ça crée automatiquement une porte
// que je ne peux pas modifier » ; « pareil pour les lumières »).
test('Pièces : murs pleins par défaut, ouverture choisie dans son trou, changée puis supprimée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-mode="room"]').click();
  const [from, to] = await screen(view, [[7, 0, 1], [2.8, 0, 5]]) as [[number, number], [number, number]];
  await drag(page, from, to);
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  await expect(side.locator('[data-room-message]')).toContainText('murs pleins');
  await expect(view).toHaveAttribute('data-room-chosen-opening', '');

  // The same room with a passage: its opening chosen by a click in its hole, another kind, gone.
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-room-item]')).toHaveCount(2);
  await side.locator('[data-room-link]').selectOption('passage');
  await drag(page, from, to);
  await expect(side.locator('[data-room-message]')).toContainText('reliée par un passage');
  const [[hx, hy]] = await screen(view, [[3, 1, 3]]) as [[number, number]];
  await page.mouse.click(hx, hy);
  await expect(view).toHaveAttribute('data-room-chosen-opening', /^porte-/);
  const id = (await view.getAttribute('data-room-chosen-opening'))!;
  await side.locator('[data-room-opening-kind]').selectOption('door');
  await expect.poll(() => entityCount(page, `plan-door-${id}`)).toBe(1);
  await expect(side.locator('[data-room-opening-kind]')).toHaveValue('door');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/ouverture-choisie.png` });
  await side.locator('[data-room-opening-remove]').click();
  await expect.poll(() => entityCount(page, `plan-door-${id}`)).toBe(0);
  await expect(side.locator('[data-room-opening-box]')).toBeHidden();
});

test('ouverture et lampe du plan : choisies dans la vue, réglées et supprimées comme des objets', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  const view = page.locator('canvas[data-robot-model]');
  const remove = page.locator('[data-edit-delete]');
  // « Suppr » on a part of an opening takes the whole opening.
  await selectEntity(page, 'plan-lintel-porte-bureau-1');
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect.poll(() => entityCount(page, 'plan-lintel-porte-bureau-1')).toBe(0);
  // A lamp made with its room: set, and it is a lamp of the plan of its own; then removed for good.
  await selectEntity(page, 'plan-light-couloir-1');
  await page.locator('[data-object-settings]').getByRole('checkbox', { name: 'Allumée au départ' }).uncheck();
  await expect(view).toHaveAttribute('data-edit-selection', /^plan-lamp-lampe-/);
  const lamp = (await view.getAttribute('data-edit-selection'))!;
  await expect(page.locator('[data-object-settings]').getByRole('checkbox', { name: 'Allumée au départ' })).not.toBeChecked();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/lampe-reglee.png` });
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect.poll(() => entityCount(page, lamp)).toBe(0);
  await expect.poll(() => entityCount(page, 'plan-light-couloir-1')).toBe(0);
});

test('Pièces : escalier posé, choisi, réglé, glissé et supprimé dans la vue ; cloison choisie puis supprimée (PIECES-7)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await left.locator('[data-tool-tile="rooms"]').click();
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-item="hall"]').click();
  await side.locator('[data-room-storey-add]').click();
  await side.locator('[data-room-storey-pick="0"]').click();

  // Human stairs laid and chosen (CONSTRUIRE-4: in « Escaliers et ascenseurs »).
  await openTool(left, 'stairs');
  await side.locator('[data-room-mode="stairs"]').click();
  await expect(side.locator('[data-room-stairs-new]')).toBeVisible();
  const [[sx, sy]] = await screen(view, [[-2.5, 0, 1.5]]) as [[number, number]];
  await page.mouse.click(sx, sy);
  await expect(view).toHaveAttribute('data-room-chosen-stairs', /^escalier-\d+ \+x human 1 -2\.5 1\.5$/);
  const panel = side.locator('[data-room-stairs-box]');
  await expect(panel).toBeVisible();
  // Width and underneath.
  await panel.locator('[data-room-stairs-width]').fill('1.2');
  await panel.locator('[data-room-stairs-width]').press('Enter');
  await expect(view).toHaveAttribute('data-room-chosen-stairs', / human 1\.2 /);
  await panel.locator('[data-room-stairs-under]').selectOption('open');
  await expect(panel.locator('[data-room-stairs-under]')).toHaveValue('open');

  // A lift beside the stairs, up to the storey above (PIECES-8), then removed.
  await side.locator('[data-room-mode="lift"]').click();
  const [[lx, ly]] = await screen(view, [[1.5, 0, 4.5]]) as [[number, number]];
  await page.mouse.click(lx, ly);
  // On demand by default (ESC-5): call buttons and floor panel; back and forth when chosen.
  await expect(view).toHaveAttribute('data-room-lifts', /^ascenseur-1 1 1\.5 4\.5 auto$/);
  await side.locator('[data-room-lift-mode="ascenseur-1"]').selectOption('cycle');
  await expect(view).toHaveAttribute('data-room-lifts', / cycle$/);
  await side.locator('[data-room-lift-mode="ascenseur-1"]').selectOption('auto');
  await expect(view).toHaveAttribute('data-room-lifts', / auto$/);
  // Fake floors on its panel (ESC-3): kept in the plan, shown again once the list is redrawn.
  const fake = side.locator('[data-room-lift-fake="ascenseur-1"]');
  await fake.fill('-1, Toit,  , Toit');
  await fake.press('Enter');
  await expect(fake).toHaveValue('-1, Toit');
  await side.locator('[data-room-lift-remove="ascenseur-1"]').click();
  await expect(view).toHaveAttribute('data-room-lifts', '');

  // Dragged 50 cm along Z in « Choisir », then deleted with the Delete key.
  await side.locator('[data-room-mode="pick"]').click();
  const [a, b] = await screen(view, [[-1.5, 0.3, 2.1], [-1.5, 0.3, 2.6]]) as [[number, number], [number, number]];
  await drag(page, a, b);
  await expect(view).toHaveAttribute('data-room-chosen-stairs', / -2\.5 2$/);
  await page.keyboard.press('Delete');
  await expect(view).toHaveAttribute('data-room-stairs', '');
  await expect(panel).toBeHidden();

  // An interior wall drawn, chosen by a click, then removed.
  await openTool(left, 'rooms');
  await side.locator('[data-room-mode="partition"]').click();
  const [p, q] = await screen(view, [[1, 0, 2], [1, 0, 4.5]]) as [[number, number], [number, number]];
  await drag(page, p, q);
  await expect(view).toHaveAttribute('data-room-partitions', /^mur-\d+$/);
  await side.locator('[data-room-mode="pick"]').click();
  // What the view cuts away is not under the pointer (PIECES-26): every wall shown, seen from above.
  await page.locator('[data-aid="cutaway"]').click();
  await fromAbove(page);
  const [[wx, wy]] = await screen(view, [[1, 2.5, 3.3]]) as [[number, number]];
  await page.mouse.click(wx, wy);
  await expect(view).toHaveAttribute('data-room-chosen-partition', /^mur-\d+$/);
  await side.locator('[data-room-partition-remove]').click();
  await expect(view).toHaveAttribute('data-room-partitions', '');
});
