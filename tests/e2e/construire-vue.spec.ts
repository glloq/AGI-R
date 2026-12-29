// Lot C2 (onglet Construire) : aides de la vue 3D dans la barre au-dessus de la vue (2026-12-09) — plafonds, murs devant la caméra,
// pièce seule, éclairage de la vue. Rien de tout cela ne touche le niveau.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test('vue 3D : plafonds, murs de dos, pièce seule et éclairage de la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  const aids = page.getByRole('group', { name: 'Aides de la vue' });
  await expect(aids).toBeVisible();

  // In the bar over the view, from the left (greg, 2026-12-09): pivot, plan 2D (PV-3) | light | ceilings,
  // near walls, one room | collisions, infos, lines (2026-12-11), halos (2026-12-21) | grid, rotation. Pivot, light, ceilings and near walls on by default.
  const bar = page.locator('.editor-topbar');
  const order = await bar.locator('[data-edit-pivot], [data-aid], [data-edit-snap]').evaluateAll(nodes => nodes.map(node => (node as HTMLElement).dataset.aid ?? ('editPivot' in (node as HTMLElement).dataset ? 'pivot' : 'grid')));
  expect(order).toEqual(['pivot', 'plan', 'light', 'ceilings', 'cutaway', 'room', 'storey', 'collisions', 'zones', 'info', 'lines', 'glows', 'grid']);
  await expect(bar.locator('[data-edit-pivot]')).toHaveAttribute('aria-pressed', 'true');
  await expect(aids.getByRole('button', { name: 'Éclairage : travail ou jeu' })).toHaveAttribute('aria-pressed', 'true');

  // Ceilings: hidden from the start, shown again, then hidden; the choice holds for the next room.
  const ceilings = aids.getByRole('button', { name: 'Masquer les plafonds' });
  await expect(ceilings).toHaveAttribute('aria-pressed', 'true');
  const hidden = Number(await canvas.getAttribute('data-edit-hidden'));
  expect(hidden).toBeGreaterThanOrEqual(3);
  await ceilings.click();
  await expect(ceilings).toHaveAttribute('aria-pressed', 'false');
  // What stays hidden: the backstage blocks, here the sound point of ZIA's ventilation (SO-U6).
  await expect(canvas).toHaveAttribute('data-edit-hidden', '1');

  // Near walls: on by default; off, nothing is cut away.
  const cutaway = aids.getByRole('button', { name: 'Couper les murs devant la caméra' });
  await expect(cutaway).toHaveAttribute('aria-pressed', 'true');
  await cutaway.click();
  await expect(canvas).toHaveAttribute('data-edit-cutaway-on', 'false');
  await expect(canvas).toHaveAttribute('data-edit-cutaway', '0');
  await cutaway.click();
  await expect(canvas).toHaveAttribute('data-edit-cutaway-on', 'true');

  // One room: the room of the selection alone, then another room when another object is chosen.
  await selectEntity(page, 'sombre-cartons');
  const room = aids.getByRole('button', { name: 'Pièce seule' });
  await room.click();
  await expect(room).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-edit-message]')).toContainText('Pièce seule : « Pièce sombre »');
  const alone = Number(await canvas.getAttribute('data-edit-hidden'));
  expect(alone).toBeGreaterThan(10);
  await selectEntity(page, 'terminal');
  await expect(page.locator('[data-edit-message]')).toContainText('Pièce seule : « ');
  await expect(page.locator('[data-edit-message]')).not.toContainText('« Salle rouge »');
  await room.click();
  await expect(room).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAttribute('data-edit-hidden', '1');

  // Light of the view: work → every lamp lit → as at the start, then work again.
  const light = page.getByRole('group', { name: 'Aides de la vue' }).getByRole('button', { name: 'Éclairage : travail ou jeu' });
  await expect(canvas).toHaveAttribute('data-edit-light', 'work');
  await light.click();
  await expect(canvas).toHaveAttribute('data-edit-light', 'lit');
  await light.click();
  await expect(canvas).toHaveAttribute('data-edit-light', 'start');
  await light.click();
  await expect(canvas).toHaveAttribute('data-edit-light', 'work');
});
