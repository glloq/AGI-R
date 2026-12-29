import { firstArcade, solveArcade } from './g1-controls';
import { logicGames, solveLogic } from './g0-controls';
import { diagnostics, solveDiagnostic } from './diagnostic-controls';
import { accepts, classifierRound } from '../../src/content/classifier';
import { legacyCabinetRoom } from './legacy-cabinet';
// Lots MJ-1, MJ-2 (docs/86) : chaque mini-jeu s'ouvre dans la même fenêtre 2D (croix en haut à
// droite, « Fermer » en bas à droite), réglée par l'auteur ; un jeu d'arcade démarre au clic.
import { expect, test, type Page } from '@playwright/test';
import { face, fixtureRoom, goTo, openTestRoom, untilDrawn, untilPlayable, openTool } from './helpers';
import { hooks } from './ui';
import { MINI_GAME_RULES } from '../../src/content/mini-game-rules';

async function openWindow(page: Page, grid: Record<string, unknown>, industrial = false) {
  const room = fixtureRoom('salles/focus') as { entities: { id: string; mechanism?: Record<string, unknown> }[] } & { title: string };
  const screen = room.entities.find(entity => entity.id === 'terminal')!;
  if (industrial) Object.assign(screen, { model: 'arcade-cabinet', size: [0.472, 0.345, 0.282], position: [-1.4, 0.1725, -0.6] });
  screen.mechanism = { ...screen.mechanism, prompt: 'Battre la machine', grid };
  await openTestRoom(page, room, { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await untilDrawn(page);
  await page.keyboard.press('e');
  const window = page.getByRole('dialog', { name: 'Terminal de la salle' });
  await expect(window).toBeVisible();
  return { window, canvas };
}

test('fenêtre commune : type, taille et couleurs de l’auteur, croix et Fermer, Échap', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window, canvas } = await openWindow(page, { game: 'paddle', size: 3, seed: 5, window: { frame: 'arcade', size: 'large', background: '#000000', accent: '#ff8800' } });
  await expect(window).toHaveClass(/mg-frame-arcade/);
  await expect(window).toHaveClass(/mg-size-large/);
  await expect(window.locator('h2')).toHaveText('Battre la machine');
  // MJ-3 (answer 563): the world waits while the game is open.
  await expect(canvas).toHaveAttribute('data-world-held', 'true');
  const board = window.locator('canvas[data-mini-game="paddle"]');
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  // The cross is at the top right, « Fermer » at the bottom right.
  const box = (await window.boundingBox())!;
  const cross = (await window.getByRole('button', { name: 'Quitter le mini-jeu' }).boundingBox())!;
  const close = (await window.getByRole('button', { name: 'Fermer' }).boundingBox())!;
  expect(cross.x + cross.width).toBeGreaterThan(box.x + box.width - 40);
  expect(cross.y).toBeLessThan(box.y + 40);
  expect(close.x + close.width).toBeGreaterThan(box.x + box.width - 40);
  expect(close.y + close.height).toBeGreaterThan(box.y + box.height - 40);
  // A click starts the game; the robot does not drive while it is played.
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  const before = await canvas.getAttribute('data-robot-position');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowUp');
  expect(await canvas.getAttribute('data-robot-position')).toBe(before);
  await expect(window.locator('.mg-status')).toContainText('Vous 0');
  await window.getByRole('button', { name: 'Quitter le mini-jeu' }).click();
  await expect(window).toBeHidden();
  // E opens it again; Échap closes it.
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(window).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(window).toBeHidden();
  await expect(canvas).toHaveAttribute('data-world-held', 'false');
});

test('MJ-3 : le labyrinthe se joue au clavier, le monde continue si l’auteur le veut', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window, canvas } = await openWindow(page, { game: 'maze', size: 3, seed: 7, live: true });
  const board = window.locator('canvas[data-mini-game="maze"]');
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  expect(await canvas.getAttribute('data-world-held')).not.toBe('true');
  await page.keyboard.press('Space');
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  // From the top left corner, east or south is open (a perfect maze reaches every cell).
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(board).toHaveAttribute('data-mini-status', /^Pas : [12]$/);
});

