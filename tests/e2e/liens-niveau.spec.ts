// LIENS-22 à 26 (docs/140) : un niveau de plusieurs pièces construit, réglé puis essayé.
import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, size = { width: 1440, height: 900 }) => {
  await page.setViewportSize(size);
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
};
const canvas = (page: Page) => page.locator('canvas[data-robot-model]');
/** Where a point of the level (m) is on the screen. */
async function onScreen(page: Page, points: readonly (readonly [number, number, number])[]) {
  await canvas(page).evaluate((view: HTMLCanvasElement, value) => {
    delete view.dataset.tubeProbeScreen;
    view.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(canvas(page)).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await canvas(page).getAttribute('data-tube-probe-screen'))!.split(';').map(point => point.split(',').map(Number) as [number, number]);
}

test('« Tester » donne le clavier au jeu, aussi dans une fenêtre étroite', async ({ page }) => {
  await open(page, { width: 860, height: 700 });
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'false', { timeout: 60_000 });
  await expect(canvas(page)).toBeFocused();
  expect((await canvas(page).boundingBox())!.width).toBeGreaterThan(600);
  const before = await canvas(page).getAttribute('data-robot-heading');
  await page.keyboard.down('d');
  await expect(canvas(page)).not.toHaveAttribute('data-robot-heading', before!, { timeout: 15_000 });
  await page.keyboard.up('d');
});

test('vue de dessus : glisser un objet le déplace au sol sans le soulever ; son choisi dans l’inspecteur', async ({ page }) => {
  await open(page);
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  await page.locator('[data-equipment-model="kit:card-reader"]').click();

  // « Son » : the reader's sounds, chosen here and written as the atelier Sons does.
  const sounds = page.locator('[data-object-sounds]');
  await expect(sounds.locator('summary')).toContainText('d’origine');
  await sounds.locator('summary').click();
  const choice = sounds.locator('[data-sound-cue]').first();
  await choice.selectOption('chime');
  await expect(sounds.locator('summary')).toContainText('choisi');
  await expect(choice).toHaveValue('chime');

  // The access card that came with it: tiny, seen from above.
  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-item]').filter({ hasNot: page.locator('[data-tree-item]') }).filter({ hasText: /Carte d/ }).first().click();
  await page.getByRole('button', { name: 'Dessus' }).click();
  await page.getByRole('button', { name: 'Déplacer', exact: true }).first().click();
  const at = page.locator('[data-edit-position]');
  const read = async () => Promise.all([0, 1, 2].map(async axis => Number((await at.nth(axis).inputValue()).replace(',', '.'))));
  const start = await read();
  await page.waitForTimeout(1200); // the camera glides to the view from above
  const [from, to] = await onScreen(page, [[start[0]!, start[1]!, start[2]!], [start[0]!, start[1]!, start[2]! + 1.5]]);
  await page.mouse.move(...from!);
  await page.mouse.down();
  await page.mouse.move((from![0] + to![0]) / 2, (from![1] + to![1]) / 2, { steps: 5 });
  await page.mouse.move(...to!, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await read())[2]! - start[2]!).toBeGreaterThan(1);
  expect((await read())[1]).toBeCloseTo(start[1]!, 2);

  // « Écouter et régler dans Sons › » : the atelier, on the same object.
  await page.locator('[data-tree-item]').filter({ hasNot: page.locator('[data-tree-item]') }).filter({ hasText: /Lecteur de carte/ }).first().click();
  await page.locator('[data-open-sounds]').click();
  await expect(page.locator('[data-sounds-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
});

test('une pièce ajoutée : son plafond se masque comme les autres', async ({ page }) => {
  await open(page);
  const hidden = async () => Number(await canvas(page).getAttribute('data-edit-hidden'));
  const before = await hidden();
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-tile="rooms"]').click();
  await page.locator('[data-room-mode="room"]').click();
  await page.mouse.move(700, 500);
  for (let turn = 0; turn < 6; turn++) await page.mouse.wheel(0, 200);
  await page.waitForTimeout(800); // the zoom glides
  const [a, b] = await onScreen(page, [[8.1, 0, 0.5], [12, 0, 4]]);
  await page.mouse.move(...a!);
  await page.mouse.down();
  await page.mouse.move(...b!, { steps: 6 });
  await page.mouse.up();
  await expect(canvas(page)).toHaveAttribute('data-room-boxes', /;/);
  await expect.poll(hidden).toBe(before + 1);
});

