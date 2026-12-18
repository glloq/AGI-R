// « Config Mesh » (ADR 0079) : arborescence par salle avec le type de mesh, section de l'inspecteur,
// annulation, sélection d'une salle entière et vue des collisions.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('Config Mesh : type dans l’arborescence, réglages par type, annulation, salle entière, collisions visibles', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/config-mesh'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const tree = page.getByRole('tree', { name: 'Arborescence de la salle' });

  // « Niveau » is the root (lot C5): its plan and settings, then the robot, the global light and
  // the salle (open: the document has no floor plan).
  await expect(tree.locator(':scope > [data-tree-item]')).toHaveCount(1);
  await expect(tree.locator(':scope > [data-tree-item]')).toHaveAttribute('data-tree-item', 'level');
  const top = tree.locator(':scope > [data-tree-item="level"] > ul > [data-tree-item]:not([data-tree-item^="level:"])');
  await expect(tree.locator('[data-tree-item="level:plan"]')).toBeVisible();
  await expect(tree.locator('[data-tree-item="level:settings"]')).toBeVisible();
  await expect(top.nth(0)).toHaveAttribute('data-tree-item', 'robot');
  await expect(top.nth(1)).toHaveAttribute('data-tree-item', 'global-light');
  await expect(top.nth(2)).toHaveAttribute('data-tree-item', 'room:salle');
  await expect(top).toHaveCount(3);
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  const mark = (id: string) => tree.locator(`[data-tree-item="${id}"] > .scene-tree-row [data-mesh-kind]`);
  for (const [id, kind] of [['table', 'geometric'], ['desk', 'simple'], ['plant', 'visual'], ['zone', 'trigger']] as const) await expect(mark(id)).toHaveAttribute('data-mesh-kind', kind);
  // The mark sits left of the name.
  expect(await tree.locator('[data-tree-item="desk"] > .scene-tree-row').evaluate(row => [...row.children].findIndex(child => child.hasAttribute('data-mesh-kind')) < [...row.children].findIndex(child => child.classList.contains('scene-tree-label')))).toBe(true);

  // « Physique et collisions » (docs/103) : folded, just before « Place et taille ».
  await selectEntity(page, 'desk');
  const section = page.locator('[data-mesh-config]');
  await expect(section).toBeVisible();
  expect(await section.evaluate(node => [...node.parentElement!.querySelectorAll(':scope > details')].filter(item => !(item as HTMLElement).hidden).at(-2) === node)).toBe(true);
  await expect(section).not.toHaveAttribute('open', '');
  await section.locator(':scope > summary').click();
  await expect(section.locator('[data-mesh-setting="lod"]')).toBeVisible();
  await expect(section.locator('[data-mesh-setting="robot"]')).toBeChecked();

  // Visual only: no collision setting is offered; the tree mark follows at once.
  await section.getByRole('combobox', { name: 'Type de mesh' }).selectOption('visual');
  await expect(mark('desk')).toHaveAttribute('data-mesh-kind', 'visual');
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveCount(0);
  await expect(section.locator('[data-mesh-setting="robot"]')).toHaveCount(0);
  let room = await downloadRoom(page);
  const desk = room.entities.find((entity: { id: string }) => entity.id === 'desk');
  expect(desk.solid).toBe(false);
  expect(desk.colliders).toBeUndefined();
  // One undo step restores it, boxes included.
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await expect(mark('desk')).toHaveAttribute('data-mesh-kind', 'simple');
  await page.keyboard.press('Control+y');
  await expect(mark('desk')).toHaveAttribute('data-mesh-kind', 'visual');
  await page.keyboard.press('Control+z');
  await expect(mark('desk')).toHaveAttribute('data-mesh-kind', 'simple');

  // A per-subsystem flag: the robot crosses it, the camera still does not.
  await section.locator('[data-mesh-setting="robot"]').uncheck();
  room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'desk').mesh).toEqual({ robot: false });

  // The locked table: its LOD cannot be changed.
  await selectEntity(page, 'table');
  await expect(section.locator('[data-mesh-setting="lock"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-mesh-setting="lod"]')).toBeDisabled();

  // The whole salle at once: shadows off for all that accept it, the locked LOD untouched.
  await tree.locator('[data-tree-select-all="salle"]').click();
  await expect(page.locator('[data-mesh-summary]')).toContainText('objets');
  // The group takes the folds of its active object's kind (docs/103): opened here.
  await section.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await section.locator('[data-mesh-setting="receive"]').uncheck();
  room = await downloadRoom(page);
  const table = room.entities.find((entity: { id: string }) => entity.id === 'table');
  expect(table.mesh).toMatchObject({ geometric: true, lod: 'precise', lock: true, receiveShadow: false });
  expect(room.entities.find((entity: { id: string }) => entity.id === 'north').mesh?.receiveShadow).toBe(false);

  // Debug view: the boxes the engine tests are drawn.
  await section.getByRole('button', { name: 'Voir les collisions' }).click();
  await expect(canvas).toHaveAttribute('data-debug-layers', /^[1-9]\d*,/);
  await section.getByRole('button', { name: 'Masquer les collisions' }).click();
});

test('Config Mesh : contour noir retiré d’un objet (GR-6), annulable, exporté', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/config-mesh'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'desk');
  const section = page.locator('[data-mesh-config]');
  await section.locator(':scope > summary').click();
  const outline = section.locator('[data-mesh-setting="outline"]');
  await expect(outline).toBeChecked();
  const outlined = async () => Number(await canvas.getAttribute('data-outline'));
  await expect.poll(outlined).toBeGreaterThan(0);
  const before = await outlined();
  await outline.uncheck();
  // The desk loses its hull: one outlined object less.
  await expect.poll(outlined).toBe(before - 1);
  const room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'desk').mesh).toEqual({ outline: false });
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await expect.poll(outlined).toBe(before);
  // The walls of the room are not objects: no outline to take away.
  await selectEntity(page, 'north');
  await expect(section.locator('[data-mesh-setting="outline"]')).toHaveCount(0);
});
