import { solutions } from '../relay-solver';
import { relayBench } from '../../src/content/relay-bench';
import { targets } from '../optical-paths';
import { firstArcade, solveArcade } from './g1-controls';
import { logicGames, solveLogic } from './g0-controls';
import { diagnostics, solveDiagnostic } from './diagnostic-controls';
import { accepts, classifierRound } from '../../src/content/classifier';
import { legacyCabinetRoom } from './legacy-cabinet';
import { gridPress, lightsSolved, type PipeGrid } from '../../src/content/grid-games';
// JEUX-1, JEUX-2, JEUX-3 (docs/115) : la fiche d'un mini-jeu suit chaque réglage sur place, le jeu
// se joue dans la fiche (« Jouer ici »), et chaque jeu a six niveaux, de Découverte à Maître.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, openFiles, frameSelection } from './helpers';
import { hooks } from './ui';

test('fiche du mini-jeu : mise à jour sur place, jeu jouable dans la fiche, six niveaux', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, legacyCabinetRoom(), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model="prefab:arcade-cabinet"]')).toBeVisible();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings="paddle"]');
  await expect(sheet).toBeVisible();
  const size = sheet.locator('[data-grid-size]');
  // JEUX-3: six levels, from Découverte to Maître.
  await expect(size.locator('option')).toHaveText(['Découverte', 'Facile', 'Moyen', 'Difficile', 'Expert', 'Maître']);
  // JEUX-1: what the level asks is read under the preview, and follows the level in place.
  const start = sheet.locator('[data-mini-start]');
  await expect(start).toHaveText('Au départ : Vous 0 · Machine 0 · En 3');
  await size.selectOption({ label: 'Maître' });
  await expect(start).toHaveText('Au départ : Vous 0 · Machine 0 · En 5');
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes maître' })).toBeVisible();
  // JEUX-2: « Jouer ici » plays the game in the sheet; a click starts it.
  const stage = sheet.locator('[data-mini-stage]');
  await sheet.locator('[data-mini-play]').click();
  await expect(stage).toHaveAttribute('data-mini-playing', 'true');
  const board = stage.locator('canvas[data-mini-game="paddle"]');
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  // A setting changed while playing restarts the game here with it.
  await sheet.locator('[data-mini-window-fold] > summary').click();
  await sheet.locator('[data-mini-theme="tablet"]').click();
  await expect(sheet.locator('[data-mini-theme="tablet"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(stage.locator('canvas[data-mini-game="paddle"]')).toHaveAttribute('data-mini-phase', 'ready');
  await sheet.locator('[data-mini-play]').click();
  await expect(stage).toHaveAttribute('data-mini-playing', 'false');
  await expect(stage.locator('[data-mini-preview]')).toBeVisible();
  // Another game: only this section is drawn again, its icon keeps the focus.
  await sheet.locator('[data-grid-game="pipes"]').click();
  const pipes = page.locator('[data-grid-settings="pipes"]');
  await expect(pipes).toBeVisible();
  await expect(pipes.locator('[data-grid-game="pipes"]')).toBeFocused();
  await expect(pipes.locator('[data-grid-size] option')).toHaveText(['2 × 2', '3 × 3', '4 × 4', '5 × 5', '6 × 6', '7 × 7']);
  await expect(pipes.locator('[data-mini-start]')).toHaveText(/tuyaux à orienter/);
  await pipes.locator('[data-grid-size]').selectOption({ label: '7 × 7' });
  await expect(pipes.locator('[data-mini-start]')).toHaveText('Au départ : 49 tuyaux à orienter');
});

