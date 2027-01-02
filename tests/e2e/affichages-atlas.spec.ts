// Lot AF-2 (docs/77) : les textes, symboles et feuilles simples sont peints une fois dans l'atlas
// commun des affiches et dessinés avec elles en un seul lot, au lieu d'un dessin chacun.
import { expect, test, type Browser } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

/** Eight displays round the robot's start (two per wall): texts, symbols and papers. */
export function displaysRoom(clue: boolean) {
  const room = fixtureRoom('salles/lignes-au-sol') as { title: string; entities: Record<string, unknown>[]; spawn: number[] } & Record<string, unknown>;
  const [x, , z] = room.spawn as [number, number, number];
  const walls: [number, number, string][] = [[x, -2.919, '+z'], [x, 2.919, '-z'], [-5.919, z, '+x'], [1.919, z, '-x']];
  const contents = [
    { content: 'text', text: 'ACCUEIL', textStyle: { font: 'sans', bold: true, align: 'center', background: '#e8ecef' } },
    { content: 'document', document: { title: 'Note', lines: ['Ligne une', 'Ligne deux'] } },
    { content: 'text', text: 'SORTIE' },
    { content: 'symbol', symbol: 'arrow' },
  ];
  walls.forEach(([wx, wz, facing], wall) => {
    for (const side of [-0.4, 0.4]) {
      const across = facing[1] === 'x';
      room.entities.push({
        id: `affichage-${wall}-${side > 0 ? 'b' : 'a'}`, label: 'Affichage', solid: false, color: '#1d2b33',
        position: across ? [wx, 1.2, wz + side] : [wx + side, 1.2, wz], size: across ? [0.01, 0.3, 0.42] : [0.42, 0.3, 0.01],
        mechanism: { type: 'decal', facing, frame: 'none', clue, reveal: 'always', ...contents[(((wall >> 1) ^ wall) & 1) * 2 + (side > 0 ? 1 : 0)]! },
      });
    }
  });
  return room;
}

