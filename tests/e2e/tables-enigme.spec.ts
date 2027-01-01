import { expect, test, type Locator, type Page } from '@playwright/test';
import { gears } from '../../src/content/tables/gears';
import { TABLE_KINDS, type CycleMachine, type TableKind } from '../../src/content/tables/kinds';
import { TABLE_WORDS } from '../../src/content/tables/words';
import { ROOM_SCHEMA_VERSION, face, untilDrawn, fixtureRoom, goTo, openTestRoom, openTool, selectEntity, untilPlayable } from './helpers';
import { TABLE_RULES as RULES } from '../tables-kit';
import { hooks } from './ui';

// Lot TABLES-1 (docs/194): the eleven puzzle tables, played with the mouse in the
// Lab and in a level. The places come from the board itself (`data-table-slots`, `data-table-kinds`).

/** A point of the board on the page: the canvas is drawn « contain » in its box. */
async function pointer(board: Locator) {
  const box = (await board.boundingBox())!;
  const scale = Math.min(box.width / 860, box.height / 500);
  return ([x, y]: readonly [number, number]): [number, number] => [box.x + (box.width - 860 * scale) / 2 + x * scale, box.y + (box.height - 500 * scale) / 2 + y * scale];
}
const places = (value: string | null) => (value ?? '').split(';').filter(Boolean).map(item => item.split(':').at(-1)!.split(',').map(Number) as [number, number]);

/** Lays the solution of a table with the mouse: each piece clicked in the drawer then on its place, turned by clicking it again. */
async function solve(page: Page, board: Locator, kind: TableKind, level: number, seed: number, drag = false, cycle?: CycleMachine) {
  const puzzle = RULES[kind].draw(level, seed, cycle), at = await pointer(board);
  const slots = places(await board.getAttribute('data-table-slots'));
  const kinds = (await board.getAttribute('data-table-kinds'))!.split(';').map(item => item.split(':')[0]!);
  const drawer = places(await board.getAttribute('data-table-kinds'));
  let first = drag;
  // What is already on the board (a table opened again) stays there.
  const laid = (await board.getAttribute('data-table-at'))!.split(',').map(Number);
  for (const [tile, slot] of puzzle.solution.at.entries()) {
    if (slot < 0 || laid[tile] === slot) continue;
    const from = drawer[kinds.indexOf(puzzle.tiles[tile]!)]!, to = slots[slot]!;
    if (first) {
      // The first piece is dragged, the others clicked then laid.
      await page.mouse.move(...at(from));
      await page.mouse.down();
      await page.mouse.move(...at([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), { steps: 3 });
      await page.mouse.move(...at(to), { steps: 3 });
      await page.mouse.up();
      first = false;
    } else {
      await page.mouse.click(...at(from));
      await expect(board).not.toHaveAttribute('data-table-held', '-1');
      await page.mouse.click(...at(to));
    }
    await expect(board).toHaveAttribute('data-table-held', '-1');
    // Taken then laid again on its own place, a piece turns.
    for (let turn = 0; turn < puzzle.solution.turn[tile]!; turn++) {
      await page.mouse.click(...at(to));
      await page.mouse.click(...at(to));
    }
  }
  return puzzle;
}

test('Lab : poser une table d’énigme, choisir chacune des onze, la monter à la souris', async ({ page }) => {
  test.setTimeout(process.env.CI ? 420_000 : 240_000);
  await page.goto('studio/?page=studio&scene=vide&edit=1');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'minigame');
  await left.locator('[data-equipment-model="prefab:table-optics"]').press('Enter');
  const sheet = page.locator('[data-table-settings]'), start = sheet.locator('[data-table-start]');
  await expect(start).toHaveText(/^Au départ : \d+ pièces au tiroir, \d+ suffi/);
  // The title follows the table chosen while the author has not written his own.
  await expect(sheet.locator('textarea').first()).toHaveValue(TABLE_WORDS.optics.prompt);
  await sheet.locator('[data-table-solution]').click();
  await expect(start).toHaveText(/^Une solution : /);
  await sheet.locator('[data-table-solution]').click();
  for (const [index, kind] of TABLE_KINDS.entries()) {
    const level = index % 3;
    await sheet.locator('[data-table-kind]').selectOption(kind);
    await sheet.locator('[data-table-level]').selectOption(String(level));
    await expect(sheet.locator('textarea').first()).toHaveValue(TABLE_WORDS[kind].prompt);
    await expect(start).toHaveText(/^Au départ : /);
    await sheet.locator('[data-mini-trial]').click();
    const window = page.locator(`.mini-game-window[data-mini-game-window="table-${kind}"]`);
    const board = window.locator(`canvas[data-mini-game="table-${kind}"]`);
    await expect(board).toHaveAttribute('data-table-solved', 'false');
    // The mirror box: a letter of the edge shoots a ray, which adds its line to the result.
    if (kind === 'mirror-box') {
      const at = await pointer(board);
      await page.mouse.click(...at(places(await board.getAttribute('data-table-extras'))[0]!));
      await expect(board).toHaveAttribute('data-table-marks', '0');
      await expect(board).toHaveAttribute('data-table-right', /\/1$/);
    }
    const puzzle = await solve(page, board, kind, level, 1, index % 2 === 0);
    await expect(board, kind).toHaveAttribute('data-table-at', puzzle.solution.at.join(','));
    await expect(board, kind).toHaveAttribute('data-table-turn', puzzle.solution.turn.join(','));
    await expect(board, kind).toHaveAttribute('data-table-solved', 'true');
    await expect(window.locator('.mg-status')).toContainText('Table juste');
    await window.locator('.mg-close').click();
    await expect(window).toHaveCount(0);
  }
  // One undo gives the table before back.
  await page.locator('[data-edit-undo]').click();
  await expect(sheet.locator('[data-table-level]')).not.toHaveValue(String((TABLE_KINDS.length - 1) % 3));
});

