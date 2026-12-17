// LUMIERE-1b (notes 23, 28, 29 de greg) : l'outil « Lampes » d'Architecture, avec ses deux tracés lumineux.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('« Lampes » : les lampes de la salle, un spot ajouté, veilleuses et bandeau à un clic', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="light"]').click();
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model]')).toHaveCount(4);
  const title = side.locator('[data-equipment-title]');
  await expect(title).toContainText('Lampes de la salle');
  const before = Number((await title.textContent())!.match(/\((\d+)\)/)![1]);
  expect(before).toBeGreaterThan(0);
  // A spot (it goes anywhere: the face at the centre of the view); a ceiling lamp is dragged to the ceiling.
  await side.locator('[data-equipment-model="spot-light"]').click();
  await expect(title).toContainText(`(${before + 1})`);
  // The glowing lines: two types, opened on their model in the tool of the lines.
  await side.getByRole('button', { name: 'Veilleuses' }).click();
  await expect(left.locator('[data-route-tool="glow"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-route="glow:veilleuses"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-route^="glow:"]')).toHaveCount(2);
});
