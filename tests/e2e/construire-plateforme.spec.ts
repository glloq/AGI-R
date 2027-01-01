// Lot P-0 (docs/73, greg 2026-12-10, question 158) : la plateforme paramétrique. Une carte du rail
// « Plateformes » la pose ; l'inspecteur règle sa hauteur (selon ce que R-01 peut faire), sa forme,
// son style et ses bords en images ; l'aide au saut la suit.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom, openTool } from './helpers';
import { hooks, openChoice } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

/** A platform's options are folds, open only when used (docs/103, INSPECTEUR-3): open them to set one. */
const unfold = (page: Page) => page.locator('details.platform-fold').evaluateAll(folds => {
  for (const fold of folds) (fold as HTMLDetailsElement).open = true;
});

test('plateforme : un clic la pose, sa fiche en images la change, l’aide au saut la mesure', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="form:platform"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Plateforme');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('30 cm, carrée, béton');
  await expect(side.locator('[data-equipment-item]').last()).not.toContainText('Va et vient');

  const sheet = page.locator('[data-form-settings="platform"]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-platform-kind="square"]')).toHaveAttribute('aria-pressed', 'true');
  // 30 cm: a plain jump from the floor, on the jump aid.
  await sheet.locator('[data-platform-height="0.3"]').click();
  await expect(sheet.locator('[data-platform-height="0.3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-jump-labels] [data-jump-label="floor"]')).toHaveText('↓ 30 cm · montée : saut simple');

  // Steps of wood with a railing: the box grows by the railing, the deck stays at 30 cm.
  await sheet.locator('[data-platform-kind="steps"]').click();
  await expect(sheet.locator('[data-platform-kind="steps"]')).toHaveAttribute('aria-pressed', 'true');
  await openChoice(sheet, 'platform-look');
  await sheet.locator('[data-platform-style="wood"]').click();
  await sheet.locator('[data-platform-edge="rail"]').click();
  await expect(sheet.locator('[data-platform-edge="rail"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-edit-size]').nth(1)).toHaveValue(/^0\.8/);
  await expect(page.locator('[data-jump-labels] [data-jump-label="floor"]')).toHaveText('↓ 30 cm · montée : saut simple');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateforme-marches.png` });

  // Round: no railing around it.
  await sheet.locator('[data-platform-kind="round"]').click();
  await expect(sheet.locator('[data-platform-edge="rail"]')).toBeDisabled();
});

// Lot P-2 (docs/73, greg question 132) : plateforme mobile à plusieurs points.
test('plateforme mobile : seule, plusieurs points tracés en bleu, circuit, puis R-01 dessus', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-equipment-side] [data-equipment-model="form:platform"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  const sheet = page.locator('[data-form-settings="platform"]');
  const move = sheet.locator('[data-platform-movement]');
  await expect(move).toHaveAttribute('data-platform-movement', 'none');
  // No button, lever or plate in this room: « Sur signal » says what to place first.
  await unfold(page);
  await expect(move.locator('[data-platform-move="signal"]')).toBeDisabled();

  await move.locator('[data-platform-move="cycle"]').click();
  await expect(sheet.locator('[data-platform-movement]')).toHaveAttribute('data-platform-movement', 'cycle');
  await expect(sheet.locator('[data-route-points]')).toHaveAttribute('data-route-points', '1');
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-1"]')).toHaveText('vers le point 1');
  await sheet.locator('[data-route-add]').click();
  await expect(sheet.locator('[data-route-points]')).toHaveAttribute('data-route-points', '2');
  await sheet.locator('.platform-figures > summary').click();
  await expect(sheet.locator('[data-route-point="1:x"]')).toHaveValue('4');
  // The second point goes up 50 cm.
  await sheet.locator('[data-route-point="1:y"]').fill('0.5');
  await sheet.locator('[data-route-point="1:y"]').press('Enter');
  await expect(sheet.locator('[data-route-point="1:y"]')).toHaveValue('0.5');
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-2"]')).toHaveText('vers le point 2');
  await sheet.locator('[data-route-closed]').check();
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-3"]')).toHaveText('retour au départ');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateforme-mobile.png` });

  // Commanded by R-01: no circuit, the points stay.
  await sheet.locator('[data-platform-move="auto"]').click();
  await expect(sheet.locator('[data-platform-movement]')).toHaveAttribute('data-platform-movement', 'auto');
  await expect(sheet.locator('[data-route-closed]')).toHaveCount(0);
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-3"]')).toHaveCount(0);
  await expect(sheet.locator('[data-route-points]')).toHaveAttribute('data-route-points', '2');
  await sheet.locator('[data-route-remove="0"]').click();
  await expect(sheet.locator('[data-route-points]')).toHaveAttribute('data-route-points', '1');
  await sheet.locator('[data-platform-move="none"]').click();
  await expect(sheet.locator('[data-platform-movement]')).toHaveAttribute('data-platform-movement', 'none');
  await expect(page.locator('[data-jump-labels] [data-jump-label="route-1"]')).toHaveCount(0);
});

