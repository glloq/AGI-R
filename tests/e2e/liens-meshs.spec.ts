// LIENS-13 (docs/140) : de Meshs au niveau, et des messages qu'aucune barre ne cache.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Meshs : « Poser » publie l’objet et le pose dans Construire, choisi ; ses messages se lisent', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  const bar = (await page.locator('.lab-status-bar').boundingBox())!;
  const above = async (selector: string) => {
    const box = (await page.locator(selector).last().boundingBox())!;
    expect(box.y + box.height, selector).toBeLessThanOrEqual(bar.y + 1);
  };
  await page.locator(hooks.atelier.animer).click();
  await expect(page.locator('.anim-message').last()).toBeVisible();
  await above('.anim-message');

  await page.locator(hooks.atelier.meshs).click();
  await page.locator('[data-mesh-primitive="box"]').click();
  await page.locator('[data-mesh-publish]').click();
  await expect(page.locator('.mesh-message')).toContainText('Publié', { timeout: 20_000 });
  await above('.mesh-message');
  await page.locator('[data-mesh-place]').click();
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Nouvel asset/, { timeout: 20_000 });
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
});