test('ARC-00 : gagner dans la fiche et en essai ne conserve ni grille ni record', async ({ page }) => {
  test.setTimeout(120_000);
  await openTestRoom(page, legacyCabinetRoom(), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model="prefab:arcade-cabinet"]')).toBeVisible();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  await page.locator('[data-grid-settings] button[data-grid-game="lights"]').click();
  const sheet = page.locator('[data-grid-settings="lights"]');
  await sheet.locator('select[data-grid-size]').selectOption('2');
  const key = 'agi-r.mini-records';
  const records = '{"paddle:1::":12}';
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [key, records]);
  for (const trial of [false, true]) {
    await sheet.locator(trial ? '[data-mini-trial]' : '[data-mini-play]').click();
    const board = page.locator('canvas[data-grid-game="lights"]');
    await expect(board).toHaveAttribute('data-grid-moves', '0');
    const tiles = (await board.getAttribute('data-grid-tiles'))!.split(',').map(Number);
    const grid: PipeGrid = { size: 2, entry: 0, exit: 0, tiles };
    const presses = Array.from({ length: 16 }, (_, mask) => [0, 1, 2, 3].filter(cell => mask & (1 << cell)))
      .find(set => lightsSolved(set.reduce((state, cell) => gridPress('lights', state, cell), grid)))!;
    for (const cell of presses) {
      await board.press('ArrowUp');
      await board.press('ArrowLeft');
      if (cell >= 2) await board.press('ArrowDown');
      if (cell % 2) await board.press('ArrowRight');
      await board.press('Enter');
    }
    await expect(board).toHaveAttribute('data-grid-solved', 'true');
    if (trial) await page.keyboard.press('Escape');
    else await sheet.locator('[data-mini-play]').click();
    await expect(board).toHaveCount(0);
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(records);
  }
  await sheet.locator('[data-mini-trial]').click();
  await expect(page.locator('canvas[data-grid-game="lights"]')).toHaveAttribute('data-grid-moves', '0');
});

test('ARC-00 : Jouer ici conserve le dernier réglage et reste annulable pendant le chargement', async ({ page }) => {
  test.setTimeout(180_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  // The initial preview and the playable board share the same dynamic import.
  const paddle = /\/paddle-[^/]+\.js$/;
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route(paddle, async route => { await blocked; await route.continue(); });
  const requested = page.waitForRequest(paddle);
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings="paddle"]');
  const play = sheet.locator('[data-mini-play]');
  const size = sheet.locator('select[data-grid-size]');
  try {
    await requested;
    await play.click();
    await expect(play).toHaveText('■ Arrêter');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await page.keyboard.press('Escape');
    await expect(play).toHaveText('▶ Jouer ici');
    await play.click();
    await size.focus();
    await size.selectOption('2');
    await size.selectOption('7');
    await expect(play).toHaveAttribute('aria-pressed', 'true');
  } finally {
    release();
  }
  const board = sheet.locator('[data-mini-stage] canvas[data-mini-game="paddle"]');
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await expect(board).toHaveAttribute('data-mini-status', 'Vous 0 · Machine 0 · En 5');
  await expect(size).toBeFocused();
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  await sheet.locator('[data-mini-trial]').click();
  const dialog = page.locator('dialog[data-mini-game-window="paddle"]');
  await expect(dialog.locator('canvas')).toBeVisible();
  // Simulate the inspector being rebuilt while its body-level dialog is still open.
  await sheet.evaluate(section => section.remove());
  await expect(dialog).toHaveCount(0);
});

