// Hauteur des pièces (PL-15, docs/57 § 2.3e) : dans le plan, « Plafond » dans la barre d'une pièce ;
// dans l'inspecteur 3D, « Plafond (m) » d'un sol choisi.
import { expect, test, type Page } from '@playwright/test';
import { openTestRoom, selectEntity, shelllessRoom } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : la hauteur sous plafond d’une pièce, dans le plan puis dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5), 2,6 m high.
  await openTestRoom(page, shelllessRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await dialog.getByRole('button', { name: 'Main', exact: true }).click();
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  await page.mouse.click(box.x + box.width / 2 - 2 * scale, box.y + box.height / 2 + 1.8 * scale);
  await expect(plan).toHaveAttribute('data-plan-selection', /^room:/);
  const ceiling = dialog.locator('[data-plan-context] [data-plan-room-height]');
  await expect(ceiling).toHaveValue('2.6');
  await ceiling.fill('4');
  await ceiling.press('Tab');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/room-height-plan.png` });
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  let room = await downloadRoom(page);
  const id = room.floorPlan.rooms[0].id as string;
  expect(room.floorPlan.rooms[0].height).toBe(4);
  const ceilingEntity = (room.entities as { id: string; position: number[] }[]).find(item => item.id === `plan-ceiling-${id}`)!;
  expect(ceilingEntity.position[1]).toBeGreaterThan(4);
  // From the inspector: back to 3 m.
  await selectEntity(page, `plan-floor-${id}`);
  // The room's settings are under « Toute la pièce » (q. 891), « Face visée » shows the floor's textures.
  await page.locator(`[data-plan-element="room:${id}"] [data-surface-tab="room"]`).click();
  const field = page.locator(`[data-plan-element="room:${id}"] [data-plan-room-height="${id}"]`);
  await expect(field).toHaveValue('4');
  await field.fill('3');
  await field.press('Tab');
  await expect(page.locator(`[data-plan-element="room:${id}"] [data-plan-room-height="${id}"]`)).toHaveValue('3');
  room = await downloadRoom(page);
  expect(room.floorPlan.rooms[0].height).toBe(3);
});
