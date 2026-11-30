// AGI-R Studio : une seule interface pour construire, configurer et tester.
import { expect, test, type Page } from '@playwright/test';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger la salle JSON' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('crée une salle depuis un modèle, y glisse des éléments du catalogue et peint une face', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByLabel('Largeur (m)').fill('4');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  const box = (await canvas.boundingBox())!;
  // A crate dropped on the floor lands on it, aligned on the grid.
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.8 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-1');
  // A ceiling light dropped on the floor is refused (red preview, explanation).
  await page.getByLabel('Rechercher', { exact: true }).fill('plafonnier');
  await page.locator('[data-catalog-item="ceiling-light"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.85 } });
  await expect(page.locator('[data-edit-message]')).toContainText('au plafond');
  // A material dropped on the floor paints its top face only.
  await page.getByLabel('Rechercher', { exact: true }).fill('carrelage');
  await page.locator('[data-catalog-item="material:tiles"]').dragTo(canvas, { targetPosition: { x: box.width * 0.3, y: box.height * 0.92 } });
  const room = await downloadRoom(page);
  const crate = room.entities.find((entity: { id: string }) => entity.id === 'cargo-crate-1');
  expect(crate.position[1]).toBeCloseTo(0.25, 2);
  expect(Math.abs(crate.position[0] / 0.25 - Math.round(crate.position[0] / 0.25))).toBeLessThan(1e-6);
  const floor = room.entities.find((entity: { id: string }) => entity.id === 'floor');
  expect(floor.surface.faces.top.material).toBe('tiles');
  expect(floor.surface.material).toBe('concrete');
  expect(room.entities.some((entity: { id: string }) => entity.id === 'ceiling-light-1')).toBe(false);
});

test('vise une cible avec le spot, place le départ du robot, puis joue la salle', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  const before = await downloadRoom(page);
  const yaw = before.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw;
  await page.locator('[data-sandbox-editor]').getByLabel(/^Entité/).selectOption('spot');
  await page.getByRole('button', { name: 'Viser une cible' }).click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'aim');
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.9 } });
  await expect(canvas).not.toHaveAttribute('data-studio-tool', 'aim');
  await page.getByRole('button', { name: 'Placer le départ du robot' }).click();
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.85 } });
  const after = await downloadRoom(page);
  expect(after.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw).not.toBeCloseTo(yaw, 3);
  expect(after.spawn).not.toEqual(before.spawn);
  await page.getByRole('button', { name: 'Jouer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect.poll(async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number).slice(0, 1)[0])
    .toBeCloseTo(after.spawn[0], 1);
});

test('les panneaux se masquent et la vue garde la place libérée', async ({ page }) => {
  await page.goto('./?page=studio&scene=switch');
  const stage = page.locator('.stage');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  const wide = (await stage.boundingBox())!.width;
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await page.getByRole('button', { name: 'Inspecteur', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(wide + 300);
  await page.reload();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
});