test('ARC-01 · une borne neuve propose les seuls titres publiés par génération après confirmation', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const downloads: string[] = [];
  page.on('request', request => {
    const asset = request.url().match(/arcade-(g[023])[^/]*\.glb/);
    if (asset) downloads.push(asset[1]!);
  });
  // The validated GLBs have non-indexed shells. Observe actual WebGL submissions.
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const draw = proto.drawArrays;
    proto.drawArrays = function(mode, first, count) {
      if (mode === this.TRIANGLES && (count === 618 || count === 660)) document.documentElement.setAttribute('data-shell-' + count, 'drawn');
      draw.call(this, mode, first, count);
    };
  });
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings]');
  const select = sheet.locator('[data-mini-generation]');
  await expect(select).toHaveAttribute('data-mini-generation', 'g1');
  let current = 'paddle';
  for (const [id, game] of [['g0', 'lights'], ['g2', 'pipes'], ['g3', 'classifier'], ['g1', 'paddle']] as const) {
    await sheet.locator(`[data-generation-id="${id}"]`).click();
    if (id === 'g0') expect(downloads).toEqual([]);
    if (id === 'g2') expect(downloads).toEqual(['g0']);
    await expect(sheet).toHaveAttribute('data-grid-settings', current);
    await expect(sheet).toContainText('Remplacer le catalogue');
    await expect(sheet.locator('[data-generation-id][aria-pressed=true]')).toHaveAttribute('data-generation-id', id);
    await expect(sheet.locator('[data-generation-id]')).toHaveCount(4);
    if (id === 'g2') await sheet.locator('textarea').fill('Banc de contrôle');
    const published = { g0: ['lights', 'wheels', 'sliding', 'maze', 'black-box', 'beams'], g1: ['target', 'pairs', 'sequence', 'shooter', 'dodge', 'paddle', 'snake', 'bricks'], g2: ['pipes', 'crates', 'crossing', 'rhythm', 'detector', 'tunnel', 'fault-finder', 'synchronizer', 'factory-flow', 'inspection-cms', 'relay-bench'], g3: ['classifier', 'microcode'] };
    await expect(sheet.locator('button[data-grid-game]')).toHaveCount(published[id].length);
    for (const title of published[id]) await expect(sheet.locator(`button[data-grid-game="${title}"]`)).toBeVisible();
    await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', game);
    await expect(sheet.locator('[data-grid-choice]')).toHaveCount(published[id].length);
    await sheet.locator('[data-mini-apply]').click();
    await expect(sheet.locator('button[data-grid-game]')).toHaveCount(published[id].length);
    for (const title of published[id]) await expect(sheet.locator(`button[data-grid-game="${title}"]`)).toBeVisible();
    await expect(sheet).toHaveAttribute('data-grid-settings', game);
    await expect(sheet.locator('[data-mini-shell]')).toHaveAttribute('data-mini-shell', id);
    if (id !== 'g0') await expect(sheet.locator('textarea')).toHaveValue('Banc de contrôle');
    if (id === 'g0' || id === 'g2') {
      await frameSelection(page);
      await expect(page.locator('html')).toHaveAttribute('data-shell-' + (id === 'g0' ? 618 : 660), 'drawn');
    }
    if (id === 'g0') {
      await page.locator('[data-edit-undo]').click();
      await expect(select).toHaveAttribute('data-mini-generation', 'g1');
      await page.locator('[data-edit-redo]').click();
      await expect(select).toHaveAttribute('data-mini-generation', 'g0');
    }
    await sheet.locator('[data-mini-play]').click();
    await expect(sheet.locator('canvas[data-grid-game], canvas[data-mini-game]')).toBeVisible();
    await sheet.locator('[data-mini-play]').click();
    current = game;
  }
  expect(downloads).toEqual(['g0', 'g2']);
});

test.describe('ARC-02 · Classifier dans le Lab', () => {
  test.use({ hasTouch: true });
  test('Jouer ici et Essayer sans record, tactile et retour du focus', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'Mini-jeux');
    const side = left.locator('[data-equipment-side]');
    await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
    await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
    const sheet = page.locator('[data-grid-settings]');
    await sheet.locator(`[data-generation-id="g3"]`).click();
    await sheet.locator('[data-mini-apply]').click();
    const round = classifierRound(1, 3001);
    const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
    const before = await records();
    for (const trial of [false, true]) {
      const button = sheet.locator(trial ? '[data-mini-trial]' : '[data-mini-play]');
      await button.click();
      const board = page.locator('canvas[data-mini-game="classifier"]');
      await expect(board).toBeFocused();
      await board.press('Enter');
      await board.press('p');
      await expect(board).toHaveAttribute('data-mini-paused', 'true');
      await board.press('p');
      await expect(board).toHaveAttribute('data-mini-paused', 'false');
      if (trial) {
        await page.locator('[data-grid-restart]').click();
        await expect(board).toBeFocused();
        await expect(board).toHaveAttribute('data-mini-phase', 'ready');
        await board.tap();
      }
      for (const card of round.trials) {
        const yes = accepts(round.rule, card);
        if (trial) {
          const box = (await board.boundingBox())!;
          const scale = Math.min(box.width / 480, box.height / 360);
          const y = box.y + box.height / 2 + 140 * scale;
          await page.touchscreen.tap(box.x + box.width / 2 + (yes ? -120 : 120) * scale, y);
          await page.touchscreen.tap(box.x + box.width / 2, y);
        } else {
          await board.press(yes ? 'a' : 'r');
          await board.press('Enter');
        }
      }
      await expect(board).toHaveAttribute('data-mini-phase', 'won');
      if (trial) {
        await page.keyboard.press('Escape');
        await expect(button).toBeFocused();
      } else await button.click();
      await expect(board).toHaveCount(0);
      expect(await records()).toBe(before);
    }
  });
});

