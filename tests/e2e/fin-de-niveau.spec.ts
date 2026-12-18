// Lot Z-12 (greg 2026-12-12) : le jeu compte un maximum de choses pendant la partie ; l'auteur
// choisit celles qui sont enregistrées et celles du tableau de fin de niveau.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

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
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await dialog.getByRole('tab', { name: 'Statistiques' }).click();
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
