// Bug de greg (2026-12-17, Firefox) : « par moments, seuls Construire et Automatiser s'ouvrent ».
// Une publication du site pendant que le Lab est ouvert supprime les fichiers de l'ancienne
// version : un atelier pas encore ouvert ne se chargeait plus, et l'échec restait gardé en
// silence (le bouton ne répondait plus jamais). Désormais l'échec est oublié (un nouveau clic
// réessaie) et le Lab l'explique, avec un bouton « Recharger ».
import { expect, test } from '@playwright/test';

test('Un atelier qui ne peut plus se charger le dit, et un nouveau clic réessaie', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: process.env.CI ? 25_000 : 10_000 });
  const animer = page.locator('[data-animate-mode]');
  const notice = page.locator('[data-lab-outdated]');
  // A new version is published: the scripts of the page's version are gone from the server.
  const gone = (route: { fulfill: (response: { status: number; body: string }) => Promise<void> }) => route.fulfill({ status: 404, body: '' });
  await page.route(/\.(js|ts)(\?|$)/, gone);
  await animer.click();
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('nouvelle version du Lab');
  await expect(notice.getByRole('button', { name: 'Recharger' })).toBeVisible();
  await expect(animer).toHaveAttribute('aria-pressed', 'false');
  await notice.getByRole('button', { name: 'Fermer' }).click();
  await expect(notice).toHaveCount(0);
  // The files are back (or the page reloaded): the same button opens the atelier.
  await page.unroute(/\.(js|ts)(\?|$)/, gone);
  await animer.click();
  await expect(animer).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-automate-mode]').click();
  await expect(page.locator('[data-automate-mode]')).toHaveAttribute('aria-pressed', 'true');
  await expect(animer).toHaveAttribute('aria-pressed', 'false');
});
