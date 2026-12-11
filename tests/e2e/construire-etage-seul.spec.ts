// « Étage seul » dans la barre de la vue 3D de Construire (greg 2026-12-10) : un étage montré, les
// autres cachés dans l'éditeur seulement ; un clic passe à l'étage suivant, puis tout revient.
import { expect, test } from '@playwright/test';
import { storeyElevation } from '../../src/content/floor-plan-storeys';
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

test('vue 3D : un étage caché ne laisse ni ombre ni tracé (greg 2026-12-11)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  const room = fixtureRoom('salles/etages');
  const up = storeyElevation(room.floorPlan as Parameters<typeof storeyElevation>[0], 1);
  const cable = (id: string, y: number) => ({ id, profile: 'cable', color: 'black', radius: 0.02, points: [[-3, y, -2], [3, y, -2]] });
  await openTestRoom(page, { ...room, routes: [cable('bas', 1.2), cable('haut', up + 1.2)] }, { edit: true, atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const aids = page.getByRole('group', { name: 'Aides de la vue' });
  await expect.poll(async () => Number(await canvas.getAttribute('data-tubes') ?? 0)).toBeGreaterThan(0);
  const both = Number(await canvas.getAttribute('data-tubes'));
  const contact = Number(await canvas.getAttribute('data-contact-shadows'));
  const redraws = Number(await canvas.getAttribute('data-shadow-redraws') ?? 0);
  await aids.getByRole('button', { name: 'Étage seul' }).click();
  await expect(page.locator('[data-edit-message]')).toContainText('Étage seul : « Rez-de-chaussée »');
  // The cable of the storey above is no longer drawn, the shadow maps are drawn again without what
  // is hidden, and the soft patches under the hidden objects are gone.
  await expect.poll(async () => Number(await canvas.getAttribute('data-tubes') ?? 0)).toBeGreaterThan(0);
  await expect.poll(async () => Number(await canvas.getAttribute('data-tubes'))).toBeLessThan(both);
  await expect.poll(async () => Number(await canvas.getAttribute('data-shadow-redraws') ?? 0)).toBeGreaterThan(redraws);
  await expect.poll(async () => Number(await canvas.getAttribute('data-contact-shadows'))).toBeLessThan(contact);
  // Every storey again: both cables.
  await aids.getByRole('button', { name: 'Étage seul' }).click();
  await aids.getByRole('button', { name: 'Étage seul' }).click();
  await expect(page.locator('[data-edit-message]')).toContainText('Tous les étages sont montrés');
  await expect.poll(async () => Number(await canvas.getAttribute('data-tubes'))).toBe(both);
});
