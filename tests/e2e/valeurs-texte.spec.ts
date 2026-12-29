// Lot VALEURS-1 (docs/214, ADR 0286): the value of a memory inserted in a message of Orchestrer and
// in the text of a sign, both shown by name in the Lab and by value in the view.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';
import { hooks } from './ui';

test('insérer une valeur dans un message puis sur une affiche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await automationWithoutGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[]; spawn: number[] } & Record<string, unknown>;
  const [x, , z] = room.spawn as [number, number, number];
  room.entities.push({ id: 'affiche-valeur', label: 'Affiche', solid: false, color: '#1d2b33', position: [x, 0.6, z - 1.2], size: [0.8, 0.4, 0.02],
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'TOTAL ', textStyle: { font: 'sans', bold: true, align: 'center', background: '#e8ecef' }, frame: 'none', clue: false, reveal: 'always' } });
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);

  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-rx-picker="do"] [data-rx-pick="say"]').click();
  const text = card.locator('[data-key$=".text"]').last();
  await text.fill('Appuis : ');
  await text.press('Enter');
  const insert = card.locator('[data-insert-value]').last();
  const name = await insert.locator('option[value="presses"]').textContent();
  await insert.selectOption('presses');
  await expect(card.locator('[data-key$=".text"]').last()).toHaveValue(`Appuis : {${name}}`);
  await expect(card.locator('[data-rx-sentence]')).toContainText(`{${name}}`);
  await expect(card.locator('.rx-issue')).toHaveCount(0);

  await page.locator(hooks.atelier.construire).click();
  await selectEntity(page, 'affiche-valeur');
  const words = page.locator('[data-decal-text]');
  await words.focus();
  await words.press('End');
  await page.locator('[data-insert-value]').and(page.locator('[data-decal-text-label] + *')).selectOption('presses');
  await expect(words).toHaveValue(`TOTAL {${name}}`);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/valeurs-affiche.png` });
});

// VALEURS-2: what an AI says shows a memory by its name while it is written, by its value to the player.
test('insérer une valeur dans ce que dit une IA', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = { ...fixtureRoom('salles/reactions'), dialogues: [{ id: 'compte', label: 'Compte', nodes: [
    { kind: 'start', id: 'depart', at: [0, 0], next: 'dit' }, { kind: 'say', id: 'dit', at: [240, 0], channel: 'phone', text: 'Appuis :' }] }] };
  await openTestRoom(page, room, { atelier: 'terminaux' });
  await page.locator('[data-term-tab="ia-dialogues"]').click();
  const graph = page.locator('[data-dlg-graph]');
  await graph.locator('[data-dlg-node="dit"]').click();
  const panel = page.locator('[data-dlg-inspector="dit"]');
  const insert = panel.locator('[data-insert-value]');
  const name = await insert.locator('option[value="presses"]').textContent();
  await panel.locator('[data-term-key="dlg-text"]').focus();
  await page.keyboard.press('End');
  await insert.selectOption('presses');
  await expect(panel.locator('[data-term-key="dlg-text"]')).toHaveValue(`Appuis : {${name}}`);
  await expect(panel.locator('[data-dlg-preview]')).toContainText('Appuis : 0');
  await expect(graph.locator('[data-dlg-node="dit"]')).toContainText(`{${name}`);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/valeurs-ia.png` });
});
