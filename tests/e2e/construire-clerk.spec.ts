// Lot CLERK-1 (greg, 2026-12-26 ; docs/197) : le guichet de CLERK posé d'un clic, ses sorties
// ajoutées, soumises à une condition puis retirées dans sa fiche.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('guichet de CLERK : posé, une sortie ajoutée, sa condition choisie, puis retirée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // The first door of the room is left free: a counter only takes a door nothing else opens.
  const room = fixtureRoom('salles/switch');
  const links = room.links as { to: string }[];
  await openTestRoom(page, { ...room, links: links.filter(link => link.to !== 'switch-1-gate') }, { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Personnages');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="clerk"]').press('Enter');
  await side.locator('[data-equipment-item]').filter({ hasText: 'CLERK' }).click();
  const exits = page.locator('[data-clerk-exits]');
  await expect(exits).toHaveAttribute('data-clerk-exits', '0');
  await exits.locator('[data-clerk-exit-add]').selectOption('switch-1-gate');
  await expect(exits).toHaveAttribute('data-clerk-exits', '1');
  const when = exits.locator('[data-clerk-exit-when="switch-1-gate"]');
  await when.selectOption('switch-1-control');
  await expect(when).toHaveValue('switch-1-control');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/clerk-fiche.png` });
  await exits.locator('[data-clerk-exit-remove="switch-1-gate"]').click();
  await expect(exits).toHaveAttribute('data-clerk-exits', '0');
});
