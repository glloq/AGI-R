// docs/200 : des gestes des niveaux 1 et 2, faits dans le Lab sans rien taper de coordonnées.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test('un conduit finit le niveau : son bout fermé reçoit « Fin du niveau »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await page.locator('[data-duct-item="conduit-1"]').click();
  await page.locator('[data-duct-pick-end="1"]').click();
  await expect(page.locator('[data-duct-finish-level]')).toHaveCount(0);
  await page.locator('[data-duct-end-kind="cap"]').click();
  await page.locator('[data-duct-finish-level="1"]').click();
  // Le point est choisi : ses réglages prennent l'inspecteur.
  await expect(page.locator('[data-field="exit-note"]')).toBeVisible();
  await expect(page.locator('[data-edit-label]')).toHaveValue(/^Fin du niveau/);
});

test('Orchestrer : la phrase d’une IA prend toute la ligne, et une mémoire se crée depuis l’action', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-mode-new]').click();
  const when = page.locator('[data-rx-picker="when"]');
  await when.locator('[data-rx-pick="level"]').click();
  const act = page.locator('[data-rx-picker="do"]');
  await when.locator('[data-rx-option]').first().click();
  await act.locator('[data-rx-pick="zia"]').click();
  const words = page.locator('textarea[data-key="do.0.text"]');
  await expect(words).toBeFocused();
  const low = (await words.boundingBox())!.height;
  await words.fill('Test un : le tri. La machine vous confie une pièce, vous la poussez dans un trou de la même forme. Conseillé dès dix-huit mois, sous surveillance.');
  expect((await words.boundingBox())!.height).toBeGreaterThan(low);
  await words.press('Enter');
  await page.locator('[data-key="do.add"]').click();
  await act.locator('[data-rx-pick="memory"]').click();
  await expect(page.locator('[data-key="do.1.subject"]')).toHaveValue(/^m:/);
});

test('Orchestrer : une énigme toute prête montre ses objets, les change partout à la fois, puis se retire d’un coup', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('[data-phrase]').first()).toBeVisible({ timeout: 20_000 });
  const before = await page.locator('[data-phrase]').count();
  const models = page.locator('[data-mixed-new]');
  await models.selectOption({ label: 'Trois appuis ouvrent' });
  const puzzle = page.locator('[data-rx-puzzle]');
  await expect(puzzle).toHaveAttribute('open', '');
  await expect(page.locator('[data-phrase]')).toHaveCount(before + 2);
  const first = puzzle.locator('select').first();
  const chosen = await first.inputValue();
  const other = await first.locator('option').nth(1).getAttribute('value');
  await first.selectOption(other!);
  await expect(puzzle.locator('select').first()).toHaveValue(other!);
  expect(other).not.toBe(chosen);
  await puzzle.locator('[data-rx-puzzle-remove]').click();
  await expect(page.locator('[data-phrase]')).toHaveCount(before);
});

test('Orchestrer : sans dialogue dans le niveau, l’action en crée un et l’ouvre dans ZIA', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-mode-new]').click();
  const when = page.locator('[data-rx-picker="when"]');
  await when.locator('[data-rx-pick="level"]').click();
  await when.locator('[data-rx-option]').first().click();
  await page.locator('[data-rx-picker="do"] [data-rx-pick="dialogue"]').click();
  await expect(page.locator('[data-key="do.0.dialogue"]')).toHaveValue(/./);
  await page.locator('[data-rx-open-dialogue]').click();
  await expect(page.locator('[data-dlg-node]').first()).toBeVisible({ timeout: 20_000 });
});

test('Orchestrer : la course toute prête compte 3, 2, 1, GO, puis montre le temps restant au joueur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/reactions') as ReturnType<typeof fixtureRoom> & { entities: unknown[] };
  // The start of the run is in front of R-01: what is already on when a level starts triggers nothing.
  const mark = (id: string, label: string, x: number, z: number, deep = 0.8) => ({ id, label, position: [x, 0.5, z], size: [0.8, 1, deep], color: '#88cc88', solid: false, mechanism: { type: 'zone' } });
  await openTestRoom(page, { ...room, spawn: [0, 0, 2], entities: [...room.entities, mark('marque', 'Départ', 0, 0.9, 1.2), mark('but', 'Arrivée', 1.5, 2)] }, { atelier: 'automatiser', start: 'sandbox' });
  await expect(page.locator('[data-phrase]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-mixed-new]').selectOption({ label: 'Une course chronométrée' });
  const puzzle = page.locator('[data-rx-puzzle]');
  await expect(puzzle).toHaveAttribute('open', '');
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seenWords: string[] }).seenWords = seen;
    new MutationObserver(() => {
      const word = document.querySelector('[data-announcement-hud]:not([hidden]) .announcement-message')?.textContent;
      if (word && seen.at(-1) !== word) seen.push(word);
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  });
  await page.locator(hooks.tester).click();
  // The switch comes a few frames after the click (loading window, docs/154): a key pressed before it is lost.
  await expect(page.locator(hooks.editer)).toBeVisible({ timeout: 20_000 });
  const left = page.locator('[data-countdown-hud]');
  await expect(left).toBeHidden();
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await page.keyboard.down('w');
  // Looked at on every frame: R-01 would leave the mark between two slower looks (a false start).
  await page.waitForFunction(() => document.querySelector('[data-announcement-hud]:not([hidden]) .announcement-message')?.textContent === '3', undefined, { timeout: 20_000 });
  await page.keyboard.up('w');
  await expect(left).toBeVisible({ timeout: 30_000 });
  await expect(left).toContainText('Temps restant');
  await expect(left.locator('strong')).toHaveText(/^(20|1\d)$/);
  expect(await page.evaluate(() => (window as unknown as { seenWords: string[] }).seenWords)).toEqual(expect.arrayContaining(['3', '2', '1', 'GO !']));
});
