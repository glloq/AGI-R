// « Étage seul » dans la barre de la vue 3D de Construire (greg 2026-12-10) : un étage montré, les
// autres cachés dans l'éditeur seulement ; un clic passe à l'étage suivant, puis tout revient.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('vue 3D : étage seul, puis l’étage suivant, puis tout', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/etages'), { edit: true, atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const aids = page.getByRole('group', { name: 'Aides de la vue' });
  // Ceilings shown, so that only the storey changes what is hidden.
  const ceilings = aids.getByRole('button', { name: 'Masquer les plafonds' });
  if (await ceilings.getAttribute('aria-pressed') === 'true') await ceilings.click();
  await expect(canvas).toHaveAttribute('data-edit-hidden', '0');
  const storey = aids.getByRole('button', { name: 'Étage seul' });
  await expect(storey).toBeEnabled();
  await storey.click();
  await expect(storey).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-edit-message]')).toContainText('Étage seul : « Rez-de-chaussée »');
  const ground = Number(await canvas.getAttribute('data-edit-hidden'));
  expect(ground).toBeGreaterThan(3);
  await storey.click();
  await expect(page.locator('[data-edit-message]')).toContainText('Étage seul : « Étage 1 »');
  await expect.poll(async () => Number(await canvas.getAttribute('data-edit-hidden'))).toBeGreaterThan(3);
  expect(Number(await canvas.getAttribute('data-edit-hidden'))).not.toBe(ground);
  await storey.click();
  await expect(storey).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAttribute('data-edit-hidden', '0');
  await expect(page.locator('[data-edit-message]')).toContainText('Tous les étages sont montrés');
});
