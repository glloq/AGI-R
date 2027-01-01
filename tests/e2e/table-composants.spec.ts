import { expect, test, type Locator } from '@playwright/test';
import { INPUT_NAMES, emptyWiring, lampPin, logicTable, solutionWiring, type Wiring } from '../../src/content/logic-table';
import { face, untilDrawn, fixtureRoom, goTo, openTestRoom, openTool, untilPlayable } from './helpers';
import { hooks } from './ui';

// Lot LOGIQUE-1 (docs/164): the components table, played with the mouse in the Lab and with the
// keyboard in a level. The places are those of src/apps/logic-table-game.ts (860 × 500).
const table = logicTable(1, 1);
const solution = solutionWiring(table);
const CHIP = [330 - 82, 330 + 82] as const;
const pinAt = (pin: number): [number, number] => {
  if (pin === lampPin(table)) return [570, 196];
  const one = table.drawer[solution.chips[pin >> 1]!] === 'not';
  return [CHIP[pin >> 1]! - 54, one ? 196 : 196 + (pin % 2 ? 18 : -18)];
};
const sourceAt = (source: number): [number, number] => source < table.inputs ? [94, 157 + source * 78] : [CHIP[source - table.inputs]! + 54, 196];
const drawerAt = (chip: number): [number, number] => [430 + (chip - (table.drawer.length - 1) / 2) * 116, 448];
const words = (wiring: Wiring) => wiring.wires.join(',');

/** A point of the board on the page: the canvas is drawn « contain » in its box. */
async function pointer(board: Locator) {
  const box = (await board.boundingBox())!;
  const scale = Math.min(box.width / 860, box.height / 500);
  return ([x, y]: readonly [number, number]): [number, number] => [box.x + (box.width - 860 * scale) / 2 + x * scale, box.y + (box.height - 500 * scale) / 2 + y * scale];
}

test('Lab : poser la table, la régler, câbler son circuit à la souris', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('studio/?page=studio&scene=vide&edit=1');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'minigame');
  await left.locator('[data-equipment-model="prefab:logic-table"]').press('Enter');
  const sheet = page.locator('[data-circuit-settings]');
  await expect(sheet.locator('[data-circuit-start]')).toHaveText(/^Au départ : 2 entrées, 3 composants au tiroir, 2 suffisent/);
  await sheet.locator('[data-circuit-solution]').click();
  await expect(sheet.locator('[data-circuit-start]')).toHaveText(/^Une solution : 1 : .+ ; 2 : /);
  await sheet.locator('[data-circuit-level]').selectOption('5');
  await expect(sheet.locator('[data-circuit-start]')).toHaveText(/ ; 5 : /);
  await sheet.locator('[data-circuit-level]').selectOption('1');
  await sheet.locator('[data-mini-trial]').click();

  const board = page.locator('.mini-game-window canvas[data-mini-game="circuit"]');
  await expect(board).toHaveAttribute('data-circuit-wires', words(emptyWiring(table)));
  const at = await pointer(board);
  const drag = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(...at(from));
    await page.mouse.down();
    await page.mouse.move(...at([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), { steps: 3 });
    await page.mouse.move(...at(to), { steps: 3 });
    await page.mouse.up();
  };
  // The first component is dragged, the second clicked then laid.
  await drag(drawerAt(solution.chips[0]!), [CHIP[0], 196]);
  await expect(board).toHaveAttribute('data-circuit-chips', `${solution.chips[0]},-1`);
  await page.mouse.click(...at(drawerAt(solution.chips[1]!)));
  await expect(board).toHaveAttribute('data-circuit-held', `chip:${solution.chips[1]}`);
  await page.mouse.click(...at([CHIP[1], 196]));
  await expect(board).toHaveAttribute('data-circuit-chips', solution.chips.join(','));
  // Every wire but the lamp's by dragging; the last one in two clicks.
  for (let pin = 0; pin < lampPin(table); pin++) if (solution.wires[pin]! >= 0) await drag(sourceAt(solution.wires[pin]!), pinAt(pin));
  await expect(board).toHaveAttribute('data-circuit-right', '0/4');
  await page.mouse.click(...at(sourceAt(solution.wires[lampPin(table)]!)));
  await page.mouse.click(...at(pinAt(lampPin(table))));
  await expect(board).toHaveAttribute('data-circuit-wires', words(solution));
  await expect(board).toHaveAttribute('data-circuit-solved', 'true');
  await expect(page.locator('.mini-game-window .mg-status')).toContainText('Circuit juste');
});

