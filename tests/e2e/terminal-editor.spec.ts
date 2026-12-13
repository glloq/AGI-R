// Page « Terminaux » du Lab (docs/47 § 12) : une énigme de terminal construite sans code, depuis
// un modèle, modifiée, simulée sans la salle 3D, protégée par un scénario (PASS puis FAIL sur une
// régression), contrôlée par le validateur, puis jouée dans la salle.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { faceTowards, fixtureRoom, goTo, openTestRoom, selectEntity } from './helpers';

const shots = process.env.AGI_R_TERMINAL_SHOTS;
/** Downloads the room from the « Exporter » dialog with the given button, as JSON. */
async function download(page: Page, button: string) {
  // The header's button: the page « Terminaux » has its own « Exporter » (one program).
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await page.locator('[data-open-export]').click();
  const pending = page.waitForEvent('download');
  await dialog.locator(button).click();
  const chunks: Buffer[] = [];
  for await (const chunk of await (await pending).createReadStream()) chunks.push(chunk as Buffer);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as { terminals?: { id: string; label: string }[]; terminalScenarios?: unknown[] };
}
async function shot(page: Page, testInfo: { outputPath: (name: string) => string }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
}

test('page « Terminaux » : énigme créée, modifiée, simulée, validée puis jouée sans écrire de code', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/focus'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const shell = page.locator('.studio-shell');
  const ateliers = page.getByRole('group', { name: 'Ateliers' });
  const dock = page.locator('[data-term-dock]');
  const message = page.locator('[data-term-message]');
  const panel = page.locator('[data-term-panel], [data-term-settings]');
  const tab = (name: string) => dock.locator(`[data-term-tab="${name}"]`);
  /** A section of the page; those of « Avancé » once it is unfolded. */
  const openSection = async (name: string) => {
    if (!await tab(name).isVisible()) await dock.locator('[data-term-advanced] > summary').click();
    await tab(name).click();
  };
  const json = panel.locator('[data-term-fiche="node:ask"] [data-term-json]');
  /** The whole detail of the node « ask », opened if it is folded (it stays open once opened). */
  const openJson = async () => {
    if (!await json.isVisible()) await panel.locator('[data-term-fiche="node:ask"] .term-json-box > summary').click();
    await expect(json).toBeVisible();
  };

  // 1. The page belongs to the editor: one atelier at a time.
  await page.locator('[data-edit-mode]').click();
  await ateliers.getByRole('button', { name: 'ZIA' }).click();
  await expect(shell).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  await expect(ateliers.getByRole('button', { name: 'Construire' })).toHaveAttribute('aria-pressed', 'false');
  // ZIA opens on her exchanges (ZA-1); a section of the terminal offers to program one.
  await expect(dock.locator('[data-term-tab="exchanges"]')).toHaveAttribute('aria-current', 'true');
  await tab('general').click();
  const create = dock.locator('[data-term-create]');
  await expect(create).toBeVisible();

  // 2. A riddle from its model, on the room's terminal.
  await dock.locator('[data-term-template]').selectOption('riddle');
  await expect(dock.locator('[data-term-template-summary]')).toHaveText('Une question, une réponse libre, des indices progressifs.');
  await dock.locator('[data-term-entity]').selectOption('terminal');
  await dock.locator('[data-term-create-program]').click();
  await expect(message).toContainText('créé depuis le modèle « Énigme textuelle »');
  await expect(create).toBeHidden();
  await expect(dock.locator('[data-term-title]')).toContainText('« Terminal de la salle »');
  // One terminal per level: the program selector is not shown.
  await expect(dock.locator('[data-term-program]')).toBeHidden();
  const id = await dock.locator('[data-term-program]').inputValue();
  expect(id).toBeTruthy();
  // The sections, with what each holds; « Avancé » folded.
  await expect(dock.locator('[data-term-sections]')).toContainText('Conversations (1)');
  await expect(tab('test')).toBeHidden();
  // The preview plays the riddle as in the game, already connected.
  await expect(dock.locator('[data-term-preview-history]')).toContainText('Qui suis-je ?');
  await panel.getByLabel('Nom', { exact: true }).fill('Énigme du terminal');
  await panel.getByLabel('Nom', { exact: true }).blur();
  await expect(dock.locator('[data-term-title]')).toContainText('Énigme du terminal');

  // 3. Its answer, changed in the dialogue: the node from the graph, its whole detail as JSON.
  await openSection('dialogues');
  await dock.locator('[data-term-node="ask"]').click();
  await expect(panel.locator('[data-term-fiche="node:ask"]')).toBeVisible();
  await openJson();
  await json.fill((await json.inputValue()).replace('"echo"', '"robot"'));
  await panel.locator('[data-term-fiche="node:ask"] [data-term-apply-json]').click();
  await expect(message).toHaveText('Nœud remplacé.');
  // A broken reference is refused by the room schema: nothing changes.
  await json.fill((await json.inputValue()).replace('"next": "win"', '"next": "nulle-part"'));
  await panel.locator('[data-term-fiche="node:ask"] [data-term-apply-json]').click();
  await expect(message).toContainText('Refusé');
  await shot(page, testInfo, 'terminal-editor-graph');

  // 4. The simulator plays it with the real engine, without the 3D room.
  await openSection('test');
  const transcript = dock.locator('[data-term-transcript]');
  await dock.locator('[data-term-sim-connect]').click();
  await expect(transcript).toContainText('Qui suis-je ?');
  const say = async (text: string) => {
    await dock.locator('[data-term-sim-input] input, input[data-term-sim-input]').first().fill(text);
    await dock.locator('[data-term-sim-input] input, input[data-term-sim-input]').first().press('Enter');
  };
  await say('echo');
  await expect(transcript).toContainText('Non. Tapez indice si besoin.');
  await say('robot');
  await expect(transcript).toContainText('Exact !');
  await expect(dock.locator('.term-sim-state')).toContainText(`${id}-resolue`);
  // The timeline: every input, response and signal with its correlation.
  await expect(dock.locator('[data-term-timeline]')).toContainText(`${id}-resolue`);

  // 5. The session becomes a test scenario: PASS, then FAIL once the answer regresses.
  await dock.locator('[data-term-save-scenario]').click();
  await dock.locator('[data-term-run-all]').click();
  await expect(dock.locator('.term-verdict').first()).toHaveText('PASS');
  await openSection('dialogues');
  await dock.locator('[data-term-node="ask"]').click();
  await openJson();
  await json.fill((await json.inputValue()).replace('"robot"', '"machine"'));
  await panel.locator('[data-term-fiche="node:ask"] [data-term-apply-json]').click();
  await expect(message).toHaveText('Nœud remplacé.');
  await openSection('test');
  await dock.locator('[data-term-run-all]').click();
  await expect(dock.locator('.term-verdict').first()).toHaveText('FAIL');
  await page.locator('[data-edit-undo]').click();
  await dock.locator('[data-term-run-all]').click();
  await expect(dock.locator('.term-verdict').first()).toHaveText('PASS');
  await shot(page, testInfo, 'terminal-editor-test');

  // 6. The validator: two commands under one name is a warning, listed beside the command.
  const badge = dock.locator('[data-term-badge]');
  await expect(badge).toHaveAttribute('data-level', /ok|warning/);
  await openSection('commands');
  await dock.locator('[data-term-add-element="commands"]').click();
  await panel.getByLabel('Commande', { exact: true }).fill('indice');
  await panel.getByLabel('Commande', { exact: true }).blur();
  await expect(badge).toHaveAttribute('data-level', 'warning');
  const checks = dock.locator('[data-term-inspector] .term-checks');
  await expect(checks.locator('li[data-level="warning"]').first()).toBeVisible();
  await dock.locator('[data-term-remove-element="commands"]').click();
  await expect(message).toContainText('Supprimé');

  // 7. The room's file keeps the program and its scenario; the game's file only what plays.
  const edited = await download(page, '[data-room-export]');
  expect(edited.terminals?.map(item => item.label)).toEqual(['Énigme du terminal']);
  expect(edited.terminalScenarios).toHaveLength(1);
  const game = await download(page, '[data-room-game-export]');
  expect(game.terminals?.map(item => item.id)).toEqual([id]);
  expect(game.terminalScenarios).toBeUndefined();
  // Only what plays (ADR 0097): smaller than the room's file, and the export says by how much.
  expect(JSON.stringify(game).length).toBeLessThan(JSON.stringify(edited).length);
  await expect(page.locator('[data-edit-status]')).toContainText(/exportée pour le jeu \(.* ko au lieu de .* ko/);

  // 8. In the room: the same program, played by the robot (« Tester » of the header).
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Tester' }).click();
  await expect(dock).toBeHidden();
  await expect(shell).not.toHaveAttribute('data-terminals', /.*/);
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The room runs on the test clock from here (the robot walks, the text unrolls).
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  const until = async (check: () => Promise<boolean>, limit = 8000) => {
    for (let elapsed = 0; elapsed < limit; elapsed += 100) {
      if (await check()) return;
      await page.clock.runFor(100);
    }
    expect(await check()).toBe(true);
  };
  await canvas.focus();
  // Close to the terminal, as focus.spec.ts does: from 0.2 m the robot may stop where the plaque wins the focus.
  await goTo(page, -1.4, -0.1);
  await faceTowards(page, -1.4, -0.6, 'Terminal de la salle');
  await page.keyboard.press('e');
  const overlay = page.locator('.terminal-overlay');
  await until(() => overlay.isVisible());
  await expect(overlay.getByRole('heading')).toHaveText('Terminal de la salle');
  const history = overlay.locator('.terminal-history');
  await until(async () => (await history.textContent())?.includes('Qui suis-je ?') ?? false);
  const input = overlay.getByRole('textbox', { name: 'Saisie du terminal' });
  await input.fill('robot');
  await input.press('Enter');
  await until(async () => (await history.textContent())?.includes('Exact !') ?? false);
  await shot(page, testInfo, 'terminal-editor-room');
});