test('Lab : au clavier, prendre une pièce, la poser, la tourner, la retirer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('studio/?page=studio&scene=vide&edit=1');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'minigame');
  await left.locator('[data-equipment-model="prefab:table-mirror-box"]').press('Enter');
  await expect(page.locator('[data-table-settings] [data-table-kind]')).toHaveValue('mirror-box');
  await page.locator('[data-table-settings] [data-mini-trial]').click();
  const board = page.locator('.mini-game-window canvas[data-mini-game="table-mirror-box"]');
  await expect(board).toHaveAttribute('data-table-at', '-1,-1,-1');
  await board.focus();
  // The first arrow goes to the drawer; Enter takes a mirror. Up: a letter of the edge, then the cell above it; Enter lays it.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(board).toHaveAttribute('data-table-held', '0');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(board).toHaveAttribute('data-table-at', /^\d+,-1,-1$/);
  await expect(board).toHaveAttribute('data-table-turn', '0,0,0');
  await page.keyboard.press('r');
  await expect(board).toHaveAttribute('data-table-turn', '1,0,0');
  // Échap first puts back what is in hand, and leaves the window open.
  await page.keyboard.press('Enter');
  await expect(board).toHaveAttribute('data-table-held', '0');
  await page.keyboard.press('Escape');
  await expect(board).toHaveAttribute('data-table-held', '-1');
  await page.keyboard.press('Delete');
  await expect(board).toHaveAttribute('data-table-at', '-1,-1,-1');
  await expect(page.locator('.mini-game-window')).toHaveCount(1);
});

