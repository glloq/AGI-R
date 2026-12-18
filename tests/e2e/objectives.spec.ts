// Objectives of a level (docs/engine/19): written in the Lab, kept in the room document, followed
// by the world while the level is tested, and explained by « Pourquoi ? ».
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { approachPrompt, fixtureRoom, openTestRoom, ROOM_SCHEMA_VERSION } from './helpers';

test('Lab : un objectif écrit dans les réglages est suivi en essai et expliqué par « Pourquoi ? »', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const why = page.getByRole('button', { name: 'Pourquoi ?' });
  const diagnostic = page.getByRole('dialog', { name: 'Pourquoi ?' });
  // A room of stations declares no objective: the diagnostic shows none.
  await why.click();
  await expect(diagnostic.locator('[data-why-objectives]')).toBeHidden();
  await diagnostic.getByRole('button', { name: 'Fermer' }).click();

  // Written in the level settings: one step, the door of the first cell must open.
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const settings = page.locator('dialog.level-dialog');
  await settings.getByRole('tab', { name: 'Objectifs' }).click();
  await settings.locator('[data-objective-add]').click();
  const step = settings.locator('[data-objective-step="etape-1"]');
  await step.locator('[data-objective-signal]').selectOption('switch-1-gate');
  await step.getByLabel('Libellé').fill('Ouvrir la première porte');
  await step.getByLabel('Libellé').press('Tab');
  await expect(settings.locator('[data-objective-order]')).toHaveValue('sequence');
  // The step is in the document that will be exported.
  await settings.getByRole('button', { name: 'Tester le niveau' }).click();
  await expect(why).toBeVisible();

  // While testing: the step waits, and its diagnostic names the switch.
  await why.click();
  const goals = diagnostic.locator('[data-why-objectives]');
  await expect(goals.locator('[data-objective-summary]')).toHaveText('Objectifs du niveau : 0 sur 1 (dans l’ordre).');
  await expect(goals.locator('[data-objective="etape-1"]')).toHaveAttribute('data-objective-state', 'next');
  await expect(goals.locator('[data-objective="etape-1"]')).toHaveText('Ouvrir la première porte (« Porte de test » : actif) — à obtenir');
  await expect(diagnostic.locator('[data-why-target]')).toHaveValue('switch-1-gate');
  await expect(diagnostic.locator('[data-why-state="cause"]')).toHaveAttribute('data-why-entity', 'switch-1-control');
  await diagnostic.getByRole('button', { name: 'Fermer' }).click();

  // The switch pressed: the step is proven, and stays so.
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await why.click();
  await expect(goals.locator('[data-objective-summary]')).toHaveText('Objectifs du niveau : 1 sur 1, tous obtenus.');
  await expect(goals.locator('[data-objective="etape-1"]')).toHaveAttribute('data-objective-state', 'done');
  await diagnostic.getByRole('button', { name: 'Fermer' }).click();

  // Back in the editor, the exported room carries the objective at the current schema version.
  await page.getByRole('button', { name: 'Éditer' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const exporter = page.getByRole('dialog', { name: 'Exporter la scène' });
  await exporter.getByRole('button', { name: 'Exporter le niveau' }).click();
  await exporter.getByRole('button', { name: 'Fermer' }).click();
  const room = JSON.parse(readFileSync((await (await pending).path())!, 'utf8')) as { schemaVersion: number; objectives?: unknown };
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(room.objectives).toEqual({ order: 'sequence', steps: [{ id: 'etape-1', signal: 'switch-1-gate', expected: true, label: 'Ouvrir la première porte' }] });
});
