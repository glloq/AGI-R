// Lot Z-2 (docs/72 ; greg 2026-12-10, réponses 104, 105, 111) : le visage de ZIA sur un écran du kit,
// posé depuis le rail, réglé dans l'inspecteur (teinte, regard, réaction), animé dans la vue.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('écran de ZIA : posé depuis le rail, teinte réglée, son visage dans la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Écrans');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="zia:monitor"]').press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^monitor-\d+$/);
  const id = await view.getAttribute('data-edit-selection');
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toHaveText('ZIA · Vert phosphore');
  // The view draws her face on it.
  await expect(view).toHaveAttribute('data-zia-screens', new RegExp(`${id}:(neutral|friendly|blink)`));
  // The inspector: her tint, her eyes, her reaction.
  const section = page.locator('[data-zia-section]');
  await expect(section).toBeVisible();
  await section.locator('[data-zia-tint="amber"]').click();
  await expect(section.locator('[data-zia-tint="amber"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toHaveText('ZIA · Ambre');
  // ZIA-NOEUDS-8: « Salue R-01 à l'approche » lays its zone and its reaction (Orchestrer shows them).
  const greet = section.locator('[data-zia-greet] input');
  await greet.check();
  await expect(page.locator('[data-zia-section] [data-zia-greet] input')).toBeChecked();
  await page.screenshot({ path: test.info().outputPath('zia-ecran.png') });
  await page.locator('[data-zia-section] [data-zia-greet] input').uncheck();
  await expect(page.locator('[data-zia-section] [data-zia-greet] input')).not.toBeChecked();
  // Back to the kit's drawing (lot EC-1, « Ce que montre l’écran »): no face on that screen any more.
  await page.locator('[data-screen-section] [data-screen-show]').selectOption('kit');
  await expect(page.locator('[data-zia-tint]')).toHaveCount(0);
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toHaveCount(0);
});

test('en jeu : son visage sur deux écrans, elle regarde le robot qui s’approche', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'ZIA sur les écrans',
    entities: [...fixture.entities,
      { id: 'socle', label: 'Socle', position: [0.7, 0.35, 0.6], size: [0.6, 0.7, 0.4], color: '#5f6b75', solid: true },
      { id: 'ecran-zia', label: 'Écran', position: [0.7, 0.9, 0.6], size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', zia: { tint: 'green' } },
      { id: 'mur-zia', label: 'Grand écran', position: [-0.6, 1.4, -2.94], size: [1.4, 0.95, 0.12], color: '#2c343a', solid: true, model: 'video-conference-screen', zia: { tint: 'blue' } },
    ],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  // Near and in front: she smiles at the robot and looks at it (to her right, the robot's left).
  await expect(view).toHaveAttribute('data-zia-screens', /ecran-zia:(friendly|blink)/);
  await expect(view).toHaveAttribute('data-zia-screens', /ecran-zia:friendly@-?[0-9.]+,-?[0-9.]+/);
  await expect(view).toHaveAttribute('data-zia-screens', /mur-zia:(neutral|blink)/);
  // Closer, to the robot's left: her eyes follow it.
  await view.click({ position: { x: 20, y: 400 } });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowUp');
  await page.screenshot({ path: test.info().outputPath('zia-en-jeu.png') });
});

test('en jeu : le tableau des scores s’allume à l’approche, E l’ouvre en grand (Z-13, réponse 660)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Tableau des scores',
    entities: [...fixture.entities,
      { id: 'socle', label: 'Socle', position: [0.7, 0.35, 0.6], size: [0.6, 0.7, 0.4], color: '#5f6b75', solid: true },
      { id: 'tableau', label: 'Tableau des scores', position: [0.7, 0.9, 0.6], size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', screen: { show: 'scores', scores: { title: 'Bravo R-01' } } },
    ],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-zia-screens', /tableau:scores/);
  await view.focus();
  await page.keyboard.press('KeyE');
  const board = page.locator('[data-score-board]');
  await expect(board).toBeVisible();
  await expect(board).toContainText('Bravo R-01');
  await expect(board).toContainText('Temps total');
  await expect(board).toContainText('Batterie restante');
  await page.screenshot({ path: test.info().outputPath('tableau-scores-en-grand.png') });
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);
});
