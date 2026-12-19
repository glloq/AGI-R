// Barre du haut du Studio (docs/41 § 4.1, lot AT-1) : fichier et « Tester » ensemble, ateliers en
// mots, outils en icônes nommées, une seule ligne aux tailles de fenêtre courantes.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

for (const [width, height] of [[1024, 600], [1366, 768], [1440, 900]] as const) {
  test(`barre du haut en ${width} × ${height} : une ligne, « Tester » avec les fichiers, ateliers en édition seulement`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    const top = page.locator('.studio-top');
    const file = page.getByRole('group', { name: 'Fichier de la salle' });
    const ateliers = page.locator(hooks.ateliers);
    const oneLine = async () => expect((await top.boundingBox())!.height).toBeLessThan(60);

    // While the level plays: the file box with « Éditer », no atelier, no editing tool.
    await oneLine();
    await expect(page.locator(hooks.editer)).toBeVisible();
    await expect(ateliers).toBeHidden();
    for (const name of ['Annuler', 'Rétablir', 'Plan', 'Réglages niveau']) await expect(page.getByRole('button', { name, exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Pourquoi ?' })).toBeVisible();

    // Editing: « Tester » sits with the file buttons; these are icons that keep their names.
    await page.locator(hooks.editer).click();
    await expect(page.locator(hooks.tester)).toBeVisible();
    for (const name of ['Charger', 'Exporter', 'Nouvelle scène']) {
      const control = file.getByRole('button', { name, exact: true });
      await expect(control).toBeVisible();
      await expect(control).toHaveText('');
      await expect(control).toHaveAttribute('title', new RegExp(`^${name}`));
    }
    await expect(ateliers.getByRole('button')).toHaveText(['Construire', 'Animer', 'Orchestrer', 'ZIA', 'Meshs', 'Sons']);
    const build = ateliers.locator(hooks.atelier.construire);
    const animate = ateliers.locator(hooks.atelier.animer);
    await expect(build).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(hooks.open.plan)).toBeVisible();
    await expect(page.locator(hooks.open.reglagesNiveau)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pourquoi ?' })).toBeHidden();
    await oneLine();

    // « Animer » : the other atelier; the floor plan belongs to « Construire ».
    await animate.click();
    await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit', { timeout: 20_000 });
    await expect(animate).toHaveAttribute('aria-pressed', 'true');
    await expect(build).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator(hooks.open.plan)).toBeHidden();
    await expect(page.locator(hooks.open.reglagesNiveau)).toBeVisible();
    await oneLine();

    // « Construire » gives the editor back.
    await build.click();
    await expect(page.locator('.studio-shell')).not.toHaveAttribute('data-animate');
    await expect(build).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-left-tab="catalog"]')).toBeVisible();
  });
}
