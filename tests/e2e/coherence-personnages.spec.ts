// FINITION-13 (docs/190) : Animer, Personnages et Construire se renvoient l'un à l'autre, avec les mêmes mots ;
// les adresses `atelier=` suivent les noms de l'en-tête, les anciennes marchent encore.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';
import { hooks } from './ui';

test('d’Animer à Personnages, puis à Construire, pour le même personnage', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=animer');
  await expect(page.locator(hooks.atelier.animer)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await selectEntity(page, 'slime');
  await page.locator('[data-anim-selection] [data-open-character="slime"]').click();
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-character-list] [data-character="slime"]')).toHaveAttribute('aria-pressed', 'true');
  await selectEntity(page, 'slime');
  await page.locator('[data-atelier-build]').click();
  const moods = page.locator('[data-character-modes="slime"]');
  await expect(moods.locator('details > summary')).toContainText('Humeurs');
  await expect(moods.locator('[data-character-mode=""]')).toHaveText('Toutes');
});

for (const [name, atelier] of [['orchestrer', 'orchestrer'], ['automatiser', 'orchestrer'], ['zia', 'zia']] as const) test(`l’adresse atelier=${name} ouvre l’atelier`, async ({ page }) => {
  await page.goto(`./?page=studio&scene=vide&edit=1&atelier=${name}`);
  await expect(page.locator(hooks.atelier[atelier])).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
});
