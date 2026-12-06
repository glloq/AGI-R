// Export pour le jeu (ADR 0092, ADR 0093) : seulement ce que le niveau utilise, rouvert et joué.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { faceTowards, goTo, openFiles } from './helpers';

test('démo Réveil exportée pour le jeu : fichier réduit, rouvert puis joué avec les mêmes noms de commandes', async ({ page }) => {
  await page.goto('./?page=studio&scene=reveil');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const exporting = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await exporting.getByRole('button', { name: 'Exporter pour le jeu' }).click();
  const download = await pending;
  await exporting.getByRole('button', { name: 'Fermer' }).click();
  expect(download.suggestedFilename()).toBe('demo-reveil-jeu.json');
  const text = readFileSync((await download.path())!, 'utf8');
  const level = JSON.parse(text);
  // Only what plays: no plan doors (they are objects), no default values, walls without a name.
  expect(level.floorPlan.doors ?? []).toEqual([]);
  expect(text).not.toContain('"autoplay":false');
  expect(level.entities.find((entity: { structure?: string }) => entity.structure === 'wall').label).toBe('-');
  await expect(page.locator('[data-edit-status]')).toContainText(/exportée pour le jeu \(.* ko au lieu de .* ko/);

  // Opened again as a level file, then played: the switch keeps its name in the prompt.
  const loading = await openFiles(page, 'Charger');
  await loading.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'reveil-jeu.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('[data-edit-status]')).toContainText('ouverte en édition');
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  // The same walk as the demo test (tests/e2e/demos.spec.ts): the switch is offered by its name.
  await goTo(page, -1.2, -1.75);
  await faceTowards(page, -1.2, -2.4, 'Interrupteur de la réserve');
  await page.keyboard.press('e');
  // Its reaction (labels of reactions are not written: they never show) still opens the storeroom.
  await expect(page.locator('.announcement-message')).toContainText('La réserve s’ouvre');
});
