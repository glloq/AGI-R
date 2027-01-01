// Cartes gardées dans le navigateur (docs/39 § 10.6) : un geste de R-01 créé dans Animer, puis la page
// rechargée sans exporter : rien ne s'affiche sur la vue, un badge « 1 » sur « Charger », et sa fenêtre
// liste la carte (Ouvrir / Exporter / Supprimer) ; exportée ou supprimée, plus rien.
import { expect, test, type Page } from '@playwright/test';
import { openFiles, switchMode } from './helpers';

async function open(page: Page) {
  await page.goto('./?page=sandbox&scene=vide');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
}

async function gestures(page: Page) {
  if (await page.locator('[data-edit-mode]').getAttribute('aria-pressed') !== 'true') await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  return page.locator('[data-anim-gestures]');
}

test('Lab : cartes du navigateur — badge sur « Charger », Ouvrir, Exporter, Supprimer', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await open(page);
  const badge = page.locator('[data-open-load] [data-room-drafts-count]');
  const offer = page.locator('[data-room-draft]');
  await expect(badge).toBeHidden();
  let section = await gestures(page);
  await expect(section).toHaveAttribute('data-anim-gestures', '0');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  // Written once the changes pause (1.5 s): the badge counts it at once.
  await expect(badge).toHaveText('1', { timeout: 5000 });
  await open(page);
  // Nothing over the view: only the badge.
  await expect(page.locator('.stage .stage-draft')).toHaveCount(0);
  await expect(badge).toHaveText('1');
  let dialog = await openFiles(page, 'Charger');
  await expect(offer).toHaveCount(1);
  await expect(offer).toContainText('modifiée à');
  await offer.getByRole('button', { name: 'Ouvrir' }).click();
  // Taking the draft back reloads the default map (Complexe, the crash test map): slow on CI.
  await expect(dialog).toBeHidden({ timeout: process.env.CI ? 25_000 : 10_000 });
  await expect(page.locator('[data-edit-status]')).toContainText('repris tel qu’il était');
  section = await gestures(page);
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  // The room open is listed, marked « ouverte », and cannot be opened again.
  dialog = await openFiles(page, 'Charger');
  await expect(offer).toContainText('ouverte');
  await expect(offer.getByRole('button', { name: 'Ouvrir' })).toBeDisabled();

  // « Exporter » from the list: the working file of the Lab, then it leaves the browser.
  const pending = page.waitForEvent('download');
  await offer.getByRole('button', { name: 'Exporter' }).click();
  const exported = await (await pending).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of exported) chunks.push(chunk as Buffer);
  expect(JSON.parse(Buffer.concat(chunks).toString('utf8')).animations.gestures).toHaveLength(1);
  await expect(offer).toHaveCount(0);
  await expect(badge).toBeHidden();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.waitForTimeout(500);
  await open(page);
  await page.waitForTimeout(1000);
  await expect(badge).toBeHidden();

  // A change, a reload, « Supprimer » (two clicks): nothing is kept afterwards.
  section = await gestures(page);
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await page.waitForTimeout(2200);
  await open(page);
  await expect(badge).toHaveText('1');
  dialog = await openFiles(page, 'Charger');
  const remove = offer.getByRole('button', { name: 'Supprimer' });
  await remove.click();
  await expect(offer).toHaveCount(1);
  await offer.getByRole('button', { name: 'Confirmer ?' }).click();
  await expect(offer).toHaveCount(0);
  await expect(badge).toBeHidden();
  await expect(page.locator('[data-edit-status]')).toContainText('supprimée du navigateur');
  await open(page);
  await page.waitForTimeout(1000);
  await expect(badge).toBeHidden();

  // Entering the editor and leaving it without a change writes nothing.
  await switchMode(page);
  await page.waitForTimeout(2000);
  await switchMode(page);
  await open(page);
  await page.waitForTimeout(1000);
  await expect(badge).toBeHidden();
  expect(errors).toEqual([]);
});

test('Lab : rouvrir le niveau d’origine n’efface pas la carte gardée, le modifier n’écrit pas par-dessus', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const badge = page.locator('[data-open-load] [data-room-drafts-count]');
  const offer = page.locator('[data-room-draft]');
  const change = async () => {
    const section = page.locator('[data-anim-gestures]');
    const before = Number(await section.getAttribute('data-anim-gestures'));
    await page.locator('[data-anim-gesture-new]').click();
    await expect(section).toHaveAttribute('data-anim-gestures', String(before + 1));
  };
  await open(page);
  await gestures(page);
  await change();
  await change();
  await expect(badge).toHaveText('1', { timeout: 5000 });
  // The badge may come with the first change: the second one is written after the next pause.
  await page.waitForTimeout(2500);
  // The level opened from its source again, in the editor, untouched: longer than the pause that writes.
  await open(page);
  await gestures(page);
  await page.waitForTimeout(2500);
  await expect(badge).toHaveText('1');
  // Changed: the first work keeps its own line.
  await change();
  await expect(badge).toHaveText('2', { timeout: 5000 });
  await change();
  await change();
  await page.waitForTimeout(2500);
  await expect(badge).toHaveText('2');
  // The first one taken back: the other is still there.
  const dialog = await openFiles(page, 'Charger');
  await offer.filter({ hasNotText: 'ouverte' }).getByRole('button', { name: 'Ouvrir' }).click();
  await expect(dialog).toBeHidden({ timeout: 25_000 });
  await expect(page.locator('[data-anim-gestures]')).toHaveAttribute('data-anim-gestures', '2');
  await page.waitForTimeout(2500);
  await expect(badge).toHaveText('2');
});
