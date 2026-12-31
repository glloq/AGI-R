// Départ supposé de R-01 par animation (docs/39 § 10.3) : une animation lancée par un signal peut
// partir d'ailleurs que du départ de la salle ; l'auteur le règle dans le panneau Robot, le trajet
// dessiné et les « Aller à » nouveaux en partent ; « Départ de la salle » le retire ; Ctrl+Z en une étape.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';

test('Animer : départ supposé réglé (X, Z, cap, centre de la vue, devant l’objet), testé et enregistré depuis là, dans un solide dit et réglé, suivi par les « Aller à » nouveaux ; retiré ; Ctrl+Z', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-left-tab="animations"]').click();
  await page.locator('[data-anim-new-usage="robot"]').click();
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
  const start = page.locator('[data-anim-robot-start]');
  // Started by a signal, no start of its own: the room's, and said so.
  await expect(start).toHaveAttribute('data-anim-robot-start', 'room');
  await expect(start).toContainText('pas lancée au départ du niveau');
  await expect(start.locator('[data-anim-robot-from="room"]')).toBeDisabled();

  // X, Z and the heading: written in the animation, one step each.
  const x = start.locator('[data-key="robot.from.x"]');
  await x.fill('1.5');
  await x.press('Enter');
  await expect(start).toHaveAttribute('data-anim-robot-start', 'clip');
  await expect(page.locator('.anim-status')).toContainText('Départ supposé : X 1.5');
  const z = start.locator('[data-key="robot.from.z"]');
  await z.fill('-0.5');
  await z.press('Enter');
  await expect(start.locator('[data-key="robot.from.x"]')).toHaveValue('1.5');
  await expect(start.locator('[data-key="robot.from.z"]')).toHaveValue('-0.5');
  const heading = start.locator('[data-key="robot.from.heading"]');
  await heading.fill('90');
  await heading.press('Enter');
  await expect(page.locator('.anim-status')).toContainText('cap 90°');
  await expect(start.locator('[data-key="robot.from.heading"]')).toHaveValue('90');
  // A new « Aller à » starts where R-01 is supposed to be.
  await page.locator('[data-anim-robot-add="goto"]').click();
  const gotos = page.locator('[data-anim-robot-row][data-do="goto"]');
  await expect(gotos.last()).toHaveAttribute('title', /vers X 1\.5 · Z -0\.5/);
  await gotos.last().getByRole('button', { name: 'Supprimer cette action' }).click();
  await expect(gotos).toHaveCount(0);

  // In front of the selected object, facing it.
  await selectEntity(page, 'table-top');
  await page.locator('[data-anim-tab="robot"]').click();
  await page.locator('[data-anim-robot-from="object"]').click();
  await expect(page.locator('.anim-status')).toContainText('devant « ');
  await expect(start.locator('[data-key="robot.from.x"]')).not.toHaveValue('1.5');
  // Ctrl+Z: the start set before, in one step.
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-anim-robot-start] [data-key="robot.from.x"]')).toHaveValue('1.5');

  // Tested from there: the level restarts with R-01 at that start, facing 90° (−X); the room's own
  // start is untouched (« Recommencer »). Recording from there: the hands are kept across the restart.
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'test');
  const from = page.locator('[data-anim-test-from]');
  await expect(from).toBeEnabled();
  const spawn = (await canvas.getAttribute('data-robot-position'))!;
  await page.locator('[data-anim-test-record]').click();
  await from.click();
  await expect(page.locator('.anim-status')).toContainText('au départ supposé');
  await expect.poll(async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number)).toEqual([1.5, expect.any(Number), -0.5]);
  await canvas.focus();
  await page.keyboard.press('f');
  // Held until R-01 has moved (a slow runner may still be preparing the restarted room).
  const position = async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number) as [number, number, number];
  await page.keyboard.down('ArrowUp');
  // Facing −X: it goes towards −X.
  await expect.poll(async () => (await position())[0], { timeout: 15_000 }).toBeLessThan(1.4);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(300);
  const [ex, , ez] = await position();
  expect(ex).toBeLessThan(1.4);
  expect(Math.abs(ez + 0.5)).toBeLessThan(0.1);
  await page.locator('[data-anim-test-record]').click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit');
  await expect(page.locator('.anim-status')).toContainText('1 action(s) sur place');
  await expect(page.locator('[data-anim-robot-row][data-do="lamp"]')).toHaveCount(1);
  // Already where R-01 started: no « Aller à » back there, the start unchanged.
  await expect(page.locator('[data-anim-robot-start] [data-key="robot.from.x"]')).toHaveValue('1.5');
  const first = (await page.locator('[data-anim-robot-row][data-do="goto"]').first().getAttribute('title'))!;
  expect(first).not.toMatch(/vers X 1\.5 · Z -0\.5/);
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-anim-robot-row][data-do="lamp"]')).toHaveCount(0);
  // « Recommencer »: from the room's start again.
  await switchMode(page);
  await page.locator('[data-anim-test-restart]').click();
  await expect(canvas).toHaveAttribute('data-robot-position', spawn);
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit');

  // The point the view looks at.
  await page.locator('[data-anim-robot-from="view"]').click();
  await expect(page.locator('.anim-status')).toContainText('(centre de la vue)');
  await expect(page.locator('[data-anim-robot-start] [data-key="robot.from.heading"]')).toHaveValue('90');

  // « Départ de la salle » takes it away: the room's start again.
  await page.locator('[data-anim-robot-from="room"]').click();
  await expect(page.locator('[data-anim-robot-start]')).toHaveAttribute('data-anim-robot-start', 'room');
  await expect(page.locator('.anim-status')).toContainText('le départ du niveau');

  // A start inside the crate: the diagnostic says so; « Devant l’objet » puts it in front, facing it.
  await page.locator('[data-anim-robot-start] [data-key="robot.from.x"]').fill('0');
  await page.locator('[data-anim-robot-start] [data-key="robot.from.x"]').press('Enter');
  await page.locator('[data-anim-robot-start] [data-key="robot.from.z"]').fill('-1.6');
  await page.locator('[data-anim-robot-start] [data-key="robot.from.z"]').press('Enter');
  await page.locator('[data-anim-robot-add="goto"]').click();
  await page.locator('[data-anim-tab="diagnostic"]').click();
  const inside = page.locator('[data-anim-advice] > li[data-advice="start-inside"]');
  await expect(inside).toHaveCount(1);
  await expect(inside).toContainText('est dans « Caisse »');
  await inside.locator('[data-advice-fix="front"]').click();
  await expect(page.locator('.anim-status')).toContainText('devant « Caisse »');
  await expect(inside).toHaveCount(0);
  await page.locator('[data-anim-tab="robot"]').click();
  await expect(page.locator('[data-anim-robot-start] [data-key="robot.from.z"]')).toHaveValue('-0.95');
  await expect(page.locator('[data-anim-robot-start] [data-key="robot.from.heading"]')).toHaveValue('0');
  expect(errors).toEqual([]);
});
