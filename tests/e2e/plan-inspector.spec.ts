// Réglages du plan dans l'inspecteur 3D (PL-12, docs/57 § 2.4) : un conduit choisi dans la vue se
// règle comme dans le plan (hauteur, trappes), « Modifier dans le plan » ouvre le plan sur lui ; le
// sol d'une pièce se renomme, son cadenas s'ouvre et reste ouvert jusqu'à ce qu'on le referme.
import { expect, test } from '@playwright/test';
import { entityCount, fixtureRoom, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

test('inspecteur : un conduit et une pièce du plan se règlent en 3D ; « Modifier dans le plan » ; cadenas', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/conduits-jumeaux'), { edit: true });
  const view = page.locator('canvas[data-robot-model]');
  // A piece of the hall's duct: the section « Plan d'étage » with the duct's settings.
  await selectEntity(page, 'plan-duct-conduit-hall-2');
  const section = page.locator('[data-plan-element="duct:conduit-hall"]');
  await expect(section).toBeVisible();
  await expect(section.locator('[data-open-plan-element]')).toContainText('Voir dans le plan');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-sandbox-editor]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-inspector.png` });
  await section.locator('[data-plan-duct-hatch="0"]').check();
  await expect(page.locator('[data-edit-message], [data-edit-status]').first()).toBeAttached();
  await expect.poll(async () => (await page.locator('[data-plan-element="duct:conduit-hall"] [data-plan-duct-hatch="0"]').isChecked())).toBe(true);
  await selectEntity(page, 'plan-duct-conduit-hall-hatch-1');
  // « Modifier dans le plan »: the plan opens with the duct chosen.
  await page.locator('[data-plan-element="duct:conduit-hall"] [data-open-plan-element]').click();
  const dialog = page.locator(hooks.dialog.plan);
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-hall');
  await expect(dialog.locator('[data-plan-context]')).toContainText('Conduit');
  // Note 20: looked at only; « Modifier dans l'outil Pièces » closes it on the room tool of the 3D view.
  await expect(dialog.locator('[data-plan-read-only-note]')).toBeVisible();
  await dialog.locator('[data-plan-open-rooms]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-left-tools] [data-tool-tile="rooms"]')).toHaveAttribute('aria-pressed', 'true');
  // The hall's floor: renamed from the inspector; its lock opens and stays open.
  await selectEntity(page, 'plan-floor-hall');
  const floor = page.locator('[data-plan-element="room:hall"]');
  // The room's settings are under « Toute la pièce » (q. 891).
  await floor.locator('[data-surface-tab="room"]').click();
  await floor.locator('[data-plan-room-name="hall"]').fill('Grand hall');
  await floor.locator('[data-plan-room-name="hall"]').press('Enter');
  // The tree says the name on the branch of the room, not again after its floor (docs/200).
  const branch = page.locator('[data-tree-item="room:hall"]');
  await expect(branch.locator('.scene-tree-label').first()).toHaveText('Grand hall');
  await expect(branch.locator('[data-tree-item="plan-floor-hall"] .scene-tree-label').first()).toHaveText('Sol');
  await expect(floor.locator('[data-plan-lock]')).toHaveAttribute('data-plan-lock', 'true');
  await floor.locator('[data-plan-lock]').click();
  await expect(page.locator('[data-plan-element="room:hall"] [data-plan-lock]')).toHaveAttribute('data-plan-lock', 'false');
  await selectEntity(page, 'plan-ceiling-hall');
  await selectEntity(page, 'plan-floor-hall');
  await expect(page.locator('[data-plan-element="room:hall"] [data-plan-lock]')).toHaveAttribute('data-plan-lock', 'false');
  await page.locator('[data-plan-element="room:hall"] [data-plan-lock]').click();
  await expect(page.locator('[data-plan-element="room:hall"] [data-plan-lock]')).toHaveAttribute('data-plan-lock', 'true');
  await expect(view).toHaveAttribute('data-edit-selection', 'plan-floor-hall');
});

test('inspecteur : la hauteur de pose d’un conduit surélevé se règle en 3D, ses rampes suivent (PL-10b-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/conduits-sureleves'), { edit: true });
  expect(await entityCount(page, 'plan-duct-conduit-rampe-ramp-1')).toBe(1);
  await selectEntity(page, 'plan-duct-conduit-rampe-ramp-1');
  const section = page.locator('[data-plan-element="duct:conduit-rampe"]');
  await expect(section.locator('[data-plan-duct-elevation]')).toHaveValue('0.25');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-sandbox-editor]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-inspector-raised.png` });
  // Back on the floor: no more ramps.
  await section.locator('[data-plan-duct-elevation]').selectOption('0');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-rampe-ramp-1')).toBe(0);
  // Then at 50 cm: stairs.
  await selectEntity(page, 'plan-duct-conduit-rampe-zone-1');
  await page.locator('[data-plan-element="duct:conduit-rampe"] [data-plan-duct-elevation]').selectOption('0.5');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-rampe-ramp-1')).toBe(1);
});