test('Lab : la borne d’arcade de Mini-jeux choisit son jeu par icône, se règle et s’essaie dans sa fenêtre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, legacyCabinetRoom(), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model="prefab:arcade-cabinet"]')).toBeVisible();
  const screen = side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' });
  await screen.click();
  // MJ-12: one cabinet; its game is chosen by icon (the name on hover), the sheet follows it.
  await expect(page.locator('[data-grid-settings="paddle"]')).toBeVisible();
  await page.locator('[data-grid-settings] [data-grid-game="bricks"]').click();
  await expect(page.locator('[data-grid-settings="bricks"]')).toBeVisible();
  await expect(page.locator('[data-grid-settings] [data-grid-game="bricks"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-grid-settings] [data-grid-game="bricks"]')).toHaveAttribute('title', /Briques/);
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Briques moyen' })).toBeVisible();
  await page.locator('[data-grid-settings] [data-grid-game="paddle"]').click();
  const sheet = page.locator('[data-grid-settings="paddle"]');
  await expect(sheet).toBeVisible();
  await sheet.locator('[data-grid-size]').selectOption({ label: 'Expert' });
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes expert' })).toBeVisible();
  // MJ-10: a theme sets the window's type and colours in one click; the window's fold names it.
  await expect(page.locator('[data-grid-settings] [data-mini-advanced]')).not.toHaveAttribute('open');
  const fold = page.locator('[data-grid-settings] [data-mini-window-fold]');
  await expect(fold).not.toHaveAttribute('open');
  await fold.locator('> summary').click();
  await page.locator('[data-grid-settings] [data-mini-theme="tablet"]').click();
  await expect(fold.locator('> summary')).toHaveText('Fenêtre du jeu · Tablette claire');
  await expect(page.locator('[data-grid-settings] [data-mini-theme="tablet"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-grid-settings] [data-mini-window="size"]').selectOption({ label: 'Petite' });
  await expect(page.locator('[data-grid-settings] [data-mini-window="frame"]')).toHaveValue('tablet');
  await page.locator('[data-grid-settings] [data-mini-trial]').click();
  const window = page.getByRole('dialog', { name: 'Borne d’arcade' });
  await expect(window).toHaveClass(/mg-frame-tablet/);
  await expect(window).toHaveClass(/mg-size-small/);
  await expect(window.locator('.mg-trial')).toHaveText('Essai : gagner ne change rien au niveau.');
  await expect(window.locator('canvas[data-mini-game="paddle"]')).toHaveAttribute('data-mini-phase', 'ready');
  await window.getByRole('button', { name: 'Fermer' }).click();
  await expect(window).toBeHidden();
});

test('MJ-3 : une borne multi-jeux propose ses jeux, « Autres jeux » y revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window } = await openWindow(page, { game: 'paddle', size: 3, seed: 7, choice: ['maze', 'paddle', 'detector'] });
  await expect(window.locator('[data-mini-choice]')).toHaveCount(3);
  await expect(window.locator('[data-mini-menu]')).toBeDisabled();
  await window.locator('[data-mini-choice="maze"]').click();
  await expect(window.locator('canvas[data-mini-game="maze"]')).toBeVisible();
  await window.locator('[data-mini-menu]').click();
  await window.locator('[data-mini-choice="detector"]').click();
  await expect(window.locator('canvas[data-mini-game="detector"]')).toBeVisible();
});

test('MJ-5 : P met en pause un jeu d’arcade, un clic le reprend', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window } = await openWindow(page, { game: 'dodge', size: 3, seed: 7 });
  const board = window.locator('canvas[data-mini-game="dodge"]');
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  await page.keyboard.press('p');
  await expect(board).toHaveAttribute('data-mini-paused', 'true');
  const status = await board.getAttribute('data-mini-status');
  await page.waitForTimeout(1200);
  expect(await board.getAttribute('data-mini-status')).toBe(status);
  await board.click();
  await expect(board).toHaveAttribute('data-mini-paused', 'false');
  await expect(board).not.toHaveAttribute('data-mini-status', status!);
});

