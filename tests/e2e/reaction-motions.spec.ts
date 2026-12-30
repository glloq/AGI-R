// Mouvements des réactions (docs/46, ADR 0081) : départs ↓/⇉, actions Mouvement, Caméra et R-01
// dans la fiche, vue « Chronologie », et le geste demandé : sélectionner un objet, ◆ Clé, tête de
// lecture 5 s plus loin, le déplacer et le tourner dans la vue, ◆ Clé — le mouvement est écrit.
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { automationWithoutGraph, fixtureRoom, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

// « Orchestrer » opens here on « Réactions » or « Câblage » as these tests expect (it opens on « Graphe » otherwise).
test.beforeEach(({ page }) => automationWithoutGraph(page));

const shots = process.env.AGI_R_AUTO_SHOTS;
async function shot(page: Page, testInfo: { outputPath: (name: string) => string }, name: string) {
  const path = shots ? `${shots}/${name}.jpg` : testInfo.outputPath(`${name}.jpg`);
  if (shots) mkdirSync(shots, { recursive: true });
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
}
async function openReactions(page: Page, size = { width: 1440, height: 900 }) {
  await page.setViewportSize(size);
  await openTestRoom(page, fixtureRoom('salles/mouvements'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
}

test('mouvements : la fiche lit les mouvements, la chronologie les place, les clés se posent dans la vue', async ({ page }, testInfo) => {
  await openReactions(page);
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  const status = page.locator('[data-auto-message]');
  await page.locator('[data-rx-reaction="open-gate"]').click();
  await expect(sentence).toHaveText('Quand on actionne « Levier de la grille » (une seule fois par partie) : Animer « Grille » : monte de 1,1 m (2 clés, 2 s), avec : Clignotement de « Voyant de la grille » pendant 2 s, avec, 0,3 s plus tard : Jouer le son « déverrouillage », Montrer « Grille » (plan large) pendant 1,5 s, Afficher « La grille est ouverte. » en note.');

  // 1. The list: ↓ / ⇉ in front of each line, a simple mouvement set by fields.
  await expect(card.locator('[data-key="do.1.start"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-key="do.0.subject"]')).toHaveValue('mv:move');
  await expect(card.locator('[data-key="do.0.to.y"]')).toHaveValue('1.1');
  await card.locator('[data-key="do.0.seconds"]').fill('3');
  await card.locator('[data-key="do.0.seconds"]').press('Tab');
  await expect(sentence).toContainText('monte de 1,1 m (2 clés, 3 s)');
  await card.locator('[data-key="do.0.ease.bounce"]').click();
  await expect(card.locator('[data-key="do.0.ease.bounce"]')).toHaveAttribute('aria-checked', 'true');
  // The shot goes with the mouvement now: one click on its pastille.
  await card.locator('[data-key="do.3.start"]').click();
  await expect(card.locator('[data-key="do.3.start"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sentence).toContainText('avec : Montrer « Grille »');
  // A camera action offers « Prendre la main ».
  await card.locator('.rx-lock select[data-key="lock"]').first().selectOption('move');
  await expect(card.locator('[data-rx-card-of="open-gate"] .rx-options summary')).toContainText('prend la main : le déplacement');
  await shot(page, testInfo, 'mouvements-liste');

  // 2. « + action »: the families Mouvement, Caméra et R-01.
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-rx-pick="mv:turn"]').click();
  await expect(card.locator('[data-key="do.5.subject"]')).toHaveValue('mv:turn');
  await card.locator('[data-key="do.5.to.angle"]').fill('80');
  await card.locator('[data-key="do.5.to.angle"]').press('Tab');
  await card.locator('[data-key="do.5.hinge"]').selectOption('left');
  await expect(sentence).toContainText('tourne de 80°');
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-rx-pick="robot"]').click();
  await card.locator('[data-rx-option="jump"]').click();
  await expect(card.locator('[data-key="do.6.verb"]')).toHaveValue('jump');
  await expect(sentence).toContainText('R-01 saute');
  await card.locator('[data-key="do.6.remove"]').click();
  await card.locator('[data-key="do.5.remove"]').click();

  // 3. The timeline: one row per object, then the camera, sounds and texts.
  await card.locator('[data-rx-do-view="timeline"]').click();
  await expect(card.locator('[data-rx-timeline]')).toBeVisible();
  await expect(card.locator('.rx-tl-label:not(:empty)')).toHaveText(['Grille', 'Voyant de la grille', 'Caméra', 'Sons', 'Textes']);
  await expect(card.locator('[data-rx-bar]')).toHaveCount(5);
  await expect(card.locator('[data-rx-bar="2"]')).toHaveClass(/rx-diamond/);
  await shot(page, testInfo, 'mouvements-chronologie');

  // 4. The gesture of the request: the crate selected, ◆ Clé at its pose, 5 s later moved, turned, ◆ Clé.
  await selectEntity(page, 'free-crate');
  await expect(card.locator('[data-rx-key]')).toHaveText('◆ Clé sur « Caisse libre »');
  await card.locator('[data-rx-key]').click();
  await expect(status).toContainText('Clé de départ de « Caisse libre »');
  await expect(card.locator('[data-rx-timeline]')).toHaveAttribute('data-recording', '');
  await expect(card.locator('[data-rx-bar="5"]')).toHaveAttribute('data-posing', '');
  const head = Number(await card.locator('[data-key="playhead"]').inputValue());
  await card.locator('[data-key="playhead"]').fill(String(head + 5));
  await card.locator('[data-key="playhead"]').press('Tab');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  for (let step = 0; step < 4; step++) await page.keyboard.press('PageUp');
  await page.keyboard.press('Shift+R');
  await expect(status).toContainText('Pose en attente');
  await page.keyboard.press('k');
  await expect(status).toContainText('clés posées');
  await expect(card.locator('[data-rx-bar="5"] [data-rx-key-at]')).toHaveCount(2);
  await expect(card.locator('[data-rx-bar="5"]')).toHaveAttribute('title', /^Animer « Caisse libre » : monte de 0,2 m, tourne de 10° \(2 clés, 5 s\)/);
  // The crate stayed where the room puts it: the keys hold the mouvement, the room does not move.
  await shot(page, testInfo, 'mouvements-cles');
  await canvas.focus();
  await page.keyboard.press('Escape');
  await expect(card.locator('[data-rx-timeline]')).not.toHaveAttribute('data-recording', '');
  // Back to the list: the action is there, read as written.
  await card.locator('[data-rx-do-view="list"]').click();
  await expect(card.locator('[data-key="do.5.subject"]')).toHaveValue('mv:keys');
  await expect(sentence).toContainText('Animer « Caisse libre »');
  // Undo takes the keys back, then the action.
  await page.keyboard.press('Control+z');
  await expect(sentence).not.toContainText('tourne de 10°');
});

test('mouvements : 1024 × 600, la chronologie reste lisible et le menu « + action » tient', async ({ page }, testInfo) => {
  await openReactions(page, { width: 1024, height: 600 });
  await page.locator('[data-rx-reaction="present"]').click();
  const card = page.locator('[data-rx-card]');
  await card.locator('[data-rx-do-view="timeline"]').click();
  await expect(card.locator('.rx-tl-label:not(:empty)')).toHaveText(['Caméra', 'R-01', 'Textes']);
  await expect(card.locator('[data-rx-bar="0"]')).toBeVisible();
  await shot(page, testInfo, 'mouvements-1024');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('ambiance : dans « Construire », un objet reçoit un effet en boucle et dit quand il joue', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/mouvements'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await selectEntity(page, 'free-crate');
  const box = page.locator('[data-object-ambiance]');
  // Offered by « Ajouter » while the object has none (docs/246).
  await expect(box).toBeHidden();
  await page.locator('[data-add-extra="object-ambiance"]').click();
  await expect(box).toHaveAttribute('open', '');
  const preset = box.locator('[data-ambiance-preset]');
  const value = await preset.locator('option:not([disabled])').nth(1).getAttribute('value');
  await preset.selectOption(value!);
  await expect(box.locator('[data-ambiance-mode]')).toHaveValue('always');
  await expect(box.locator('[data-ambiance-summary]')).not.toHaveText('');
  await expect(box.locator('.object-ambiance-cost')).toContainText('Coût');
  await box.locator('[data-ambiance-mode]').selectOption('while');
  await expect(box.locator('[data-ambiance-source]')).toBeVisible();
  await expect(box.locator('[data-ambiance-source] option')).not.toHaveCount(0);
  await box.scrollIntoViewIfNeeded();
  await shot(page, testInfo, 'ambiance');
  await preset.selectOption('');
  await expect(box.locator('[data-ambiance-mode]')).toHaveCount(0);
});

test('mouvements : une clé se glisse sur la chronologie, « Montrer l’arrivée » montre la fin dans la vue', async ({ page }, testInfo) => {
  await openReactions(page);
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  const status = page.locator('[data-auto-message]');
  await page.locator('[data-rx-reaction="open-gate"]').click();

  // « Montrer l'arrivée » in the list: the view shows the end of the action; again: back.
  const arrival = card.locator('[data-key="do.0.arrival"]');
  await expect(arrival).toHaveAttribute('aria-pressed', 'false');
  await arrival.click();
  await expect(card.locator('[data-key="do.0.arrival"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(status).toContainText('La vue montre le niveau à 2 s');
  await shot(page, testInfo, 'mouvements-arrivee');
  await card.locator('[data-key="do.0.arrival"]').click();
  await expect(card.locator('[data-key="do.0.arrival"]')).toHaveAttribute('aria-pressed', 'false');

  // The timeline: the key at 2 s moved by the keyboard (0,1 s a press), then dragged back by the mouse.
  await card.locator('[data-rx-do-view="timeline"]').click();
  const keyAt = (time: string) => card.locator(`[data-rx-bar="0"] [data-rx-key-at="${time}"]`);
  await keyAt('2').focus();
  for (let press = 0; press < 5; press++) await page.keyboard.press('ArrowRight');
  await expect(keyAt('2.5')).toHaveCount(1);
  await expect(sentence).toContainText('monte de 1,1 m (2 clés, 2,5 s)');
  await expect(status).toContainText('Clé déplacée');
  const track = await card.locator('[data-rx-row="e:gate"]').boundingBox();
  const mark = await keyAt('2.5').boundingBox();
  const total = Number(await card.locator('.rx-timeline-grid').evaluate(grid => getComputedStyle(grid).getPropertyValue('--rx-total')));
  const perSecond = track!.width / total;
  await page.mouse.move(mark!.x + mark!.width / 2, mark!.y + mark!.height / 2);
  await page.mouse.down();
  await page.mouse.move(mark!.x + mark!.width / 2 + perSecond * 1, mark!.y + mark!.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(card.locator('[data-rx-bar="0"] [data-rx-key-at]')).toHaveCount(2);
  const moved = Number(await card.locator('[data-rx-bar="0"] [data-rx-key-at]').nth(1).getAttribute('data-rx-key-at'));
  expect(moved).toBeGreaterThan(3.2);
  expect(moved).toBeLessThan(3.8);
  // A key cannot land on another: said, nothing changed.
  await keyAt('0').focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(keyAt('0')).toHaveCount(1);
  // Undo takes the drag back.
  await page.keyboard.press('Control+z');
  await expect(keyAt('2.5')).toHaveCount(1);
});