async function drawCalls(browser: Browser, clue: boolean) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await openTestRoom(page, displaysRoom(clue));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  // The warm-up draws what is hidden: counted once it is through.
  await expect(view).toHaveAttribute('data-shader-warmup', 'done', { timeout: 90_000 });
  await expect(view).toHaveAttribute('data-draw-calls', /\d+/);
  await page.waitForTimeout(800);
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/affichages-atlas-${clue ? 'indices' : 'atlas'}.png` });
  const calls = Number(await view.getAttribute('data-draw-calls'));
  await context.close();
  return calls;
}

test('textes, symboles et feuilles : un seul lot depuis l’atlas des affiches, les indices à part', async ({ browser }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  const atlas = await drawCalls(browser, false);
  // The same displays as clues: each keeps its own picture and draw (never merged, never reduced).
  const clues = await drawCalls(browser, true);
  expect(atlas).toBeLessThan(clues);
});

test('AF-3 : affiche à bandeau du catalogue, sa mise en page et les polices du système se choisissent dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="poster-banner"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^poster-banner-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  const style = page.locator('[data-decal-style]');
  await expect(style).toHaveValue('banner');
  await expect(style.locator('option')).toHaveCount(8);
  await style.selectOption('alert');
  // Chosen again: the room kept the new layout.
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-style]')).toHaveValue('alert');
  await expect(page.locator('[data-text-font] option')).toHaveText(['Sans empattement', 'Avec empattement', 'Machine à écrire', 'Étroite (panneaux)', 'Manuscrite']);
});

test('vignettes du catalogue : une affiche ou un texte n’envoie jamais une page d’atlas de 1024 px au GPU', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Uploads made by the thumbnail renderer (its canvas is 96 px): the widest picture it sends.
  await page.addInitScript(() => {
    const widest = { value: 0 };
    (window as unknown as { __thumbUpload: typeof widest }).__thumbUpload = widest;
    for (const type of [WebGLRenderingContext, WebGL2RenderingContext]) {
      for (const name of ['texImage2D', 'texSubImage2D'] as const) {
        const original = type.prototype[name] as (...args: unknown[]) => void;
        (type.prototype as unknown as Record<string, unknown>)[name] = function (this: WebGLRenderingContext, ...args: unknown[]) {
          const source = args.find(arg => arg instanceof HTMLCanvasElement || arg instanceof ImageBitmap || arg instanceof HTMLImageElement) as { width: number } | undefined;
          if (source && (this.canvas as HTMLCanvasElement).width === 96) widest.value = Math.max(widest.value, source.width);
          return original.apply(this, args);
        };
      }
    }
  });
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  // The banner poster (a text display) gets its picture.
  await expect(left.locator('[data-catalog-item="poster-banner"] img').first()).toHaveAttribute('src', /^data:image\/png/, { timeout: 60_000 });
  const widest = await page.evaluate(() => (window as unknown as { __thumbUpload: { value: number } }).__thumbUpload.value);
  expect(widest).toBeGreaterThan(0);
  expect(widest).toBeLessThan(1024);
});

test('AF-4 : le chevalet de bureau du catalogue garde son support, qu’on change dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="desk-tent"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^desk-tent-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  const support = page.locator('[data-decal-support]');
  await expect(support).toHaveValue('tent');
  await support.selectOption('tilted');
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-support]')).toHaveValue('tilted');
});

test('AF-5 : l’affiche suspendue du catalogue se règle dans l’inspecteur : câbles et dos à elle', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="hanging-poster"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^hanging-poster-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  await expect(page.locator('[data-decal-support]')).toHaveValue('hanging');
  await expect(page.locator('[data-decal-cable]')).toBeVisible();
  await expect(page.locator('[data-decal-verso-text]')).toBeHidden();
  await page.locator('[data-decal-verso]').selectOption('own');
  const back = page.locator('[data-decal-verso-text]');
  await expect(back).toBeVisible();
  await back.fill('SORTIE');
  await back.dispatchEvent('change');
  await page.locator('[data-decal-cable]').fill('0.8');
  await page.locator('[data-decal-cable]').dispatchEvent('change');
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-verso]')).toHaveValue('own');
  await expect(page.locator('[data-decal-verso-text]')).toHaveValue('SORTIE');
  await expect(page.locator('[data-decal-cable]')).toHaveValue('0.8');
  // A lectern keeps no back: the choice is hidden.
  await page.locator('[data-decal-support]').selectOption('stand');
  await expect(page.locator('[data-decal-verso]')).toBeHidden();
});

test('AF-6 : tableau blanc du catalogue, son fond et son cadre ; une image se règle en remplissage', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="board-white"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^board-white-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  const board = page.locator('[data-decal-board]');
  await expect(board).toHaveValue('white');
  await expect(page.locator('[data-decal-frame]')).toHaveValue('metal');
  await expect(page.locator('[data-decal-fit]')).toBeHidden();
  await board.selectOption('slate');
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-board]')).toHaveValue('slate');
  // As an image: how it fills the surface, and which part shows when cropped.
  await page.locator('[data-decal-content]').selectOption('texture');
  await expect(page.locator('[data-decal-fit]')).toBeVisible();
  await expect(page.locator('[data-decal-focus-x]')).toBeHidden();
  await page.locator('[data-decal-fit]').selectOption('fill');
  await expect(page.locator('[data-decal-focus-x]')).toBeVisible();
  await expect(page.locator('[data-decal-fit-object]')).toBeVisible();
});

test('AF-7 : panneau Sortie du catalogue, sa plaque et la bibliothèque de symboles dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="sign-exit"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^sign-exit-/);
  const id = (await view.getAttribute('data-edit-selection'))!;
  await expect(page.locator('[data-decal-symbol]')).toHaveValue('exit');
  await expect(page.locator('[data-decal-symbol] option')).toHaveCount(22);
  const plate = page.locator('[data-decal-sign-plate]');
  await expect(plate).toHaveValue('#1e8a4c');
  await page.locator('[data-decal-symbol]').selectOption('fire');
  await plate.selectOption('#c62828');
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-symbol]')).toHaveValue('fire');
  await expect(page.locator('[data-decal-sign-plate]')).toHaveValue('#c62828');
  await page.locator('[data-decal-sign-plate]').selectOption('');
  await selectEntity(page, '');
  await selectEntity(page, id);
  await expect(page.locator('[data-decal-sign-plate]')).toHaveValue('');
});

test('AF-8 : la section Affichage en trois étapes, celle qui n’a rien à régler se replie', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator('[data-catalog-family="displays"]').click();
  await left.locator('[data-catalog-section="displays/indices"] > summary').click();
  await left.locator('[data-catalog-item="board-white"]').first().press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^board-white-/);
  const titles = page.locator('[data-decal-fields] .decal-group-title');
  await expect(titles).toHaveText(['Ce qui est affiché', 'Fond et cadre', 'Support et pose']);
  await expect(page.locator('[data-decal-group="board"]')).toBeVisible();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-decal-fields]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/af8-affichage.png` });
  // A paper has no board nor frame: that step folds away; the support stays.
  await page.locator('[data-decal-content]').selectOption('document');
  await expect(page.locator('[data-decal-group="board"]')).toBeHidden();
  await expect(page.locator('[data-decal-group="support"]')).toBeVisible();
});
