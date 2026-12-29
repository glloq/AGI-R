// Lot GROUPES-1 (docs/215, ADR 0287): objects of one action given a name, the group taken up by
// another action, then changed once for both.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';
import { hooks } from './ui';

test('nommer un groupe, le commander ailleurs, le changer une fois pour toutes', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await automationWithoutGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[] } & Record<string, unknown>;
  for (const [index, id] of ['un', 'deux', 'trois'].entries()) room.entities.push({ id: `groupe-${id}`, label: `Lampe ${id}`, solid: false, color: '#ffffff', position: [index * 0.4, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  const field = (key: string) => card.locator(`[data-key="${key}"]`);

  // Two lamps on one action, then a name for them.
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();
  await field('do.0.subject').selectOption('e:groupe-un');
  await field('do.0.also.add').selectOption('groupe-deux');
  await field('do.0.group.make').click();
  await expect(card.locator('[data-rx-member]')).toHaveCount(2);
  await field('label').fill('Lampes du hall');
  await field('label').press('Enter');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-fiche.png` });
  await card.locator('.rx-link').first().click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('« Lampes du hall » (2 objets)');

  // Another action takes the group in the menu.
  await field('do.add').click();
  await card.locator('[data-rx-picker="do"] [data-rx-pick="g:lampes-du-hall"], [data-rx-picker="do"] [data-rx-pick^="g:"]').first().click();
  await card.locator('[data-rx-picker="do"] [data-rx-option="off:in"]').click();
  await expect(card.locator('[data-rx-group-step]')).toHaveCount(2);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-actions.png` });

  // One more lamp in the group: both actions follow.
  await field('do.1.group.open').click();
  await field('member.add').selectOption('groupe-trois');
  await card.locator('.rx-link').first().click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('(3 objets)');
  await expect(card.locator('.rx-issue')).toHaveCount(0);
  await field('do.1.group.detach').click();
  await expect(card.locator('[data-rx-group-step]')).toHaveCount(1);
});

test('un groupe déclenche une réaction : un des objets, puis tous', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await automationWithoutGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[] } & Record<string, unknown>;
  for (const [index, id] of ['un', 'deux', 'trois'].entries()) room.entities.push({ id: `groupe-${id}`, label: `Lampe ${id}`, solid: false, color: '#ffffff', position: [index * 0.4, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
  room.objectGroups = [{ id: 'hall', label: 'Lampes du hall', members: ['groupe-un', 'groupe-deux'] }];
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  const field = (key: string) => card.locator(`[data-key="${key}"]`);
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();

  // « + ou quand… », the group, then « tous les objets » straight from the menu.
  await field('when.add').click();
  await card.locator('[data-rx-picker="when"] [data-rx-pick="g:hall"]').click();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-menu.png` });
  await card.locator('[data-rx-picker="when"] [data-rx-option="turns-on:all"]').click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('chacun des 2 objets de « Lampes du hall » est allumé');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-tous.png` });
  await field('when.1.all').selectOption('one');
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des 2 objets de « Lampes du hall » s’allume');
  // Another event keeps the group.
  await field('when.1.event').selectOption('turns-off');
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des 2 objets de « Lampes du hall » s’éteint');

  // The card of the group tells it, and one more object follows here too.
  await field('when.1.group.open').click();
  await expect(card.locator('[data-rx-group-events]')).toContainText('s’éteint');
  await field('member.add').selectOption('groupe-trois');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-fiche-2.png` });
  await card.locator('.rx-link').first().click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des 3 objets');
  await field('when.1.group.detach').click();
  await expect(card.locator('[data-rx-also]')).toHaveCount(2);
  await field('when.1.also.1.remove').click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des objets « Lampe un » et « Lampe deux » s’éteint');
  await expect(card.locator('.rx-issue')).toHaveCount(0);
});

test('un groupe dans « Seulement si » : tous les objets, puis un seul', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await automationWithoutGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[] } & Record<string, unknown>;
  for (const [index, id] of ['un', 'deux', 'trois'].entries()) room.entities.push({ id: `groupe-${id}`, label: `Lampe ${id}`, solid: false, color: '#ffffff', position: [index * 0.4, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
  room.objectGroups = [{ id: 'hall', label: 'Lampes du hall', members: ['groupe-un', 'groupe-deux'] }];
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  const field = (key: string) => card.locator(`[data-key="${key}"]`);
  await selectEntity(page, 'free-switch');
  await page.locator('[data-rx-new]').click();
  await field('if.add').click();
  await card.locator('[data-rx-picker="if"] [data-rx-pick="g:hall"]').click();
  await card.locator('[data-rx-picker="if"] [data-rx-option="yes"]').click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('seulement si chacun des 2 objets de « Lampes du hall » est allumé');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/groupe-condition.png` });
  await field('if.0.all').selectOption('one');
  await field('if.0.is').selectOption('no');
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des 2 objets de « Lampes du hall » est éteint');
  await field('if.0.group.open').click();
  await field('member.add').selectOption('groupe-trois');
  await card.locator('.rx-link').first().click();
  await expect(card.locator('[data-rx-sentence]')).toContainText('un des 3 objets');

  // Detached, then named again from the condition itself.
  await field('if.0.group.detach').click();
  await field('if.0.also.1.remove').click();
  await field('if.0.group.make').click();
  await expect(card.locator('[data-rx-member]')).toHaveCount(2);
  await card.locator('.rx-link').first().click();
  await expect(field('if.0.group.open')).toBeVisible();
  await expect(card.locator('.rx-issue')).toHaveCount(0);
});
