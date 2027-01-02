// PIECES-27 à 31 (docs/253, étude validée par greg le 2027-01-01) : un mur s'ouvre, s'habille et se déplace
// depuis sa propre fiche, la même dans l'outil « Pièces » et en dehors ; un pan bouge seul ; les gestes attendus.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, fromAbove, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, point: readonly [number, number, number]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, point.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}
const shot = async (page: Page, name: string) => { if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/murs-${name}.png` }); };
async function open(page: Page) {
  // Hall (x −3..3, z 0..6) under the technical room, their wall on z 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  return { view: page.locator('canvas[data-robot-model]'), side: page.locator('[data-room-side], [data-room-inspector]'), left };
}

test('Pièces : un mur s’ouvre d’un « + », s’habille et se règle dans sa fiche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const { view, side } = await open(page);
  await page.mouse.click(...await screen(view, [1.7, 1.2, 0]));
  const card = side.locator('[data-room-wall-box]');
  await expect(card.locator('h4')).toContainText('Mur · ');
  const before = await card.locator('[data-wall-door]').count();
  await shot(page, '1-fiche');
  // Whole or not, the card adds one where the wall was clicked; « + » in the view when it is whole.
  if (before) await card.locator('[data-wall-open="none"]').click();
  await expect(card.locator('[data-wall-open="none"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-wall-plus]').click();
  await expect(card.locator('[data-wall-open="passage"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-wall-plus]')).toBeHidden();
  await shot(page, '2-ouvert');
  await card.locator('[data-wall-open="door"]').click();
  await expect(card.locator('[data-wall-door]')).toHaveCount(1);
  await card.locator('[data-wall-open-more]').click();
  await expect(card.locator('[data-wall-door]')).toHaveCount(2);
  // The covering of one side, then of the other.
  await card.locator('[data-wall-side]').nth(1).click();
  await expect(card.locator('[data-wall-side]').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-surface-preset="brick"]').first().click();
  await expect(card.locator('[data-surface-preset="brick"]').first()).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-wall-side]').nth(0).click();
  await expect(card.locator('[data-surface-preset="brick"]').first()).toHaveAttribute('aria-pressed', 'false');
  await shot(page, '3-revetement');
  await card.locator('[data-wall-door]').first().click();
  await expect(side.locator('[data-room-opening-box]')).toBeVisible();
});

test('Construire : la même fiche de mur hors de l’outil', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await page.mouse.click(...await screen(view, [1.7, 1.2, 0.05]));
  const card = page.locator('[data-plan-element] [data-wall-card]');
  await expect(card).toBeVisible();
  if (await card.locator('[data-wall-door]').count()) await card.locator('[data-wall-open="none"]').click();
  await expect(card.locator('[data-wall-open="none"]')).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-wall-open="passage"]').click();
  await expect(card.locator('[data-wall-open="passage"]')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, '4-hors-outil');
  await card.locator('[data-wall-side]').nth(1).click();
  await expect(card.locator('[data-wall-side]').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-wall-place] > summary').click();
  await card.locator('[data-room-wall-line]').fill('0.5');
  await card.locator('[data-room-wall-line]').press('Enter');
  await expect(card).toHaveAttribute('data-wall-card', /^x 0\.5 /);
  await expect(card.locator('[data-wall-open="passage"]')).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-wall-door]').click();
  await expect(view).toHaveAttribute('data-edit-selection', /^plan-(frame|lintel|door|sill)-/);
});

test('Pièces : un pan de mur bouge seul, dupliquer, cadrer, supprimer au clavier', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const { view, side } = await open(page);
  await side.locator('[data-room-item="hall"]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(2);
  await shot(page, '5-piece');
  await side.locator('[data-room-duplicate]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  await expect(side.locator('[data-room-message]')).toContainText('Pièce dupliquée');
  const copy = (await view.getAttribute('data-room-selected'))!;
  const box = async (id: string) => (await view.getAttribute('data-room-boxes'))!.split(';').find(item => item.startsWith(`${id} `))!.split(' ').slice(1).map(Number);
  const [x, z, width, depth] = await box(copy) as [number, number, number, number];
  // The south wall runs along both rooms: dragged, only the copy's goes, the size beside the pointer.
  await fromAbove(page);
  const middle = x + width / 2;
  await page.mouse.click(...await screen(view, [middle, 2.6, z + depth]));
  const card = side.locator('[data-room-wall-box]');
  await expect(card.locator('[data-wall-scope="pan"]')).toHaveAttribute('aria-pressed', 'true');
  const [from, to] = [await screen(view, [middle + 1, 2.6, z + depth]), await screen(view, [middle + 1, 2.6, z + depth + 1])];
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await expect(page.locator('[data-room-tip]')).toBeVisible();
  await expect(page.locator('[data-room-tip]')).toContainText('Ce pan déplacé de');
  await shot(page, '6-pan');
  await page.mouse.up();
  await expect(page.locator('[data-room-tip]')).toBeHidden();
  await expect.poll(async () => (await box(copy))[3]).toBeGreaterThan(depth + 0.5);
  expect((await box('hall'))[3]).toBe(depth);
  // A double click on its floor fills the view with it; Ctrl+D again, then Suppr.
  await page.mouse.dblclick(...await screen(view, [middle + 1.5, 0, z + 2]));
  await expect(view).toHaveAttribute('data-room-selected', copy);
  await page.waitForTimeout(500);
  await shot(page, '7-cadre');
  await page.keyboard.press('Control+d');
  await expect(side.locator('[data-room-item]')).toHaveCount(4);
  await page.keyboard.press('Delete');
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-room-item]')).toHaveCount(4);
});

test('Un seul mur garde son revêtement, de son côté (PIECES-32)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const { view, side } = await open(page);
  await page.mouse.click(...await screen(view, [1.7, 1.2, 0]));
  const card = side.locator('[data-room-wall-box]');
  const brick = card.locator('[data-surface-preset="brick"]').first();
  const [room, own] = [card.locator('[data-wall-finish="room"]'), card.locator('[data-wall-finish="own"]')];
  await card.locator('[data-wall-side]').nth(1).click();
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await own.click();
  await expect(own).toHaveAttribute('aria-pressed', 'true');
  await brick.click();
  await expect(brick).toHaveAttribute('aria-pressed', 'true');
  await shot(page, '8-ce-mur-seul');
  // The other side is the other room's: untouched.
  await card.locator('[data-wall-side]').nth(0).click();
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await expect(brick).toHaveAttribute('aria-pressed', 'false');
  // Back to the room's, which never changed.
  await card.locator('[data-wall-side]').nth(1).click();
  await expect(brick).toHaveAttribute('aria-pressed', 'true');
  await room.click();
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await expect(brick).toHaveAttribute('aria-pressed', 'false');
  // From another wall of the room: how many keep theirs, and all of them back at once.
  await own.click();
  await expect(own).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.click(...await screen(view, [-3, 1.2, 3]));
  await expect(card.locator('[data-wall-side]')).toHaveCount(0);
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await card.locator('[data-wall-finish-reset]').click();
  await expect(card.locator('[data-wall-finish-reset]')).toHaveCount(0);
});
