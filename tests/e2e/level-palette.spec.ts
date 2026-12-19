// Palette du niveau dans Construire (docs/53 § 7.5 ter) : sous la couleur d'un objet, les couleurs
// du niveau ; un clic colore l'objet (une étape d'historique) ; une palette fixée dans Meshs (v52)
// remplace les couleurs les plus utilisées.
import { expect, test } from '@playwright/test';
import { automationWithoutGraph, fixtureRoom, openTestRoom, selectEntity, showMeshControl } from './helpers';

// « Orchestrer » opens here on « Réactions » or « Câblage » as these tests expect (it opens on « Graphe » otherwise).
test.beforeEach(({ page }) => automationWithoutGraph(page));

test('Construire : la palette du niveau sous la couleur ; un clic colore l’objet ; la palette fixée dans Meshs la remplace', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  const panel = page.locator('[data-sandbox-editor]');
  await selectEntity(page, 'materials-1-crate');
  // The first palette row shown (body colour, or the material's tint), and its field.
  const row = panel.locator('[data-level-palette]:visible').first();
  await expect(row).toHaveAttribute('data-level-palette', 'computed');
  const field = row.locator('xpath=preceding-sibling::input[@type="color"][1]');
  const before = await field.inputValue();
  const swatch = row.locator('[data-level-swatch][aria-pressed="false"]').first();
  const chosen = `#${await swatch.getAttribute('data-level-swatch')}`;
  await swatch.click();
  await expect(field).toHaveValue(chosen);
  await expect(row.locator(`[data-level-swatch="${chosen.slice(1)}"]`)).toHaveAttribute('aria-pressed', 'true');
  // One step of the room's history: undone, the colour is back.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect(field).toHaveValue(before);

  // Fixed in Meshs: two colours only; Construire shows them.
  const atelier = page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' });
  await atelier.click();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const reveal = async (selector: string) => {
    const control = bar.locator(selector);
    await showMeshControl(page, control);
    return control;
  };
  await (await reveal('[data-mesh-tool="paint-color"]')).fill('#123456');
  await (await reveal('[data-mesh-action="palette-add"]')).click();
  await expect(page.locator('[data-mesh-message]')).toContainText('#123456 ajoutée');
  await atelier.click();
  await selectEntity(page, 'materials-1-crate');
  const fixed = panel.locator('[data-level-palette]:visible').first();
  await expect(fixed).toHaveAttribute('data-level-palette', 'fixed');
  await fixed.locator('[data-level-swatch="123456"]').click();
  await expect(fixed.locator('xpath=preceding-sibling::input[@type="color"][1]')).toHaveValue('#123456');
});

