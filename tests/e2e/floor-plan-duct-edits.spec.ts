// Conduits modifiables sur la carte Complexe (retour de greg du 2026-12-10) : l'étage qui a un
// escalier accepte un conduit, un conduit se déplace en entier, ses jumeaux suivent son habillage.
import { expect, test } from '@playwright/test';

test('plan de Complexe : un conduit vers une impasse, un conduit glissé en entier, l’habillage d’un jumeau, une ouverture', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 60_000 });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  const box = (await plan.boundingBox())!;
  const scale = Number(await plan.getAttribute('data-plan-scale'));
  const [cx, cz] = (await plan.getAttribute('data-plan-centre'))!.split(',').map(Number);
  const at = (x: number, z: number) => [box.x + box.width / 2 + (x - cx!) * scale, box.y + box.height / 2 + (z - cz!) * scale] as const;
  // Out of the red room to nowhere: a dead end (the ground storey has the tank's stairwell: it was refused).
  await plan.focus();
  await page.keyboard.press('d');
  for (const [x, z] of [[11, 1.5], [11, -1]] as const) await page.mouse.click(...at(x, z));
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '2');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-cap1]')).toBeChecked();
  // That dead end taken by its middle and slid 50 cm east.
  await page.keyboard.press('v');
  await page.mouse.click(...at(11, 0.9));
  await expect(plan).toHaveAttribute('data-plan-selection', /^duct:/);
  await page.mouse.move(...at(11, 0.9));
  await page.mouse.down();
  await page.mouse.move(...at(11.25, 0.9), { steps: 3 });
  await page.mouse.move(...at(11.5, 0.9), { steps: 3 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-duct-points', '11.5 1.5,11.5 -1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // The duct to the dark room, twin of the fall from upstairs, in stainless steel: the plan stays valid.
  await page.mouse.click(...at(10.5, 6.3));
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-sombre');
  await dialog.locator('[data-plan-context] [data-plan-duct-look-of]').selectOption('inox');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // An opening (PL-21), upstairs: a click on a side of
  // the chosen duct marks the spot, « + Ouverture » opens its roof there; turned to the floor, over
  // the hall, R-01 would fall into it, or into the dark elsewhere.
  await dialog.getByRole('button', { name: /Étage de ZIA/ }).click();
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  await page.mouse.click(...at(9.4, 6.3));
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-chute');
  await page.mouse.click(...at(9.6, 6.3));
  await dialog.locator('[data-plan-context] [data-plan-duct-opening-add]').click();
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-opening]')).toHaveCount(1);
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await dialog.locator('[data-plan-context] [data-plan-duct-opening="0"] [data-plan-duct-opening-face]').selectOption('bottom');
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-opening="0"] [data-plan-duct-opening-to]')).toHaveValue('');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
});
