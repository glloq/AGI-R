// Lot PV-3 (docs/91) : dans Construire, le bouton « Plan 2D » des aides de la vue montre le plan
// du niveau à la place de la vue 3D (prêtée) ; un clic choisit un objet, glisser le déplace au sol
// (une étape d'annulation), les touches de la vue marchent depuis le plan ; une porte du plan
// d'étage court le long de son mur (AC-2, docs/93). La vue 3D reste celle par défaut (réponse 680).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, switchMode } from './helpers';
import { hooks } from './ui';

test('Construire sur le plan 2D : choisir, glisser, annuler, tourner, vue 3D prêtée', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  // The first image of the edited room: a view lent before it has no `data-robot-model` yet (slow runner).
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true');
  await expect(view).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  const shell = page.locator('.studio-shell');
  const aid = page.locator('[data-aid="plan"]');
  await expect(aid).toHaveAttribute('aria-pressed', 'false');
  const plan = page.locator('[data-build-plan-canvas]');
  await expect(plan).toBeHidden();

  await aid.click();
  await expect(aid).toHaveAttribute('aria-pressed', 'true');
  await expect(plan).toBeVisible();
  await expect(shell).toHaveAttribute('data-build-plan', '');
  await expect(view).toHaveAttribute('data-lent', 'true');
  const spots = async () => JSON.parse((await plan.getAttribute('data-plan-spots'))!) as Record<string, [number, number]>;
  const box = (await plan.boundingBox())!;
  const before = (await spots()).manivelle!;

  // A click chooses the crank (the inspector shows it).
  await page.mouse.click(box.x + before[0], box.y + before[1]);
  await expect(plan).toHaveAttribute('data-plan-selected', 'manivelle');
  await expect(page.locator('[data-edit-message]')).not.toContainText('bloqué');

  // A drag slides it on the ground: one undo step.
  await page.mouse.move(box.x + before[0], box.y + before[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + before[0] + 30, box.y + before[1] + 20, { steps: 5 });
  await page.mouse.move(box.x + before[0] + 60, box.y + before[1] + 40, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await spots()).manivelle![0]).toBeGreaterThan(before[0] + 30);
  const after = (await spots()).manivelle!;
  expect(after[1]).toBeGreaterThan(before[1] + 15);
  await expect(plan).toHaveAttribute('data-plan-selected', 'manivelle');
  // The keys of the view work from the plan: Ctrl+Z puts it back.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await spots()).manivelle).toEqual(before);
  // Maj+R (q. 841) turns it, from the plan too.
  const angle = await plan.getAttribute('data-plan-angle');
  await page.keyboard.press('Shift+R');
  await expect(plan).not.toHaveAttribute('data-plan-angle', angle!);
  await page.keyboard.press('Control+z');
  await expect(plan).toHaveAttribute('data-plan-angle', angle!);

  // PV-3b: the catalogue aims at the plan. A click adds a crate near the middle of the plan…
  const count = Number(await plan.getAttribute('data-plan-marks'));
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').press('Enter');
  await expect(plan).toHaveAttribute('data-plan-marks', String(count + 1));
  const added = (await plan.getAttribute('data-plan-selected'))!;
  expect(added).not.toBe('manivelle');
  const spot = (await spots())[added]!;
  expect(Math.abs(spot[0] - box.width / 2)).toBeLessThan(box.width / 3);
  // …and a drag from the catalogue drops one where it is let go.
  const target = { x: Math.round(box.width * 0.3), y: Math.round(box.height * 0.5) };
  await page.locator('[data-catalog-item="kit:cargo-crate"]').dragTo(plan, { targetPosition: target });
  await expect(plan).toHaveAttribute('data-plan-marks', String(count + 2));
  const dropped = (await plan.getAttribute('data-plan-selected'))!;
  const there = (await spots())[dropped]!;
  expect(Math.hypot(there[0] - target.x, there[1] - target.y)).toBeLessThan(30);

  // AC-2 (docs/93): a door of the floor plan slides along its wall (x = −3, along z), never across it.
  const door = (await spots())['plan-door-porte-sas']!;
  await page.mouse.move(box.x + door[0], box.y + door[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + door[0] + 30, box.y + door[1] + 20, { steps: 5 });
  await page.mouse.move(box.x + door[0] + 40, box.y + door[1] + 40, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await spots())['plan-door-porte-sas']![1] - door[1])).toBeGreaterThan(15);
  expect((await spots())['plan-door-porte-sas']![0]).toBeCloseTo(door[0], 0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await spots())['plan-door-porte-sas']).toEqual(door);

  // PV-3b: an object chosen in the tree brings the plan to it when it is out of sight.
  await page.mouse.move(box.x + 30, box.y + box.height - 30);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -200);
  const inside = ([x, y]: [number, number]) => x >= 0 && y >= 0 && x <= box.width && y <= box.height;
  expect(inside((await spots()).sortie!)).toBe(false);
  await page.locator('[data-left-tab="tree"]').click();
  const row = page.locator('.scene-tree-label', { hasText: 'Trappe de sortie' }).first();
  // The rooms of the tree open one by one until the exit shows.
  for (let i = 0; i < 8 && !(await row.isVisible()); i++) await page.locator('.scene-tree-toggle', { hasText: '▸' }).last().click();
  await row.click();
  await expect(plan).toHaveAttribute('data-plan-selected', 'sortie');
  await expect.poll(async () => inside((await spots()).sortie!)).toBe(true);
  await page.locator('[data-left-tab="catalog"]').click();

  // A click in the void empties the selection; the button gives the 3D view back, remembered.
  await page.mouse.click(box.x + 6, box.y + box.height - 60);
  await expect(plan).toHaveAttribute('data-plan-selected', '');
  await aid.click();
  await expect(plan).toBeHidden();
  await expect(view).toHaveAttribute('data-lent', 'false');
  expect(await page.evaluate(() => localStorage.getItem('agi-r-build-plan'))).toBe('off');
  // An atelier with its own view sets the plan aside; back in Construire it comes back.
  await aid.click();
  await expect(plan).toBeVisible();
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(shell).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await expect(plan).toBeHidden();
  await page.locator(hooks.atelier.construire).click();
  await expect(plan).toBeVisible();
  // Tester: the game plays in 3D.
  await switchMode(page);
  await expect(plan).toBeHidden();
  await expect(view).not.toHaveAttribute('data-lent', 'true');
});
