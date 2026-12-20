// Lot ORCH-IA (docs/124) : dans « Orchestrer », une action dit quelle IA parle (ZIA, Rouge, Bleu,
// Gris, Roux), une condition lit l'humeur de chacune et un déclencheur attend qu'elle change.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, switchMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => automationWithoutGraph(page));

test('Orchestrer : qui parle, humeur de chaque IA en condition et en déclencheur', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await page.locator('[data-rx-reaction="open-hall"]').click();
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  // The first action becomes « Une IA écrit », then Rouge speaks.
  await card.locator('[data-key="do.0.subject"]').selectOption('zia');
  await expect(sentence).toContainText('ZIA écrit « Bonjour R-01 ! »');
  await card.locator('[data-key="do.0.who"]').selectOption('noir');
  await expect(sentence).toContainText('Rouge écrit « Bonjour R-01 ! »');
  await expect(card.locator('[data-key="do.0.mood"]')).toHaveAttribute('aria-label', 'Humeur de Rouge');
  await expect(card.locator('[data-rx-who-note="noir"]')).toBeVisible();
  // A condition on Roux's mood.
  await card.locator('[data-key="if.add"]').click();
  await card.locator('[data-key="if.0.subject"]').selectOption('z:mood:roux');
  await card.locator('[data-key="if.0.is"]').selectOption('sulky');
  await expect(sentence).toContainText('Roux est vexée');
  // A trigger: when Gris becomes curious.
  await card.locator('[data-key="when.0.subject"]').selectOption('z:gris');
  await card.locator('[data-key="when.0.event"]').selectOption('mood-curious');
  await expect(sentence).toContainText('Quand Gris devient curieuse');
});
