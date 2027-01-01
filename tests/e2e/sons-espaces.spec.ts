import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('Sons : bibliothèque cherchée et favoris, diagnostic du niveau (audio v2, A8)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/acoustic-lab'), { atelier: 'sons' });
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  await expect(left.getByRole('tab')).toHaveText(['Sources', 'Bibliothèque', 'Création', 'Robot']);
  await left.locator(hooks.sons.tab.bibliotheque).click();
  await left.locator('[data-library-search]').fill('vérin');
  await expect(left.locator('[data-library-group="level"] .sound-library-row')).toHaveCount(2);
  await left.locator('[data-library-search]').fill('');
  await left.locator('[data-library-filter]').selectOption('level');
  await expect(left.locator('.sound-library-list .sound-library-row')).toHaveCount(5);
  await left.locator('[data-favourite="son-convoyeur-marche"]').click();
  await left.locator('[data-library-filter]').selectOption('favourites');
  await expect(left.locator('.sound-library-list .sound-library-row')).toHaveCount(1);
  await expect(left.locator('[data-favourite="son-convoyeur-marche"]')).toHaveAttribute('aria-pressed', 'true');
  // Diagnostic: the 40 continuous sounds against the profile's 4 at once, said and shown.
  // SONS-2: the diagnostic opens from the bar above the plan.
  await page.locator('[data-sound-diagnostic]').click();
  const diagnostic = page.locator('.sound-diagnostic');
  await expect(diagnostic.locator('.sound-over')).toContainText(['Sons continus40 (4 à la fois)']);
  await expect(diagnostic.locator('.sound-advice')).toContainText('40 objets font un son continu');
  await expect(diagnostic.locator('[data-optimize-sounds]')).toBeDisabled();
});

test('Sons : « Optimiser le niveau » réunit les doublons et retire l’inutile, avant/après, annulable', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=vide&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const dialog = page.getByRole('dialog', { name: 'Édition du son' });
  // Two ZzFX sounds of the same preset, never played.
  for (const name of ['Bip A', 'Bip B']) {
    await left.locator(hooks.sons.tab.creation).click();
    await left.locator('[data-new-zzfx]').click();
    await dialog.getByLabel('Nom du son').fill(name);
    await dialog.getByRole('button', { name: 'Enregistrer dans le niveau' }).click();
    await expect(dialog).toBeHidden();
  }
  // SONS-2: the diagnostic opens from the bar above the plan.
  await page.locator('[data-sound-diagnostic]').click();
  const diagnostic = page.locator('.sound-diagnostic');
  await expect(diagnostic).toHaveAttribute('data-diagnostic', '2:1');
  // The pointer left where the diagnostic was opened may rest on the sounds' budget line (its
  // place depends on the fonts): its details, opened on hover, would cover the button. Away first.
  await page.mouse.move(2, 2);
  await expect(page.locator('#sound-cost-popover')).toBeHidden();
  await diagnostic.locator('[data-optimize-sounds]').click();
  const form = dialog.locator('[data-optimize-dialog]');
  await expect(form.locator('tr').nth(1)).toContainText('Sons de la bibliothèque20');
  await form.locator('[data-optimize-choice="unused"]').uncheck();
  await expect(form.locator('tr').nth(1)).toContainText('Sons de la bibliothèque21');
  await form.locator('[data-optimize-choice="unused"]').check();
  await form.getByRole('button', { name: 'Appliquer' }).click();
  await expect(dialog).toBeHidden();
  await expect(diagnostic).toHaveAttribute('data-diagnostic', '0:0');
  // Undone (the Lab's « Annuler »): both sounds are back.
  await page.locator('[data-edit-undo]').click();
  await page.locator('[data-sound-diagnostic]').click();
  await expect(diagnostic).toHaveAttribute('data-diagnostic', '2:1');
});