test('« Construire » → objet : carte « Terminal du niveau », programmer, ouvrir, déplacer ; un seul terminal', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/focus'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const dock = page.locator('[data-term-dock]');
  const settings = page.locator('[data-object-settings]');
  const card = settings.locator('[data-level-terminal]');
  await page.locator('[data-edit-mode]').click();
  // The catalogue finds the Console AGI-R under « terminal ».
  await page.locator('[data-catalog-search]').fill('terminal');
  await expect(page.locator('[data-catalog-item="ai-console"]').first()).toBeVisible();
  await page.locator('[data-catalog-search]').fill('');

  // 1. The room's terminal, not programmed: its question and answers, and « Programmer… ».
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'none');
  await expect(settings.getByText('Réponses acceptées')).toBeVisible();
  await card.locator('[data-level-terminal-action="program"]').click();
  // The page opens on the creation panel, this object already chosen.
  await expect(dock.locator('[data-term-create]')).toBeVisible({ timeout: 20_000 });
  await expect(dock.locator('[data-term-entity]')).toHaveValue('terminal');
  await dock.locator('[data-term-template]').selectOption('computer');
  await dock.locator('[data-term-create-program]').click();
  await expect(dock.locator('[data-term-title]')).toContainText('« Terminal de la salle »');
  await page.locator('[data-atelier-build]').click();
  await expect(dock).toBeHidden();

  // 2. Programmed: the card opens it; the simple question and answers, replaced, are not shown.
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'here');
  await expect(settings.locator('[data-terminal-programmed]')).toBeVisible();
  await expect(settings.getByText('Réponses acceptées')).toHaveCount(0);
  // Ghost Protocol stays as it was.
  await expect(settings.getByText('Ghost Protocol : anciens codes')).toBeVisible();
  await card.locator('[data-level-terminal-action="open"]').click();
  await expect(dock).toBeVisible();
  await expect(dock.locator('[data-term-columns], .term-columns')).toBeVisible();
  // The rare actions are in « ⋯ »: no second terminal can be created from here.
  await expect(dock.locator('[data-term-create-program]')).toBeHidden();
  await dock.locator('[data-term-menu] > summary').click();
  await expect(dock.getByRole('button', { name: 'Supprimer le programme' })).toBeVisible();
  await dock.locator('[data-term-menu] > summary').click();
  await page.locator('[data-atelier-build]').click();

  // 3. The room's console: the program is elsewhere; it moves here in one step (Ctrl+Z goes back).
  await selectEntity(page, 'console');
  await expect(card).toHaveAttribute('data-level-terminal', 'elsewhere');
  await expect(card).toContainText('« Terminal de la salle »');
  await card.locator('[data-level-terminal-action="move"]').click();
  await expect(card).toHaveAttribute('data-level-terminal', 'here');
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'elsewhere');
  await expect(settings.getByText('Réponses acceptées')).toBeVisible();
});

