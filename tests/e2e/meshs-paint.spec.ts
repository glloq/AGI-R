// Peinture de l'atelier Meshs (docs/53 § 7.5) : la palette de la vue devient Pinceau / Remplir /
// Pipette, la barre du haut montre Point / Face / Élément et les pastilles du niveau (couleurs de la
// salle, signaux réservés, palette industrielle) ; Optimisation compte et ramène les couleurs hors
// palette.
import { expect, test, type Page } from '@playwright/test';

async function openMeshs(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
}

test('Meshs : pinceau, pastilles du niveau, signaux réservés, pipette, couleurs ramenées à la palette', async ({ page }) => {
  await openMeshs(page);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const host = page.locator('[data-mesh-viewport]');
  const bar = page.locator('[data-mesh-tools]');
  const message = page.locator('[data-mesh-message]');
  const view = page.locator('[data-mesh-view]');
  // The brush in hand; move, turn and scale are not offered in Peinture.
  await expect(host).toHaveAttribute('data-mesh-tool', 'brush');
  await expect(page.locator('[data-mesh-view-tool="move"]')).toBeHidden();
  await expect(page.locator('[data-mesh-view-tool="fill"]')).toBeVisible();
  // The level's colours (the sandbox room has entities), then the reserved signals.
  await expect(bar.locator('.is-level [data-mesh-paint-swatch]').first()).toBeVisible();
  await expect(bar.locator('.is-signal [data-mesh-paint-swatch]')).toHaveCount(4);
  const signal = bar.locator('.is-signal [data-mesh-paint-swatch]').last();
  // Too narrow for every swatch: the rest is in « ⋯ ».
  if (!await signal.isVisible()) await bar.locator('[data-mesh-more] summary').click();
  await signal.click();
  await expect(message).toContainText('réservée aux témoins');

  // A free colour, « Élément », one click: the whole box.
  await view.focus();
  await page.keyboard.press('f');
  await bar.locator('[data-mesh-tool="paint-color"]').fill('#123456');
  await bar.locator('[data-mesh-action="paint-object"]').click();
  await expect(bar.locator('[data-mesh-action="paint-object"]')).toHaveAttribute('aria-pressed', 'true');
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(message).toHaveText('Pinceau (élément)');

  // Optimisation: six faces outside the level's palette, brought back in one step.
  await page.locator('[data-mesh-mode="optimize"]').click();
  await expect(bar.locator('[data-mesh-off-palette]')).toHaveAttribute('data-mesh-off-palette', '6');
  await bar.locator('[data-mesh-action="snap-palette"]').click();
  await expect(message).toContainText('ramenée(s) à la palette');
  await expect(bar.locator('[data-mesh-off-palette]')).toHaveCount(0);
  await page.locator('[data-mesh-undo]').click();
  await expect(bar.locator('[data-mesh-off-palette]')).toHaveAttribute('data-mesh-off-palette', '6');

  // « Palette du niveau » only: no free colour; a swatch chosen is pressed.
  await page.locator('[data-mesh-mode="paint"]').click();
  await bar.locator('[data-mesh-palette-only]').click();
  await expect(bar.locator('[data-mesh-tool="paint-color"]')).toHaveCount(0);
  const swatch = bar.locator('.is-level [data-mesh-paint-swatch]').first();
  await swatch.click();
  await expect(swatch).toHaveAttribute('aria-pressed', 'true');

  // Face, a stroke across the box: one step of history.
  await bar.locator('[data-mesh-action="paint-face"]').click();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width / 2 - 60 + i * 15, box.y + box.height / 2);
  await page.mouse.up();
  await expect(message).toHaveText('Pinceau');

  // Pipette (I): takes the colour under the pointer, then the brush is back.
  await view.focus();
  await page.keyboard.press('i');
  await expect(host).toHaveAttribute('data-mesh-tool', 'pipette');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(message).toContainText('Couleur prélevée');
  await expect(host).toHaveAttribute('data-mesh-tool', 'brush');
});

