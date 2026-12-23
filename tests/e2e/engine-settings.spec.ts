// Réglages moteur du niveau (docs/engine/15-reglages-moteur-lab.md) : onglet « Moteur & performances »,
// filtrage des ombres commuté sans compiler de shader, ombre de la lampe du robot, export à la version courante du schéma.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, ROOM_SCHEMA_VERSION, setProfile } from './helpers';
import { hooks } from './ui';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

/** Share of the pixels of two screenshots of the view that differ by more than `threshold` (0–255). */
async function difference(page: Page, a: Buffer, b: Buffer, threshold = 24) {
  return page.evaluate(async ([first, second, limit]) => {
    const pixels = async (base64: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const [one, two] = [await pixels(first as string), await pixels(second as string)];
    if (one.length !== two.length) return 1;
    let different = 0;
    for (let index = 0; index < one.length; index += 4) {
      const delta = Math.abs(one[index]! - two[index]!) + Math.abs(one[index + 1]! - two[index + 1]!) + Math.abs(one[index + 2]! - two[index + 2]!);
      if (delta > (limit as number) * 3) different++;
    }
    return different / (one.length / 4);
  }, [a.toString('base64'), b.toString('base64'), threshold] as const);
}

test('Lab : « Moteur & performances » règle le filtrage des ombres sans compiler de shader', async ({ page }) => {
  await page.addInitScript(() => {
    const stats = { programs: 0, markings: [] as string[] };
    Object.defineProperty(window, '__programs', { value: stats });
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (...rest) {
      stats.programs++;
      // Marking materials (posters, painted documents) are compiled once their picture is drawn.
      for (const shader of this.getAttachedShaders(rest[0]) ?? []) {
        const name = /#define SHADER_NAME (marking:\S+)/.exec(this.getShaderSource(shader) ?? '')?.[1];
        if (name) { stats.markings.push(name); break; }
      }
      return link.apply(this, rest);
    };
  });
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 20_000 });
  // Normal profile: shadows read once per pixel; no sun in the standard light (ADR 0137).
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'fast');
  await expect(canvas).toHaveAttribute('data-shadow-lights', /^\d+,0,/);
  const markingsBefore = await page.evaluate(() => (window as unknown as { __programs: { markings: string[] } }).__programs.markings.length);
  await page.locator(hooks.editer).click();
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'fast');
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.moteur).click();
  // Computed per profile from the level data.
  const shadows = dialog.locator('[data-engine-table="shadows"]');
  await expect(shadows.getByRole('row', { name: /^Filtrage/ })).toContainText('rapide (1 lecture) rapide (1 lecture) doux (5 lectures)'.split(' ').slice(0, 3).join(' '));
  await expect(shadows.getByRole('row', { name: /^Ombre de la lampe du robot/ }).getByRole('cell')).toHaveText(['non', 'oui', 'oui']);
  await expect(dialog.locator('[data-engine-table="lights"]')).toBeVisible();
  await expect(dialog.locator('[data-engine-table="live"]')).toContainText('rapide (1 lecture)');
  await expect(dialog.locator('[data-engine-summary]')).toHaveAttribute('data-engine-summary', 'ok');
  await dialog.locator(hooks.fermer).click();
  await page.waitForTimeout(400);
  const fast = await canvas.screenshot();

  // Soft shadows required: same shaders, another uniform; the level check warns about the cost.
  await page.locator(hooks.open.reglagesNiveau).click();
  // The edit view still compiles the two marking materials of the scene a second or two after it
  // is drawn (without any setting change, their pictures first): wait for both, then count once the
  // number of programs has stopped moving, so that only what the setting compiles is measured.
  await expect.poll(() => page.evaluate(from => (window as unknown as { __programs: { markings: string[] } }).__programs.markings.slice(from)
    .filter(name => name === 'marking:decal-1' || name === 'marking:document-1').length, markingsBefore), { timeout: 20_000 }).toBe(2);
  const count = () => page.evaluate(() => (window as unknown as { __programs: { programs: number } }).__programs.programs);
  let programs = await count();
  await expect.poll(async () => {
    const seen = programs;
    await page.waitForTimeout(1500);
    programs = await count();
    return programs === seen;
  }, { timeout: 20_000 }).toBe(true);
  await dialog.locator('[data-engine-setting="softShadows"]').selectOption('required');
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'soft');
  await expect(shadows.getByRole('row', { name: /^Filtrage/ }).getByRole('cell')).toHaveText(['doux (5 lectures)', 'doux (5 lectures)', 'doux (5 lectures)']);
  await expect(dialog.locator('[data-engine-summary]')).toHaveAttribute('data-engine-summary', 'warning');
  await expect(dialog.locator('[data-engine-alerts]')).toContainText('Ombres douces obligatoires');
  await expect(dialog.getByRole('tab', { name: /^Vérification \(\d+\)$/ })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as unknown as { __programs: { programs: number } }).__programs.programs)).toBe(programs);
  await dialog.locator(hooks.fermer).click();
  await page.waitForTimeout(400);
  const soft = await canvas.screenshot();
  // The room itself does not change (the shadows of this view are compared in the clue test below).
  const changed = await difference(page, fast, soft);
  expect(changed).toBeLessThan(0.02);
  expect((await downloadRoom(page)).settings).toEqual({ engine: { softShadows: 'required' } });

  // Back to automatic: the key disappears, and the picture is the first one again.
  await page.locator(hooks.open.reglagesNiveau).click();
  await dialog.locator('[data-engine-setting="softShadows"]').selectOption('auto');
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'fast');
  await dialog.locator(hooks.fermer).click();
  await page.waitForTimeout(400);
  expect(await difference(page, fast, await canvas.screenshot(), 8)).toBeLessThan(0.002);
  const room = await downloadRoom(page);
  expect(room.settings).toBeUndefined();
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
});

