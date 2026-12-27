// Plan d'étage : murs intérieurs validés par Entrée, formes de pilier, chatière sur l'extérieur (ADR 0083).
import { expect, test, type Page } from '@playwright/test';
import { openTestRoom, selectEntity, shelllessRoom } from './helpers';
import { hooks } from './ui';

/** The room as it is, from « Exporter » in the header. */
async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : un mur intérieur tracé dans une pièce et validé par Entrée, un pilier rond, des portes vers l’extérieur choisies en images', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  // A room without a floor plan: the plan opens on one room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, shelllessRoom('salles/lampe'), { edit: true });
  // An object chosen in the 3D view: the plan's keys must never reach it.
  await selectEntity(page, 'pillar');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-edit-selection', 'pillar');
  await page.locator(hooks.open.plan).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.locator(hooks.dialog.plan);
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  // Every tool keeps the plan where it is: the hint stays on one line.
  await dialog.getByRole('button', { name: 'Murs', exact: true }).click();
  const box = (await plan.boundingBox())!;
  // Fitted with 2 m around: 10 × 9 m at least, centred on the room.
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);

  // Walls tool: a click on the north wall, then one per corner inside the room, Entrée.
  await click(-1, -2.5);
  await click(-1, 0.5);
  await click(1.5, 0.5);
  await expect(plan).toHaveAttribute('data-plan-path', '3');
  await expect(plan).toHaveAttribute('data-plan-path-kind', 'interior');
  await expect(dialog.locator('[data-plan-hint]')).toContainText('Entrée');
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-path', '0');
  await expect(plan).toHaveAttribute('data-plan-partitions', '1');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await expect(plan).toHaveAttribute('data-plan-selection', 'partition:mur-1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context]')).toContainText('Mur intérieur');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-interior.png` });
  // A path started outside the room is a room again; Échap drops its corners one by one.
  await click(4, -2);
  await expect(plan).toHaveAttribute('data-plan-path-kind', 'room');
  await page.keyboard.press('Escape');
  await expect(plan).toHaveAttribute('data-plan-path', '0');
  // R and I choose the plan's tools (they turned or isolated the 3D selection behind the dialog).
  await page.keyboard.press('r');
  await expect(plan).toHaveAttribute('data-plan-tool', 'rect');
  await page.keyboard.press('m');
  await expect(view).toHaveAttribute('data-edit-selection', 'pillar');

  // Pillar tool: a round pillar.
  await dialog.getByRole('button', { name: 'Pilier', exact: true }).click();
  await dialog.locator('[data-plan-pillar-shape]').selectOption('round');
  await click(2, -1.5);
  await expect(plan).toHaveAttribute('data-plan-pillars', '1');
  await expect(dialog.locator('[data-plan-pillar-shape-field]')).toHaveValue('round');

  // Doors tool: a low passage on the outside south wall, shut by a robot flap.
  await dialog.getByRole('button', { name: 'Portes et ouvertures' }).click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="crawl"]').click();
  await click(-2, 2.5);
  await expect(plan).toHaveAttribute('data-plan-doors', '1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-door-nowhere]')).toContainText('Chatière');
  // Its bar offers, in pictures, only what stays shut on an outside wall; a vent instead of the flap.
  const picked = dialog.locator('[data-plan-door-kind]');
  await expect(picked.locator('[data-opening-kind]')).toHaveCount(2);
  await expect(picked.locator('[data-door-look]')).toHaveCount(3);
  await picked.locator('[data-door-look="vent"]').click();
  await expect(dialog.locator('[data-plan-door-kind]')).toHaveAttribute('data-look', 'vent');
  // The look pictures are the kit's models, rendered (not blank).
  await expect(dialog.locator('[data-plan-door-kind] [data-door-look="vent"] img')).toHaveAttribute('src', /^data:image\/png/);
  // The tool: a door bricked up, on the west wall (back from the card to the tool's settings).
  await dialog.locator('[data-plan-back-tool]').click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="door"]').click();
  await dialog.locator('[data-plan-doorbar] [data-door-look="bricked"]').click();
  await click(-3, -1.5);
  await expect(plan).toHaveAttribute('data-plan-doors', '2');
  await expect(dialog.locator('[data-plan-door-kind]')).toHaveAttribute('data-look', 'bricked');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-door-looks.png` });

  await dialog.getByRole('button', { name: 'Créer le niveau' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  type Built = { id: string; size: number[]; model?: string; structure?: string };
  const entities = room.entities as Built[];
  expect(room.floorPlan.partitions).toEqual([{ id: 'mur-1', points: [[-1, -2.5], [-1, 0.5], [1.5, 0.5]] }]);
  const walls = entities.filter(entity => entity.id.startsWith('plan-partition-mur-1-'));
  expect(walls).toHaveLength(2);
  expect(walls.every(entity => entity.structure === 'wall' && entity.size[1] === room.floorPlan.height)).toBe(true);
  expect(entities.find(entity => entity.structure === 'pillar')?.model).toBe('round-column');
  expect(entities.find(entity => entity.id === 'plan-door-porte-1')?.model).toBe('vent-cover');
  expect(entities.find(entity => entity.id === 'plan-door-porte-2')?.model).toBe('bricked-doorway');

  // The inspector of the bricked door, chosen in the view: the same pictures, as its wall allows.
  await selectEntity(page, 'plan-door-porte-2');
  const inspector = page.locator('[data-inspector-door-picker]');
  await expect(inspector).toHaveAttribute('data-look', 'bricked');
  // PORTES-1: on an outside wall the « Passages » tab holds the bricked doorway only; a door is on hinges.
  await expect(inspector.locator('[data-door-look]')).toHaveCount(1);
  await inspector.locator('[data-door-family="swing"]').click();
  await inspector.locator('[data-door-look="wood"]').click();
  await expect(page.locator('[data-inspector-door-picker]')).toHaveAttribute('data-look', 'wood');
  await expect(view).toHaveAttribute('data-edit-selection', 'plan-door-porte-2');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/inspector-door-looks.png` });
  const after = await downloadRoom(page);
  expect(after.floorPlan.doors.find((door: { id: string }) => door.id === 'porte-2')).toMatchObject({ kind: 'door', look: 'wood' });
  expect((after.entities as Built[]).find(entity => entity.id === 'plan-door-porte-2')?.model).toBe('wooden-door');
});

test('plan : un mur tracé d’un mur à l’autre ferme un coin et crée une seconde pièce (PL-9)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, shelllessRoom('salles/lampe'), { edit: true });
  await page.locator(hooks.open.plan).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.locator(hooks.dialog.plan);
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await dialog.getByRole('button', { name: 'Murs', exact: true }).click();
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);
  // From the south wall up to z = 1, then east to the east wall: the corner is closed off.
  await click(1.5, 2.5);
  await click(1.5, 1);
  await click(3, 1);
  await expect(plan).toHaveAttribute('data-plan-path-kind', 'interior');
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-rooms', '2');
  await expect(plan).toHaveAttribute('data-plan-partitions', '0');
  await expect(plan).toHaveAttribute('data-plan-selection', /^room:/);
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // One undo step gives the single room back.
  await page.keyboard.press('Control+z');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
});
