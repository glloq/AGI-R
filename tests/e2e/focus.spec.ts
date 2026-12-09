// Panneaux d'interaction focalisés (docs/22).
import { expect, test, type Page } from '@playwright/test';
import { face, faceTowards, fixtureRoom, goTo, openTestRoom, untilPlayable } from './helpers';

const panel = (page: Page, name: string) => page.getByRole('dialog', { name });

async function openScene(page: Page, clock = false) {
  if (clock) {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-01T12:00:01Z'));
  }
  await openTestRoom(page, fixtureRoom('salles/focus'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    if (clock) await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  return canvas;
}

test('règle la manivelle au clavier, passe au levier avec Tab et rend la conduite avec Échap', async ({ page }) => {
  const canvas = await openScene(page);
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toHaveText('Cible 1/3 (Tab) · E · Manivelle à huit crans');
  await page.keyboard.press('e');
  const crank = panel(page, 'Manivelle à huit crans');
  const dial = crank.getByRole('slider', { name: 'Cran de Manivelle à huit crans' });
  await expect(dial).toBeFocused();
  await expect(dial).toHaveAttribute('aria-valuetext', 'Cran 1 sur 8 · 0°');
  // Straight to the fourth step, then one back: no full turn.
  await page.keyboard.press('4');
  await expect(trace).toContainText('crank-lamp · actif');
  await page.keyboard.press('ArrowLeft');
  await expect(trace).toContainText('crank-lamp · inactif');
  await expect(dial).toHaveAttribute('aria-valuetext', 'Cran 3 sur 8 · 90°');
  await page.keyboard.press('ArrowRight');
  await expect(trace).toContainText('crank-lamp · actif');
  // The view rests while the panel is open and nothing moves: no extra frames for the panel.
  await expect(canvas).toHaveAttribute('data-render-state', 'idle', { timeout: 10_000 });
  await page.keyboard.press('Escape');
  await expect(crank).toHaveCount(0);
  await expect(canvas).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(status).toHaveText('Cible 2/3 (Tab) · E · Levier à trois crans');
  await expect(canvas).toBeFocused();
  await page.keyboard.press('e');
  const lever = panel(page, 'Levier à trois crans');
  await expect(lever.getByRole('slider')).toBeFocused();
  await page.keyboard.press('End');
  await expect(trace).toContainText('lever-lamp · actif');
  // E closes the panel as well.
  await page.keyboard.press('e');
  await expect(lever).toHaveCount(0);
  // Shift+Tab goes back to the crank.
  await page.keyboard.press('Shift+Tab');
  await expect(status).toHaveText('Cible 1/3 (Tab) · E · Manivelle à huit crans');
});

test('souris : clic sur l’objet dans la vue, clic sur un cran, glisser sur le cadran', async ({ page }) => {
  const canvas = await openScene(page);
  await expect(canvas).toHaveAttribute('data-target', 'crank');
  // The action button does what E does, on the target the status line names.
  await page.locator('[data-interact]').click();
  const crank = panel(page, 'Manivelle à huit crans');
  await expect(crank).toBeVisible();
  // Graduation 7 (270°), clicked directly.
  await crank.locator('.step-mark').nth(6).click({ force: true });
  await expect(crank.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Cran 7 sur 8 · 270°');
  await expect(page.locator('[data-trace]')).toContainText('crank · cran 7');
  // Drag from the top round to the right: the needle snaps to the nearest step (90°).
  const dial = await crank.locator('svg').boundingBox();
  const cx = dial!.x + dial!.width / 2;
  const cy = dial!.y + dial!.height / 2;
  await page.mouse.move(cx, cy - dial!.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(cx + dial!.width * 0.3, cy - dial!.height * 0.3, { steps: 4 });
  await page.mouse.move(cx + dial!.width * 0.4, cy, { steps: 4 });
  await page.mouse.up();
  await expect(crank.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Cran 3 sur 8 · 90°');
  await crank.getByRole('button', { name: 'Fermer' }).click();
  await expect(crank).toHaveCount(0);
  // A click on the lever in the view picks it, although the crank is nearer.
  await expect(canvas).toHaveAttribute('data-target', 'crank');
  const box = await canvas.boundingBox();
  for (let y = 0.3; y < 0.8; y += 0.04) {
    for (let x = 0.52; x < 0.72; x += 0.03) {
      await page.mouse.click(box!.x + box!.width * x, box!.y + box!.height * y);
      // The panel opens right after the click (its module is preloaded once the room plays).
      await page.waitForTimeout(60);
      if (await panel(page, 'Levier à trois crans').count()) {
        await expect(canvas).toHaveAttribute('data-target', 'lever');
        return;
      }
      if (await page.locator('dialog.focus-panel').count()) await page.keyboard.press('Escape');
    }
  }
  throw new Error('Le levier n’a pas été trouvé au clic.');
});

test('tactile : le bouton d’action et les boutons de cran suffisent', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  await openScene(page);
  await page.locator('[data-interact]').tap();
  const crank = panel(page, 'Manivelle à huit crans');
  await expect(crank).toBeVisible();
  const next = crank.getByRole('button', { name: 'Cran suivant' });
  const size = await next.boundingBox();
  expect(size!.height).toBeGreaterThanOrEqual(44);
  for (let step = 0; step < 3; step++) await next.tap();
  await expect(page.locator('[data-trace]')).toContainText('crank-lamp · actif');
  await crank.getByRole('button', { name: 'Cran précédent' }).tap();
  await expect(page.locator('[data-trace]')).toContainText('crank-lamp · inactif');
  // The panel stays inside the game view at 1366 × 768.
  const stage = await page.locator('.stage').boundingBox();
  const sheet = await crank.boundingBox();
  expect(sheet!.x + sheet!.width).toBeLessThanOrEqual(stage!.x + stage!.width + 1);
  expect(sheet!.y + sheet!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 1);
  await context.close();
});

test('terminal, console et lecture : réponse, choix de la disquette, lecture nette notée au carnet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  const canvas = await openScene(page, true);
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  // The plaque is only read: Tab twice, then E.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.clock.runFor(100);
  await expect(status).toHaveText('Cible 3/3 (Tab) · E · Lire · Plaque gravée');
  await page.keyboard.press('e');
  const plaque = panel(page, 'Plaque gravée');
  await expect(plaque).toContainText('Levier : cran haut. Manivelle : trois crans.');
  await plaque.getByRole('button', { name: 'Noter dans le carnet' }).click();
  await expect(plaque.getByRole('button', { name: 'Noté dans le carnet' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Terminal: same answer flow as before, in the panel.
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await expect(status).toContainText('E · Terminal de la salle');
  await page.keyboard.press('e');
  const terminal = panel(page, 'Terminal de la salle');
  await expect(terminal.getByLabel('Réponse')).toBeFocused();
  await terminal.getByLabel('Réponse').fill('huit');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(terminal.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await terminal.getByRole('button', { name: 'Fermer' }).click();
  // The trace follows the periodic diagnostic (every half second of game time).
  await page.clock.runFor(700);
  await expect(trace).toContainText('terminal · actif');
  // Two floppies: E picks each one up at once (a single action never opens a panel).
  await canvas.focus();
  await goTo(page, 1.0, 0.55);
  await face(page, 0, true);
  await expect(status).toContainText('E · Disquette « Accès »');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await expect(page.locator('dialog.focus-panel')).toHaveCount(0);
  await expect(status).toContainText('E · Disquette « Note »');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await expect(status).toContainText('2 modules transportés');
  // The console: power, then the second floppy chosen by name.
  await goTo(page, 1.4, -0.3);
  await face(page, 0, true);
  await expect(status).toContainText('E · Console AGI-R');
  await page.keyboard.press('e');
  const console_ = panel(page, 'Console AGI-R');
  await expect(console_.getByRole('img', { name: 'Écran de Console AGI-R' })).toBeVisible();
  await console_.getByRole('button', { name: 'Allumer' }).click();
  await page.clock.runFor(2000);
  await console_.getByRole('button', { name: 'Insérer « Note »' }).click();
  await page.clock.runFor(1500);
  await expect(console_).toContainText('Le code du terminal est sur la manivelle.');
  await expect(console_.getByRole('button', { name: 'Insérer « Accès »' })).toBeDisabled();
  await console_.getByLabel('Lecture nette (sans balayage)').check();
  await console_.getByRole('button', { name: 'Éjecter « Note »' }).click();
  await page.clock.runFor(100);
  await console_.getByRole('button', { name: 'Insérer « Accès »' }).click();
  await page.clock.runFor(1500);
  await page.clock.runFor(700);
  await expect(trace).toContainText('console · actif');
  await expect(console_).toContainText('acceptée');
  await console_.getByRole('button', { name: 'Fermer' }).click();
  // The painted note on the north wall, read sharp from a distance.
  await goTo(page, 0, -1.6);
  await face(page, 0, true);
  await expect(status).toContainText('E · Lire · Consigne murale');
  await page.keyboard.press('e');
  const note = panel(page, 'Consigne murale');
  await expect(note).toContainText('Tab passe à la cible suivante.');
  await expect(note.getByRole('img', { name: 'Consigne murale' })).toBeVisible();
  await note.getByRole('button', { name: 'Noter dans le carnet' }).click();
  await page.keyboard.press('Escape');
  // Driving from the view closes the panel.
  await page.keyboard.press('e');
  await expect(note).toBeVisible();
  await canvas.focus();
  await page.keyboard.down('s');
  await page.clock.runFor(100);
  await page.keyboard.up('s');
  await expect(note).toHaveCount(0);
});

test('crans et codes : sélecteur choisi par son nom, code tapé au clavier (SN-3)', async ({ page }) => {
  // The paused clock drives the loading too: more wall time on a loaded runner, not more ticks.
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.clock.install({ time: new Date('2026-12-02T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-02T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/crans'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  const trace = page.locator('[data-trace]');
  /** The trace is written at the render cadence: the paused clock runs while waiting. */
  const traced = (text: string) => expect.poll(async () => {
    await page.clock.runFor(100);
    return trace.textContent();
  }).toContain(text);
  // The rotary selector: its panel names its positions; « Rapide » lights the lamp.
  await goTo(page, -2, 0.95);
  await faceTowards(page, -2, 0.4, 'Sélecteur de vitesse');
  await page.keyboard.press('e');
  const selector = panel(page, 'Sélecteur de vitesse');
  await expect(selector.getByRole('radio')).toHaveText(['1. Arrêt', '2. Lent', '3. Rapide']);
  await selector.getByRole('radio', { name: '3. Rapide' }).click();
  await page.clock.runFor(200);
  await expect(selector.getByRole('radio', { name: '3. Rapide' })).toHaveAttribute('aria-checked', 'true');
  await traced('selector · cran 3');
  await traced('fast-lamp · actif');
  await page.keyboard.press('Escape');
  await expect(selector).toHaveCount(0);
  // The keypad: digits typed on the keyboard, a code too long refused, then Enter confirms.
  await goTo(page, 2, 0.35);
  await faceTowards(page, 2, -0.2, 'Clavier du coffre');
  await page.keyboard.press('e');
  const keypad = panel(page, 'Clavier du coffre');
  await expect(keypad.locator('.focus-keypad-display')).toHaveText('—');
  for (const key of ['4', '1', '7', '9']) await page.keyboard.press(key);
  await expect(keypad.locator('.focus-keypad-display')).toHaveText('417');
  await expect(keypad).toContainText('3 chiffre(s) au plus.');
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await expect(keypad).toContainText('Nombre envoyé : 417');
  await traced('safe · actif');
});
