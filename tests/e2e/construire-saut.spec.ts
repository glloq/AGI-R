// Lot P-1 (docs/73) : l'aide au saut. Une plateforme choisie montre, par des traits colorés et des
// cotes, si R-01 l'atteint depuis le sol et depuis les surfaces voisines ; elle suit le glisser.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('aide au saut : cotes de la plateforme choisie, vert, orange ou rouge', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const label = (to: string) => page.locator(`[data-jump-labels] [data-jump-label="${to}"]`);

  // The crate (40 cm): a charged jump from the floor; the step (12 cm, 10 cm away) a little lower;
  // the landing (90 cm, 50 cm away) 50 cm higher: too far.
  await selectEntity(page, 'caisse');
  await expect(canvas).toHaveAttribute('data-jump-guides', '4');
  await expect(label('floor')).toHaveText('↓ 40 cm · montée : saut chargé');
  await expect(label('marche')).toHaveText('↓ 28 cm · ↔ 10 cm · montée : saut chargé');
  await expect(label('palier')).toHaveText('↑ 50 cm · ↔ 50 cm · descente seule');
  await expect(label('tour')).toHaveText('↑ 80 cm · ↔ 100 cm · trop loin');
  await expect(label('palier')).toHaveCSS('border-top-color', 'rgb(235, 56, 51)');
  await expect(label('floor')).toHaveCSS('border-top-color', 'rgb(255, 153, 26)');

  // The step (12 cm): a hop from the floor, green.
  await selectEntity(page, 'marche');
  await expect(label('floor')).toHaveText('↓ 12 cm · montée : petit saut');
  await expect(label('floor')).toHaveCSS('border-top-color', 'rgb(51, 199, 89)');

  // Nothing chosen: no aid.
  await selectEntity(page, '');
  await expect(canvas).toHaveAttribute('data-jump-guides', '0');
  await expect(page.locator('[data-jump-labels] [data-jump-label]')).toHaveCount(0);
});
