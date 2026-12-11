// Sols, murs et plafonds en presets (MS-1, MS-2, docs/78) : 12 sols en images dans la barre d'une pièce du plan, et le
// petit modal « Régler… » (couleur, motif, finition) dont les réglages vont jusqu'à la dalle 3D.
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

test('plan : choisir le sol siliconé en image, le régler dans son modal, la dalle suit', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await dialog.getByRole('button', { name: 'Main', exact: true }).click();
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  await page.mouse.click(box.x + box.width / 2 - 2 * scale, box.y + box.height / 2 + 1.8 * scale);
  await expect(plan).toHaveAttribute('data-plan-selection', /^room:/);

  // The 12 floors of the list, and only them.
  const cards = dialog.locator('[data-plan-context] [data-surface-presets="floor"] [data-surface-preset]');
  await expect(cards).toHaveCount(12);
  await expect(cards.first()).toHaveAttribute('aria-label', 'Dalle béton');
  await dialog.locator('[data-plan-context] [data-surface-preset="resin"]').click();
  await expect(dialog.locator('[data-plan-context] [data-surface-preset="resin"]')).toHaveAttribute('aria-pressed', 'true');

  // Its settings, in a small dialog over the plan.
  await dialog.locator('[data-plan-context] [data-surface-tune="floor"]').click();
  const finish = page.getByRole('dialog', { name: 'Régler le sol' });
  await expect(finish).toBeVisible();
  await expect(finish).toContainText('Sol siliconé');
  await expect(finish.getByRole('group', { name: 'Couleur' })).toBeVisible();
  await expect(finish.getByLabel('Réflexion')).toBeVisible();
  await finish.locator('[data-finish-rotation="90"]').click();
  await finish.locator('[data-finish-scale]').fill('1.5');
  await finish.locator('[data-finish-scale]').press('Tab');
  await finish.locator('[data-finish-slider="emission"]').evaluate((input: HTMLInputElement) => {
    input.value = '0.3';
    input.dispatchEvent(new Event('change'));
  });
  await finish.locator('[data-finish-close]').click();
  await expect(finish).toBeHidden();
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');

  // Walls and ceiling (MS-2): their own lists, the board-formed concrete among the walls.
  await expect(dialog.locator('[data-plan-context] [data-surface-presets="walls"] [data-surface-preset]')).toHaveCount(13);
  await expect(dialog.locator('[data-plan-context] [data-surface-presets="ceiling"] [data-surface-preset]')).toHaveCount(8);
  await dialog.locator('[data-plan-context] [data-surface-presets="walls"] [data-surface-preset="board-concrete"]').click();
  await expect(dialog.locator('[data-plan-context] [data-surface-presets="walls"] [data-surface-preset="board-concrete"]')).toHaveAttribute('aria-pressed', 'true');
  await dialog.locator('[data-plan-context] [data-surface-tune="ceiling"]').click();
  await expect(page.getByRole('dialog', { name: 'Régler le plafond' })).toContainText('Plafond ·');
  await page.getByRole('dialog', { name: 'Régler le plafond' }).locator('[data-finish-close]').click();

  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.rooms[0].floor).toMatchObject({ material: 'resin', rotation: 90, scale: 1.5, emission: 0.3 });
  const slab = (room.entities as { id: string; surface?: Record<string, unknown> }[]).find(item => item.id.startsWith('plan-floor-'))!;
  expect(slab.surface).toMatchObject({ material: 'resin', rotation: 90, scale: 1.5, emission: 0.3 });
  expect(room.floorPlan.rooms[0].walls.material).toBe('board-concrete');
  expect(JSON.stringify((room.entities as { id: string }[]).filter(item => item.id.startsWith('plan-wall-')))).toContain('board-concrete');
});
