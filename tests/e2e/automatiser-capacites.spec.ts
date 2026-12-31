// « Capacités » (AUTO-3, docs/97) : dans « Orchestrer », l'onglet de gauche dit ce que l'objet choisi
// signale et sait faire ; un clic crée la réaction déjà remplie. Le volet droit garde la vue 3D et
// la fiche de l'objet (AUTO-2).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('capacités · un clic sur ce que l’objet signale ou sait faire crée la réaction', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const panel = page.locator('[data-auto-abilities]');
  await page.locator('[data-left-tab="abilities"]').click();
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Choisissez un objet');
  await selectEntity(page, 'hall-switch');
  await page.locator('[data-left-tab="abilities"]').click();
  await expect(panel.locator('.logic-summary-title')).toContainText('Interrupteur');
  // La fiche de l'objet reste à droite, sous la vue 3D.
  await expect(page.locator('.studio-right [data-logic-summary]')).toBeVisible();
  const rows = page.locator('[data-rx-list] [data-rx-reaction]');
  const label = page.locator('[data-key="label"]').first();
  await panel.locator('[data-ability-when="activated"]').click();
  await expect(label).toHaveValue(/quand on actionne Interrupteur du sas$/i);
  await expect(page.locator('[data-rx-trigger]').first()).toBeVisible();
  const after = await rows.count();
  expect(after).toBeGreaterThan(0);
  // Un objet commandable : « Le commander » remplit l'action.
  await selectEntity(page, 'free-door');
  await expect(panel.locator('.logic-summary-title')).toContainText('Porte libre');
  const action = panel.locator('[data-ability-do]').first();
  await expect(action).toBeVisible();
  await action.click();
  await expect(label).toHaveValue(/^\S+ Porte libre quand /);
  // Les départs sans objet restent proposés.
  await expect(panel.locator('[data-ability-general="level-starts"]')).toBeVisible();
});
