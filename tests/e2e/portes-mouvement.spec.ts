// Lots AC-1 et AC-2 (docs/93) : une porte du plan choisie dans la vue 3D prend un mouvement qui
// va avec son aspect (une porte en bois bat, jamais ne monte), en double vantail ; elle se déplace
// le long de son mur depuis la vue (elle n'est plus bloquée « appartient au plan d'étage »).
import { expect, test, type Page } from '@playwright/test';
import { entityCount, fixtureRoom, openTestRoom, selectEntity } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('porte du plan : aspect bois, mouvement battant puis double, déplacée le long de son mur dans la 3D', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await selectEntity(page, 'plan-door-porte-reunion');
  const picker = page.locator('[data-inspector-door-picker]');
  await expect(picker).toBeVisible();
  // A plain panel allows every motion; the wooden look only swings or slides (never rises).
  await expect(picker.locator('[data-door-motion]')).toHaveCount(6);
  await picker.locator('[data-door-look="wood"]').click();
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion]')).toHaveCount(3);
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion="up"]')).toHaveCount(0);
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion="swing"]')).toHaveAttribute('aria-pressed', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/porte-mouvement.png` });
  await page.locator('[data-inspector-door-picker] [data-door-motion="swing2"]').click();
  await expect.poll(() => entityCount(page, 'plan-leaf-porte-reunion')).toBe(1);
  // Moved in the view by its X field: the door runs along its wall (z stays), the plan follows.
  await selectEntity(page, 'plan-door-porte-reunion');
  const panel = page.locator('[data-sandbox-editor]');
  await panel.locator('[data-transform] > summary').click();
  const x = panel.getByLabel('X (m)');
  await expect(x).toBeEnabled();
  const before = Number(await x.inputValue());
  await x.fill(String(before + 0.6));
  await x.press('Enter');
  await expect(panel.locator('[data-edit-message]')).not.toContainText('plan d’étage');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/porte-double.png` });
  const room = await downloadRoom(page);
  const door = room.floorPlan.doors.find((item: { id: string }) => item.id === 'porte-reunion');
  expect(door).toMatchObject({ look: 'wood', motion: 'swing2', z: 1 });
  expect(door.x).toBeCloseTo(-3.4, 1);
  const leaf = room.entities.find((entity: { id: string }) => entity.id === 'plan-leaf-porte-reunion');
  expect(leaf.mechanism.swing.hinge).toBe('+x');
  expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-door-porte-reunion', to: 'plan-leaf-porte-reunion' }));
});
