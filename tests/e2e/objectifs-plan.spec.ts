// Lot PV-4 (docs/91) : dans « Réglages du niveau › Objectifs », le parcours du niveau sur le plan :
// D le départ, puis l'objet de chaque étape, numéroté ; un clic sur un objet qui donne un signal
// ajoute une étape avec lui.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('objectifs sur le plan : parcours numéroté, une étape ajoutée par un clic sur le plan', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const settings = page.locator('dialog.level-dialog');
  await settings.getByRole('tab', { name: 'Objectifs' }).click();
  const plan = settings.locator('[data-level-route-plan]');
  await expect(plan).toBeVisible();
  // The laboratory's two steps: the beam on the detector, then the photo on the reader.
  await expect(plan).toHaveAttribute('data-plan-route', 'start detecteur lecteur');
  const spots = JSON.parse((await plan.getAttribute('data-plan-spots'))!) as Record<string, [number, number]>;
  const box = (await plan.boundingBox())!;
  await page.mouse.click(box.x + spots.sortie![0], box.y + spots.sortie![1]);
  await expect(settings.locator('[data-objective-step]')).toHaveCount(3);
  await expect(settings.locator('[data-objective-step="etape-3"] [data-objective-signal]')).toHaveValue('sortie');
  await expect(settings.locator('[data-level-route-plan]')).toHaveAttribute('data-plan-route', 'start detecteur lecteur sortie');
  // A click on an object already watched adds nothing.
  const again = settings.locator('[data-level-route-plan]');
  const box2 = (await again.boundingBox())!;
  const spots2 = JSON.parse((await again.getAttribute('data-plan-spots'))!) as Record<string, [number, number]>;
  await page.mouse.click(box2.x + spots2.lecteur![0], box2.y + spots2.lecteur![1]);
  await expect(settings.locator('[data-objective-step]')).toHaveCount(3);
});
