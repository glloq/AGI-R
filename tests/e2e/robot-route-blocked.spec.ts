// Trajet barré (docs/39 § 10.3 et § 10.5) : un « Aller à » tout droit à travers un solide fixe est
// rouge dans la vue à partir de l'obstacle, dit au diagnostic, et « Contourner » ajoute le détour.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';

test('Animer : « Aller à » à travers une caisse — trait rouge, remarque, « Contourner » en une étape', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const [sx, , sz] = (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number) as [number, number, number];
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-left-tab="animations"]').click();
  await page.locator('[data-anim-new-usage="robot"]').click();
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-anim-time]').fill('1');
  await page.locator('[data-anim-time]').press('Enter');
  await page.locator('[data-anim-robot-add="goto"]').click();
  const drive = page.locator('[data-anim-robot-row][data-do="goto"]');
  await expect(drive).toHaveCount(1);
  // Onto the crate (« Objet sélectionné »): the robot stops against it, nothing in the way.
  await selectEntity(page, 'materials-1-crate');
  await drive.getByRole('button', { name: 'Objet sélectionné' }).click();
  const fields = [drive.locator('[data-key="robot.1.to.0"]'), drive.locator('[data-key="robot.1.to.1"]')];
  const [cx, cz] = [Number(await fields[0]!.inputValue()), Number(await fields[1]!.inputValue())];
  const clear = Number(await canvas.getAttribute('data-animation-guides'));
  // Then 0.9 m past it along the same line: straight through the crate.
  const length = Math.hypot(cx - sx, cz - sz);
  const beyond = [cx + (cx - sx) / length * 0.9, cz + (cz - sz) / length * 0.9].map(value => (Math.round(value * 100) / 100).toString());
  for (const [axis, value] of beyond.entries()) {
    await fields[axis]!.fill(value);
    await fields[axis]!.press('Enter');
  }
  await expect(drive).toHaveAttribute('title', new RegExp(`vers X ${beyond[0]!.replace('.', '\\.')}`));
  // In the view: the leg turns red where R-01 meets the crate, with a cross (two more segments and a cross of three, one fewer plain leg).
  await expect(canvas).toHaveAttribute('data-animation-guides', String(clear + 4));
  const path = testInfo.outputPath('trajet-barre.png');
  await canvas.screenshot({ path });
  await testInfo.attach('trajet-barre', { path, contentType: 'image/png' });

  await page.locator('[data-anim-tab="diagnostic"]').click();
  const remark = page.locator('[data-anim-advice] > li[data-advice="route-blocked"]');
  await expect(remark).toContainText('tout droit à travers');
  await remark.locator('[data-advice-fix="detour"]').click();
  await expect(page.locator('.anim-status')).toContainText('R-01 contourne');
  await expect(remark).toHaveCount(0);
  await page.locator('[data-anim-tab="robot"]').click();
  const added = await page.locator('[data-anim-robot-row][data-do="goto"]').count();
  expect(added).toBeGreaterThanOrEqual(2);
  expect(added).toBeLessThanOrEqual(3);
  // The red is gone with the remark.
  const after = Number(await canvas.getAttribute('data-animation-guides'));
  expect(after).toBe(clear + 4 * (added - 1));
  // One step: undone, the blocked route is back.
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-anim-robot-row][data-do="goto"]')).toHaveCount(1);
  await expect(canvas).toHaveAttribute('data-animation-guides', String(clear + 4));
});
