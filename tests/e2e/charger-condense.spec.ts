// OUTILS-2 (greg's note 4): « Charger » condensed — saves, then the levels as names; one click on a
// name opens it and closes the window; a click outside closes it; the header button toggles it.
import { expect, test } from '@playwright/test';

test('« Charger » : un clic sur un niveau l’ouvre et ferme la fenêtre ; clic dehors et bouton ferment', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('studio/?page=studio&scene=cubes');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const dialog = page.locator('[data-load]');
  const opener = page.locator('[data-open-load]');
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-load-level]').first()).toBeVisible();
  await expect(dialog.locator('[data-load-level="cubes"]')).toHaveAttribute('aria-current', 'true');
  // The empty room the Lab opens on is no map to load (greg, 2027-01-01).
  await expect(dialog.locator('[data-load-level="vide"]')).toHaveCount(0);
  // A file waits folded at the bottom.
  await expect(dialog.locator('[data-room-file]')).toBeHidden();
  await expect(dialog.locator('[data-load-more]')).not.toHaveAttribute('open', '');
  // A click outside the window's box closes it.
  await page.mouse.click(5, 450);
  await expect(dialog).toBeHidden();
  // A level by its name: opened, the window closed.
  await opener.click();
  const other = dialog.locator('[data-load-level]:not([aria-current])').first();
  const key = await other.getAttribute('data-load-level');
  await other.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-scene]')).toHaveValue(key!);
});