test('MJ-6 : deux échecs proposent « Plus facile », qui baisse le niveau', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Cibles, one miss allowed: lost within seconds without a click on a target.
  const { window } = await openWindow(page, { game: 'target', size: 5, seed: 7, lives: 1 });
  const board = window.locator('canvas[data-mini-game="target"]');
  const easier = window.locator('[data-mini-easier]');
  for (let round = 0; round < 2; round++) {
    await expect(easier).toBeHidden();
    // A click far in a corner starts the game (and would miss a target).
    // JEUX-4: once lost, only « Rejouer » starts again.
    if (round) {
      await board.click({ position: { x: 2, y: 2 } });
      await expect(board).toHaveAttribute('data-mini-phase', 'lost');
      await window.locator('[data-mini-go]').click();
      await expect(board).toHaveAttribute('data-mini-phase', 'play');
    } else await board.click({ position: { x: 2, y: 2 } });
    await expect(board).toHaveAttribute('data-mini-phase', 'lost', { timeout: 15_000 });
    await expect(window.locator('[data-mini-card="lost"]')).toBeVisible();
  }
  // MJ-7: a lost game plays its sound (the game's sounds are on by default).
  await expect(page.locator('body')).toHaveAttribute('data-mini-beep', 'lose');
  await expect(easier).toBeVisible();
  await easier.click();
  await expect(easier).toBeHidden();
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
});

test('MJ-8 : Caisses se joue au clavier et U annule, Tunnel démarre au clic', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window } = await openWindow(page, { game: 'crates', size: 4, seed: 3, choice: ['crates', 'tunnel'] });
  await window.locator('[data-mini-choice="crates"]').click();
  const crates = window.locator('canvas[data-mini-game="crates"]');
  await crates.focus();
  await page.keyboard.press('Space');
  await expect(crates).toHaveAttribute('data-mini-phase', 'play');
  // Some of the four directions move the probe: each move is counted, U counts its undo too.
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) await page.keyboard.press(key);
  await expect(crates).toHaveAttribute('data-mini-status', /Coups : [1-9]/);
  // MJ-9: a game won before (a record in this browser) is marked in the list.
  await page.evaluate(() => localStorage.setItem('agi-r.mini-records', JSON.stringify({ 'tunnel:1:::': 12.5 })));
  await window.locator('[data-mini-menu]').click();
  await expect(window.locator('[data-mini-choice="tunnel"]')).toHaveAttribute('data-mini-won', '');
  await expect(window.locator('[data-mini-choice="crates"]')).not.toHaveAttribute('data-mini-won');
  await window.locator('[data-mini-choice="tunnel"]').click();
  const tunnel = window.locator('canvas[data-mini-game="tunnel"]');
  await tunnel.click();
  await expect(tunnel).toHaveAttribute('data-mini-phase', 'play');
  await expect(window.locator('.mg-status')).toContainText('Tenir');
});

test('ARC-00 : retour, choix rapides, fermeture et 50 démontages', async ({ page }) => {
  test.setTimeout(180_000);
  const { window: panel, canvas } = await openWindow(page, { game: 'maze', size: 3, seed: 7, choice: ['maze', 'paddle', 'detector', 'snake', 'bricks'] });
  const choose = (game: string) => panel.locator(`[data-mini-choice="${game}"]`).click();
  const menu = panel.locator('[data-mini-menu]');
  let unblock!: () => void;
  const blocked = new Promise<void>(resolve => { unblock = resolve; });
  await page.route(/\/(maze|paddle)-[^/]+\.js$/, async route => { await blocked; await route.continue(); });
  const first = page.waitForRequest(/\/maze-.*\.js$/);
  await choose('maze');
  await first;
  await menu.click();
  const second = page.waitForRequest(/\/paddle-.*\.js$/);
  await choose('paddle');
  await second;
  await menu.click();
  await choose('detector');
  await expect(panel.locator('[data-mini-game="detector"]')).toBeFocused();
  const complete = Promise.all(['maze', 'paddle'].map(name => page.waitForEvent('requestfinished', request => request.url().includes('/' + name + '-'))));
  unblock();
  await complete;
  await menu.click();
  await expect(panel.locator('[data-mini-choice="maze"]')).toBeFocused();
  const result = await panel.evaluate(async dialog => {
    const button = (selector: string) => dialog.querySelector<HTMLButtonElement>(selector)!;
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const old: HTMLCanvasElement[] = [];
    for (let i = 0; i < 50; i++) {
      button('[data-mini-choice="paddle"]').click();
      while (!dialog.querySelector('canvas')) await frame();
      const board = dialog.querySelector('canvas')!;
      board.dispatchEvent(new PointerEvent('pointerdown'));
      old.push(board);
      button('[data-mini-menu]').click();
    }
    await frame();
    return old.filter(board => !board.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', cancelable: true }))).length;
  });
  expect(result).toBe(0);
  await page.route(/\/snake-[^/]+\.js$/, route => route.abort());
  await choose('snake');
  const retry = panel.getByRole('button', { name: 'Réessayer' });
  await expect(retry).toBeFocused();
  await retry.click();
  await expect(retry).toBeFocused();
  await menu.click();
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/bricks-[^/]+\.js$/, async route => { await wait; await route.continue(); });
  const request = page.waitForRequest(/\/bricks-.*\.js$/);
  await choose('bricks');
  await request;
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  const finished = page.waitForEvent('requestfinished', req => req.url().includes('/bricks-'));
  release();
  await finished;
  await expect(panel).toHaveCount(0);
  await expect(canvas).toBeFocused();
  await expect(canvas).toHaveAttribute('data-world-held', 'false');
});