test('ARC-06 · choisir le titre principal, jouer ici et essayer le menu sans record', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings]');
  const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
  const before = await records();
  for (const { generation, game, other } of diagnostics) {
    await sheet.locator(`[data-generation-id="${generation}"]`).click();
    await sheet.locator('[data-mini-apply]').click();
    await sheet.locator(`button[data-grid-game="${game}"]`).click();
    await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', game);
    await sheet.locator('[data-mini-play]').click();
    const board = page.locator(`canvas[data-mini-game="${game}"]`);
    await solveDiagnostic(board, game, 1, 3001);
    await sheet.locator('[data-mini-play]').click();
    await sheet.locator('.mini-game-choice summary').click();
    await expect(sheet.locator(`[data-grid-choice="${game}"]`)).toBeChecked();
    await sheet.locator(`[data-grid-choice="${other}"]`).check();
    await sheet.locator('[data-mini-trial]').click();
    await page.locator(`[data-mini-choice="${game}"]`).click();
    await solveDiagnostic(board, game, 1, 3001);
    await page.keyboard.press('Escape');
    await expect(sheet.locator('[data-mini-trial]')).toBeFocused();
    expect(await records()).toBe(before);
  }
});

test('ARC-02 G0 · trois victoires dans la fiche et en essai sans record', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings]');
  await sheet.locator(`[data-generation-id="g0"]`).click();
  await sheet.locator('[data-mini-apply]').click();
  await sheet.locator('select[data-grid-size]').selectOption('2');
  const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
  const before = await records();
  for (const game of logicGames) {
    await sheet.locator(`button[data-grid-game="${game}"]`).click();
    await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', game);
    for (const trial of [false, true]) {
      const button = sheet.locator(trial ? '[data-mini-trial]' : '[data-mini-play]');
      await button.click();
      await solveLogic(page.locator(`canvas[data-mini-game="${game}"]`), game, 3001);
      if (trial) await page.keyboard.press('Escape');
      else await button.click();
      expect(await records()).toBe(before);
    }
  }
});

test.describe('G1 tactile', () => {
  test.use({ hasTouch: true });
  test('ARC-02 G1 · trois victoires dans la fiche et en essai sans record', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'Mini-jeux');
    const side = left.locator('[data-equipment-side]');
    await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
    await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
    const sheet = page.locator('[data-grid-settings]');
    await sheet.locator('select[data-grid-size]').selectOption('2');
    const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
    const before = await records();
    for (const game of firstArcade) {
      await sheet.locator(`button[data-grid-game="${game}"]`).click();
      await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', game);
      if (game !== 'pairs') {
        const goal = sheet.locator('[data-grid-tune="goal"]');
        if (!await goal.isVisible()) await sheet.locator('[data-mini-advanced] summary').click();
        await goal.fill('1');
        await goal.blur();
      }
      for (const trial of [false, true]) {
        const button = sheet.locator(trial ? '[data-mini-trial]' : '[data-mini-play]');
        await button.click();
        await solveArcade(page, page.locator(`canvas[data-mini-game="${game}"]`), game, true);
        if (trial) await page.keyboard.press('Escape');
        else await button.click();
        expect(await records()).toBe(before);
      }
    }
  });
});

