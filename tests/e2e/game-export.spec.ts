// Export pour le jeu (ADR 0097, ADR 0098) : seulement ce que le niveau utilise, rouvert et joué.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { faceTowards, goTo, openFiles, setProfile } from './helpers';
import { hooks } from './ui';

test('carte Complexe exportée pour le jeu : fichier réduit, rouvert puis joué avec les mêmes noms de commandes', async ({ page }) => {
  // Three loads of the level (Studio, the file in edition, then in play) and a walk: 25 to 29 s
  // of the default 30 s before any other test shared the processor; 78 to 121 s on a slow CI
  // runner (2026-12-10), Complexe growing with each big change (AGENTS.md).
  test.setTimeout(process.env.CI ? 240_000 : 90_000);
  // Each load of Complexe (its shaders prepared again) may take well over the 10 s of an expect.
  const load = { timeout: 45_000 };
  // Fake timers from the start, flowing in real time until the walk: `goTo` steps a paused clock.
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.goto('./?page=studio&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/, load);
  // Drawn in Éco: no picture is checked here, and the walk on a paused clock draws every step. In
  // Normal it took two thirds of the test, which passed its 240 s on slow runners (2026-12-21).
  await setProfile(page, 'eco');
  const exporting = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await exporting.locator(hooks.exportJeu).click();
  // Complexe is over its « PC modeste » budget since SORTIE-3 (the imported arm of the unboxing
  // station; greg allows it, 2026-12-20): the first click warns, the second exports.
  await expect(exporting.locator(hooks.exportJeu)).toHaveText('Exporter malgré le dépassement');
  await exporting.locator(hooks.exportJeu).click();
  const download = await pending;
  await exporting.locator(hooks.fermer).click();
  expect(download.suggestedFilename()).toBe('carte-complexe-jeu.json');
  const text = readFileSync((await download.path())!, 'utf8');
  const level = JSON.parse(text);
  // Only what plays: no plan doors (they are objects), no default values, walls without a name.
  expect(level.floorPlan.doors ?? []).toEqual([]);
  expect(text).not.toContain('"autoplay":false');
  expect(level.entities.find((entity: { structure?: string }) => entity.structure === 'wall').label).toBe('-');
  await expect(page.locator('[data-edit-status]')).toContainText(/exportée pour le jeu \(.* ko au lieu de .* ko/);

  // Opened again as a level file, then played: the button keeps its name in the prompt.
  const loading = await openFiles(page, 'Charger');
  await loading.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'complexe-jeu.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('[data-edit-status]')).toContainText('ouverte en édition', load);
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden(load);
  await expect(canvas).toHaveAttribute('data-robot-position', /,/, load);
  await canvas.focus();
  // The same walk as the map test (tests/e2e/maps.spec.ts), on a paused clock as there: the
  // button is offered by its name.
  // Two seconds ahead: under load the call may arrive late, and the clock cannot be paused in its past.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  await page.clock.runFor(500);
  // Out of the start capsule R-01 stands up: the outside view, where the status names what E reaches.
  await goTo(page, 2.2, 4);
  await goTo(page, 8.3, 2.65);
  await faceTowards(page, 8.9, 2.65, 'Bouton de la salle rouge');
  await page.keyboard.press('e');
  await page.clock.runFor(1200);
  // Its reaction (labels of reactions are not written: they never show) still speaks.
  // The clock is paused: each try runs it a little, so a late reaction still shows.
  await expect.poll(async () => {
    const text = await page.locator('.announcement-message').textContent() ?? '';
    if (!text.includes('La salle rouge s’ouvre')) await page.clock.runFor(250);
    return text;
  }, { timeout: 30_000, intervals: [50] }).toContain('La salle rouge s’ouvre');
});