test('Meshs : pinceau à rayon — un clic peint les faces autour du point touché', async ({ page }) => {
  await openMeshs(page);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  await bar.locator('[data-mesh-tool="paint-color"]').fill('#123456');
  const box = (await view.boundingBox())!;
  const offPalette = async () => {
    await page.locator('[data-mesh-mode="optimize"]').click();
    await expect(page.locator('[data-mesh-mode="optimize"]')).toHaveAttribute('aria-pressed', 'true');
    // None outside the palette: the count is not shown at all.
    const shown = bar.locator('[data-mesh-off-palette]');
    const count = await shown.count() ? await shown.getAttribute('data-mesh-off-palette') : '0';
    await page.locator('[data-mesh-mode="paint"]').click();
    return Number(count ?? 0);
  };
  // No radius: the face under the pointer.
  const radius = bar.locator('[data-mesh-tool="brush-radius"]');
  await expect(radius).toHaveValue('0');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await offPalette()).toBe(1);
  await page.locator('[data-mesh-undo]').click();
  // A radius of 1 m (the most) round a 40 cm box: every face at once, one step.
  await radius.fill('5');
  await radius.press('Enter');
  await expect(radius).toHaveValue('1');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await offPalette()).toBe(6);
  await page.locator('[data-mesh-undo]').click();
  expect(await offPalette()).toBe(0);
});

test('Meshs : Remplacer — la couleur de la face choisie devient celle du pinceau partout, en une étape', async ({ page }) => {
  await openMeshs(page);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const view = page.locator('[data-mesh-view]');
  const message = page.locator('[data-mesh-message]');
  await view.focus();
  await page.keyboard.press('f');
  // The whole box in a colour outside the level's palette.
  await bar.locator('[data-mesh-tool="paint-color"]').fill('#123456');
  await bar.locator('[data-mesh-action="paint-object"]').click();
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await bar.locator('[data-mesh-action="paint-object"]').click();
  // « Sélection » (V): a face of that colour chosen; « Remplacer » appears.
  await view.focus();
  await page.keyboard.press('v');
  await expect(bar.locator('[data-mesh-action="replace-color"]')).toHaveCount(0);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  // A colour of the level, then « Remplacer »: the six faces in one step.
  const swatch = bar.locator('.is-level [data-mesh-paint-swatch]').first();
  if (!await swatch.isVisible()) await bar.locator('[data-mesh-more] summary').click();
  await swatch.click();
  const replace = bar.locator('[data-mesh-action="replace-color"]');
  if (!await replace.isVisible()) await bar.locator('[data-mesh-more] summary').click();
  await replace.click();
  await expect(message).toContainText('Remplacer #123456 par');
  await expect(message).toContainText('6 face(s)');
  await expect(page.locator('[data-mesh-undo]')).toHaveAttribute('title', /Remplacer une couleur/);
  // Nothing outside the palette any more.
  await page.locator('[data-mesh-mode="optimize"]').click();
  await expect(bar.locator('[data-mesh-off-palette]')).toHaveCount(0);
});

test('Meshs : Symétrie X — peindre la face droite peint aussi la gauche (pipette de l’autre côté), une étape', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const view = page.locator('[data-mesh-view]');
  const message = page.locator('[data-mesh-message]');
  const color = page.locator('[data-mesh-tool="paint-color"]');
  const camera = page.locator('.editor-camera');
  const host = page.locator('[data-mesh-viewport]');
  const rect = (await view.boundingBox())!;
  const centre = [rect.x + rect.width / 2, rect.y + rect.height / 2] as const;
  // The colour field may be folded in « ⋯ »: set as its own change event would.
  const setColor = (value: string) => color.evaluate((input: HTMLInputElement, hex) => { input.value = hex; input.dispatchEvent(new Event('change')); }, value);
  const paintRightThenPickLeft = async () => {
    await setColor('#aa2211');
    await camera.getByRole('button', { name: 'Vue de droite' }).press('Enter');
    // The camera is placed when the view is drawn (at most 20 images a second, later under
    // load): a click before that image would aim through the previous view.
    await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
    await view.focus();
    await page.keyboard.press('b');
    await page.mouse.click(...centre);
    await setColor('#11aa22');
    await camera.getByRole('button', { name: 'Vue de gauche' }).press('Enter');
    await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
    await view.focus();
    await page.keyboard.press('i');
    await page.mouse.click(...centre);
    return message.textContent();
  };
  const toggle = page.locator('[data-mesh-paint-mirror]');
  if (!await toggle.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  // Off: the left face keeps its colour.
  expect(await paintRightThenPickLeft()).not.toContain('#aa2211');
  await page.locator('[data-mesh-undo]').click();
  // On: the left face was painted by the same stroke.
  if (!await toggle.isVisible()) await page.locator('[data-mesh-more] summary').click();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(message).toContainText('Symétrie X');
  await paintRightThenPickLeft();
  await expect(message).toContainText('Couleur prélevée : #aa2211');
  await expect(page.locator('[data-mesh-undo]')).toHaveAttribute('title', /Pinceau/);
});

