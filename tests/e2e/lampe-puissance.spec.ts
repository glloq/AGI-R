import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('puissance de la lampe (GR-10) : L passe de normale à forte, faible puis normale, annoncé dans la barre', async ({ page }) => {
  test.setTimeout(120_000);
  await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'normal');
  await canvas.focus();
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  await page.keyboard.press('l');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'high');
  await expect(page.getByText(/Lampe forte \(11 m\)/)).toBeVisible();
  await page.keyboard.press('l');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'low');
  await page.keyboard.press('l');
  await expect(canvas).toHaveAttribute('data-lamp-power', 'normal');
});

test('au toucher (GR-10) : un bouton en haut à gauche change la puissance de la lampe', async ({ page }) => {
  test.setTimeout(120_000);
  await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  const power = page.locator('[data-lamp-power-button]');
  await expect(power).toHaveText('8 m');
  await power.click();
  await expect(canvas).toHaveAttribute('data-lamp-power', 'high');
  await expect(power).toHaveText('11 m');
  await expect(power).toHaveAccessibleName(/forte \(11 m\)/);
});