// Lot P-2b (greg, réponses 210–212) : points tirés en 3D, vitesse et attente à chaque point.
test('plateforme mobile : les points se tirent dans la vue, chaque point a sa vitesse et son attente', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-equipment-side] [data-equipment-model="form:platform"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  const sheet = page.locator('[data-form-settings="platform"]');
  await unfold(page);
  await sheet.locator('[data-platform-move="cycle"]').click();
  await sheet.locator('.platform-figures > summary').click();
  await expect(sheet.locator('[data-route-point="0:x"]')).toHaveValue('2');

  // On the ground: the dot moves the point across, its height stays.
  const handle = page.locator('[data-route-handle="0"]');
  await expect(handle).toBeVisible();
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  await expect(sheet.locator('[data-route-point="0:x"]')).not.toHaveValue('2');
  await expect(sheet.locator('[data-route-point="0:y"]')).toHaveValue('0');
  // Shift: up and down.
  const again = (await handle.boundingBox())!;
  await page.keyboard.down('Shift');
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2);
  await page.mouse.down();
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2 - 50, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect.poll(async () => Number(await sheet.locator('[data-route-point="0:y"]').inputValue())).toBeGreaterThan(0.1);

  // Its speed to get there and its wait there; empty, the defaults show.
  await expect(sheet.locator('[data-route-leg="0:speed"]')).toHaveAttribute('placeholder', '0,6');
  await sheet.locator('[data-route-leg="0:speed"]').fill('1.2');
  await sheet.locator('[data-route-leg="0:speed"]').press('Enter');
  await expect(sheet.locator('[data-route-leg="0:speed"]')).toHaveValue('1.2');
  await sheet.locator('[data-route-add]').click();
  await sheet.locator('[data-route-leg="0:wait"]').fill('3');
  await sheet.locator('[data-route-leg="0:wait"]').press('Enter');
  await expect(sheet.locator('[data-route-leg="0:wait"]')).toHaveValue('3');
  await expect(sheet.locator('[data-route-leg="1:wait"]')).toHaveAttribute('placeholder', '1,5');
  await expect(page.locator('[data-route-handle]')).toHaveCount(2);
});

