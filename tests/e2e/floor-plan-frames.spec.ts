// Encadrements des ouvertures (GR-8, docs/61 § 7 et docs/57) : une ouverture posée avec l'outil
// reçoit l'encadrement de son type ; « Encadrement » dans sa barre le change ou le retire.
import { expect, test, type Page } from '@playwright/test';
import { openTestRoom, shelllessRoom } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : une porte posée a un encadrement, choisi en bois dans sa barre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, shelllessRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  await dialog.getByRole('button', { name: 'Portes et ouvertures' }).click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="door"]').click();
  // On the west wall (an outside wall: a door shut, framed all the same).
  await page.mouse.click(box.x + box.width / 2 - 3 * scale, box.y + box.height / 2 - 1.5 * scale);
  await expect(plan).toHaveAttribute('data-plan-doors', '1');
  const frame = dialog.locator('[data-plan-context] [data-plan-door-frame]');
  await expect(frame).toHaveValue('painted');
  await frame.selectOption('wood');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context] [data-plan-door-frame]')).toHaveValue('wood');
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.doors[0]).toMatchObject({ id: 'porte-1', kind: 'door', frame: 'wood' });
  const built = (room.entities as { id: string; colliders?: unknown[]; surface?: { material: string } }[]).find(item => item.id === 'plan-frame-porte-1');
  expect(built?.colliders).toHaveLength(3);
  expect(built?.surface?.material).toBe('wood');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/door-frame.png` });
});
