// Plan d'étage : lampes au plafond choisies en images, posées, déplacées, retirées ; le même choix
// dans l'inspecteur (ADR 0085).
import { expect, test, type Page } from '@playwright/test';
import { openTestRoom, selectEntity, shelllessRoom } from './helpers';

/** The room as it is, from « Exporter » in the header. */
async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}
type Built = { id: string; size: number[]; position: number[]; model?: string; mechanism?: { type: string; style?: string } };

test('plan : lampes au plafond en images, posées, changées, retirées ; le même choix dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  await openTestRoom(page, shelllessRoom('salles/lampe'), { edit: true });
  const view = page.locator('canvas[data-robot-model]');

  // A light placed by hand (not of a plan): the inspector shows the kit lamps in pictures, no names.
  await selectEntity(page, 'centre-lamp');
  const free = page.locator('[data-inspector-lamp-picker]');
  await expect(free.locator('button')).toHaveCount(12);
  await expect(free.locator('button').first()).toHaveText('');
  await expect(free).toHaveAttribute('data-value', 'bulb');
  await free.locator('[data-lamp-look="globe"]').click();
  await expect(page.locator('[data-inspector-lamp-picker]')).toHaveAttribute('data-value', 'globe');
  await expect(page.locator('[data-inspector-lamp-picker] [data-lamp-look="globe"] img')).toHaveAttribute('src', /^data:image\/png/);
  const before = await downloadRoom(page);
  const lamp = (before.entities as Built[]).find(entity => entity.id === 'centre-lamp')!;
  expect(lamp.model).toBe('pendant-globe');
  expect(lamp.mechanism?.style).toBe('bulb');

  // The plan: a room of 6 × 5 m (x −3..3, z −2.5..2.5), lit by its generated lamps.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await dialog.getByRole('button', { name: 'Lumière', exact: true }).click();
  await dialog.getByRole('button', { name: 'Éclairer toutes les pièces' }).click();
  await expect(plan).toHaveAttribute('data-plan-lights', '4');
  await dialog.getByRole('button', { name: 'Lumière', exact: true }).click();
  await plan.focus();
  await page.keyboard.press('l');
  await expect(plan).toHaveAttribute('data-plan-tool', 'lamp');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);
  const deselect = async () => {
    await plan.focus();
    await page.keyboard.press('Escape');
    await expect(plan).toHaveAttribute('data-plan-selection', '');
  };

  // A generated lamp (grid of 2 × 2: x ±1.5, z ±1.25): chosen, then an industrial pendant. The
  // room's four lamps become its own.
  await click(-1.5, -1.25);
  await expect(plan).toHaveAttribute('data-plan-selection', 'lamp:plan-light-piece-1-1');
  const bar = dialog.locator('[data-plan-lamp-look]');
  await expect(bar.locator('button')).toHaveCount(13);
  await bar.locator('[data-lamp-look="cone"]').click();
  await expect(plan).toHaveAttribute('data-plan-selection', 'lamp:plan-lamp-lampe-1');
  await expect(plan).toHaveAttribute('data-plan-lamps', '4');
  await expect(plan).toHaveAttribute('data-plan-lights', '4');

  // The tool's own pictures: a twin tube at the centre, turned a quarter.
  await deselect();
  await dialog.locator('[data-plan-lampbar] [data-lamp-look="tubes"]').click();
  await click(0, 0);
  await expect(plan).toHaveAttribute('data-plan-lamps', '5');
  await expect(plan).toHaveAttribute('data-plan-selection', 'lamp:plan-lamp-lampe-5');
  await dialog.locator('[data-plan-lamp-turn]').click();
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-lamps.png` });

  // Out of the room: refused, with the reason.
  await deselect();
  await click(4.2, 0);
  await expect(plan).toHaveAttribute('data-plan-lamps', '5');
  await expect(dialog.locator('[data-plan-problems]')).toContainText('hors des pièces');

  // One removed (Suppr), one dragged.
  await click(1.5, 1.25);
  await expect(plan).toHaveAttribute('data-plan-selection', 'lamp:plan-lamp-lampe-4');
  await plan.focus();
  await page.keyboard.press('Delete');
  await expect(plan).toHaveAttribute('data-plan-lamps', '4');
  await page.mouse.move(at(1.5, -1.25).x, at(1.5, -1.25).y);
  await page.mouse.down();
  await page.mouse.move(at(2, -1.5).x, at(2, -1.5).y, { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-selection', 'lamp:plan-lamp-lampe-2');

  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.lamps).toHaveLength(4);
  expect(room.floorPlan.lamps.find((item: { id: string }) => item.id === 'lampe-2')).toMatchObject({ x: 2, z: -1.5 });
  const entities = room.entities as Built[];
  expect(entities.find(entity => entity.id === 'plan-lamp-lampe-1')?.model).toBe('pendant-cone');
  const tube = entities.find(entity => entity.id === 'plan-lamp-lampe-5')!;
  expect(tube.model).toBe('twin-tube');
  expect(tube.size[2]!).toBeGreaterThan(tube.size[0]!);
  expect(entities.some(entity => entity.id === 'plan-lamp-lampe-4')).toBe(false);

  // The inspector of a lamp of the plan: the same pictures, the room's style first; the plan follows.
  await selectEntity(page, 'plan-lamp-lampe-2');
  const inspector = page.locator('[data-inspector-lamp-picker]');
  await expect(inspector.locator('button')).toHaveCount(13);
  await inspector.locator('[data-lamp-look="panel"]').click();
  await expect(view).toHaveAttribute('data-edit-selection', 'plan-lamp-lampe-2');
  await expect(page.locator('[data-inspector-lamp-picker]')).toHaveAttribute('data-value', 'panel');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/inspector-lamps.png` });
  const after = await downloadRoom(page);
  expect(after.floorPlan.lamps.find((item: { id: string }) => item.id === 'lampe-2')).toMatchObject({ look: 'panel' });
  expect((after.entities as Built[]).find(entity => entity.id === 'plan-lamp-lampe-2')?.model).toBe('led-panel');
});
