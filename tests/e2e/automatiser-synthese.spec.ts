import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('la feuille d’une pièce du plan garde ses circuits, le niveau garde les autres (ORCH-G7)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const rules = page.locator('[data-logic-graph] [data-mixed-line^="rule:"]');
  await expect(rules).toHaveCount(2);
  // Le sommaire ouvre la pièce en feuille : seul son circuit y est.
  await page.locator('[data-summary-piece="local"]').click();
  await expect(page.locator('[data-sheet-tab="piece:local"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-sheet-canvas] [data-kind="while"][data-mixed-line="rule:voyant-local/in"]')).toBeVisible();
  await page.locator('[data-sheet-tab=""]').click();
  await expect(rules).toHaveCount(2);
});

test('un message de niveau relie les fiches émettrice et réceptrice', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  await page.getByRole('combobox', { name: 'Signal du niveau' }).selectOption('message:alarme');
  await expect(page.locator('[data-mixed-line]')).toHaveCount(3);
  await expect(page.locator('[data-mixed-line="reaction:alarm"]')).toBeVisible();
  await expect(page.locator('[data-mixed-line="reaction:alarm-message"]')).toBeVisible();
  await expect(page.locator('[data-mixed-line="message:alarme"]')).toContainText('reçu par');
});

test('Résumé ouvre le bon champ de délai et conserve la chronologie', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-logic-line="reaction:open-hall"]').click();
  const compact = page.locator('[data-rx-do-view="compact"]');
  await compact.click();
  const rows = page.locator('.rx-compact button');
  await expect(rows).toHaveCount(7);
  await expect(rows.nth(1)).toContainText('1 s');
  await rows.nth(1).click();
  await expect(page.locator('[data-key="do.1.subject"]')).toBeFocused();
  await page.locator('[data-key="do.1.seconds"]').fill('2');
  await page.locator('[data-key="do.1.seconds"]').press('Tab');
  await compact.click();
  await expect(rows.nth(1)).toContainText('2 s');
  await page.locator('[data-edit-undo]').click();
  await expect(rows.nth(1)).toContainText('1 s');
  await page.locator('[data-rx-do-view="timeline"]').click();
  await expect(page.locator('[data-rx-do-view="timeline"]')).toHaveAttribute('aria-checked', 'true');
});

test('les objectifs qui écoutent la même porte restent distincts et les mémoires retrouvent leurs auteurs', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').dispatchEvent('click');
  const goal = page.getByRole('combobox', { name: 'Signal du niveau' });
  await goal.selectOption('objective:etape-2');
  await expect(page.locator('[data-mixed-line="objective:etape-2"]')).toContainText('inactive');
  await expect(page.locator('[data-mixed-line="objective:etape-1"]')).toHaveCount(0);
  await expect(page.locator('[data-mixed-line="reaction:open-hall"]')).toBeVisible();
  await goal.selectOption('objective:etape-4');
  await expect(page.locator('[data-mixed-line="memory:alarm-raised"]')).toBeVisible();
  await expect(page.locator('[data-mixed-line="reaction:alarm"]')).toBeVisible();
});

test('Bilan lit World en pause, sans modifier la simulation ou créer de forçage', async ({ page }) => {
  test.setTimeout(120000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const snapshot = page.locator('[data-auto-snapshot]');
  await expect(snapshot).toBeHidden();
  await page.locator(hooks.tester).click();
  await page.locator('[data-auto-collapse]').click();
  const pause = page.locator('[data-auto-pause]');
  await pause.click();
  await snapshot.click();
  const dialog = page.getByRole('dialog', { name: 'Instantané du test' });
  await expect(dialog.locator('[data-goal-read]')).toHaveCount(4);
  await expect(dialog.locator('[data-goal-read="etape-1"]')).toContainText('attendu oui');
  await expect(dialog.locator('[data-cap-read="zoom"]')).toContainText('Zoom');
  await dialog.getByRole('button', { name: 'Actualiser' }).click();
  await expect(dialog).toContainText('Forçages · 0');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await page.locator(hooks.editer).click();
  await expect(snapshot).toBeHidden();
});
