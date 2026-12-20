import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Sons : un son ZzFX généré, muté par variantes, verrouillé, enregistré puis rouvert (audio v2, A3)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await left.locator(hooks.sons.tab.creation).click();
  await left.locator('[data-new-zzfx]').click();
  const dialog = page.getByRole('dialog', { name: 'Édition du son' });
  const designer = dialog.locator('[data-zzfx-designer]');
  await expect(designer).toBeVisible();
  await designer.locator('[data-zzfx-family]').selectOption('alarme');
  await designer.locator('[data-zzfx-generate]').click();
  await expect(designer.locator('[data-zzfx-wave]')).toHaveAttribute('data-zzfx-played', '1');
  // Lock the frequency, then four light variants: the kept one has the same frequency.
  await designer.getByText('Paramètres (mode expert)').click();
  const frequency = await designer.locator('[data-zzfx-param="frequency"]').inputValue();
  await designer.locator('[data-zzfx-lock="frequency"]').check();
  await designer.locator('[data-zzfx-mutate="importante"]').click();
  await expect(designer.locator('.zzfx-variant')).toHaveCount(4);
  await designer.locator('[data-zzfx-keep="2"]').click();
  await expect(designer.locator('.zzfx-variant')).toHaveCount(0);
  await expect(designer.locator('[data-zzfx-param="frequency"]')).toHaveValue(frequency);
  const code = await designer.locator('[data-zzfx-code]').inputValue();
  expect(code).toMatch(/^zzfx\(\.\.\.\[/);
  await dialog.getByLabel('Nom du son').fill('Alarme du banc');
  await dialog.getByLabel('Joue à la place de').selectOption('unlock');
  await dialog.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
  await expect(dialog).toBeHidden();
  // In the bank of the level: listed with the variants, reopened in the designer, same sound.
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await left.getByRole('button', { name: 'Alarme du banc', exact: true }).click();
  await expect(designer).toBeVisible();
  await expect(designer.locator('[data-zzfx-code]')).toHaveValue(code);
});
