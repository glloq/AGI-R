// Brouillon de secours des salles du Lab (docs/39 § 10.6) : un geste de R-01 créé dans Animer, puis
// la page rechargée sans exporter : la salle est proposée (Reprendre / Écarter) ; exportée, plus rien.
import { expect, test, type Page } from '@playwright/test';
import { openFiles, switchMode } from './helpers';

async function open(page: Page) {
  await page.goto('./?page=sandbox&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
}

async function gestures(page: Page) {
  if (await page.locator('[data-edit-mode]').getAttribute('aria-pressed') !== 'true') await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  return page.locator('[data-anim-gestures]');
}

test('Lab : brouillon de secours — un geste créé dans Animer survit au rechargement ; Reprendre, Exporter, Écarter', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await open(page);
  const region = page.locator('[data-room-drafts]');
  await expect(region).toBeHidden();
  let section = await gestures(page);
  await expect(section).toHaveAttribute('data-anim-gestures', '0');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  // Written once the changes pause (1.5 s), then the page is reloaded without any export.
  await page.waitForTimeout(2200);
  await open(page);
  const offer = page.locator('[data-room-draft]');
  await expect(offer).toHaveCount(1);
  await expect(offer).toContainText('modifiée à');
  await expect(offer).toContainText('non exportée');
  await offer.getByRole('button', { name: 'Reprendre' }).click();
  // Taking the draft back reloads the default map (Complexe, the crash test map): slow on CI.
  await expect(region).toBeHidden({ timeout: process.env.CI ? 25_000 : 10_000 });
  await expect(page.locator('[data-edit-status]')).toContainText('reprise telle qu’elle était');
  section = await gestures(page);
  await expect(section).toHaveAttribute('data-anim-gestures', '1');

  // Exported: saved in a file, the draft goes; a reload offers nothing.
  const dialog = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await dialog.locator('[data-room-export]').click();
  const exported = await (await pending).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of exported) chunks.push(chunk as Buffer);
  expect(JSON.parse(Buffer.concat(chunks).toString('utf8')).animations.gestures).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.waitForTimeout(500);
  await open(page);
  await page.waitForTimeout(1000);
  await expect(offer).toHaveCount(0);

  // A change, a reload, « Écarter »: nothing is offered afterwards.
  section = await gestures(page);
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await page.waitForTimeout(2200);
  await open(page);
  await expect(offer).toHaveCount(1);
  await offer.getByRole('button', { name: 'Écarter' }).click();
  await expect(region).toBeHidden();
  await expect(page.locator('[data-edit-status]')).toContainText('écarté');
  await open(page);
  await page.waitForTimeout(1000);
  await expect(offer).toHaveCount(0);

  // Entering the editor and leaving it without a change writes nothing.
  await switchMode(page);
  await page.waitForTimeout(2000);
  await switchMode(page);
  await open(page);
  await page.waitForTimeout(1000);
  await expect(offer).toHaveCount(0);
  expect(errors).toEqual([]);
});
