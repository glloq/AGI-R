// Barre du haut du Studio (docs/41 § 4.1, lot AT-1) : fichier et « Tester » ensemble, ateliers en
// mots, outils en icônes nommées, une seule ligne aux tailles de fenêtre courantes.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

for (const [width, height] of [[1024, 600], [1366, 768], [1440, 900]] as const) {
  test(`barre du haut en ${width} × ${height} : une ligne, « Tester » avec les fichiers, ateliers en édition seulement`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
    const top = page.locator('.studio-top');
    const file = page.getByRole('group', { name: 'Fichier de la salle' });
    const ateliers = page.getByRole('group', { name: 'Ateliers' });
    const oneLine = async () => expect((await top.boundingBox())!.height).toBeLessThan(60);

    // While the level plays: the file box with « Éditer », no atelier, no editing tool.
    await oneLine();
    await expect(file.getByRole('button', { name: 'Éditer' })).toBeVisible();
    await expect(ateliers).toBeHidden();
    for (const name of ['Annuler', 'Rétablir', 'Plan', 'Réglages niveau']) await expect(page.getByRole('button', { name, exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Pourquoi ?' })).toBeVisible();

    // Editing: « Tester » sits with the file buttons; these are icons that keep their names.
    await file.getByRole('button', { name: 'Éditer' }).click();
    await expect(file.getByRole('button', { name: 'Tester' })).toBeVisible();
    for (const name of ['Charger', 'Exporter', 'Nouvelle scène']) {
      const control = file.getByRole('button', { name, exact: true });
      await expect(control).toBeVisible();
      await expect(control).toHaveText('');
      await expect(control).toHaveAttribute('title', new RegExp(`^${name}`));
    }
    await expect(ateliers.getByRole('button')).toHaveText(['Construire', 'Animer', 'Orchestrer', 'ZIA', 'Meshs', 'Sons']);
    const build = ateliers.getByRole('button', { name: 'Construire' });
    const animate = ateliers.getByRole('button', { name: 'Animer' });
    await expect(build).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Plan', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Réglages du niveau', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pourquoi ?' })).toBeHidden();
    await oneLine();

    // « Animer » : the other atelier; the floor plan belongs to « Construire ».
    await animate.click();
    await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'edit', { timeout: 20_000 });
    await expect(animate).toHaveAttribute('aria-pressed', 'true');
    await expect(build).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Plan', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Réglages du niveau', exact: true })).toBeVisible();
    await oneLine();

    // « Construire » gives the editor back.
    await build.click();
    await expect(page.locator('.studio-shell')).not.toHaveAttribute('data-animate');
    await expect(build).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-left-tab="catalog"]')).toBeVisible();
  });
}
