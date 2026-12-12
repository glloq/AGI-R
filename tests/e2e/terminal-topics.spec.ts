// Page « Terminaux » : fils de discussion construits sans écrire (docs/49) — un fil partant d'un
// déclencheur rapide, sa condition lue en phrase puis gardée comme bloc logique réutilisable, ses
// mots, et l'aperçu qui le raconte dès que la salle change (mémoire cochée, robot dans la zone).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('fils de discussion : QUAND / SI / ALORS, bloc logique, aperçu', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: new Date('2026-12-06T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const dock = page.locator('[data-term-dock]');
  const panel = page.locator('[data-term-panel], [data-term-settings]');
  const message = page.locator('[data-term-message]');
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });

  // The demo's threads, read as sentences; its block reused by one of them.
  await dock.locator('[data-term-tab="topics"]').click();
  await expect(dock.locator('[data-term-tab="topics"]')).toHaveText('Fils de discussion (2)');
  await expect(panel.locator('[data-term-sentences="topics"]')).toContainText('Dès que « Porte ouverte avec autorisation » est vrai');

  // 1. A new thread from a quick trigger: « le robot entre dans une zone » — QUAND and SI filled.
  await dock.locator('[data-term-add-element="topics"]').click();
  const fiche = panel.locator('[data-term-fiche^="topics:"]');
  await expect(fiche.locator('[data-term-card="when"]')).toBeVisible();
  await fiche.locator('[data-term-starter]').selectOption('zone');
  await expect(message).toContainText('Déclencheur appliqué');
  await expect(fiche.getByLabel('Quand raconter')).toHaveValue('live');
  await expect(fiche.locator('[data-term-topic-sentence]')).toHaveText('Si le robot est dans « Plaque centrale ».');

  // 2. ALORS: the words, then the thread's name.
  await fiche.getByLabel('Ce que dit le fil').fill('Je te vois au centre de la salle.');
  await fiche.getByLabel('Ce que dit le fil').blur();
  await fiche.getByLabel('Nom du fil').fill('Au centre');
  await fiche.getByLabel('Nom du fil').blur();
  await expect(panel.locator('[data-term-sentences="topics"]')).toContainText('Dès que le robot est dans « Plaque centrale » : répond « Je te vois au centre de la salle. » (une seule fois)');

  // 3. The condition kept as a logic block: the thread reads it, the block says who reads it.
  await fiche.locator('[data-term-keep-block]').click();
  await expect(message).toContainText('Condition gardée comme bloc');
  await expect(fiche.locator('[data-term-topic-sentence]')).toHaveText('Si « Condition de « Au centre » » est vrai.');
  await expect(fiche.locator('[data-term-keep-block]')).toHaveCount(0);
  await expect(dock.locator('[data-term-tab="blocks"]')).toHaveText('Blocs logiques (2)');
  await dock.locator('[data-term-tab="blocks"]').click();
  await panel.locator('[data-term-item="blocks:bloc-fil"]').click();
  await expect(panel.locator('[data-term-fiche="blocks:bloc-fil"]')).toContainText('Lu par : le fil « Au centre »');

  // 4. The preview tells it as soon as the robot is put on the plate; the demo's thread on the door.
  const preview = page.locator('[data-term-preview]');
  await preview.locator('[data-term-preview-zone="center-plate"] input').check();
  await expect(preview.locator('[data-term-preview-history]')).toContainText('Je te vois au centre de la salle.');
  await preview.locator('[data-term-preview-memory="access"] input').check();
  await preview.locator('[data-term-preview-memory="door-open"] input').check();
  await expect(preview.locator('[data-term-preview-history]')).toContainText('Porte de maintenance ouverte. Il reste le diagnostic.');

  // 5. Undo takes the block back in one step: the thread reads its zone again.
  await dock.locator('[data-term-tab="topics"]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(dock.locator('[data-term-tab="blocks"]')).toHaveText('Blocs logiques (1)');
});
