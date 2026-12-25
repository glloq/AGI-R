// « Assembler le jeu » (ADR 0104) : le créateur ouvre le jeu publié, le modifie et l'exporte en .zip.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { readZip } from '../../src/content/zip';
import { openFiles, serveCampaignFixture } from './helpers';

test('le jeu publié se rouvre dans le Studio, se modifie et s’exporte à l’identique', async ({ page }) => {
  // A published game of seven rooms and twelve links: the former campaign (the site's own is N1 alone).
  await serveCampaignFixture(page);
  await page.goto('./studio/?page=studio&scene=complexe');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const exporting = await openFiles(page, 'Exporter');
  await exporting.getByRole('button', { name: 'Assembler le jeu…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Assembler le jeu' });
  await expect(dialog).toBeVisible();
  const check = dialog.locator('[data-campaign-check]');
  // It begins with the level open (FINITION-3): nothing to add before the first export.
  await expect(check).toContainText('✓ Jeu prêt : 1 niveau(x)');
  await expect(dialog.locator('[data-campaign-export]')).toBeEnabled();

  // The published game: its seven levels, its start and its twelve links.
  await dialog.getByRole('button', { name: 'Ouvrir le jeu publié' }).click();
  await expect(check).toHaveText('✓ Jeu prêt : 7 niveau(x), 12 liaison(s), départ « reference ».');
  await expect(dialog.locator('[data-campaign-route="reference/annex-exit"]')).toHaveValue('annex');

  // Exported unchanged, it is the published package, byte for byte.
  let pending = page.waitForEvent('download');
  await dialog.locator('[data-campaign-export]').click();
  let download = await pending;
  expect(download.suggestedFilename()).toBe('complexe-r01-v1-niveaux.zip');
  const files = readZip(new Uint8Array(readFileSync((await download.path())!)));
  // Plus the notice to AIs (AI_README.md), which the build also puts in the site's game/ folder.
  expect([...files.keys()].sort()).toEqual(['AI_README.md', 'campaign.json', ...JSON.parse(readFileSync('tests/fixtures/campagne-r01/campaign.json', 'utf8')).levels.map((level: { file: string }) => level.file)].sort());
  for (const [name, bytes] of files) expect(Buffer.from(bytes).equals(readFileSync(name === 'AI_README.md' ? name : `tests/fixtures/campagne-r01/${name}`)), name).toBe(true);
  await expect(dialog.locator('[data-campaign-status]')).toContainText('Niveaux de « Complexe R-01 » exportés : 7 niveau(x)');

  // The room being edited joins the game; an exit unlinked, then the room removed.
  await dialog.getByRole('button', { name: 'Ajouter le niveau en cours' }).click();
  await expect(check).toHaveText('✓ Jeu prêt : 8 niveau(x), 12 liaison(s), départ « reference ».');
  await dialog.locator('[data-campaign-route="reference/annex-exit"]').selectOption('');
  await expect(check).toContainText('11 liaison(s)');
  await dialog.locator('[data-campaign-level="carte-complexe"]').getByRole('button', { name: 'Retirer' }).click();
  await expect(check).toContainText('7 niveau(x), 11 liaison(s)');

  // Renamed: a new id (and saves of its own); exported again.
  await dialog.locator('[data-campaign-title]').fill('Mon complexe');
  // Its saves: those of the published version resume (DP9, ADR 0105); a wrong id is refused.
  const migrates = dialog.locator('[data-campaign-migrates]');
  await dialog.locator('details', { has: page.locator('[data-campaign-migrates]') }).locator('summary').click();
  await expect(migrates).toHaveValue('atelier-annexe-v1');
  await migrates.fill('Pas un identifiant');
  await migrates.dispatchEvent('change');
  await expect(check).toHaveAttribute('data-state', 'invalid');
  await migrates.fill('atelier-annexe-v1, complexe-r01-v1');
  await migrates.dispatchEvent('change');
  await expect(check).toHaveAttribute('data-state', 'valid');
  pending = page.waitForEvent('download');
  await dialog.locator('[data-campaign-export]').click();
  download = await pending;
  expect(download.suggestedFilename()).toBe('mon-complexe-niveaux.zip');
  const manifest = JSON.parse(new TextDecoder().decode(readZip(new Uint8Array(readFileSync((await download.path())!))).get('campaign.json')));
  expect(manifest.campaign).toMatchObject({ id: 'mon-complexe', title: 'Mon complexe', entry: 'reference' });
  expect(manifest.campaign.routes).toHaveLength(11);
  expect(manifest.campaign.migratesFrom).toEqual(['atelier-annexe-v1', 'complexe-r01-v1']);
});
