// greg 2026-12-17: a door clicked in « Construire » shows all its settings in the inspector — the
// leaf or its lintel alike: type and look, size, frame, opening at the approach, delete.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('porte du plan : tous ses réglages dans l’inspecteur, qu’on clique le battant ou le linteau', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await selectEntity(page, 'plan-lintel-porte-reunion');
  const section = page.locator('[data-inspector-door="porte-reunion"]');
  await expect(section).toBeVisible();
  await expect(section.locator('[data-inspector-door-picker]')).toBeVisible();
  await expect(section.locator('[data-inspector-door-field="width"]')).toHaveValue('0.9');
  await section.locator('[data-inspector-door-field="width"]').fill('1.2');
  await section.locator('[data-inspector-door-field="width"]').dispatchEvent('change');
  await expect(page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-field="width"]')).toHaveValue('1.2');
  await page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-frame]').selectOption({ index: 1 });
  await expect(page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-frame]')).not.toHaveValue('none');
  const auto = page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-auto]');
  await expect(auto).toBeVisible();

  // A door commanded in « Automatiser » stays, and says why.
  await selectEntity(page, 'plan-door-porte-reserve');
  await page.locator('[data-inspector-door="porte-reserve"] [data-inspector-door-remove]').click();
  await expect(page.getByText('Cette porte est commandée dans « Automatiser »').first()).toBeVisible();
  await expect(page.locator('[data-inspector-door="porte-reserve"]')).toBeVisible();
  // A walled-up door with nothing behind: removed.
  await selectEntity(page, 'plan-door-porte-escalier');
  await page.locator('[data-inspector-door="porte-escalier"] [data-inspector-door-remove]').click();
  await expect(page.locator('[data-inspector-door="porte-escalier"]')).toHaveCount(0);
});