for (const group of ['G1 action', 'G2 industrie']) test.describe(group, () => {
  test.use({ hasTouch: true });
  test('jeux au toucher, pause et fermeture sans record', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'Mini-jeux');
    const side = left.locator('[data-equipment-side]');
    await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
    await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
    const sheet = page.locator('[data-grid-settings]');
    const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
    const before = await records();
    const industrial = group === 'G2 industrie';
    if (industrial) {
      await sheet.locator(`[data-generation-id="g2"]`).click();
      await sheet.locator('[data-mini-apply]').click();
    }
    for (const game of industrial ? ['crates', 'detector', 'crossing', 'tunnel', 'rhythm'] : ['snake', 'bricks', 'dodge', 'shooter']) {
      await sheet.locator(`button[data-grid-game="${game}"]`).click();
      await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', game);
      const trial = sheet.locator('[data-mini-trial]');
      await trial.click();
      const board = page.locator(`canvas[data-mini-game="${game}"]`);
      await expect(board).toBeFocused();
      await board.tap();
      await board.tap();
      await board.press('p');
      await expect(board).toHaveAttribute('data-mini-paused', 'true');
      await page.keyboard.press('Escape');
      await expect(trial).toBeFocused();
      await expect(board).toHaveCount(0);
      expect(await records()).toBe(before);
    }
  });
});

test('ARC-Lab · convertir une borne historique, annuler, enregistrer et rouvrir', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const open = async (room: ReturnType<typeof legacyCabinetRoom>, name: RegExp) => {
    await openTestRoom(page, room, { atelier: 'construire' });
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'Mini-jeux');
    await left.locator('[data-equipment-item]').filter({ hasText: name }).click();
  };
  await open(legacyCabinetRoom(), /Raquettes moyen/);
  const sheet = page.locator('[data-grid-settings]');
  const select = sheet.locator('[data-mini-generation]');
  const games = sheet.locator('button[data-grid-game]');
  await expect(games).toHaveCount(18);
  await sheet.locator('[data-generation-id="g2"]').press('Enter');
  await sheet.locator('button[data-grid-game="inspection-cms"]').click();
  await expect(sheet.locator('[data-grid-tune="lives"]')).toBeVisible();
  await expect(sheet.locator('[data-grid-tune="goal"]')).toHaveCount(0);
  await sheet.locator('[data-grid-tune="lives"]').fill('7');
  await sheet.locator('[data-grid-tune="lives"]').press('Tab');
  await sheet.locator('textarea').fill('Titre provisoire');
  await sheet.locator('textarea').press('Tab');
  await expect(games).toHaveCount(11);
  await sheet.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(games).toHaveCount(18);
  await expect(sheet.locator('textarea')).toHaveValue('Raquettes');
  await sheet.locator('[data-generation-id="g0"]').click();
  await expect(games).toHaveCount(6);
  await sheet.locator(`[data-generation-id="g3"]`).click();
  await expect(games).toHaveCount(2);
  await expect(sheet.locator('[data-grid-tune]')).toHaveCount(0);
  await sheet.locator('[data-grid-size]').selectOption('6');
  await sheet.locator('button[data-grid-game="microcode"]').click();
  await expect(sheet.locator('[data-mini-preview]')).toHaveAttribute('data-mini-preview', 'microcode');
  await sheet.locator('[data-mini-apply]').click();
  const dialog = await openFiles(page, 'Exporter');
  const download = page.waitForEvent('download');
  await dialog.locator('[data-room-export]').click();
  const chunks: Buffer[] = [];
  for await (const part of await (await download).createReadStream()) chunks.push(part as Buffer);
  await dialog.locator(hooks.fermer).click();
  const saved = JSON.parse(Buffer.concat(chunks).toString());
  const terminal = saved.entities.find((item: { id: string }) => item.id === 'cabinet').mechanism;
  expect(terminal.prompt).toBe('Raquettes');
  expect(terminal.grid).toEqual({ game: 'microcode', generation: 'g3', size: 6, seed: 3001 });
  await open(saved, /Microcode/i);
  await expect(select).toHaveAttribute('data-mini-generation', 'g3');
  const seed = sheet.locator('[data-grid-seed]');
  if (!await seed.isVisible()) await sheet.locator('[data-mini-advanced] summary').click();
  await expect(seed).toHaveValue('3001');
  await seed.fill('4');
  await seed.press('Tab');
  await expect(seed).toHaveValue('4');
  await expect(sheet.locator('[data-grid-size]')).toHaveValue('6');
  await expect(games).toHaveCount(2);
  await sheet.locator('[data-mini-play]').click();
  await expect(sheet.locator('canvas[data-mini-game="microcode"]')).toBeFocused();
});

