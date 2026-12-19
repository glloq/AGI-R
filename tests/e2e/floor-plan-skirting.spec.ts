// Plinthes d'une pièce (PL-17, docs/57) : « Plinthes » dans la barre d'une pièce du plan, sans
// ou en deux styles ; des planches basses au pied de ses murs en 3D.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : des plinthes en bois autour de la pièce choisie', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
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
  const skirting = dialog.locator('[data-plan-context] [data-plan-room-skirting]');
  await expect(skirting).toHaveValue('');
  await skirting.selectOption('wood');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context] [data-plan-room-skirting]')).toHaveValue('wood');
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.rooms[0].skirting).toBe('wood');
  // The room's four boards in one entity (PL-17c), one collider each.
  const boards = (room.entities as { id: string; size: number[]; colliders?: unknown[]; surface?: { material: string } }[]).filter(item => item.id.startsWith('plan-skirting-'));
  expect(boards).toHaveLength(1);
  expect(boards[0]!.colliders).toHaveLength(4);
  expect(boards.every(item => item.surface?.material === 'wood' && Math.abs(item.size[1]! - 0.12) < 1e-6)).toBe(true);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/skirting-3d.png` });
});
