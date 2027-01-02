// CHOIX-30 (greg, 2026-12-30 ; docs/190) : Animer s'ouvre sur les objets, un objectif se règle par une
// phrase, la fin du niveau se montre en jeu si son auteur le veut.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

const end = { id: 'fin', label: 'Fin du niveau', position: [-4.7625, 0.25, 0.1], size: [0.8, 0.5, 0.8], color: '#4be08a', solid: false, mechanism: { type: 'exit', locked: false, walk: true } };
const level = () => { const room = fixtureRoom('salles/switch'); return { ...room, entities: [...room.entities as object[], end] }; };

/** Pixels of the green of the mark, in what the player sees. */
async function greens(page: Page) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const { data: pixels } = ctx.getImageData(0, 0, image.width, image.height);
    let count = 0;
    for (let at = 0; at < pixels.length; at += 4) if (pixels[at + 1]! > 100 && pixels[at + 1]! < 245 && pixels[at + 1]! > pixels[at]! * 1.8 && pixels[at + 1]! > pixels[at + 2]! * 1.4) count++;
    return count;
  }, shot);
}

test('la fin du niveau : une cible verte au sol en jeu, seulement si son auteur la coche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1100, height: 720 });
  await openTestRoom(page, level(), { atelier: 'construire' });
  const pick = async () => {
    await page.locator(hooks.leftTab.arborescence).click();
    await page.locator('[data-tree-filter]').fill('Fin du niveau');
    await page.locator('[data-tree-item="fin"]').first().click();
  };
  await pick();
  const mark = page.locator('[data-exit-mark] input');
  await expect(mark).not.toBeChecked();
  await mark.check();
  await expect(mark).toBeChecked();
  await page.locator(hooks.tester).click();
  await expect.poll(() => greens(page), { timeout: 30_000 }).toBeGreaterThan(1500);
  const marked = await greens(page);
  await page.locator(hooks.editer).click();
  await pick();
  await mark.uncheck();
  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toBeVisible();
  // The target gone, the green left is that of the room (lights over the doors, R-01's LEDs).
  await expect.poll(() => greens(page), { timeout: 30_000 }).toBeLessThan(marked / 2);
});

test('un objectif se lit et se règle comme une phrase', async ({ page }) => {
  await openTestRoom(page, level(), { atelier: 'construire' });
  await page.locator(hooks.open.reglagesNiveau).click();
  const settings = page.locator('dialog.level-dialog');
  await settings.locator(hooks.levelTab.objectifs).click();
  await settings.locator('[data-objective-add]').click();
  const step = settings.locator('[data-objective-step="etape-1"]');
  const signal = step.locator('[data-objective-signal]'), expected = step.locator('[data-objective-expected]');
  // An end that nothing locks never says yes: it is not offered.
  await expect(signal.locator('option[value="fin"]')).toHaveCount(0);
  await signal.selectOption('switch-1-gate');
  await expect(expected.locator('option')).toHaveText(['est ouverte', 'est fermée']);
  await expected.selectOption('false');
  await expect(expected.locator('option:checked')).toHaveText('est fermée');
});

test('Animer s’ouvre sur les objets ; un objet déjà choisi, sur les animations', async ({ page }) => {
  await openTestRoom(page, level(), { atelier: 'construire' });
  const tree = page.locator(hooks.leftTab.arborescence), clips = page.locator('[data-left-tab="animations"]');
  await page.locator(hooks.atelier.animer).click();
  await expect(tree).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await page.locator('[data-tree-filter]').fill('Voyant');
  await page.locator('[data-tree-item="switch-1-indicator"]').first().click();
  await page.locator(hooks.atelier.construire).click();
  await page.locator(hooks.atelier.animer).click();
  await expect(clips).toHaveAttribute('aria-selected', 'true');
});
