// Réglages du robot dans l'inspecteur (greg 2026-12-11) : la ligne « Robot R-01 » de l'arborescence
// ouvre le départ (direct ou depuis la capsule), les modes, les capacités, la batterie et
// l'inactivité ; l'onglet « Robot » de « Réglages niveau » n'existe plus.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom, selectEntity } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('départ du robot : de la capsule au départ direct et retour, l’essai suit le choix', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/capsule'), { edit: true });
  const status = page.locator('[data-status]');
  const robot = await openRobotSettings(page);
  const tree = page.locator('[data-tree-item="robot"]');
  await expect(tree).toContainText('Capsule');
  await expect(robot.locator('[data-robot-start="capsule"]')).toBeChecked();
  // Two capsules in the level: which one, and how it opens.
  await expect(robot.locator('[data-robot-capsule]')).toHaveValue('capsule-depart');
  await expect(robot.locator('[data-robot-capsule-opening]')).toHaveValue('full');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/robot-inspecteur-capsule.png` });

  // Straight in robot mode: the capsule stays (a recharge station), R-01 starts in front of it.
  await robot.locator('[data-robot-start="direct"]').check();
  await expect(robot.locator('[data-robot-place]')).toBeVisible();
  await expect(tree).toContainText('Départ');
  let room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'capsule-depart').mechanism.start).toBe(false);
  expect(room.spawn[2]).toBeGreaterThan(1);
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/robot-inspecteur-direct.png` });
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await expect(status).not.toHaveText(/Cliquez pour commencer/);

  // Back to the capsule, the station this time: R-01 starts closed in it.
  await page.getByRole('button', { name: 'Éditer' }).click();
  const again = await openRobotSettings(page);
  await again.locator('[data-robot-start="capsule"]').check();
  await again.locator('[data-robot-capsule]').selectOption('capsule-station');
  room = await downloadRoom(page);
  expect(room.entities.filter((entity: { mechanism?: { type: string; start?: boolean } }) => entity.mechanism?.type === 'capsule' && entity.mechanism.start).map((entity: { id: string }) => entity.id)).toEqual(['capsule-station']);
  // « Choisir la capsule » selects it in the view: the robot's settings give way to its own.
  await again.locator('[data-robot-choose-capsule]').click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'capsule-station');
  await expect(page.locator('[data-robot-settings]')).toHaveCount(0);
  await expect(tree).toHaveAttribute('aria-selected', 'false');
  await selectEntity(page, '');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(status).toHaveText(/Cliquez pour commencer/);
});

test('départ depuis la capsule sans capsule dans le niveau : une capsule est posée au départ', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const robot = await openRobotSettings(page);
  await expect(robot.locator('[data-robot-start="direct"]')).toBeChecked();
  const before = await downloadRoom(page);
  await robot.locator('[data-robot-start="capsule"]').check();
  await expect(robot.locator('[data-robot-choose-capsule]')).toBeVisible();
  const room = await downloadRoom(page);
  const capsule = room.entities.find((entity: { mechanism?: { type: string } }) => entity.mechanism?.type === 'capsule');
  expect(capsule.mechanism.start).toBe(true);
  expect(capsule.position[0]).toBeCloseTo(before.spawn[0], 2);
  expect(capsule.position[2]).toBeCloseTo(before.spawn[2], 2);
  // A first capsule brings R-01 a battery to recharge (ADR 0148), shown in the robot's settings.
  expect(room.battery).toBeTruthy();
  await expect(robot.locator('[data-robot-group="battery"] > summary')).toHaveText('Batterie (limitée)');
  // Ctrl+Z gives the level back as it was, in one step.
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(robot.locator('[data-robot-start="direct"]')).toBeChecked();
});