// Lot P-3 (docs/73, greg answers 131, 133) : pièges et trou noir.
test('piège : la plateforme s’effondre ou tombe sur signal, un trou noir se pose depuis « Plateformes »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="form:platform"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  const sheet = page.locator('[data-form-settings="platform"]');
  const trap = sheet.locator('[data-platform-trap]');
  await expect(trap).toHaveAttribute('data-platform-trap', 'none');
  // No button, lever or plate in this room: « Sur signal » says what to place first.
  await unfold(page);
  await expect(trap.locator('[data-platform-trap-kind="signal"]')).toBeDisabled();
  await expect(trap.locator('[data-platform-trap-kind="appear"]')).toBeDisabled();
  await trap.locator('[data-platform-trap-kind="collapse"]').click();
  await expect(trap).toHaveAttribute('data-platform-trap', 'collapse');
  await expect(trap.locator('[data-trap="after"]')).toHaveValue('1');
  await expect(trap.locator('[data-trap="back"]')).toHaveValue('4');
  await trap.locator('[data-trap="after"]').fill('2.5');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('s’effondre');
  // A moving platform is never a trap: choosing a movement drops it, « Fixe » gives it back.
  await unfold(page);
  await sheet.locator('[data-platform-move="cycle"]').click();
  await expect(sheet.locator('[data-platform-trap]')).toContainText('ne peut pas être un piège');
  await sheet.locator('[data-platform-move="none"]').click();
  await expect(sheet.locator('[data-platform-trap]')).toHaveAttribute('data-platform-trap', 'none');

  // The hole into the dark, under it.
  await side.locator('[data-equipment-model="pit"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^pit(-\d+)?$/);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Trou noir');
  // P-3b: a checkpoint, where a fall sends R-01 once it went through it; with the start and the exit (docs/182).
  await openTool(page.locator('[data-panel="left"]'), 'level');
  await side.locator('[data-equipment-model="checkpoint"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^checkpoint(-\d+)?$/);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Point de reprise');
});

// Lot P-4 (greg answer 134): a springboard of 0,5 / 1 / 1,5 m, a toboggan and a floor belt in « Plateformes ».
test('tremplin : sa carte le pose, sa fiche « Tremplin » règle 0,5 / 1 / 1,5 m ; toboggan et tapis au sol', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="prefab:springboard"]').press('Enter');
  const item = side.locator('[data-equipment-item]').last();
  await expect(item).toContainText('Lance R-01 à 1 m');
  await expect(item).not.toContainText('Va et vient');
  // A prefab is placed unselected: a click in the list chooses it.
  await item.click();
  const sheet = page.locator('.platform-spring');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-spring-height="1"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-spring-height="1.5"]').click();
  await expect(page.locator('.platform-spring [data-spring-height="1.5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Lance R-01 à 1,5 m');
  // A parametric platform has the same sheet, under « Piège ».
  await side.locator('[data-equipment-model="form:platform"]').press('Enter');
  await unfold(page);
  await expect(page.locator('[data-form-settings="platform"] .platform-spring [data-spring-height="none"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-form-settings="platform"] .platform-spring [data-spring-height="0.5"]').click();
  await expect(page.locator('[data-form-settings="platform"] .platform-spring [data-spring-height="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  // The toboggan and the belt laid on the floor.
  await side.locator('[data-equipment-model="prefab:slide"]').press('Enter');
  await left.locator('[data-platform-tab="belt"]').click();
  await side.locator('[data-equipment-model="floor-belt"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^floor-belt(-\d+)?$/);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Tapis au sol');
});

// Lot P-5: a course in one click, each part listed and changed in its own sheet.
test('parcours en un clic : le pont sur un trou pose quai, pont mobile, trou noir et point de reprise', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  const before = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="prefab:course-bridge"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 5);
  for (const text of ['Quai de départ', 'Pont mobile', 'Trou noir', 'Point de reprise', 'Quai d’arrivée']) await expect(side).toContainText(text);
  // The moving deck has its sheet « Mouvement », in circuit.
  await side.locator('[data-equipment-item]').filter({ hasText: 'Pont mobile' }).click();
  await expect(page.locator('[data-form-settings="platform"]')).toBeVisible();
  await expect(page.locator('[data-form-settings="platform"]')).toContainText('Mouvement');
});