// Lot CIRCUIT-2: the author writes the result and the drawer; the sheet says whether it can be done.
test('Lab : écrire le résultat, vider puis composer le tiroir, câbler sa table', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('studio/?page=studio&scene=vide&edit=1');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'minigame');
  await left.locator('[data-equipment-model="prefab:logic-table"]').press('Enter');
  const sheet = page.locator('[data-circuit-settings]'), start = sheet.locator('[data-circuit-start]');
  await expect(sheet.locator('[data-circuit-row]').first()).toBeHidden();
  await sheet.locator('[data-circuit-mode]').selectOption('own');
  // The draw is the starting point; two inputs, then « A et B » written by hand.
  await expect(sheet.locator('[data-circuit-row]')).toHaveCount(4);
  await expect(sheet.locator('[data-circuit-level]')).toBeHidden();
  for (const [row, want] of ['0', '0', '0', '1'].entries()) {
    const button = sheet.locator(`[data-circuit-row="${row}"]`);
    if (await button.locator('b').textContent() !== want) await button.click();
    await expect(button).toHaveAttribute('aria-pressed', String(want === '1'));
  }
  // Only NON left in the drawer: impossible, said here and in « À vérifier ».
  await sheet.locator('[data-circuit-more="not"]').click();
  for (const gate of ['and', 'or', 'xor']) {
    const less = sheet.locator(`[data-circuit-less="${gate}"]`);
    while (await less.isEnabled()) await less.click();
  }
  await expect(start).toHaveText(/^Impossible/);
  await expect(sheet.locator('[data-circuit-solution]')).toBeDisabled();
  await sheet.locator('[data-circuit-fill]').click();
  await expect(start).toHaveText('Possible : 2 entrées, 1 composant au tiroir, 1 suffit.');
  await expect(sheet.locator('[data-circuit-fill]')).toBeHidden();
  // One undo gives the drawer back.
  await page.locator('[data-edit-undo]').click();
  await expect(start).toHaveText(/^Impossible/);
  await sheet.locator('[data-circuit-fill]').click();
  await sheet.locator('[data-mini-trial]').click();
  const board = page.locator('.mini-game-window canvas[data-mini-game="circuit"]');
  await expect(board).toHaveAttribute('data-circuit-chips', '-1');
  const at = await pointer(board);
  for (const point of [[430, 448], [330, 196], [94, 157], [276, 178], [94, 235], [276, 214], [384, 196], [570, 196]] as const) await page.mouse.click(...at(point));
  await expect(board).toHaveAttribute('data-circuit-solved', 'true');
});

test('en jeu : la table s’ouvre avec E, garde son circuit, se câble au clavier et active son signal', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/focus') as { entities: { id: string; mechanism?: Record<string, unknown> }[] } & { title: string };
  const screen = room.entities.find(entity => entity.id === 'terminal')!;
  // The easiest draw: one gate, one socket.
  const easy = logicTable(0, 1), gate = easy.solution[0]!.gate;
  Object.assign(screen, { model: 'logic-table' });
  screen.mechanism = { ...screen.mechanism, prompt: 'Câbler le circuit', circuit: { level: 0, seed: 1 } };
  await openTestRoom(page, room, { start: 'sandbox' });
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await view.focus();
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await untilDrawn(page);
  await page.keyboard.press('e');
  const window = page.getByRole('dialog', { name: 'Terminal de la salle' });
  const board = window.locator('canvas[data-mini-game="circuit"]');
  await expect(board).toHaveAttribute('data-circuit-chips', '-1');
  await expect(view).toHaveAttribute('data-world-held', 'true');
  await expect(board).toBeFocused();
  // The first arrow goes to the first component of the drawer; Enter takes it, up is the socket.
  for (const key of ['ArrowRight', ...Array<string>(easy.drawer.indexOf(gate)).fill('ArrowRight'), 'Enter', 'ArrowUp']) await page.keyboard.press(key);
  await expect(board).toHaveAttribute('data-circuit-held', `chip:${easy.drawer.indexOf(gate)}`);
  await page.keyboard.press('Enter');
  await expect(board).toHaveAttribute('data-circuit-chips', String(easy.drawer.indexOf(gate)));
  // Closed and opened again: the component is still there. Échap puts back what is held first.
  await page.keyboard.press('Enter');
  await expect(board).toHaveAttribute('data-circuit-held', /chip/);
  await page.keyboard.press('Escape');
  await expect(board).toHaveAttribute('data-circuit-held', '');
  await page.keyboard.press('Escape');
  await expect(window).toBeHidden();
  // CIRCUIT-3: the 3D table shows the component laid, drawn as the one object it was.
  await expect(view).toHaveAttribute('data-board', `terminal:${easy.drawer.indexOf(gate)}`);
  await view.focus();
  await page.keyboard.press('e');
  await expect(board).toHaveAttribute('data-circuit-chips', String(easy.drawer.indexOf(gate)));
  // The wires: each input to its pin, then the component to the lamp.
  const at = await pointer(board);
  const wire = async (from: [number, number], to: [number, number]) => {
    await page.mouse.click(...at(from));
    await page.mouse.click(...at(to));
  };
  await wire([94, 157], [276, 178]);
  await wire([94, 235], [276, 214]);
  await wire([384, 196], [570, 196]);
  await expect(board, INPUT_NAMES).toHaveAttribute('data-circuit-solved', 'true');
  await expect(window.locator('.mg-status')).toContainText('Circuit juste');
  await expect(window.locator('[data-grid-restart]')).toBeDisabled();
  // Closed: the 3D table has its lamp on, and its component still on its socket.
  await page.keyboard.press('Escape');
  await expect(window).toBeHidden();
  await expect(view).toHaveAttribute('data-indicators-lit', /terminal/);
  await expect(view).toHaveAttribute('data-board', `terminal:${easy.drawer.indexOf(gate)}`);
});
