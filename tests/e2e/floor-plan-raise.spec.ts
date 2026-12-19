// Sol de pièce surélevé (PL-10b-3a, docs/57 § 2.3b) : dans le plan, « Sol à … » dans la barre
// d'une pièce ; la rampe ou les marches de ses ouvertures apparaissent ; dans l'inspecteur 3D, le
// réglage « Sol » d'un sol choisi.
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

test('plan : une pièce au sol surélevé, ses marches et son seuil ; l’inspecteur règle le sol', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/sols-sureleves'), { edit: true });
  expect(await entityCount(page, 'plan-step-porte-controle-1')).toBe(1);
  // The duct under the control room's floor comes out through a floor hatch (PL-10b-3b).
  expect(await entityCount(page, 'plan-duct-conduit-sous-sol-hatch-2')).toBe(1);
  // The stage's floor, from the inspector: 30 → 50 cm, the ramp becomes stairs.
  await selectEntity(page, 'plan-floor-estrade');
  const floor = page.locator('[data-plan-element="room:estrade"]');
  // The room's settings are under « Toute la pièce » (q. 891).
  await floor.locator('[data-surface-tab="room"]').click();
  await expect(floor.locator('[data-plan-room-raise="estrade"]')).toHaveValue('0.3');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-sandbox-editor]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/raised-inspector.png` });
  await floor.locator('[data-plan-room-raise="estrade"]').selectOption('0.5');
  await expect(page.locator('[data-plan-element="room:estrade"] [data-plan-room-raise="estrade"]')).toHaveValue('0.5');
  // In the plan: the control room back on the ground, its stairs and sill go.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '3');
  const box = (await plan.boundingBox())!;
  // The plan fits x −4..5, z −3..3 with 2 m around: centred on (0.5, 0).
  const scale = Math.min(box.width / 13, box.height / 10);
  await page.mouse.click(box.x + box.width / 2 + (3 - 0.5) * scale, box.y + box.height / 2 + 1.5 * scale);
  await expect(plan).toHaveAttribute('data-plan-selection', 'room:controle');
  const raise = dialog.locator('[data-plan-context] [data-plan-room-raise]');
  await expect(raise).toHaveValue('0.75');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/raised-plan.png` });
  await raise.selectOption('0');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  const rooms = room.floorPlan.rooms as { id: string; raise?: number }[];
  expect(rooms.map(item => [item.id, item.raise])).toEqual([['hall', undefined], ['estrade', 0.5], ['controle', undefined]]);
  const ids = (room.entities as { id: string; shape?: string }[]);
  expect(ids.find(item => item.id === 'plan-step-passage-estrade-1')?.shape).toBe('stairs');
  expect(ids.some(item => item.id === 'plan-step-porte-controle-1')).toBe(false);
  expect(ids.some(item => item.id === 'plan-sill-porte-controle')).toBe(false);
});