// Lots PF-1 et PF-3 (docs/92, greg 2026-12-13) : modèles en images glissés dans la vue ; plateforme
// humaine séparée, liaison mécanique et couleur dans la fiche.
test('plateformes : glisser une image dans la vue, plateforme humaine sur pieds, au plafond, couleur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  const human = side.locator('[data-equipment-model="form:platform:human"]');
  await expect(human.locator('img')).toHaveCount(1);
  await expect(human).toHaveAttribute('draggable', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await expect(human.locator('img')).toHaveAttribute('src', /./, { timeout: 30_000 });
    await expect(side.locator('[data-equipment-model="kit:roof-walkway"] img')).toHaveAttribute('src', /./, { timeout: 30_000 }).catch(() => undefined);
    await side.locator('.route-models').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateformes-images.png` });
  }
  // Dragged into the view: posed where it is let go, chosen, its sheet open.
  const box = (await canvas.boundingBox())!;
  await human.dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.7 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', /^plateforme-humaine-\d+$/);
  const sheet = page.locator('[data-form-settings="platform"]');
  await expect(sheet).toHaveAttribute('data-platform-scale', 'human');
  await expect(sheet.locator('h3')).toHaveText('Plateforme humaine');
  await expect(sheet.locator('[data-platform-mount="legs"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-platform-height="0.9"]')).toHaveAttribute('aria-pressed', 'true');
  // Hung from the ceiling: rods up to it, their length shown.
  await sheet.locator('[data-platform-mount="ceiling"]').click();
  await expect(sheet.locator('[data-platform-mount="ceiling"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-form-param="up"]')).toBeVisible();
  // Blue.
  await openChoice(sheet, 'platform-look');
  await sheet.locator('[data-platform-tint="2"]').click();
  await expect(sheet.locator('[data-platform-tint="2"]')).toHaveAttribute('aria-pressed', 'true');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateforme-humaine.png` });
});

// Lot PF-4 (docs/92) : une rampe ajoutée sur un côté de la plateforme, liée, qui suit sa hauteur.
test('rampe liée : ajoutée depuis la fiche de la plateforme, réglée, elle suit la hauteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="form:platform"]').press('Enter');
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  const platformId = (await canvas.getAttribute('data-edit-selection'))!;
  const sheet = page.locator('[data-form-settings="platform"]');
  await unfold(page);
  await sheet.locator('[data-ramp-side="north"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', /^rampe-\d+$/);
  const ramp = page.locator('[data-form-settings="ramp"]');
  await expect(ramp.locator('[data-ramp-parent]')).toHaveAttribute('data-ramp-parent', platformId);
  await expect(ramp.locator('[data-ramp-steepness="0.25"]')).toHaveAttribute('aria-pressed', 'true');
  await ramp.locator('[data-ramp-surface="ice"]').click();
  await expect(ramp.locator('[data-ramp-surface="ice"]')).toHaveAttribute('aria-pressed', 'true');
  // Back to the platform: 48 cm, the ramp follows.
  await side.locator(`[data-equipment-item="${platformId}"]`).click();
  await expect(sheet.locator('[data-platform-ramps]')).toHaveAttribute('data-platform-ramps', '1');
  await sheet.locator('[data-platform-height="0.48"]').click();
  await expect(sheet.locator('[data-platform-height="0.48"]')).toHaveAttribute('aria-pressed', 'true');
  await unfold(page);
  await sheet.locator('[data-ramp-side="north"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', /^rampe-\d+$/);
  await expect(page.locator('[data-form-settings="ramp"]')).toContainText('Montée 48 cm');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/rampe-liee.png` });
});

// Lot PF-6 (docs/92) : tapis roulant prolongé par tronçons, virage compris, vitesse de la ligne.
test('tapis roulant : prolongé tout droit puis en virage depuis sa fiche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-platform-tab="belt"]').click();
  await left.locator('[data-equipment-side] [data-equipment-model="floor-belt"]').press('Enter');
  const belt = page.locator('[data-form-settings="belt"]');
  await expect(belt).toHaveAttribute('data-belt-pieces', '1');
  await expect(belt.locator('[data-belt-side="west"]')).toBeDisabled();
  await belt.locator('[data-belt-side="east"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', /^tapis-\d+$/);
  await expect(page.locator('[data-form-settings="belt"]')).toHaveAttribute('data-belt-pieces', '2');
  await page.locator('[data-form-settings="belt"] [data-belt-side="north"]').click();
  await expect(page.locator('[data-form-settings="belt"]')).toHaveAttribute('data-belt-pieces', '3');
  // Answer 704: a slope up, then flat again at the top.
  await expect(page.locator('[data-form-settings="belt"] [data-belt-climb="down"]')).toBeDisabled();
  await page.locator('[data-form-settings="belt"] [data-belt-climb="up"]').click();
  await expect(page.locator('[data-form-settings="belt"]')).toHaveAttribute('data-belt-pieces', '4');
  await page.locator('[data-form-settings="belt"] [data-belt-side="north"]').click();
  await expect(page.locator('[data-form-settings="belt"]')).toHaveAttribute('data-belt-pieces', '5');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/tapis-virage.png` });
});