test.describe('Optique', () => {
  test.use({ hasTouch: true });
  test('deux victoires tactiles avant confirmation sans modifier la borne', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    await openTestRoom(page, legacyCabinetRoom(), { atelier: 'construire' });
    const left = page.locator('[data-panel="left"]');
    await left.locator(hooks.leftTab.outils).click();
    await openTool(left, 'Mini-jeux');
    await left.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
    const sheet = page.locator('[data-grid-settings]');
    const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
    const before = await records();
    for (const [generation, game] of [['g0', 'beams'], ['g2', 'inspection-cms']] as const) {
      await sheet.locator(`[data-generation-id="${generation}"]`).click();
      await sheet.locator(`button[data-grid-game="${game}"]`).click();
      await sheet.locator('[data-mini-play]').click();
      const board = sheet.locator(`canvas[data-mini-game="${game}"]`);
      await board.tap();
      const { width, height } = (await board.boundingBox())!;
      for (const i of targets(game, 1, 3001)) {
        await board.tap({ position: { x: width * (80 + i % 6 * 64) / 480, y: height * (52 + Math.floor(i / 6) * 64) / 360 } });
      }
      await expect(board).toHaveAttribute('data-mini-phase', 'won');
      await sheet.getByRole('button', { name: 'Annuler', exact: true }).click();
      await expect(sheet.locator('button[data-grid-game]')).toHaveCount(18);
      expect(await records()).toBe(before);
    }
  });
});