test('ARC-01 · Classifier valide le vrai terminal après six décisions', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window } = await openWindow(page, { game: 'classifier', generation: 'g3', size: 7, seed: 19 });
  const board = window.locator('canvas[data-mini-game="classifier"]');
  const round = classifierRound(4, 19);
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  for (const [n, card] of round.trials.entries()) {
    await board.press(accepts(round.rule, card) ? 'a' : 'r');
    await expect(board).toHaveAttribute('data-mini-status', new RegExp((n + 1) + '/6 · Bilan'));
    await board.press('Enter');
    if (n < 5) await expect(board).toHaveAttribute('data-mini-status', new RegExp((n + 2) + '/6 · À trier'));
  }
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
  await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
});

for (const { generation, game, other } of [...diagnostics, { generation: 'g2', game: 'relay-bench', other: 'pipes' }]) {
  test('ARC-06 · menu joueur, victoire et record de ' + game, async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    const { window, canvas } = await openWindow(page, { game: other, generation, choice: [other, game], size: 7, seed: 19 }, game === 'relay-bench');
    await expect(window.locator('[data-mini-choice]')).toHaveCount(2);
    await window.locator(`[data-mini-choice="${game}"]`).click();
    await solveDiagnostic(window.locator(`canvas[data-mini-game="${game}"]`), game, 4, 19);
    await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem('agi-r.mini-records') ?? '{}')[key], game + ':4::')).toEqual(expect.any(Number));
    await page.keyboard.press('Escape');
    await expect(canvas).toHaveAttribute('data-world-held', 'false');
  });
}

for (const game of logicGames) {
  test('ARC-02 G0 · victoire joueur et record historique de ' + game, async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    const { window, canvas } = await openWindow(page, { game: 'lights', generation: 'g0', choice: ['lights', ...logicGames], size: 2, seed: 19 });
    await window.locator(`[data-mini-choice="${game}"]`).click();
    await solveLogic(window.locator(`canvas[data-mini-game="${game}"]`), game, 19);
    await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
    const record = game === 'sliding' ? 'sliding:2:19:moves' : game + ':-1::';
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem('agi-r.mini-records') ?? '{}')[key], record)).toEqual(expect.any(Number));
    await page.keyboard.press('Escape');
    await expect(canvas).toHaveAttribute('data-world-held', 'false');
  });
}

for (const game of firstArcade) {
  test('ARC-02 G1 · victoire et record de ' + game, async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    const seed = game === 'target' ? 11 : 19;
    const { window, canvas } = await openWindow(page, { game: 'paddle', generation: 'g1', choice: ['paddle', ...firstArcade], size: 2, seed, goal: 1 });
    await window.locator(`[data-mini-choice="${game}"]`).click();
    await solveArcade(page, window.locator(`canvas[data-mini-game="${game}"]`), game, false);
    await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem('agi-r.mini-records') ?? '{}')[key], game + ':-1::1')).toEqual(expect.any(Number));
    await page.keyboard.press('Escape');
    await expect(canvas).toHaveAttribute('data-world-held', 'false');
  });
}

for (const game of ['snake', 'dodge'] as const) {
  test('G1 action · victoire et retour au monde de ' + game, async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    const { window, canvas } = await openWindow(page, { game, generation: 'g1', size: 2, seed: 11, goal: 1 });
    const board = window.locator(`canvas[data-mini-game="${game}"]`);
    await expect(board).toBeFocused();
    await board.press('Space');
    await expect(board).toHaveAttribute('data-mini-phase', 'won');
    await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem('agi-r.mini-records') ?? '{}')[key], game + ':-1::1')).toEqual(expect.any(Number));
    await page.keyboard.press('Escape');
    await expect(canvas).toHaveAttribute('data-world-held', 'false');
  });
}

