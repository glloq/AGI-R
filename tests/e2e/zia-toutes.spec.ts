// Lot ALL-IA (docs/126 § 6, greg 2026-12-20) : les 5 IA ont les mêmes outils que ZIA dans le volet
// gauche de l'onglet ZIA (échanges, mots écrits au téléphone, humeurs et affection), dans leur voix.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1366, height: 768 } });

test('ALL-IA : Bleu a ses échanges, ses mots-clés dans sa voix, ses humeurs et son affection', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Outils de toutes les IA' }, { atelier: 'terminaux' });
  await page.locator('[data-cast-who="bleu"]').click();
  await expect(page.locator('[data-zia-group]')).toHaveText('Bleu');
  for (const tab of ['exchanges', 'keywords', 'moods']) await expect(page.locator(`[data-term-tab="${tab}"]`)).toBeVisible();

  // Quand le joueur écrit : sa personnalité de base, dans sa voix, et l'essai lui répond.
  await page.locator('[data-term-tab="keywords"]').click();
  await expect(page.locator('[data-zia-keywords]')).toHaveAttribute('data-zia-keywords', 'bleu');
  await page.locator('[data-zia-common-keywords="bleu"]').click();
  await expect(page.locator('[data-zia-keyword="bleu-merci"]')).toBeVisible();
  await page.locator('[data-zia-keyword-try]').fill('merci beaucoup');
  await page.locator('[data-zia-keyword-try]').press('Enter');
  await expect(page.locator('[data-zia-keyword-log]')).toContainText('bleu-merci');

  // Humeurs et affection : les siennes.
  await page.locator('[data-term-tab="moods"]').click();
  await expect(page.locator('[data-zia-affection-summary]')).toHaveAttribute('data-zia-affection-summary', 'bleu');
  await expect(page.locator('[data-zia-affection-summary]')).toContainText('Affection de Bleu');
  await expect(page.locator('[data-zia-affection-summary]')).toContainText('mot-clé « merci »');

  // Échanges : un nouvel échange est écrit par Bleu, avec son affection.
  await page.locator('[data-term-tab="exchanges"]').click();
  await page.locator('[data-zia-add-exchange="bleu"]').click();
  await expect(page.locator('.zia-bubble[data-who="bleu"]')).toHaveCount(1);
  await expect(page.locator('[data-zia-affection="0"]')).toBeVisible();

  // ZIA choisie : ses mots-clés à elle, sans ceux de Bleu.
  await page.locator('[data-cast-who="zia"]').click();
  await page.locator('[data-term-tab="keywords"]').click();
  await expect(page.locator('[data-zia-keywords]')).toHaveAttribute('data-zia-keywords', 'zia');
  await expect(page.locator('[data-zia-keyword="bleu-merci"]')).toHaveCount(0);
});
