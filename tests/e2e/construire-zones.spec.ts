// Barre de la vue 3D de Construire (greg, 2026-12-23) : un bouton cache ou montre les zones de
// détection. Cachée, une zone ne se clique plus ; choisie dans l'arborescence, elle reste montrée.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test.use({ viewport: { width: 1366, height: 800 } });

test('vue 3D : zones de détection cachées ou montrées depuis la barre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/haut-parleurs') as ReturnType<typeof fixtureRoom> & { entities: { id: string; mechanism?: { type: string } }[] };
  const zones = room.entities.filter(entity => entity.mechanism?.type === 'zone').map(entity => entity.id);
  await openTestRoom(page, room, { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const button = page.locator('[data-view-aids] [data-aid="zones"]');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  // Its icon is the blue box of a zone, crossed out only while they are hidden (greg, 2026-12-27).
  await expect(button.locator('[data-off]')).toBeHidden();
  const hidden = async () => Number(await canvas.getAttribute('data-edit-hidden'));
  const before = await hidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button.locator('[data-off]')).toBeVisible();
  await expect.poll(hidden).toBe(before + zones.length);
  // Chosen in the scene tree: shown while it is chosen.
  await selectEntity(page, zones[0]!);
  await expect.poll(hidden).toBe(before + zones.length - 1);
  await selectEntity(page, '');
  await expect.poll(hidden).toBe(before + zones.length);

  // « Orchestrer » wires the zones and has no such button: they are shown there.
  await page.locator('[data-automate-mode]').click();
  await expect.poll(hidden).toBeLessThan(before + zones.length);
  await page.locator('[data-atelier-build]').click();
  await expect.poll(hidden).toBe(before + zones.length);

  // Kept by the browser, then shown again.
  await page.reload();
  await openTestRoom(page, room, { atelier: 'construire' });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(hidden).toBe(before + zones.length);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(hidden).toBe(before);
});