test('G2 industrie · victoire et retour au monde de Caisses', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const model = page.waitForResponse(response => /arcade-g2[^/]*\.glb/.test(response.url()));
  const { window, canvas } = await openWindow(page, { game: 'crates', generation: 'g2', size: 2, seed: 3001 }, true);
  expect((await model).ok()).toBe(true);
  const board = window.locator(`canvas[data-mini-game="crates"]`);
  await expect(board).toBeFocused();
  await board.press('Space');
  await board.press('ArrowUp');
  await board.press('ArrowUp');
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
  await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem('agi-r.mini-records') ?? '{}')[key], 'crates:-1::')).toEqual(expect.any(Number));
  await page.keyboard.press('Escape');
  await expect(canvas).toHaveAttribute('data-world-held', 'false');
});

test('JEUX-4 : la carte montre la règle et les commandes, le bouton pause la rappelle, gagner propose de continuer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { window, canvas } = await openWindow(page, { game: 'crates', generation: 'g2', size: 2, seed: 3001 }, true);
  const board = window.locator('canvas[data-mini-game="crates"]');
  const card = window.locator('[data-mini-card]');
  await expect(card).toHaveAttribute('data-mini-card', 'ready');
  await expect(card).toContainText(MINI_GAME_RULES.crates.rule);
  await expect(card.locator('kbd')).toHaveText(['←', '↑', '↓', '→', 'U']);
  await card.locator('[data-mini-go]').click();
  await expect(card).toHaveCount(0);
  await expect(board).toBeFocused();
  // Drawn finer than its drawing size, a tap still lands on the right cell.
  await expect.poll(() => board.evaluate((element: HTMLCanvasElement) => element.width)).toBe(960);
  await window.locator('[data-mini-help]').click();
  await expect(board).toHaveAttribute('data-mini-paused', 'true');
  await expect(card).toHaveAttribute('data-mini-card', 'pause');
  await card.locator('[data-mini-go]').click();
  await expect(board).toHaveAttribute('data-mini-paused', 'false');
  // No arrow buttons with a mouse.
  await expect(window.locator('[data-mini-pad]')).toHaveCount(0);
  await board.press('ArrowUp');
  await expect(window.locator('.mg-status')).toHaveText('Caisses : 0 / 1 · Coups : 1');
  await board.press('ArrowUp');
  await expect(card).toHaveAttribute('data-mini-card', 'won');
  await card.locator('[data-mini-next]').click();
  await expect(window).toBeHidden();
  await expect(canvas).toHaveAttribute('data-world-held', 'false');
});

for (const [name, viewport] of [['debout', { width: 390, height: 844 }], ['couché', { width: 844, height: 390 }]] as const) {
  test.describe('téléphone ' + name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test('JEUX-4 : le jeu prend tout l’écran, les flèches se jouent au doigt', async ({ page }) => {
      test.setTimeout(process.env.CI ? 180_000 : 90_000);
      // Upright, the game first asks to turn the phone: this player goes on upright.
      await page.addLocatorHandler(page.locator('[data-touch-upright]'), button => button.click());
      const { window } = await openWindow(page, { game: 'crates', generation: 'g2', size: 2, seed: 3001 }, true);
      const board = window.locator('canvas[data-mini-game="crates"]');
      const box = (await window.boundingBox())!;
      expect([Math.round(box.width), Math.round(box.height)]).toEqual([viewport.width, viewport.height]);
      await window.locator('[data-mini-go]').tap();
      await expect(board).toHaveAttribute('data-mini-phase', 'play');
      const up = window.locator('[data-mini-key="ArrowUp"]');
      await up.tap();
      await expect(board).toHaveAttribute('data-mini-status', /Coups : 1$/);
      await window.locator('[data-mini-key="u"]').tap();
      await expect(board).toHaveAttribute('data-mini-status', /Coups : 2$/);
      // A tap on an arrow does not take the keyboard from the board: the game is not paused.
      await expect(board).toBeFocused();
      await up.tap();
      await up.tap();
      await expect(window.locator('[data-mini-card="won"]')).toBeVisible();
      await window.locator('[data-mini-next]').tap();
      await expect(window).toBeHidden();
    });
  });
}
