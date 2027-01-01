// Lot Z-12 (greg 2026-12-12) : le jeu compte un maximum de choses pendant la partie ; l'auteur
// choisit celles qui sont enregistrées et celles du tableau de fin de niveau.
import { expect, test } from '@playwright/test';
import { openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1440, height: 900 } });

test('tableau de fin de niveau : la sortie affiche les statistiques choisies, Continuer le ferme', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Fin de partie',
    entities: [...fixture.entities.filter((entity: { id: string }) => entity.id !== 'interrupteur' && entity.id !== 'poteau'),
      { id: 'sortie', label: 'Sortie', position: [0, 0.4, 1.5], size: [0.3, 0.3, 0.2], color: '#7bd88f', solid: false, mechanism: { type: 'exit' } }],
    stats: { show: ['time', 'tries', 'jumps', 'bumps'] },
  };
  await openTestRoom(page, room);
  await page.keyboard.press('Space');
  await expect(page.locator('[data-status]')).toContainText('Sortie');
  await page.keyboard.press('e');
  const table = page.locator('[data-end-table]');
  await expect(table).toBeVisible();
  await expect(table).toContainText('Fin de partie');
  await expect(table.locator('[data-end-stat]')).toHaveCount(4);
  await expect(table.locator('[data-end-stat="jumps"]')).toContainText('Sauts');
  await table.locator('[data-end-table-continue]').click();
  await expect(table).toBeHidden();
});

test('Réglages du niveau : l’onglet Statistiques choisit ce qui est enregistré et affiché', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Statistiques' }, { edit: true });
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.statistiques).click();
  const shown = dialog.locator('[data-stat-show="high-drops"]');
  await expect(shown).not.toBeChecked();
  await shown.check();
  await expect(dialog.locator('[data-stat-show="high-drops"]')).toBeChecked();
  // Not recorded: it cannot be shown.
  await dialog.locator('[data-stat-record="jumps"]').uncheck();
  await expect(dialog.locator('[data-stat-show="jumps"]')).toBeDisabled();
  await dialog.getByRole('button', { name: 'Revenir aux choix par défaut' }).click();
  await expect(dialog.locator('[data-stat-show="high-drops"]')).not.toBeChecked();
  await expect(dialog.locator('[data-stat-record="jumps"]')).toBeChecked();
});

test('SORTIE-1 : rouler sur la sortie finit le niveau sans E, et le tableau donne la solution', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, {
    ...fixture, title: 'Fin au bout du conduit',
    entities: [...fixture.entities.filter((entity: { id: string }) => entity.id !== 'interrupteur' && entity.id !== 'poteau'),
      { id: 'sortie', label: 'Sortie', position: [fixture.spawn[0], 0.02, fixture.spawn[2]], size: [3, 0.04, 3], color: '#7bd88f', solid: false,
        mechanism: { type: 'exit', walk: true, note: 'Pour la suite, écrivez :', answer: 'NIVEAU SUIVANT' } }],
    stats: { show: ['time', 'distance', 'jumps', 'drops', 'bumps', 'pit-falls', 'battery-left', 'rooms', 'zia-answers'] },
  });
  const table = page.locator('[data-end-table]');
  await expect(table.locator('[data-end-words]')).toContainText('NIVEAU SUIVANT', { timeout: 60_000 });
  await expect(table.locator('[data-end-stat]')).toHaveCount(9);
  // Whole in the window, without scrolling, the word by far the largest: a computer, a small window, a phone each way.
  for (const [width, height] of [[1440, 900], [1000, 600], [390, 844], [360, 640], [844, 390], [667, 375]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => table.evaluate(box => {
      const panel = box.firstElementChild as HTMLElement, outer = box.getBoundingClientRect(), size = (query: string) => parseFloat(getComputedStyle(panel.querySelector(query)!).fontSize);
      const inside = [panel, ...panel.children].filter(node => getComputedStyle(node).display !== 'none').every(node => { const { top, bottom, left, right } = node.getBoundingClientRect(); return top >= Math.max(0, outer.top) - 1 && left >= -1 && bottom <= Math.min(innerHeight, outer.bottom) + 1 && right <= innerWidth + 1; });
      return { inside, still: panel.scrollHeight <= panel.clientHeight + 1, word: size('[data-end-words] strong') >= 2 * size('h2') };
    }), { message: `${width} × ${height}` }).toEqual({ inside: true, still: true, word: true });
    await page.screenshot({ path: `test-results/fin-${width}x${height}.png` });
  }
  await table.locator('[data-end-table-continue]').click();
  await expect(table).toBeHidden();
});

test('SORTIE-1 : la fiche d’une sortie règle le roulage, la phrase et le mot en grand', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Fiche', entities: [...fixture.entities, { id: 'sortie', label: 'Sortie', position: [0, 0.4, 1.5], size: [0.3, 0.3, 0.2], color: '#7bd88f', solid: false, mechanism: { type: 'exit' } }] }, { edit: true });
  await selectEntity(page, 'sortie');
  const answer = page.locator('[data-field="exit-answer"]');
  await answer.fill('NIVEAU SUIVANT');
  await answer.press('Tab');
  await expect(page.locator('[data-field="exit-answer"]')).toHaveValue('NIVEAU SUIVANT');
  // FIN-1: the exit of an older level becomes the invisible point in one click.
  await page.locator('[data-exit-point]').click();
  await expect(page.locator('[data-exit-point]')).toHaveCount(0);
  await expect(page.locator('[data-field="exit-answer"]')).toHaveValue('NIVEAU SUIVANT');
});

test('FIN-1 : un point « Fin du niveau » posé depuis Outils finit le niveau quand R-01 passe dessus', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, { ...fixture, title: 'Point de fin', stats: { show: [] } }, { edit: true });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  await page.locator('[data-tool-tile="level"]').click();
  await page.locator('[data-equipment-model="exit"]').press('Enter');
  await expect(page.locator('[data-edit-label]')).toHaveValue('Fin du niveau');
  await page.screenshot({ path: 'test-results/fin-lab.png' });
  // Brought onto R-01's start: the test ends as soon as it plays, with no words nor statistics to show.
  const at = page.locator('[data-edit-position]');
  if (!await at.first().isVisible()) await page.locator('summary', { hasText: 'Place et taille' }).click();
  for (const [axis, value] of [[0, fixture.spawn[0]], [2, fixture.spawn[2]]] as const) {
    await at.nth(axis).fill(String(value));
    await at.nth(axis).press('Enter');
  }
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-end-table]')).toContainText('NIVEAU TERMINÉ', { timeout: 60_000 });
});
