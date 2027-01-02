// GRAPHISME-10, 11 and 23 (docs/257): the air of a grille and the liquid of a puddle are chosen in the inspector.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('air soufflé d’un climatiseur et liquide d’une flaque, réglés dans l’inspecteur', async ({ page }) => {
  const room = fixtureRoom('salles/bureaux') as unknown as { entities: object[] };
  const at = (id: string, model: string, position: number[], size: number[]) => ({ id, label: id, model, color: '#7d95a3', position, size, solid: false });
  room.entities.push(at('clim', 'wall-ac', [1, 2, 1], [0.9, 0.3, 0.22]), at('flaque', 'puddle', [2, 0.005, 2], [1, 0.01, 0.7]));
  await openTestRoom(page, room as never, { edit: true });
  const air = page.locator('[data-breeze]'), liquid = page.locator('[data-liquid]');
  await selectEntity(page, 'clim');
  await expect(air).toBeVisible();
  await expect(liquid).toBeHidden();
  await air.selectOption('ribbons');
  await selectEntity(page, 'flaque');
  await expect(liquid).toBeVisible();
  await expect(air).toBeHidden();
  await page.locator('[data-drips]').selectOption('off');
  await expect(page.locator('[data-drips]')).toHaveValue('off');
  await liquid.selectOption('oil');
  await selectEntity(page, 'clim');
  await expect(air).toHaveValue('ribbons');
  await selectEntity(page, 'flaque');
  await expect(liquid).toHaveValue('oil');
});
