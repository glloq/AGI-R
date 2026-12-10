// Points d'un conduit déplacés, ajoutés et retirés dans le plan (PL-19, docs/57 § 2.3e).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('plan : le coin d’un conduit glissé entraîne ses côtés ; un point ajouté d’un double-clic, retiré avec Suppr', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => [box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale] as const;
  await plan.focus();
  await page.keyboard.press('d');
  for (const [x, z] of [[-2, 1.5], [1, 1.5], [1, -1]] as const) await page.mouse.click(...at(x, z));
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1');
  await expect(plan).toHaveAttribute('data-plan-duct-points', '-2 1.5,1 1.5,1 -1');
  // With the hand, the corner dragged east: the side going north follows it.
  await page.keyboard.press('v');
  await page.mouse.move(...at(1, 1.5));
  await page.mouse.down();
  await page.mouse.move(...at(1.5, 1.5), { steps: 3 });
  await page.mouse.move(...at(2, 1.5), { steps: 3 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1#1');
  await expect(plan).toHaveAttribute('data-plan-duct-points', '-2 1.5,2 1.5,2 -1');
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-point="1"]')).toContainText('Point 2');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // The chosen point raised to 25 cm: the duct climbs on the side before it.
  await dialog.locator('[data-plan-context] [data-plan-duct-point-level]').selectOption('0.25');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-level="1"]')).toHaveValue('0.25');
  await dialog.locator('[data-plan-context] [data-plan-duct-point-level]').selectOption('0');
  // A point more on the first side, then taken off.
  await page.mouse.dblclick(...at(0, 1.5));
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1#1');
  await expect(plan).toHaveAttribute('data-plan-duct-points', '-2 1.5,0 1.5,2 1.5,2 -1');
  await page.keyboard.press('Delete');
  await expect(plan).toHaveAttribute('data-plan-duct-points', '-2 1.5,2 1.5,2 -1');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1');
});
