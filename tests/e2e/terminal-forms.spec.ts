// Page « Terminaux » : tout se règle par formulaires, sans JSON (docs/47 § 12) — réponses d'une
// commande avec condition, NON et effet ; scénario écrit étape par étape ; sorties d'un choix reliées
// depuis la fiche ; plusieurs nœuds copiés et collés ; message renommé partout ; visages montrés.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('page « Terminaux » : commande, condition, effet, scénario et graphe par formulaires', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const dock = page.locator('[data-term-dock]');
  const panel = page.locator('[data-term-panel], [data-term-settings]');
  const message = page.locator('[data-term-message]');
  const tab = (name: string) => dock.locator(`[data-term-tab="${name}"]`);
  /** A section of the page; those of « Avancé » once it is unfolded. */
  const openSection = async (name: string) => {
    if (!await tab(name).isVisible()) await dock.locator('[data-term-advanced] > summary').click();
    await tab(name).click();
  };
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });

  // 1. A new command, its response, the response's condition (NON) and effect: forms only.
  await openSection('commands');
  await dock.locator('[data-term-add-element="commands"]').click();
  const fiche = panel.locator('[data-term-fiche^="commands:"]');
  await fiche.getByLabel('Commande', { exact: true }).fill('scan');
  await fiche.getByLabel('Commande', { exact: true }).blur();
  await expect(message).toHaveText('Modifié.');
  // A second response opens unfolded; it is removed again (the blank command has one already).
  await fiche.locator('[data-term-add-response]').click();
  await expect(fiche.locator('[data-term-response$=".responses.1"]')).toBeVisible();
  await fiche.locator('[data-term-remove-response="1"]').click();
  await expect(fiche.locator('[data-term-response$=".responses.1"]')).toHaveCount(0);
  await fiche.locator('[data-term-fold$=".responses.0"] > summary').click();
  const response = fiche.locator('[data-term-response$=".responses.0"]');
  await expect(response).toBeVisible();
  await response.getByLabel('Texte de la réponse').fill('Balayage lancé.');
  await response.getByLabel('Texte de la réponse').blur();
  await response.locator('[data-term-add$=".responses.0.effects"]').selectOption('send');
  const sent = response.locator('[data-term-list$=".responses.0.effects"] [data-term-part="message"]');
  await sent.fill('Scan demande');
  await sent.blur();
  await expect(sent).toHaveValue('scan-demande');
  const condition = response.locator('[data-term-condition$=".responses.0.if"]');
  await condition.locator('[data-term-add-term=""]').selectOption('memory-is');
  await expect(condition.locator('[data-term-part="memory"]')).toHaveValue('access');
  await condition.getByLabel('NON', { exact: true }).check();
  await expect(condition.locator('.term-cond-item.is-not')).toHaveCount(1);
  // Nothing typed as JSON: the program is valid as it is.
  await expect(dock.locator('[data-term-badge]')).not.toHaveAttribute('data-level', 'error');
  // The command reads as one sentence in the list; the preview, as in the game, answers it.
  await expect(panel.locator('[data-term-sentences="commands"] [aria-current="true"]')).toHaveText('scan — si sa condition est vraie : répond « Balayage lancé. », envoie « scan-demande »');
  const previewInput = dock.locator('[data-term-preview-input]');
  await previewInput.fill('scan');
  await previewInput.press('Enter');
  await expect(dock.locator('[data-term-preview-history]')).toContainText('Balayage lancé.');
  // « Et faire dans la salle… »: one choice writes the request, Automatiser's reaction, the wait.
  await response.locator('[data-term-recipe]').selectOption('maint-door|on:in');
  await expect(message).toContainText('Recette ajoutée');
  await expect(response.locator('[data-term-recipe]')).toHaveCount(0);
  await expect(response.getByLabel('Texte à la confirmation')).toHaveValue('« Porte de maintenance » : ouvrir, c’est fait.');
  await previewInput.fill('scan');
  await previewInput.press('Enter');
  await expect(dock.locator('[data-term-preview-history]')).toContainText('« Porte de maintenance » : ouvrir, c’est fait.');

  // 2. A scenario written step by step, run: PASS.
  await openSection('test');
  await dock.locator('[data-term-add-scenario]').click();
  const scenario = dock.locator('[data-term-scenario="scenario-1"]');
  await expect(scenario).toBeVisible();
  await scenario.locator('[data-term-add$=".steps"]').selectOption('type');
  const typed = scenario.locator('[data-term-row="1"] [data-term-part="text"]');
  await typed.fill('scan');
  await typed.blur();
  await scenario.locator('[data-term-add$=".steps"]').selectOption('expect-sent');
  const expected = scenario.locator('[data-term-row="2"] [data-term-part="message"]');
  await expected.fill('scan-demande');
  await expected.blur();
  await scenario.getByRole('button', { name: 'Lancer' }).click();
  await expect(scenario.locator('.term-verdict')).toHaveText('PASS');
  // The same scenario, made to expect what is not sent: FAIL, the step marked.
  await scenario.locator('[data-term-row="2"] [data-term-part="not"]').selectOption('true');
  await scenario.getByRole('button', { name: 'Lancer' }).click();
  await expect(scenario.locator('.term-verdict')).toHaveText('FAIL');
  await expect(scenario.locator('.term-part.is-failed')).toHaveCount(1);

  // 3. A choice's third answer linked from its fiche, then two nodes copied and pasted.
  await openSection('dialogues');
  await dock.locator('[data-term-item="dialogues:welcome"]').click();
  await dock.locator('[data-term-node="menu"]').click();
  const menu = panel.locator('[data-term-fiche="node:menu"]');
  await menu.locator('[data-term-link-output="choices.2"]').click();
  await expect(message).toContainText('cliquez le nœud qui suit');
  await dock.locator('[data-term-node="done"]').click();
  await expect(message).toContainText('mène maintenant à « done »');
  await expect(menu.locator('[data-term-output="choices.2"]')).toHaveValue('done');
  await dock.locator('[data-term-node="who"]').click();
  await dock.locator('[data-term-node="bye"]').click({ modifiers: ['Control'] });
  await expect(dock.locator('[data-term-copy-nodes]')).toHaveText('Copier 2 nœuds');
  await dock.locator('[data-term-copy-nodes]').click();
  await dock.locator('[data-term-paste-nodes]').click();
  await expect(message).toContainText('2 nœud(s) collé(s)');
  await expect(dock.locator('[data-term-node="who-2"]')).toBeVisible();
  await page.locator('[data-edit-undo]').click();
  await expect(dock.locator('[data-term-node="who-2"]')).toHaveCount(0);
  // A condition node shows its two outputs, each with its target.
  await dock.locator('[data-term-node="door"]').click();
  await expect(panel.locator('[data-term-fiche="node:door"] [data-term-output="then"]')).toHaveValue('door-open');
  await expect(panel.locator('[data-term-fiche="node:door"] [data-term-output="else"]')).toHaveValue('door-shut');

  // 4. The message renamed everywhere; the conditions and the faces listed.
  await openSection('signals');
  const name = panel.locator('[data-term-signal="scan-demande"] input');
  await name.fill('scan-go');
  await name.blur();
  await expect(message).toContainText('renommé « scan-go » partout');
  await expect(panel.locator('[data-term-signal="scan-go"]')).toBeVisible();
  await openSection('conditions');
  await expect(panel.locator('[data-term-condition]').first()).toBeVisible();
  await openSection('animations');
  await expect(panel.locator('canvas.term-face').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('terminal-forms.jpg'), type: 'jpeg', quality: 80 });
});
