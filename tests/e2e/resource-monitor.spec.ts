import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ROOM_SCHEMA_VERSION } from './helpers';
import { hooks } from './ui';

// Resource Monitor (docs/51, ADR 0095): barre permanente du Lab, survol, fenêtre « Analyser et
// optimiser », profil de conception enregistré dans le niveau, confirmation consciente à l'export.

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

const percent = async (page: Page) => Number(await page.locator('[data-resource-bar]').getAttribute('data-percent'));

/**
 * The percentage once the level is whole: R-01's model and the imported arm are fetched
 * after the first picture (objects more), so the bar still moves for a while on a slow machine.
 */
async function settled(page: Page) {
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-skin', 'beta', { timeout: 20_000 });
  let value = await percent(page);
  await expect.poll(async () => {
    const last = value;
    value = await percent(page);
    return value - last;
  }, { intervals: [2000], timeout: 30_000 }).toBe(0);
  return value;
}

test('la pièce vide affiche 0 %, en test comme en édition (greg, 2026-12-31)', async ({ page }) => {
  await page.goto('./?page=studio&scene=vide');
  expect(await settled(page)).toBe(0);
  await page.locator(hooks.editer).click();
  await expect(page.locator(hooks.tester)).toBeVisible();
  expect(await settled(page)).toBe(0);
});

