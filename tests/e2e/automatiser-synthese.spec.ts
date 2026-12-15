import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('le filtre pièce du plan laisse accessibles les autres circuits du niveau', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  const part = page.getByRole('combobox', { name: 'Pièce du plan' });
  const rules = page.locator('[data-mixed-line^="rule:"]');
  await expect(rules).toHaveCount(2);
  await part.selectOption('local');
  await expect(rules).toHaveCount(1);
  await expect(rules).toHaveAttribute('data-mixed-line', 'rule:voyant-local/in');
  await part.selectOption('');
  await expect(rules).toHaveCount(2);
});

test('un message de niveau relie les fiches émettrice et réceptrice', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  await page.getByRole('combobox', { name: 'Signal du niveau' }).selectOption('message:alarme');
  await expect(page.locator('[data-mixed-line]')).toHaveCount(3);
  await expect(page.locator('[data-mixed-line="reaction:alarm"]')).toBeVisible();
  await expect(page.locator('[data-mixed-line="reaction:alarm-message"]')).toBeVisible();
  await expect(page.locator('[data-mixed-line="message:alarme"]')).toContainText('reçu par');
});
