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
  const frequency = await designer.locator('[data-zzfx-param="frequency"]').inputValue();
  await designer.locator('[data-zzfx-lock="frequency"]').check();
  await designer.locator('[data-zzfx-mutate="importante"]').click();
  await expect(designer.locator('.zzfx-variant')).toHaveCount(4);
  // SONS-8 (greg): at 1366 × 768, every setting shows without scrolling, even with four variants.
  for (const part of ['.zzfx-start', '.zzfx-experts']) {
    expect(await designer.locator(part).evaluate(box => box.scrollHeight - box.clientHeight), part).toBeLessThanOrEqual(0);
  }
  for (const always of [dialog.locator('[data-modal-cross]'), designer.locator('[data-zzfx-listen]'), designer.locator('[data-zzfx-wave]'), designer.locator('[data-zzfx-param]').last()]) {
    await expect(always).toBeInViewport({ ratio: 1 });
  }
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
  await left.getByRole('button', { name: 'Modifier Alarme du banc', exact: true }).click();
  await expect(designer).toBeVisible();
  await expect(designer.locator('[data-zzfx-code]')).toHaveValue(code);
  // A low window: the settings scroll, the title, the cross, « Tester » and the wave stay.
  await page.setViewportSize({ width: 1100, height: 480 });
  await designer.locator('[data-zzfx-param]').last().scrollIntoViewIfNeeded();
  await expect(designer.locator('[data-zzfx-listen]')).toBeInViewport({ ratio: 1 });
  await expect(designer.locator('[data-zzfx-wave]')).toBeInViewport({ ratio: 1 });
  await dialog.locator('[data-modal-cross]').click();
  await expect(dialog).toBeHidden();
});
