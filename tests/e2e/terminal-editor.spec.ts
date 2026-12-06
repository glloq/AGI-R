// Page « Terminaux » du Lab (docs/47 § 12) : une énigme de terminal construite sans code, depuis
// un modèle, modifiée, simulée sans la salle 3D, protégée par un scénario (PASS puis FAIL sur une
// régression), contrôlée par le validateur, puis jouée dans la salle.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { faceTowards, goTo } from './helpers';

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
  await page.goto('./?page=sandbox&scene=focus');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const shell = page.locator('.studio-shell');
  const ateliers = page.getByRole('group', { name: 'Ateliers' });
  const dock = page.locator('[data-term-dock]');
  const message = page.locator('[data-term-message]');
  const panel = page.locator('[data-term-panel]');
  const tab = (name: string) => dock.locator(`[data-term-tab="${name}"]`);
  const json = panel.locator('[data-term-fiche="node:ask"] [data-term-json]');
  /** The whole detail of the node « ask », opened if it is folded (it stays open once opened). */
  const openJson = async () => {
    if (!await json.isVisible()) await panel.locator('[data-term-fiche="node:ask"] .term-json-box > summary').click();
    await expect(json).toBeVisible();
  };

  // 1. The page belongs to the editor: one atelier at a time.
  await page.locator('[data-edit-mode]').click();
  await ateliers.getByRole('button', { name: 'Terminaux' }).click();
  await expect(shell).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  await expect(ateliers.getByRole('button', { name: 'Construire' })).toHaveAttribute('aria-pressed', 'false');
  await expect(message).toContainText('Aucun terminal programmé');

  // 2. A riddle from its model, on the room's terminal.
  await dock.locator('[data-term-template]').selectOption('riddle');
  await dock.locator('[data-term-entity]').selectOption('terminal');
  await dock.locator('[data-term-add]').click();
  await expect(message).toContainText('créé depuis le modèle « Énigme textuelle »');
  const id = await dock.locator('[data-term-program]').inputValue();
  expect(id).toBeTruthy();
  await expect(dock.locator('[data-term-tree]')).toContainText('Énigme');
  await panel.getByLabel('Nom', { exact: true }).fill('Énigme du terminal');
  await panel.getByLabel('Nom', { exact: true }).blur();
  await expect(dock.locator(`[data-term-tree-program="${id}"]`)).toHaveText('Énigme du terminal');

  // 3. Its answer, changed in the dialogue: the node from the graph, its whole detail as JSON.
  await tab('dialogues').click();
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
  await tab('test').click();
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
  await tab('dialogues').click();
  await dock.locator('[data-term-node="ask"]').click();
  await openJson();
  await json.fill((await json.inputValue()).replace('"robot"', '"machine"'));
  await panel.locator('[data-term-fiche="node:ask"] [data-term-apply-json]').click();
  await expect(message).toHaveText('Nœud remplacé.');
  await tab('test').click();
  await dock.locator('[data-term-run-all]').click();
  await expect(dock.locator('.term-verdict').first()).toHaveText('FAIL');
  await dock.getByRole('button', { name: '↶' }).click();
  await dock.locator('[data-term-run-all]').click();
  await expect(dock.locator('.term-verdict').first()).toHaveText('PASS');
  await shot(page, testInfo, 'terminal-editor-test');

  // 6. The validator: two commands under one name is a warning, listed beside the command.
  const badge = dock.locator('[data-term-badge]');
  await expect(badge).toHaveAttribute('data-level', /ok|warning/);
  await tab('commands').click();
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
  // Only what plays (ADR 0092): smaller than the room's file, and the export says by how much.
  expect(JSON.stringify(game).length).toBeLessThan(JSON.stringify(edited).length);
  await expect(page.locator('[data-edit-status]')).toContainText(/exportée pour le jeu \(.* ko au lieu de .* ko/);

  // 8. In the room: the same program, played by the robot.
  await dock.getByRole('button', { name: 'Tester dans la salle' }).click();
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
