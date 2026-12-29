// Lot NOTES-1 (docs/234) : les notes que les auteurs laissent dans le niveau, écrites en construisant
// ou pendant un test, jamais dans le jeu.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, point: readonly [number, number, number]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, point.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}

test('Notes d’auteur : posée dans la vue, écrite dans l’inspecteur, retrouvée, faite, retirée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('.stage canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'notes');
  const side = left.locator('[data-note-side]');
  await side.locator('[data-note-author]').fill('Ada');
  await side.locator('[data-note-author]').press('Tab');

  // One click in the view, then the words: nothing else to press.
  await page.mouse.click(...await screen(view, [2, 0, 3]));
  const text = page.locator('[data-panel="right"] [data-note-text]');
  await expect(text).toBeFocused();
  await page.keyboard.type('Changer cette porte');
  const pin = page.locator('[data-note-pin]');
  await expect(pin).toHaveCount(1);
  // A click beside keeps the words.
  await side.locator('[data-note-count]').click();
  await expect(pin).toHaveText('Changer cette porte');
  await expect(side.locator('[data-note-item]')).toContainText('Ada');

  // The pin is not in the way of the view: a right drag begun on it moves the camera.
  const onPin = async () => {
    const box = (await pin.boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const focus = await view.getAttribute('data-edit-focus');
  const [px, py] = await onPin();
  await page.mouse.move(px, py);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(px + 60, py, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  await expect(view).not.toHaveAttribute('data-edit-focus', focus!);
  // Back where it was: the places below are read on the page.
  const [bx, by] = await onPin();
  await page.mouse.move(bx, by);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(bx - 60, by, { steps: 6 });
  await page.mouse.up({ button: 'right' });

  // A click without words leaves nothing behind.
  await side.locator('[data-note-new]').click();
  await page.mouse.click(...await screen(view, [-2, 0, 3]));
  await expect(text).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(side.locator('[data-note-item]')).toHaveCount(1);

  // From its pin, with the tool put away; done, it leaves the view and stays in the list.
  await pin.click();
  await expect(text).toHaveValue('Changer cette porte');
  // Moved with one more click.
  const was = await pin.boundingBox();
  await page.locator('[data-note-move]').click();
  await page.mouse.click(...await screen(view, [-2, 0, 3]));
  await expect(page.locator('[data-note-move]')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => Math.abs((await pin.boundingBox())!.x - was!.x)).toBeGreaterThan(40);
  await page.locator('[data-note-check]').check();
  await page.keyboard.press('Escape');
  await expect(pin).toHaveCount(0);
  await side.locator('[data-note-item]').click();
  await expect(pin).toHaveCount(1);
  await page.locator('[data-note-remove]').click();
  await expect(side.locator('[data-note-item]')).toHaveCount(0);
  await page.locator('[data-edit-undo]').click();
  await expect(side.locator('[data-note-item]')).toHaveCount(1);
});

test('Notes d’auteur : écrite pendant un test avec J, elle attend dans Construire et s’annule', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'));
  const view = page.locator('.stage canvas[data-robot-model]');
  await view.focus();
  // The mouse points at the floor, away from R-01.
  const spot = await screen(view, [2, 0, 3]);
  await page.mouse.move(...spot);
  await page.keyboard.press('j');
  const card = page.locator('[data-test-note]');
  await expect(card.locator('[data-test-note-text]')).toBeFocused();
  const mark = (await page.locator('[data-test-note-mark]').boundingBox())!;
  expect(Math.hypot(mark.x - spot[0], mark.y - spot[1])).toBeLessThan(4);
  // R-01's keys are letters here.
  await page.keyboard.type('Trop sombre près de zone');
  await page.keyboard.press('Enter');
  await expect(card).toBeHidden();
  await expect(view).toBeFocused();
  // No pin over the game.
  await expect(page.locator('[data-note-pin]')).toHaveCount(0);
  // « Éditer » in the middle of a note keeps it.
  // « Noter »: the mouse is on the button, the next click says where; Échap gives up.
  await page.locator('[data-note-here]').click();
  await expect(page.locator('[data-test-note-ask]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-test-note-ask]')).toBeHidden();
  await page.locator('[data-note-here]').click();
  await expect(page.locator('[data-test-note-ask]')).toBeVisible();
  await page.mouse.click(...spot);
  await expect(card.locator('[data-test-note-text]')).toBeFocused();
  await page.keyboard.type('Encore une');
  await page.locator('[data-edit-mode]').click();
  const pin = page.locator('[data-note-pin]');
  await expect(pin).toHaveText(['Trop sombre près de zone', 'Encore une'], { timeout: 30_000 });
  await page.locator('[data-edit-undo]').click();
  await expect(pin).toHaveCount(1);
});
