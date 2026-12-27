import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('Sons : les tapis roulants et les sons des animations apparaissent et se règlent (SONS-CACHES)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/sortie-de-boite'), { atelier: 'sons' });
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const right = page.locator('[data-panel="right"] .sound-right');
  // A conveyor: listed, « continu », its default rub said and tunable.
  const left = page.locator('[data-panel="left"] .sound-left');
  const belt = left.locator('.sound-source-list button[data-sound-source="convoyeur-standard"]');
  await expect(belt).toHaveAttribute('data-kind', 'continuous');
  await belt.click();
  await expect(right).toContainText('le tapis fait son bruit tant qu’il défile');
  await expect(right.locator('[data-sound-field="loop"] option').first()).toHaveText(/D’office/);
  await expect(right.locator('[data-sound-field="loop-play"]')).toBeEnabled();
  await expect(right.locator('[data-sound-field="machine"]')).toBeVisible();
  await right.locator('[data-sound-field="gain"]').fill('0');
  await right.locator('[data-sound-field="gain"]').dispatchEvent('change');
  await expect(right.locator('[data-sound-field="gain"]')).toHaveValue('0');
  // The sounds written in the clips and reactions, under their own node, changed from there.
  await left.locator('[data-scripted-sounds]').click();
  await expect(right.getByRole('heading', { level: 3, name: 'Animer' })).toBeVisible();
  await expect(right.getByRole('heading', { level: 3, name: 'Orchestrer' })).toBeVisible();
  const first = right.locator('select[data-scripted-sound]').first();
  const before = await first.inputValue();
  const next = before === 'hop' ? 'click' : 'hop';
  await first.selectOption(next);
  await expect(right.locator('select[data-scripted-sound]').first()).toHaveValue(next);
});
