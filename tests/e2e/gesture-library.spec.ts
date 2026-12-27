// « Mes gestes » (docs/36 § 12.10) : un geste de R-01 gardé dans le navigateur, mis dans une autre
// salle sans fichier ; mis deux fois, il est renommé ; retiré, les salles qui l'ont le gardent.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

async function openGestures(page: Page, scene: string) {
  await openTestRoom(page, fixtureRoom(`salles/${scene}`), { start: 'sandbox', atelier: 'animer' });
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  // The library read from the browser.
  await expect(section.locator('[data-anim-gesture-library]')).not.toHaveAttribute('data-anim-gesture-library', 'loading');
  return section;
}

test('Mes gestes : garder un geste, le mettre dans une autre salle, deux fois (renommé), puis le retirer', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const message = page.locator('[data-anim-message]');

  let section = await openGestures(page, 'materials');
  const library = section.locator('[data-anim-gesture-library]');
  await expect(library).toHaveAttribute('data-anim-gesture-library', '0');
  await expect(section.locator('[data-anim-gesture-keep]')).toBeDisabled();
  // A gesture from « Clin d’œil », kept.
  await section.locator('[data-key="gesture.template"]').selectOption('clin-d-oeil');
  await section.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await section.locator('[data-anim-gesture-keep]').click();
  await expect(message).toContainText('gardé dans Mes gestes');
  await expect(library).toHaveAttribute('data-anim-gesture-library', '1');
  // Kept again: updated, not doubled.
  await section.locator('[data-anim-gesture-keep]').click();
  await expect(message).toContainText('mis à jour dans Mes gestes');
  await expect(library).toHaveAttribute('data-anim-gesture-library', '1');

  // Another room: no gesture of its own; the kept one is offered and put in it, twice.
  section = await openGestures(page, 'angle');
  await expect(section).toHaveAttribute('data-anim-gestures', '0');
  await expect(section.locator('[data-key="gesture.kept"]')).toContainText('Clin d’œil');
  await section.locator('[data-anim-gesture-kept-put]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await expect(message).toContainText('mis dans le niveau');
  await expect(section.locator('[data-key="gesture.chosen"]')).toHaveValue('clin-d-oeil');
  await section.locator('[data-anim-gesture-kept-put]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '2');
  await expect(message).toContainText('nom déjà pris : clin-d-oeil-2');
  await expect(section.locator('[data-key="gesture.chosen"] option')).toHaveText(['Clin d’œil', 'Clin d’œil (2)']);
  // Its keys came along: the wink shuts the eyes at its second key.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-robot-eyes', '100');

  // Removed from the library: the room keeps its two.
  await section.locator('[data-anim-gesture-kept-delete]').click();
  await expect(message).toContainText('retiré de Mes gestes');
  await expect(library).toHaveAttribute('data-anim-gesture-library', '0');
  await expect(section).toHaveAttribute('data-anim-gestures', '2');
  await expect(section.locator('[data-anim-gesture-kept-put]')).toBeDisabled();
  expect(errors).toEqual([]);
});