test('Meshs : palette fixée du niveau (v52) — fixer, ajouter, retirer, gardée avec la salle, libérer', async ({ page }) => {
  await openMeshs(page);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const message = page.locator('[data-mesh-message]');
  /** A control of the bar, from « ⋯ » when the bar is too narrow for it. */
  const reveal = async (selector: string) => {
    const control = bar.locator(selector);
    if (!await control.isVisible()) await bar.locator('[data-mesh-more] summary').click();
    return control;
  };
  const press = async (action: string) => (await reveal(`[data-mesh-action="${action}"]`)).click();
  const level = bar.locator('.is-level');
  const computed = await level.locator('[data-mesh-paint-swatch]').count();
  expect(computed).toBeGreaterThan(0);
  await expect(level).toHaveAttribute('aria-label', 'Couleurs du niveau');

  // Fixed: the same colours, now the room's palette.
  await press('palette-fix');
  await expect(message).toContainText(`Palette du niveau fixée : ${computed} couleur(s)`);
  await expect(level).toHaveAttribute('aria-label', 'Palette fixée du niveau');
  await expect(level.locator('[data-mesh-paint-swatch]')).toHaveCount(computed);

  // A free colour added: one swatch more; a signal colour refused.
  await (await reveal('[data-mesh-tool="paint-color"]')).fill('#123456');
  await press('palette-add');
  await expect(message).toContainText('#123456 ajoutée');
  await expect(level.locator('[data-mesh-paint-swatch="123456"]')).toHaveCount(1);
  await bar.locator('.is-signal [data-mesh-paint-swatch]').first().click({ force: true });
  await press('palette-add');
  await expect(message).toContainText('réservée aux témoins');
  await expect(level.locator('[data-mesh-paint-swatch]')).toHaveCount(computed + 1);

  // Kept with the room: closed and opened again, the palette is still the fixed one.
  const atelier = page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' });
  await atelier.click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await atelier.click();
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(level).toHaveAttribute('aria-label', 'Palette fixée du niveau');
  await expect(level.locator('[data-mesh-paint-swatch="123456"]')).toHaveCount(1);

  // « Palette du niveau » only: strict, the industrial base leaves; the colour removed is replaced.
  await (await reveal('[data-mesh-palette-only]')).click();
  await expect(bar.locator('.is-industrial')).toHaveCount(0);
  await (await reveal('.is-level [data-mesh-paint-swatch="123456"]')).click();
  await press('palette-remove');
  await expect(message).toContainText('#123456 retirée');
  await expect(message).toContainText('ramenée');
  await expect(level.locator('[data-mesh-paint-swatch="123456"]')).toHaveCount(0);
  await (await reveal('[data-mesh-palette-only]')).click();

  // Released: the palette follows the room's colours again.
  await press('palette-release');
  await expect(message).toContainText('Palette libérée');
  await expect(level).toHaveAttribute('aria-label', 'Couleurs du niveau');
  await expect(bar.locator('[data-mesh-action="palette-fix"]')).toHaveCount(1);
});
