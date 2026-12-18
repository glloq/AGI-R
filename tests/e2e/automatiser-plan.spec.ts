// Lot PV-1 (docs/91) : dans « Orchestrer », le plan 2D du niveau remplace la vue 3D pendant
// l'édition (la vue est prêtée : elle ne dessine plus), avec les objets reliés et leurs fils ; un
// clic sur le plan choisit l'objet et son nœud. La vue 3D revient au test et par le bouton.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, switchMode } from './helpers';

test('Orchestrer sur le plan 2D : objets reliés, fils, clic qui choisit, vue 3D prêtée', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('agi-r-automation-plan', 'on'));
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  const shell = page.locator('.studio-shell');
  await switchMode(page);
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Orchestrer' }).click();
  await expect(shell).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });

  // The plan covers the view, the 3D view is lent (no frame while the plan is shown).
  const plan = page.locator('[data-auto-plan-canvas]');
  await expect(plan).toBeVisible();
  await expect(shell).toHaveAttribute('data-auto-plan', '');
  await expect(view).toHaveAttribute('data-lent', 'true');
  await expect(page.locator('[data-auto-plan-toggle]')).toHaveAttribute('aria-pressed', 'true');
  // Three wires between objects of the room (the zone and its door, the crank and the mirror, the reader and the exit).
  await expect(plan).toHaveAttribute('data-plan-wires', '3');
  const spots = async () => JSON.parse((await plan.getAttribute('data-plan-spots'))!) as Record<string, [number, number]>;
  expect(Object.keys(await spots())).toEqual(expect.arrayContaining(['manivelle', 'miroir', 'lecteur', 'sortie']));

  // A click on the crank picks it: in the room (the inspector) and in the plan.
  const box = (await plan.boundingBox())!;
  const [x, y] = (await spots()).manivelle!;
  await page.mouse.click(box.x + x, box.y + y);
  await expect(plan).toHaveAttribute('data-plan-selected', 'manivelle');
  await expect(page.locator('[data-auto-message]')).toContainText('Manivelle du miroir');
  // A drag slides the plan without picking anything.
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 90, { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-selected', 'manivelle');

  // PV-2: in « Réactions », the reaction open shows its objects, from what starts it to what it commands.
  await page.locator('[data-auto-view="reactions"]').dispatchEvent('click');
  await expect(plan).toHaveAttribute('data-plan-reaction', '');
  await page.locator('[data-rx-reaction="faisceau"]').click();
  await expect(plan).toHaveAttribute('data-plan-reaction', 'detecteur > plan-door-porte-technique');
  await expect(plan).toHaveAttribute('data-plan-wires', '1');
  // ⌖ by a click on the plan: the reader becomes what starts the reaction.
  await page.locator('[data-key$=".subject:pipette"]').first().click();
  const reader = (await spots()).lecteur!;
  await page.mouse.click(box.x + reader[0], box.y + reader[1]);
  await expect(page.locator('[data-auto-message]')).toContainText('désigné');
  await expect(plan).toHaveAttribute('data-plan-reaction', 'lecteur > plan-door-porte-technique');
  await page.keyboard.press('Control+z');
  await expect(plan).toHaveAttribute('data-plan-reaction', 'detecteur > plan-door-porte-technique');
  await page.locator('[data-auto-view="wiring"]').dispatchEvent('click');
  await expect(plan).toHaveAttribute('data-plan-reaction', '');
  await expect(plan).toHaveAttribute('data-plan-wires', '3');

  // Back to the 3D view by the button: the view is the room's again.
  await page.locator('[data-auto-plan-toggle]').click();
  await expect(plan).toBeHidden();
  await expect(view).toHaveAttribute('data-lent', 'false');
  expect(await page.evaluate(() => localStorage.getItem('agi-r-automation-plan'))).toBe('off');
  await page.locator('[data-auto-plan-toggle]').click();
  await expect(plan).toBeVisible();
  await expect(view).toHaveAttribute('data-lent', 'true');

  // While the level plays, the 3D view comes back; closing the atelier gives the view back.
  await switchMode(page);
  await expect(shell).toHaveAttribute('data-automate', 'test');
  await expect(plan).toBeHidden();
  await expect(view).not.toHaveAttribute('data-lent', 'true');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await expect(plan).toBeVisible();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();
  await expect(shell).not.toHaveAttribute('data-automate', /./);
  await expect(view).not.toHaveAttribute('data-lent', 'true');
});