test('ARC · inspecteur 1024 × 600 et volet de 180 px', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1024, height: 600 });
  await openTestRoom(page, legacyCabinetRoom(), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  await left.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const panel = page.locator('[data-panel="right"]');
  const sheet = panel.locator('[data-grid-settings]');
  const tab = (id: string) => sheet.locator('[data-generation-id="' + id + '"]');
  const check = async (step: string) => {
    const layout = await panel.evaluate(p => {
      const root = p.querySelector<HTMLElement>('[data-grid-settings]')!;
      const box = root.getBoundingClientRect();
      const children = Array.from(root.querySelectorAll<HTMLElement>('button, input, textarea, select, summary, canvas'));
      return { panel: p.scrollWidth - p.clientWidth, sheet: root.scrollWidth - root.clientWidth,
        width: p.clientWidth, clipped: children.filter(c => {
          const rect = c.getBoundingClientRect();
          return rect.width && (rect.left < box.left - 1 || rect.right > box.right + 1 || c.scrollWidth > c.clientWidth + 1 && c.tagName === 'BUTTON');
        }).map(c => c.title || c.textContent || c.tagName) };
    });
    expect(layout, step).toMatchObject({ panel: 0, sheet: 0, clipped: [] });
    if (step === 'narrow') expect(layout.width).toBeLessThanOrEqual(180);
  };
  const focused = async (control: import('@playwright/test').Locator) => {
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport();
    await expect(control).toHaveCSS('outline-style', 'solid');
    await expect(control).toHaveCSS('outline-width', '2px');
  };
  await check('normal');
  const splitter = page.locator('[data-splitter="right"]');
  for (let i = 0; i < 8; i++) await splitter.press('ArrowRight');
  await check('narrow');
  const counts = { g0: 6, g2: 11, g3: 2, g1: 8 };
  for (const [id, count] of Object.entries(counts)) {
    await tab(id).press('Enter');
    await focused(tab(id));
    for (const gen of ['g0', 'g1', 'g2', 'g3']) {
      await expect(tab(gen).locator('strong')).toHaveText(gen.toUpperCase());
      await expect(tab(gen)).toBeInViewport({ ratio: 1 });
    }
    await expect(sheet.locator('button[data-grid-game]')).toHaveCount(count);
    await check(id);
  }
  await sheet.locator('button[data-grid-game="target"]').click();
  await expect(sheet.locator('[data-mini-advanced]')).not.toHaveAttribute('open', '');
  await expect(sheet.locator('[data-grid-tune="goal"]')).toBeVisible();
  await check('target');
  await sheet.locator('[data-grid-tune="goal"]').fill('3');
  await sheet.locator('[data-grid-tune="goal"]').press('Tab');
  await expect(sheet.locator('[data-mini-start]')).toContainText('0 / 3');
  await check('goal');
  await sheet.locator('.mini-controls summary').click();
  await expect(sheet.locator('.mini-controls p').first()).toBeVisible();
  await check('controls');
  await sheet.locator('[data-mini-trial]').press('Enter');
  await expect(page.locator('canvas[data-mini-game="target"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await focused(sheet.locator('[data-mini-trial]'));
  await check('closed');
  await sheet.getByRole('button', { name: 'Annuler', exact: true }).press('Enter');
  await focused(tab('g1'));
  await expect(sheet.locator('button[data-grid-game]')).toHaveCount(18);
  await check('cancel');
});

test.describe('Banc de relais', () => {
  test.use({ hasTouch: true });
  test('G2 · réglages, essai tactile, export et reprise clavier', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    const open = async (room: ReturnType<typeof legacyCabinetRoom>, name: RegExp) => {
      await openTestRoom(page, room, { atelier: 'construire' });
      const left = page.locator('[data-panel="left"]');
      await left.locator(hooks.leftTab.outils).click();
      await openTool(left, 'Mini-jeux');
      await left.locator('[data-equipment-item]').filter({ hasText: name }).click();
    };
    await open(legacyCabinetRoom(), /Raquettes moyen/);
    const records = () => page.evaluate(() => localStorage.getItem('agi-r.mini-records'));
    const before = await records();
    const sheet = page.locator('[data-grid-settings]');
    const game = sheet.locator('button[data-grid-game="relay-bench"]');
    await expect(game).toHaveCount(0);
    await sheet.locator('[data-generation-id="g2"]').tap();
    await game.tap();
    const lives = sheet.locator('[data-grid-tune="lives"]');
    await lives.fill('5');
    await lives.press('Tab');
    await expect(sheet.locator('[data-mini-start]')).toContainText('restants 5');
    await sheet.locator('[data-mini-trial]').tap();
    const board = page.locator('canvas[data-mini-game="relay-bench"]');
    await board.tap();
    await expect(board).toHaveAttribute('data-mini-phase', 'play');
    const { width, height } = (await board.boundingBox())!;
    const tap = (x: number, y: number) => board.tap({ position: { x: width * x / 480, y: height * y / 360 } });
    const mask = solutions(relayBench(1, 3001))[0]!;
    for (let i = 0; i < 4; i++) if (mask & 2 ** i) await tap(65 + i * 115, 66);
    await tap(380, 325);
    await expect(board).toHaveAttribute('data-mini-phase', 'won');
    await page.keyboard.press('Escape');
    await expect(sheet.locator('[data-mini-trial]')).toBeFocused();
    expect(await records()).toBe(before);
    await sheet.locator('[data-mini-apply]').click();
    const dialog = await openFiles(page, 'Exporter');
    const download = page.waitForEvent('download');
    await dialog.locator('[data-room-export]').click();
    const chunks: Buffer[] = [];
    for await (const part of await (await download).createReadStream()) chunks.push(part as Buffer);
    await dialog.locator(hooks.fermer).click();
    const saved = JSON.parse(Buffer.concat(chunks).toString());
    const terminal = saved.entities.find((item: { id: string }) => item.id === 'cabinet').mechanism;
    expect(terminal.grid).toEqual({ game: 'relay-bench', generation: 'g2', size: 4, seed: 3001, lives: 5 });
    await open(saved, /Banc de relais/i);
    await expect(lives).toHaveValue('5');
    await expect(game).toHaveAttribute('aria-pressed', 'true');
    await sheet.locator('[data-mini-play]').click();
    await solveDiagnostic(board, 'relay-bench', 1, 3001);
    expect(await records()).toBe(before);
  });
});