test('palette fixée tenue : « hors palette » sous la couleur, « Vérification » ramène tout en une étape, pastilles dans Animer', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  const panel = page.locator('[data-sandbox-editor]');
  // Fixed in Meshs: the level colours as they are, plus #123456.
  const atelier = page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' });
  await atelier.click();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const reveal = async (selector: string) => {
    const control = bar.locator(selector);
    await showMeshControl(page, control);
    return control;
  };
  await (await reveal('[data-mesh-tool="paint-color"]')).fill('#123456');
  await (await reveal('[data-mesh-action="palette-add"]')).click();
  await expect(page.locator('[data-mesh-message]')).toContainText('#123456 ajoutée');
  await atelier.click();

  // A colour off the palette: marked under the field.
  await selectEntity(page, 'materials-1-crate');
  const row = panel.locator('[data-level-palette]:visible').first();
  await expect(row).toHaveAttribute('data-level-palette', 'fixed');
  // « Fixer » keeps the 12 colours used most: a rarer one may already be off; a swatch puts it back.
  await row.locator('[data-level-swatch="123456"]').click();
  await expect(row.locator('.level-palette-off')).toBeHidden();
  const field = row.locator('xpath=preceding-sibling::input[@type="color"][1]');
  await field.fill('#ff00ff');
  await expect(row).toHaveAttribute('data-level-off', '');
  await expect(row.locator('.level-palette-off')).toBeVisible();

  // « Vérification »: the crate is listed; « Tout ramener à la palette » in one step.
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await dialog.getByRole('tab', { name: /^Vérification/ }).click();
  const issue = dialog.locator('.level-issues li', { hasText: /#ff00ff.* hors de la palette fixée/ });
  await expect(issue).toHaveCount(1);
  await issue.locator('[data-level-fix="palette"]').click();
  await expect(page.locator('[data-edit-message]')).toContainText(/couleur\(s\) ramenée\(s\) à la palette du niveau/);
  await expect(dialog.locator('.level-issues li', { hasText: '#ff00ff' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await selectEntity(page, 'materials-1-crate');
  const snapped = await panel.locator('[data-level-palette]:visible').first().locator('xpath=preceding-sibling::input[@type="color"][1]').inputValue();
  expect(snapped).not.toBe('#ff00ff');
  await expect(panel.locator('[data-level-palette]:visible').first().locator('.level-palette-off')).toBeHidden();
  // One step: undone, the off colour is back.
  await page.locator('[data-edit-undo]').click();
  await selectEntity(page, 'materials-1-crate');
  await expect(panel.locator('[data-level-palette]:visible').first().locator('xpath=preceding-sibling::input[@type="color"][1]')).toHaveValue('#ff00ff');

  // « Animer »: the crate's « Couleur » has the level palette under it; a swatch writes the key.
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-dock] [data-anim-new]').click();
  await selectEntity(page, 'materials-1-crate');
  const colour = page.locator('[data-anim-inspector] [data-anim-property="material.color"]');
  const swatches = colour.locator('[data-level-palette]');
  await expect(swatches).toHaveAttribute('data-level-palette', 'fixed');
  await expect(swatches.locator('.level-palette-off')).toBeVisible();
  await swatches.locator('[data-level-swatch="123456"]').click();
  await expect(colour.locator('input[type="color"]')).toHaveValue('#123456');
  await expect(colour.locator('[data-level-swatch="123456"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(colour.locator('.level-palette-off')).toBeHidden();
  // Cost: looked at only when the atelier draws; nothing while a clip plays (no per-frame work).
  const inspector = page.locator('[data-anim-inspector]');
  const scans = Number(await inspector.getAttribute('data-palette-scans'));
  const lasted = Number(await inspector.getAttribute('data-palette-scan-ms'));
  expect(lasted).toBeLessThan(20);
  testInfo.annotations.push({ type: 'mesure', description: `inspecteur d’Animer : ${scans} passage(s), dernier ${lasted} ms` });
  await page.locator('[data-anim-go="play"]').click();
  await page.waitForTimeout(1500);
  await page.locator('[data-anim-go="stop"]').click();
  const during = Number(await inspector.getAttribute('data-palette-scans')) - scans;
  testInfo.annotations.push({ type: 'mesure', description: `passages pendant 1,5 s de lecture et l’arrêt : ${during}` });
  expect(during).toBeLessThanOrEqual(2);
  // A light colour is not a surface: no palette under it.
  await expect(page.locator('[data-anim-inspector] [data-anim-property="light.color"] [data-level-palette]')).toHaveCount(0);
  const path = testInfo.outputPath('palette-animer.png');
  await page.locator('[data-anim-inspector]').screenshot({ path });
  await testInfo.attach('palette-animer', { path, contentType: 'image/png' });
});

test('Réagir : « Changer la couleur » d’un objet propose la palette du niveau ; une pastille écrit la couleur d’arrivée', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/mouvements'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Orchestrer' }).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  const card = page.locator('[data-rx-card]');
  await page.locator('[data-rx-reaction="open-gate"]').click();
  await card.locator('[data-key="do.add"]').click();
  await card.locator('[data-rx-pick="mv:color"]').click();
  await expect(card.locator('[data-key="do.5.subject"]')).toHaveValue('mv:color');
  const field = card.locator('[data-key="do.5.to.color"]');
  const row = card.locator('[data-palette-for="do.5.to.color"]');
  await expect(row).toBeVisible();
  const swatch = row.locator('[data-level-swatch][aria-pressed="false"]').first();
  const chosen = `#${await swatch.getAttribute('data-level-swatch')}`;
  await swatch.click();
  await expect(field).toHaveValue(chosen);
  // Written into the reaction: drawn again, the field keeps it, the swatch is pressed.
  await expect(card.locator('[data-key="do.5.to.color"]')).toHaveValue(chosen);
  await expect(card.locator(`[data-palette-for="do.5.to.color"] [data-level-swatch="${chosen.slice(1)}"]`)).toHaveAttribute('aria-pressed', 'true');
  const path = testInfo.outputPath('palette-reagir.png');
  await card.screenshot({ path });
  await testInfo.attach('palette-reagir', { path, contentType: 'image/png' });
});

test('Plan d’étage : la palette du niveau sous la couleur du sol (modal « Régler… ») ; une pastille teinte la pièce, gardée par « Appliquer »', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  // The hand, a click in the room: its bar, « Régler… » of the floor (MS-1, docs/78) with its colour.
  await dialog.locator('[data-plan-mode="hand"]').click();
  const box = (await plan.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await dialog.locator('[data-plan-context] [data-surface-tune="floor"]').click();
  const finish = page.getByRole('dialog', { name: 'Régler le sol' });
  const row = finish.locator('[data-palette-for="finish.floor"]');
  await expect(row.locator('[data-level-swatch]').first()).toBeVisible();
  const swatch = row.locator('[data-level-swatch][aria-pressed="false"]').first();
  const chosen = `#${await swatch.getAttribute('data-level-swatch')}`;
  await swatch.click();
  await expect(finish.locator('input[data-key="finish.floor"]')).toHaveValue(chosen);
  // The modal stays open over the plan, which is drawn again with the room changed.
  await expect(finish).toBeVisible();
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await finish.locator('[data-finish-close]').click();
  await dialog.locator('[data-plan-create]').click();
  await expect(dialog).toBeHidden();
  // Opened again: the room keeps it.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  await dialog.locator('[data-plan-mode="hand"]').click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await dialog.locator('[data-plan-context] [data-surface-tune="floor"]').click();
  await expect(finish.locator('input[data-key="finish.floor"]')).toHaveValue(chosen);
});