test('LIENS-28 à 32 : deux leviers pour une sortie, et un dialogue de ZIA lancé au début', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await open(page);
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  const lever = page.locator('[data-equipment-model="lever"]').first();
  await lever.click();
  const message = page.locator('[data-edit-message]');
  await page.locator('[data-create-target="exit"]').click();
  await expect(message).toContainText('commande maintenant « Sortie »');
  await lever.click();
  await page.locator('[data-command-step]').selectOption('2');
  const add = page.locator('[data-connection-add]');
  const both = (await add.locator('option').allTextContents()).find(text => /^Sortie.*les deux/.test(text))!;
  await add.selectOption({ label: both });
  await expect(message).toContainText('attend les deux');

  await page.locator('[data-terminals-mode]').click();
  await page.getByRole('button', { name: /Dialogue de ZIA/ }).first().click();
  await expect(page.locator('[data-dlg-idle]')).toHaveCount(1);
  const launch = page.locator('[data-dlg-launch]');
  await launch.selectOption('level-starts');
  await expect(page.locator('[data-dlg-idle]')).toHaveCount(0);
  // « Départ » says what launches it, and offers one more way.
  await page.locator('[data-dlg-node="depart"]').click();
  await expect(page.locator('[data-dlg-inspector="depart"]')).toContainText('Quand le niveau commence');
  await expect(launch).toBeVisible();

  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('.zia-notify')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.zia-notify')).toContainText('Bonjour');
});

test('LIENS-36 : une cible laser des Actionneurs ouvre la sortie, et la garde ouverte', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await open(page);
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  await page.locator('[data-equipment-model="laser-target"]').click();
  await expect(page.locator('[data-field="keep"]')).toBeChecked();
  // In front of R-01 (4, 0, 3, facing north), where the centre of the picture aims.
  const at = page.locator('[data-edit-position]');
  if (!await at.first().isVisible()) await page.locator('summary', { hasText: 'Place et taille' }).click();
  for (const [axis, value] of [[0, '4'], [1, '0.58'], [2, '1.9']] as const) {
    await at.nth(axis).fill(value);
    // The last field is left by the click on « + Sortie »: that click counts.
    if (axis < 2) await at.nth(axis).press('Enter');
  }
  await page.locator('[data-create-target="exit"]').click();
  await expect(page.locator('[data-edit-message]')).toContainText('« Cible laser » commande maintenant « Sortie »');

  // Nothing fires yet: the level says so, and one button settles it.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const checks = page.locator('[data-room-checks]');
  await expect(checks).toContainText('« Cible laser » ne s’allumera pas');
  await checks.locator('[data-level-fix="laser"]').click();
  await expect(checks).not.toContainText('ne s’allumera pas');

  await page.locator('[data-edit-mode]').click();
  await expect(canvas(page)).toBeFocused({ timeout: 60_000 });
  const status = page.locator('[data-status]').first();
  await expect(status).toContainText('Sortie · verrouillé', { timeout: 20_000 });
  // X counts once the simulation runs: pressed again until the sight shows.
  await expect(async () => {
    await page.keyboard.up('KeyX');
    await page.keyboard.down('KeyX');
    await expect(page.locator('[data-laser-sight]')).toHaveAttribute('data-laser-sight', 'aiming', { timeout: 2_000 });
  }).toPass({ timeout: 40_000 });
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyX');
  // Lit by the shot, and still so once a bare detector would be dark again (half a second).
  await expect(status).not.toContainText('verrouillé', { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await expect(status).toContainText('Sortie');
  await expect(status).not.toContainText('verrouillé');
});