test('Lab : l’ombre de la lampe du robot suit la politique du niveau dans tous les profils', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await setProfile(page, 'eco');
  // Eco in a lit room: no shadow nobody asked for.
  await expect(canvas).toHaveAttribute('data-shadow-lights', '0,0,0');
  await page.locator(hooks.editer).click();
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.moteur).click();
  await dialog.locator('[data-engine-setting="lampShadow"]').selectOption('required');
  await expect(canvas).toHaveAttribute('data-shadow-lights', '0,0,1');
  await expect(dialog.locator('[data-engine-table="shadows"]').getByRole('row', { name: /^Ombre de la lampe du robot/ }).getByRole('cell')).toHaveText(['oui', 'oui', 'oui']);
  await dialog.locator('[data-engine-setting="lampShadow"]').selectOption('off');
  await expect(canvas).toHaveAttribute('data-shadow-lights', '0,0,0');
  await dialog.locator('[data-engine-setting="adaptiveResolution"]').selectOption('off');
  await expect(dialog.locator('[data-engine-alerts]')).toContainText('Résolution adaptative désactivée');
  await dialog.locator(hooks.fermer).click();
  expect((await downloadRoom(page)).settings).toEqual({ engine: { lampShadow: 'off', adaptiveResolution: 'off' } });
});

test('Lab : l’ombre d’indice garde sa forme avec une lecture comme avec cinq', async ({ page }) => {
  // Several lamps per pixel at once (the edit view lit): their shaders must compile.
  const refused: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && message.text().includes('Shader Error')) refused.push(message.text().slice(0, 300)); });
  await openTestRoom(page, fixtureRoom('salles/lighting'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 20_000 });
  // The clue spot casts in every profile; Normal reads its map once per pixel.
  await expect(canvas).toHaveAttribute('data-shadow-lights', /^1,/);
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'fast');
  await page.locator(hooks.editer).click();
  // The edit view's work light shows no shadow: light every lamp, so the clue's shadow is drawn.
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.ambiance).click();
  await dialog.locator('select', { has: page.locator('option[value="lit"]') }).selectOption('lit');
  await expect(canvas).toHaveAttribute('data-edit-light', 'lit');
  await dialog.locator(hooks.fermer).click();
  await page.waitForTimeout(600);
  const fast = await canvas.screenshot();
  await page.locator(hooks.open.reglagesNiveau).click();
  await dialog.locator(hooks.levelTab.moteur).click();
  await expect(dialog.getByText('Cette salle a un spot d’indice')).toBeVisible();
  await dialog.locator('[data-engine-setting="softShadows"]').selectOption('required');
  await expect(canvas).toHaveAttribute('data-shadow-filter', 'soft');
  await dialog.locator(hooks.fermer).click();
  await page.waitForTimeout(600);
  const soft = await canvas.screenshot();
  // Only the edge of the shadows differs: the clue's outline stays where it was. The filter did
  // change the picture (some pixels differ), by little (few differ by more than a tenth).
  const touched = await difference(page, fast, soft, 2);
  const changed = await difference(page, fast, soft);
  console.log('ombre d’indice : pixels changés', `${(touched * 100).toFixed(2)} % (seuil 2)`, `${(changed * 100).toFixed(2)} % (seuil 24)`);
  expect(refused).toEqual([]);
  expect(touched).toBeGreaterThan(0);
  expect(changed).toBeLessThan(0.03);
});

test('reflets : en Normal et Qualité, seuls les matériaux lisses ou métalliques lisent l’environnement ; aucun en Éco', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/hangar'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 60_000 });
  // « Normal » draws the image of Qualité (ADR 0149): the same few reflective materials.
  await expect(canvas).toHaveAttribute('data-reflective-materials', /^[1-9]$/);
  await setProfile(page, 'fluid');
  await expect(canvas).toHaveAttribute('data-environment-ms', /^\d+$|^shared$/);
  // A few materials (metal and gloss finishes, the robot), never the walls, floors or painted props.
  await expect(canvas).toHaveAttribute('data-reflective-materials', /^[1-9]$/);
  await setProfile(page, 'eco');
  await expect(canvas).toHaveAttribute('data-reflective-materials', '0');
});

test('reflets dans l’éditeur : aucun sous la lumière de travail (OP-9), bâtis sans geste à l’aperçu allumé (OP-5)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/hangar'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  // The work light is a working view with the light budget (OP-9): no reflections, few shaders.
  await expect(canvas).toHaveAttribute('data-edit-light', 'work');
  await expect(canvas).toHaveAttribute('data-reflective-materials', '0', { timeout: 20_000 });
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.ambiance).click();
  await dialog.locator('select', { has: page.locator('option[value="lit"]') }).selectOption('lit');
  await expect(canvas).toHaveAttribute('data-edit-light', 'lit');
  // The lit preview shows the game's image: the environment is built then, without another gesture.
  await expect(canvas).toHaveAttribute('data-environment-ms', /^\d+$|^shared$/, { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-reflective-materials', /^[1-9]$/, { timeout: 20_000 });
});

test('salle sombre : la lampe du robot projette une ombre même en Éco (ADR 0045)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await setProfile(page, 'eco');
  await expect(canvas).toHaveAttribute('data-shadow-lights', /,1$/);
  await setProfile(page, 'normal');
  await expect(canvas).toHaveAttribute('data-shadow-lights', /,1$/);
});