// Lot PF-5 (réponses 705, 729) : le trajet d'une plateforme mobile s'ouvre dans « Animer », ses points y sont modifiables.
test('plateforme mobile : « Ouvrir dans Animer » montre son trajet, réglable là aussi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-equipment-side] [data-equipment-model="form:platform"]').press('Enter');
  const sheet = page.locator('[data-form-settings="platform"]');
  await unfold(page);
  await sheet.locator('[data-platform-move="cycle"]').click();
  const id = (await page.locator('canvas[data-robot-model]').getAttribute('data-edit-selection'))!;
  await sheet.locator(`[data-platform-animate="${id}"]`).click();
  const routes = page.locator('[data-anim-routes]');
  await expect(routes).toBeVisible({ timeout: 20_000 });
  const editor = routes.locator(`[data-anim-route-editor="${id}"]`);
  await expect(editor).toBeVisible();
  await expect(editor).toHaveAttribute('data-platform-movement', 'cycle');
  // Changed in « Animer »: a signal-less mode, « R-01 dessus ».
  await editor.locator('[data-platform-move="auto"]').click();
  await expect(routes.locator(`[data-anim-route-editor="${id}"]`)).toHaveAttribute('data-platform-movement', 'auto');
});

// Lot PF-7 (réponse 725) : la rambarde d'une plateforme prise dans l'outil « Rambardes ».
test('plateforme : rambarde de l’outil (barreaux) sur les côtés libres, puis rambarde intégrée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Plateformes');
  await left.locator('[data-equipment-side] [data-equipment-model="form:platform:human"]').press('Enter');
  const sheet = page.locator('[data-form-settings="platform"]');
  // The railings are offered once « Rambarde » is chosen (docs/139).
  await sheet.locator('[data-platform-edge="none"]').click();
  await expect(sheet.locator('[data-platform="rail"]')).toHaveCount(0);
  await sheet.locator('[data-platform-edge="rail"]').click();
  await expect(sheet.locator('[data-platform-rail="none"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-platform-rail="rambarde-barreaux"]').click();
  await expect(sheet.locator('[data-platform-rail="rambarde-barreaux"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-platform-edge="rail"]')).toHaveAttribute('aria-pressed', 'true');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateforme-rambarde-outil.png` });
  await sheet.locator('[data-platform-rail="none"]').click();
  await expect(sheet.locator('[data-platform-edge="rail"]')).toHaveAttribute('aria-pressed', 'true');
  // « Aucun » takes the tool's railing off too, and its choices with it.
  await sheet.locator('[data-platform-rail="rambarde-barreaux"]').click();
  await sheet.locator('[data-platform-edge="none"]').click();
  await expect(sheet.locator('[data-platform-edge="none"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-platform="rail"]')).toHaveCount(0);
});
