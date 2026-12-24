// Lot ORCH-M (docs/173, ADR 0245): the modular logic set in the card of a reaction, field by field —
// a condition that comes true, a group, two values compared, a calculation, cases, a block called.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { automationWithoutGraph, fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';
import { hooks } from './ui';

const shots = process.env.AGI_R_AUTO_SHOTS;
async function shot(page: Page, path: string, name: string) {
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: shots ? `${shots}/${name}.jpg` : path, type: 'jpeg', quality: 82 });
}
test.beforeEach(({ page }) => automationWithoutGraph(page));

test('réactions : condition groupée, calcul, cas, plusieurs objets et bloc appelé, réglés dans la fiche', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  const field = (key: string) => card.locator(`[data-key="${key}"]`);
  const sentence = card.locator('[data-rx-sentence]');
  const pick = async (list: string, action: string) => {
    await field(`${list}.add`).click();
    await card.locator(`[data-rx-picker="${list}"] [data-rx-pick="${action}"]`).click();
  };

  // ORCH-CLAIR: a condition is chosen in two steps, what is read, then its state.
  const chosen = async (what: string, state: string) => {
    await card.locator(`[data-rx-picker] [data-rx-pick="${what}"]`).click();
    await card.locator(`[data-rx-picker] [data-rx-option="${state}"]`).click();
  };

  // 1. A block: the model writes a reaction without a trigger; the warning says nothing calls it yet.
  await page.locator('[data-rx-models-toggle]').click();
  await page.locator('[data-rx-model="block"]').click();
  await expect(card.locator('[data-rx-block]')).toBeVisible();
  await expect(page.locator('[data-rx-warnings]')).toContainText('Bloc : réussite');

  // 2. A new reaction, started when a whole condition comes true.
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();
  await field('when.0.subject').selectOption('cond');
  await field('when.0.if.add').click();
  await chosen('group', 'no');
  await field('when.0.if.1.group.0.subject').selectOption('robot');
  await field('when.0.if.1.group.0.is').selectOption('compact');
  await field('when.0.if.1.group.add').click();
  await chosen('values', 'at-least');
  await field('when.0.if.1.group.1.b.source').selectOption('m:presses');
  await expect(card.locator('.rx-issue')).toHaveCount(0);
  await expect(sentence).toContainText('R-01 est replié');
  await expect(field('when.0.if.1.group.0.subject').locator('option[value="group"]')).toHaveCount(0);

  // 3. A calculation drawn at random, a wait read in a memory.
  await pick('do', 'calc');
  await field('do.1.a.source').selectOption('random');
  await field('do.1.a.high').fill('9');
  await field('do.1.a.high').press('Enter');
  await field('do.1.op').selectOption('multiply');
  await expect(sentence).toContainText('au hasard de 1 à 9');
  await pick('do', 'wait');
  await field('do.2.seconds.elsewhere').click();
  await field('do.2.seconds.source').selectOption('m:presses');
  await field('do.2.seconds.source').selectOption('number');
  await expect(field('do.2.seconds.elsewhere')).toBeVisible();

  // 4. Cases: at random, then the first that holds; a call to the block in the second one.
  await pick('do', 'choose');
  await expect(card.locator('[data-rx-case]')).toHaveCount(2);
  await field('do.3.case.add').click();
  await expect(card.locator('[data-rx-case]')).toHaveCount(3);
  await field('do.3.case-2.remove').click();
  await field('do.3.by').selectOption('first');
  await expect(field('do.3.case-1.if.0.subject')).toBeVisible();
  await field('do.3.else.add').click();
  await pick('do.3.case-1', 'call');
  await expect(field('do.3.case-1.1.reaction').locator('option:checked')).toContainText('Bloc : réussite');
  await field('do.3.case-1.1.wait').check();
  await expect(page.locator('[data-rx-warnings]')).not.toContainText('Bloc : réussite');

  // 5. Repeat until a condition; the same order given to another object.
  await pick('do', 'repeat');
  await field('do.4.until.add').click();
  await expect(field('do.4.until.0.subject')).toBeVisible();
  const also = card.locator('[data-key$=".also.add"]').first();
  await also.selectOption({ index: 1 });
  await expect(card.locator('[data-rx-also]')).toHaveCount(1);
  await expect(card.locator('.rx-issue')).toHaveCount(0);
  await shot(page, testInfo.outputPath('orch-modulaire.jpg'), 'orch-modulaire');

  // 6. A reaction called by another is not deleted under it; « Ouvrir » goes to the block.
  await field('do.3.case-1.1.open').click();
  await expect(card.locator('[data-rx-block]')).toBeVisible();
  await field('delete').click();
  await expect(page.locator('[data-auto-message]')).toContainText('lancée ou arrêtée par');
});
