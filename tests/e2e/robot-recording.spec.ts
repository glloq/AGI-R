// Trajet enregistré en pilotant (docs/39 § 10.3) : pendant le test du niveau, R-01 piloté au
// clavier est lu dans la vraie simulation ; « Arrêter et écrire » revient à l'édition et écrit son
// trajet en « Aller à » dans l'animation ouverte, en une étape.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, switchMode } from './helpers';

test('Animer : piloter R-01 pendant le test, « Arrêter et écrire » → des « Aller à » ; Ctrl+Z en une étape', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-left-tab="animations"]').click();
  await page.locator('[data-anim-new-usage="robot"]').click();
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
  const gotos = page.locator('[data-anim-robot-row][data-do="goto"]');
  await expect(gotos).toHaveCount(0);
  const before = await page.locator('[data-anim-robot-row]').count();

  // The level plays: the test bar has « Enregistrer le trajet ».
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'test');
  const record = page.locator('[data-anim-test-record]');
  await expect(record).toHaveAttribute('data-anim-test-record', 'off');
  await record.click();
  await expect(record).toHaveAttribute('data-anim-test-record', 'on');
  await expect(page.locator('.anim-status')).toContainText('pilotez R-01');
  // The view has the keys: forward, a turn, forward again.
  await expect(canvas).toBeFocused();
  const start = (await canvas.getAttribute('data-robot-position'))!;
  const lampBefore = await canvas.getAttribute('data-robot-lamp');
  for (const [key, ms] of [['ArrowUp', 1200], ['f', 300], ['ArrowLeft', 500], ['ArrowUp', 900]] as const) {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  }
  // The lamp, switched on the spot (F), is one of the hands' actions written with the way.
  await expect(canvas).not.toHaveAttribute('data-robot-lamp', lampBefore!);
  // The button counts what is recorded: seconds and metres.
  await expect(record).toHaveText(/Arrêter et écrire \(\d+ s · [\d,.]+ m\)/);
  await expect(record).not.toHaveText(/· 0 m\)/);
  await page.waitForTimeout(400);
  await expect(canvas).not.toHaveAttribute('data-robot-position', start);
  const [ex, , ez] = (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number) as [number, number, number];

  // « Arrêter et écrire »: back to editing, the way written as « Aller à ».
  await record.click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit');
  await expect(page.locator('.anim-status')).toContainText('Trajet enregistré');
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
  const written = await gotos.count();
  expect(written).toBeGreaterThanOrEqual(1);
  expect(written).toBeLessThanOrEqual(6);
  await expect(page.locator('[data-anim-robot-row][data-do="lamp"]')).toHaveCount(1);
  await expect(page.locator('.anim-status')).toContainText('1 action(s) sur place');
  // Not started with the level: its supposed start is where the recording began (docs/39 § 10.3).
  await expect(page.locator('.anim-status')).toContainText('départ supposé est là où l’enregistrement a commencé');
  await expect(page.locator('[data-anim-robot-start]')).toHaveAttribute('data-anim-robot-start', 'clip');
  // The last destination is where R-01 stopped (to a few centimetres: the last reading, rounded).
  const title = (await gotos.last().getAttribute('title'))!;
  const [, tx, tz] = /vers X (-?[\d.]+) · Z (-?[\d.]+)/.exec(title)!;
  expect(Math.hypot(Number(tx) - ex, Number(tz) - ez)).toBeLessThan(0.08);
  // One step: undone, nothing of it is left.
  await page.locator('[data-edit-undo]').click();
  await expect(gotos).toHaveCount(0);
  await expect(page.locator('[data-anim-robot-row]')).toHaveCount(before);
  await expect(page.locator('[data-anim-robot-start]')).toHaveAttribute('data-anim-robot-start', 'room');

  // Back to editing some other way while recording: nothing is written, and it is said.
  await switchMode(page);
  await page.locator('[data-anim-test-record]').click();
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowUp');
  await switchMode(page);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit');
  await expect(page.locator('.anim-status')).toContainText('abandonné');
  await expect(gotos).toHaveCount(0);
  expect(errors).toEqual([]);
});