test('en jeu : la table s’ouvre avec E, garde son montage, donne son signal et montre ses pièces en 3D', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/focus') as { entities: { id: string; mechanism?: Record<string, unknown> }[] } & { title: string };
  const screen = room.entities.find(entity => entity.id === 'terminal')!;
  Object.assign(screen, { model: 'logic-table' });
  screen.mechanism = { ...screen.mechanism, prompt: TABLE_WORDS.gears.prompt, table: { kind: 'gears', level: 1, seed: 1 } };
  await openTestRoom(page, room, { start: 'sandbox' });
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await view.focus();
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await untilDrawn(page);
  await page.keyboard.press('e');
  const window = page.locator('.mini-game-window[data-mini-game-window="table-gears"]');
  const board = window.locator('canvas[data-mini-game="table-gears"]');
  await expect(board).toHaveAttribute('data-table-solved', 'false');
  const puzzle = gears.draw(1, 1), at = await pointer(board);
  const slots = places(await board.getAttribute('data-table-slots')), drawer = places(await board.getAttribute('data-table-kinds'));
  const kinds = (await board.getAttribute('data-table-kinds'))!.split(';').map(item => item.split(':')[0]!);
  // One gear laid, then the window closed: the 3D table shows it, and the board is kept.
  const tile = puzzle.solution.at.findIndex(slot => slot >= 0);
  await page.mouse.click(...at(drawer[kinds.indexOf(puzzle.tiles[tile]!)]!));
  await page.mouse.click(...at(slots[puzzle.solution.at[tile]!]!));
  await window.locator('.mg-close').click();
  await expect(window).toBeHidden();
  await expect(view).toHaveAttribute('data-board', 'terminal:1 posées');
  await view.focus();
  await page.keyboard.press('e');
  await expect(board).toHaveAttribute('data-table-at', puzzle.solution.at.map((slot, other) => other === tile ? slot : -1).join(','));
  await solve(page, board, 'gears', 1, 1);
  await expect(board).toHaveAttribute('data-table-solved', 'true');
  await expect(window).toHaveAttribute('data-mini-game-solved', 'true');
  await expect(window.locator('[data-grid-restart]')).toBeDisabled();
  // Closed: the 3D table has its lamp on, and every gear on its shaft.
  await window.locator('.mg-close').click();
  await expect(window).toBeHidden();
  await expect(view).toHaveAttribute('data-indicators-lit', /terminal/);
  await expect(view).toHaveAttribute('data-board', `terminal:${puzzle.solution.at.filter(slot => slot >= 0).length} posées`);
});

test('Lab : « + Table Grafcet » sur la fiche d’une perceuse, son cycle à écrire, retiré du même bouton', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = { schemaVersion: ROOM_SCHEMA_VERSION, id: 'perceuse', title: 'Perceuse', spawn: [0, 0, 4], links: [], entities: [
    { id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [12, 0.1, 12], color: '#888888', solid: true },
    { id: 'tapis', label: 'Tapis', position: [0, 0.4, 0], size: [5, 0.2, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } },
    { id: 'perceuse', label: 'Perceuse', position: [0, 0.9, 0], size: [0.9, 1.8, 1.1], color: '#4f8f6b', solid: true, model: 'part-drill', mechanism: { type: 'part-station', seconds: 2, mark: 'hole' } },
  ] };
  await openTestRoom(page, room, { edit: true });
  await selectEntity(page, 'perceuse');
  await page.locator('[data-fittings="perceuse"] > summary').click();
  const add = page.locator('[data-add-table]');
  await add.click();
  await expect(add).toHaveAttribute('aria-pressed', 'true');
  await selectEntity(page, 'grafcet-perceuse');
  const sheet = page.locator('[data-table-settings]');
  await expect(sheet.locator('[data-table-cycle]')).toHaveValue('part-drill');
  await expect(sheet.locator('textarea').first()).toHaveValue('Écrire le cycle de la perceuse');
  // What it starts is one of its links, as for any puzzle (docs/246).
  await expect(page.locator('[data-connection-target="perceuse"]')).toContainText('Met en marche');
  await sheet.locator('[data-mini-trial]').click();
  const window = page.locator('.mini-game-window[data-mini-game-window="table-grafcet"]'), board = window.locator('canvas[data-mini-game="table-grafcet"]');
  await solve(page, board, 'grafcet', 1, 1, false, 'part-drill');
  await expect(board).toHaveAttribute('data-table-solved', 'true');
  await window.locator('.mg-close').click();
  // Another table has no machine; the Grafcet drawn at random neither.
  await sheet.locator('[data-table-kind]').selectOption('gears');
  await expect(sheet.locator('[data-table-cycle]')).toBeHidden();
  await sheet.locator('[data-table-kind]').selectOption('grafcet');
  await expect(sheet.locator('[data-table-cycle]')).toHaveValue('');
  await selectEntity(page, 'perceuse');
  await add.click();
  await expect(add).toHaveAttribute('aria-pressed', 'false');
});
