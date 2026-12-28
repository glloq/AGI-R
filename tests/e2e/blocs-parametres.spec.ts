// Lot BLOCS-1 (docs/216, ADR 0288): an object a block names becomes its parameter, then a call gives
// another one; a number is asked for and read by an action of the block.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, switchMode } from './helpers';
import { hooks } from './ui';

test('un objet du bloc devient un paramètre, un appel en donne un autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await automationWithoutGraph(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[]; reactions: unknown[] } & Record<string, unknown>;
  for (const [index, id] of ['un', 'deux'].entries()) room.entities.push({ id: `bloc-${id}`, label: `Lampe ${id}`, solid: false, color: '#ffffff', position: [index * 0.4, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
  room.reactions = [...(room.reactions ?? []),
    { id: 'bloc-eclair', label: 'Bloc éclair', when: [], do: [{ do: 'set', entity: 'bloc-un', input: 'in', value: true }, { do: 'wait', seconds: 1, from: { random: [1, 2] } }, { do: 'set', entity: 'bloc-un', input: 'in', value: false }] },
    { id: 'bloc-appel', label: 'Appel du bloc', when: [{ on: 'level-starts' }], do: [{ do: 'call', reaction: 'bloc-eclair', wait: true }, { do: 'call', reaction: 'bloc-eclair' }] }];
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  const field = (key: string) => card.locator(`[data-key="${key}"]`);
  const photo = async (name: string) => { if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/${name}.png` }); };

  // The lamp of the block, then a number that the wait reads.
  await page.locator('[data-rx-list] [data-rx-reaction="bloc-eclair"]').first().click();
  await field('param.add').selectOption('entity:bloc-un');
  await expect(card.locator('[data-rx-param]')).toHaveCount(1);
  await field('param.0.label').fill('Lampe');
  await field('param.0.label').press('Enter');
  await field('param.add').selectOption('value');
  await expect(card.locator('[data-rx-param]')).toHaveCount(2);
  await card.locator('[data-key$=".source"]').first().selectOption('p:nombre');
  await expect(card.locator('.rx-issue')).toHaveCount(0);
  await photo('bloc-fiche');

  // The second call gives the other lamp and a longer time.
  await page.locator('[data-rx-list] [data-rx-reaction="bloc-appel"]').first().click();
  await expect(card.locator('[data-rx-args]')).toHaveCount(2);
  await field('do.1.with.lampe-un').selectOption('bloc-deux');
  await field('do.1.with.nombre').fill('3');
  await field('do.1.with.nombre').press('Enter');
  await expect(field('do.1.with.lampe-un')).toHaveValue('bloc-deux');
  await expect(card.locator('[data-rx-sentence]')).toContainText('Lampe : « Lampe deux », Nombre : 3');
  await expect(card.locator('.rx-issue')).toHaveCount(0);
  await photo('bloc-appel');

  // A parameter taken away: the calls no longer give it.
  await page.locator('[data-rx-list] [data-rx-reaction="bloc-eclair"]').first().click();
  await field('param.0.remove').click();
  await page.locator('[data-rx-list] [data-rx-reaction="bloc-appel"]').first().click();
  await expect(card.locator('[data-rx-arg]')).toHaveCount(2);
  await expect(card.locator('.rx-issue')).toHaveCount(0);
});