test('terminal à question → « Convertir en mot de passe » ; Ghost Protocol laissé tel quel', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  const dock = page.locator('[data-term-dock]');
  const settings = page.locator('[data-object-settings]');
  const card = settings.locator('[data-level-terminal]');

  // 1. A plain terminal (question, answers, hint): one click, the level's password terminal.
  await openTestRoom(page, fixtureRoom('salles/humeurs'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'none');
  await card.locator('[data-level-terminal-action="convert"]').click();
  await expect(dock).toBeVisible({ timeout: 20_000 });
  await expect(dock.locator('[data-term-title]')).toContainText('Terminal');
  // Its question, played as in the game: wrong, then right.
  const history = dock.locator('[data-term-preview-history]');
  await expect(history).toContainText('Le robot a-t-il des humeurs ?');
  const typed = dock.locator('[data-term-preview-input]');
  await typed.fill('non');
  await typed.press('Enter');
  await expect(history).toContainText('Incorrect.');
  await typed.fill('OUI');
  await typed.press('Enter');
  await expect(history).toContainText('Accès accordé.');
  await page.locator('[data-atelier-build]').click();
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'here');

  // 2. A terminal with Ghost Protocol codes: no conversion; the creation panel keeps its question out.
  await openTestRoom(page, fixtureRoom('salles/archives'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await selectEntity(page, 'terminal');
  await expect(card).toHaveAttribute('data-level-terminal', 'none');
  await expect(card.locator('[data-level-terminal-action="convert"]')).toHaveCount(0);
  await card.locator('[data-level-terminal-action="program"]').click();
  await expect(dock.locator('[data-term-create]')).toBeVisible({ timeout: 20_000 });
  await dock.locator('[data-term-template]').selectOption('password');
  await expect(dock.locator('[data-term-ask-note]')).toContainText('Ghost Protocol');
  await expect(dock.locator('[data-term-ask-answers]')).toHaveValue('');
});
