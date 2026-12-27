// Passe UX de l'onglet Animer (lots ANIMER-2 à 4, docs/127), sur la sortie de boîte et sur un bras animé : l'animation lancée par
// une réaction n'est plus « jamais lancée », la timeline parle en mots, une piste choisit son objet,
// les articulations du bras sont groupées, le panneau s'ajuste à son contenu.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('Animer : qui lance l’animation, les actions de R-01 dans leur colonne', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/sortie-de-boite'), { atelier: 'animer' });
  await expect(page.locator('[data-animate-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  const clip = page.locator('[data-anim-clip]');

  // « Sortie de boîte » is played by a reaction of Orchestrer: said in Logique, no remark in Diagnostic.
  await clip.selectOption('sortie-de-boite');
  await expect(page.locator('[data-anim-clip-row="sortie-de-boite"] [data-anim-started-by="1"]')).toHaveCount(1);
  await page.locator('[data-anim-tab="logic"]').click();
  await expect(page.locator('[data-anim-starter="reaction"]')).toHaveCount(1);
  await page.locator('[data-anim-tab="diagnostic"]').click();
  await expect(page.locator('[data-advice-fix="autoplay"]')).toHaveCount(0);
  // The sentence opens Orchestrer on the zone that triggers the reaction (ANIMER-6), then back.
  await page.locator('[data-anim-tab="logic"]').click();
  await page.locator('[data-anim-starter="reaction"] button').click();
  await expect(page.locator('[data-automate-mode]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'zone-atelier');
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible();
  await clip.selectOption('sortie-de-boite');

  // The actions of R-01 stay in their column at 1366 px (ANIMER-9: long names spilled over the list).
  await page.locator('[data-anim-tab="robot"]').click();
  const spilled = await page.locator('.anim-robot-palette').evaluate(palette => {
    const right = palette.getBoundingClientRect().right;
    return [...palette.querySelectorAll('.anim-robot-kinds button')].filter(button => button.getBoundingClientRect().right > right + 1).length;
  });
  expect(spilled).toBe(0);

});

test('Animer : pistes lisibles, bras articulé, panneau ajusté', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/bras-anime'), { atelier: 'animer' });
  await expect(page.locator('[data-animate-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  const clip = page.locator('[data-anim-clip]');
  await page.locator('[data-anim-tab="timeline"]').click();

  // The arm: one « Articulation » track per joint, under the arm's name.
  await clip.selectOption('bras-salue');
  await expect(page.locator('.anim-head-group')).toContainText('Bras de la salle rouge');
  // Its five joints, and the smoke it lets out (docs/175).
  await expect(page.locator('[data-anim-heads] [data-anim-track]')).toHaveCount(6);
  await expect(page.locator('[data-anim-track="bras-anime-fumee"]')).toContainText('Débit des particules');
  await expect(page.locator('[data-anim-track="bras-anime-coude"]')).toContainText('Articulation « coude »');
  // A track's name chooses its object in the view (ANIMER-3).
  await page.locator('[data-anim-track="bras-anime-coude"] .anim-head-name').click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'bras-anime');
  await expect(page.locator('[data-anim-joints="bras-anime"] [data-anim-joint]')).toHaveCount(6);
  // ◆ of each joint, filled where its track has a key (0 s here, ANIMER-8).
  await expect(page.locator('[data-anim-joint-key="coude"]')).toHaveClass(/is-keyed/);
  await expect(page.locator('[data-anim-joint-key="poignet"]')).not.toHaveClass(/is-keyed/);

  // Double click on the panel's edge: it takes the height of its tracks, the view the rest.
  const dock = page.locator('[data-anim-dock]');
  const before = (await dock.boundingBox())!.height;
  await page.locator('[data-anim-resize]').dblclick();
  await expect(page.locator('[data-anim-message]')).toContainText('Panneau ajusté');
  expect((await dock.boundingBox())!.height).toBeLessThan(before);

  // A new animation with the arm chosen: the message names it, the empty timeline says what to do (ANIMER-7).
  await page.locator('[data-anim-new]').click();
  await expect(page.locator('[data-anim-message]')).toContainText('« Bras de la salle rouge » est choisi');
  await expect(page.locator('[data-anim-no-track]')).toBeVisible();
});
