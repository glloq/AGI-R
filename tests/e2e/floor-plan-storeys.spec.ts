// Plan sur plusieurs étages (PL-5, docs/57 § 2.6) : onglets d'étages, « + Étage » vide (greg
// 2026-12-10), pièce dessinée sur le filigrane, appliqué à la salle puis rouvert.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('plan : un étage ajouté au-dessus, dessiné sur le filigrane du rez-de-chaussée, gardé par la salle', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  const storeys = dialog.getByRole('group', { name: 'Étage affiché' });
  // One storey: its tab, and « Ajouter un étage ».
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(1);
  await storeys.getByRole('button', { name: 'Ajouter un étage' }).click();
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(2);
  await expect(storeys.getByRole('button', { name: 'Étage 1' })).toHaveAttribute('aria-pressed', 'true');
  // The new storey starts empty: a room drawn over the watermark of the ground storey (x −3..3).
  await expect(plan).toHaveAttribute('data-plan-rooms', '0');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => [box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale] as const;
  await plan.focus();
  await page.keyboard.press('r');
  await expect(plan).toHaveAttribute('data-plan-tool', 'rect');
  await page.mouse.move(...at(-3, -2));
  await page.mouse.down();
  await page.mouse.move(...at(0, 0), { steps: 4 });
  await page.mouse.move(...at(3, 2), { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await expect(storeys.getByRole('button', { name: 'Retirer l’étage' })).toBeVisible();
  await storeys.getByRole('button', { name: 'Rez-de-chaussée' }).click();
  await expect(storeys.getByRole('button', { name: 'Retirer l’étage' })).toBeHidden();
  // Stairs (PL-6a): a click near the west wall of the room (x −3..3), rising east to the storey above.
  await plan.focus();
  await page.keyboard.press('e');
  await expect(plan).toHaveAttribute('data-plan-tool', 'stairs');
  await page.mouse.click(...at(-2.75, 0));
  await expect(plan).toHaveAttribute('data-plan-stairs', '1');
  // Finished stairs (answers 283-286): a closet underneath, a wall on the left, the camera through.
  await dialog.locator('[data-plan-stairs-under]').selectOption('closet');
  await expect(dialog.locator('[data-plan-stairs-under]')).toHaveValue('closet');
  await dialog.locator('[data-plan-stairs-side="0"]').selectOption('wall');
  await expect(dialog.locator('[data-plan-stairs-side="0"]')).toHaveValue('wall');
  await expect(dialog.locator('[data-plan-stairs-side="1"]')).toHaveValue('auto');
  await dialog.locator('[data-plan-stairs-camera]').check();
  await expect(dialog.locator('[data-plan-stairs-camera]')).toBeChecked();
  // A stairwell of the tank (ES-3): the same stairs turned into a spiral cage, two turns a storey.
  await dialog.locator('[data-plan-stairs-steps]').selectOption('spiral');
  await expect(dialog.getByText('Cage d’escalier du tank', { exact: true })).toBeVisible();
  await expect(dialog.locator('[data-plan-stairs-turns]')).toHaveValue('2');
  // ES-5: its flights as moving belts.
  await dialog.locator('[data-plan-stairs-belt]').check();
  await expect(dialog.locator('[data-plan-stairs-belt]')).toBeChecked();
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  // Opened again: the two storeys are there.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  await expect(storeys.locator('[data-plan-storey]')).toHaveCount(2);
  await storeys.getByRole('button', { name: 'Étage 1' }).click();
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
});