test('moniteur de ressources : barre « PC modeste », survol, verdict en phrase, profil enregistré, écart affiché', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('./?page=studio&scene=complexe');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const bar = page.locator('[data-resource-bar]');
  // The bar: a state that is not only a colour (a mark and a percentage).
  await expect(bar).toHaveAttribute('data-percent', /\d/);
  await expect(bar).not.toHaveAttribute('data-state', 'unknown');
  await expect(page.locator('[data-resource-value]')).toHaveText(/[✓!▲] \d+ %/);
  // The machine the level is built for, in words, beside the percentage.
  await expect(page.locator('[data-resource-target]')).toHaveText('PC modeste');
  // The limits of a level, as counts (docs/180): in the bar, then one gauge each in the summary.
  await expect(page.locator('[data-resource-counts]')).toHaveText(/\d+ \/ 1\s?200 objets.*\/ 250 objets.*\/ 70\s000 triangles.*\/ 4 lampes/);
  // Hovering opens the summary; Enter or a click opens it as well (keyboard, touch); Escape closes it.
  const popover = page.locator('[data-resource-popover]');
  await page.locator('[data-resource-track]').hover();
  await expect(popover).toBeVisible();
  await expect(popover).toContainText('Budget « PC modeste »');
  // A sentence first (state, room, why), no technical word.
  await expect(popover.locator('.resource-verdict')).toHaveText(/^(Tout va bien|À surveiller|Proche de la limite|Budget dépassé) : /);
  await expect(popover).not.toContainText('Draw calls');
  await expect(popover.locator('[data-resource-limits] [data-limit]')).toHaveCount(4);
  // Leaving the bar closes a popover opened by hovering.
  await page.mouse.move(700, 600);
  await expect(popover).toBeHidden();
  await page.locator('[data-resource-track]').focus();
  await page.keyboard.press('Enter');
  await expect(popover).toBeVisible();
  await expect(page.locator('[data-resource-track]')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();

  // Editing: the same level gives the same estimate (static decor counted as merged batches).
  const played = await settled(page);
  await page.locator(hooks.editer).click();
  await expect.poll(async () => Math.abs(await percent(page) - played)).toBeLessThanOrEqual(10);

  // The modal: three tabs, the real plan, the measures.
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  const dialog = page.getByRole('dialog', { name: /Ressources du niveau/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveText(['Synthèse', 'Éléments', 'Mesures']);
  // Synthèse: the verdict and its action first; the map with its legend; the figures folded.
  await expect(dialog.locator('[data-resource-verdict]')).toBeVisible();
  await expect(dialog.locator('[data-resource-plan]')).toBeVisible();
  await expect(dialog.locator('.resource-legend')).toContainText('dépassé');
  await expect(dialog.locator('[data-resource-details]')).not.toHaveAttribute('open');
  await expect(dialog.locator('[data-resource-details]')).toContainText('NON QUALIFIÉ');
  // « Voir ce qui coûte » opens Éléments on the busiest room: the ten heaviest first.
  await dialog.locator('[data-resource-look]').click();
  await expect(dialog.getByRole('tab', { name: 'Éléments' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.locator('.resource-elements tbody tr').first()).toBeVisible();
  expect(await dialog.locator('.resource-elements tbody tr').count()).toBeLessThanOrEqual(10);
  await expect(dialog.locator('.resource-elements thead th')).toHaveCount(4);
  await dialog.getByRole('tab', { name: 'Mesures' }).click();
  await expect(dialog.locator('[data-resource-test]')).toBeVisible();
  await dialog.getByRole('tab', { name: 'Synthèse' }).click();

  // Ultra Low: tighter budgets, a higher percentage; the choice is stored in the level (v47) and
  // does not change its content.
  // Opening the window measures at once: the bar alone waits longer and longer between two pictures,
  // and R-01's laser hatch comes after its model.
  await settled(page);
  let before = -1;
  await expect.poll(async () => {
    const last = before;
    await dialog.getByRole('button', { name: 'Fermer' }).click();
    await page.locator('[data-resource-bar] [data-open-resources]').click();
    before = await percent(page);
    return before - last;
  }, { intervals: [2000], timeout: 30_000 }).toBe(0);
  await dialog.locator('[data-resource-change-profile]').click();
  await dialog.locator('[data-resource-profile]').selectOption('ultra-low');
  await expect.poll(() => percent(page)).toBeGreaterThan(before);
  await expect(dialog).toContainText('Très vieux PC (Ultra Low)');
  // The bar shows the move of this change for a moment (fixed text).
  await expect(page.locator('[data-resource-delta]')).toHaveText(new RegExp(`^\\+\\d+ depuis ${before} %$`));
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(room.settings.resources).toEqual({ target: 'ultra-low' });

  // Undo restores the default profile: an ordinary editor commit.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect.poll(() => percent(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('moniteur de ressources : « Ouvrir » sélectionne l’élément, l’export d’un niveau hors budget demande confirmation', async ({ page }) => {
  await page.goto('./?page=studio&scene=complexe');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.editer).click();
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  const dialog = page.getByRole('dialog', { name: /Ressources du niveau/ });
  await dialog.getByRole('tab', { name: 'Éléments' }).click();
  // By triangles: the list opens on what limits the level, today its speakers, where no lamp counts.
  await dialog.locator('[data-resource-metric]').selectOption('gpu.triangles');
  // A lamp of the level (only the lamps: other objects may cost more): « Ouvrir » closes the modal and selects it in the editor.
  await dialog.locator('.resource-more-filters summary').click();
  await dialog.getByLabel('Type d’objet').selectOption('light');
  const row = dialog.locator('.resource-elements tbody tr').filter({ hasText: 'Lumière' }).first();
  const id = await row.getAttribute('data-element');
  await row.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(dialog).toBeHidden();
  expect(id).toBeTruthy();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id!);
  // The inspector says what the selection costs, in one line.
  await expect(page.locator('[data-resource-cost]')).toBeVisible();
  await expect(page.locator('[data-resource-cost]')).toContainText(/^Coût : /);

  // The catalogue: resting on an entry says what adding it would cost, beside the tile.
  await page.locator('[data-left-tab="catalog"]').click();
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').hover();
  const impact = page.locator('[data-catalog-impact]');
  await expect(impact).toBeVisible();
  await expect(impact).toHaveText(/^Caisse renforcée : \+[\d\s\u202f]+ tri\..*%/);
  await page.mouse.move(700, 500);
  await expect(impact).toBeHidden();

  // Over budget (Ultra Low): the first click on « Exporter pour le jeu » warns, nothing is
  // downloaded; the second one exports.
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  await dialog.getByRole('tab', { name: 'Synthèse' }).click();
  await dialog.locator('[data-resource-change-profile]').click();
  await dialog.locator('[data-resource-profile]').selectOption('ultra-low');
  await expect(page.locator('[data-resource-bar]')).toHaveAttribute('data-state', 'over');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.locator(hooks.open.exporter).click();
  const exporting = page.locator(hooks.dialog.exporter);
  const report = exporting.locator('[data-resource-export]');
  await expect(report).toContainText('Budget « Très vieux PC »');
  await expect(report).toContainText(/Poids à télécharger (mesuré|estimé)/);
  let downloads = 0;
  page.on('download', () => downloads++);
  await exporting.locator('[data-room-game-export]').click();
  await expect(exporting.locator('[data-room-game-export]')).toHaveText('Exporter malgré le dépassement');
  await expect(report).toContainText('cliquez encore pour confirmer');
  expect(downloads).toBe(0);
  const pending = page.waitForEvent('download');
  await exporting.locator('[data-room-game-export]').click();
  expect((await pending).suggestedFilename()).toMatch(/-jeu\.json$/);
  // Closing resets the confirmation.
  await exporting.locator(hooks.fermer).click();
  await page.locator(hooks.open.exporter).click();
  await expect(exporting.locator('[data-room-game-export]')).toHaveText('Exporter pour le jeu');
});
