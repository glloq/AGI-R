// INSPECTEUR-1 (docs/103, réponse 1100 de greg) : l'inspecteur suit le même ordre pour tout objet —
// ce que fait l'objet d'abord, la physique repliée en bas — ne déborde jamais en largeur, et ses
// volets ouverts ou fermés sont retenus par sorte d'objet.
import { expect, test, type Page } from '@playwright/test';
import { selectEntity } from './helpers';

/** The blocks of the norm, top to bottom (docs/103 § 2). */
const ORDER = ['interactions', 'handling-group', 'links', 'appearance', 'object-particles', 'object-sounds', 'object-ambiance', 'reading-group', 'mesh-config', 'transform'] as const;

async function shownBlocks(page: Page) {
  return page.locator('[data-panel="right"] [data-edit-form]').evaluate((form, order) => {
    const blocks = [...form.querySelectorAll<HTMLElement>(':scope > details.edit-group')].filter(block => block.checkVisibility());
    const names = blocks.map(block => order.find(name => block.hasAttribute(`data-${name}`)) ?? '?');
    return { names, overflow: form.scrollWidth - form.clientWidth };
  }, [...ORDER]);
}

test('inspecteur : même ordre pour chaque sorte d’objet, physique repliée en bas, pas de débordement', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  // A kit prop, a ZIA screen, a floor-plan wall and lamp, a switch, a crate to push.
  for (const id of ['accueil-chaise-1', 'zia-ecran-vert', 'plan-wall-1', 'plan-lamp-rouge-1', 'bouton-rouge', 'sombre-cartons']) {
    await selectEntity(page, id);
    const { names, overflow } = await shownBlocks(page);
    expect(names, id).not.toContain('?');
    expect(names, id).toEqual([...names].sort((a, b) => ORDER.indexOf(a as typeof ORDER[number]) - ORDER.indexOf(b as typeof ORDER[number])));
    expect(names.slice(-2), id).toEqual(['mesh-config', 'transform']);
    expect(overflow, id).toBeLessThanOrEqual(0);
    await expect(page.locator('[data-mesh-config]'), id).not.toHaveAttribute('open', '');
  }
  // INSPECTEUR-2 : a switch's signals in their own « Liens » fold, right after what it does.
  await selectEntity(page, 'bouton-rouge');
  expect((await shownBlocks(page)).names.slice(0, 2)).toEqual(['interactions', 'links']);
  await expect(page.locator('[data-links] [data-signal-fields]')).toBeVisible();
  // A chair has no signal: no « Liens ».
  await selectEntity(page, 'accueil-chaise-1');
  await expect(page.locator('[data-links]')).toBeHidden();
  // R-01: its settings only, not the level's links.
  await page.locator('[data-tree-item="robot"] > .scene-tree-row').evaluate((row: HTMLElement) => row.click());
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  await expect(page.locator('[data-room-wiring]')).toBeHidden();
  // A crate to push: « Inertie et glissade » unfolds its physical properties (finalisation).
  await selectEntity(page, 'sombre-cartons');
  await page.locator('[data-push-more] > summary').click();
  await page.locator('[data-push-physics]').click();
  await expect(page.locator('[data-mesh-config]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-physics]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-physics]')).toBeInViewport();
});

test('inspecteur : volets retenus par sorte d’objet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  const physics = page.locator('[data-mesh-config]');
  // Opened on a chair: open for every chair, closed for a wall.
  await selectEntity(page, 'accueil-chaise-1');
  await physics.locator(':scope > summary').click();
  await expect(physics).toHaveAttribute('open', '');
  await selectEntity(page, 'plan-wall-1');
  await expect(physics).not.toHaveAttribute('open', '');
  await selectEntity(page, 'accueil-chaise-2');
  await expect(physics).toHaveAttribute('open', '');
  // Closed again on a chair: it stays closed after a wall.
  await physics.locator(':scope > summary').click();
  await expect(physics).not.toHaveAttribute('open', '');
  await selectEntity(page, 'plan-wall-1');
  await selectEntity(page, 'accueil-chaise-1');
  await expect(physics).not.toHaveAttribute('open', '');
  // Opened and another object chosen at once, before the browser says the fold moved: still kept.
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-mesh-config] > summary')!.click();
    document.querySelector<HTMLElement>('[data-tree-item="plan-wall-1"] > .scene-tree-row')!.click();
  });
  await expect(physics).not.toHaveAttribute('open', '');
  await selectEntity(page, 'accueil-chaise-2');
  await expect(physics).toHaveAttribute('open', '');
});

test('Orchestrer : à droite, seulement ce que fait l’objet, ses liens réglés une fois', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  await selectEntity(page, 'bouton-rouge');
  await page.locator('[data-automate-mode]').click();
  const right = page.locator('[data-panel="right"]');
  await expect(right.locator('[data-interactions]')).toBeVisible();
  // « Liens » would repeat the card of the object, which sets them (FINITION-1, docs/190).
  await expect(right.locator('[data-links]')).toBeHidden();
  for (const hidden of ['[data-mesh-config]', '[data-transform]', '[data-reading-group]', '[data-resource-cost]']) await expect(right.locator(hidden)).toBeHidden();
  // Back in « Construire », everything is there again.
  await page.locator('[data-atelier-build]').click();
  await expect(right.locator('[data-mesh-config]')).toBeVisible();
  await expect(right.locator('[data-links]')).toBeVisible();
});

// INSPECTEUR-4 (docs/139) : ce qui se répète ou ne sert pas est replié ou retiré.
test('Construire allégé : volets repliés, titres et aides sans répétition, barre de la vue entière à 1366 px', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  const right = page.locator('[data-panel="right"]');
  // A furnished level: no first steps. Every button of the view's bar is in sight.
  await expect(right.locator('.room-start')).toHaveCount(0);
  const bar = page.locator('.editor-topbar:not(.mesh-topbar)');
  expect(await bar.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
  // A wall: its room's covering in its card, the material of this wall alone folded, no second hint.
  await selectEntity(page, 'plan-wall-1');
  await expect(right.locator('[data-surface-presets="walls"]').first()).toBeVisible();
  await expect(right.locator('[data-appearance]')).not.toHaveAttribute('open', '');
  await expect(right.locator('[data-structure-hint]')).toBeHidden();
  // A display: its signal folded; a switch: open, with how many links it has, its kind said once.
  await selectEntity(page, 'code-sol');
  await expect(right.locator('[data-links]')).not.toHaveAttribute('open', '');
  await selectEntity(page, 'bouton-rouge');
  await expect(right.locator('[data-links]')).toHaveAttribute('open', '');
  await expect(right.locator('[data-links-summary]')).toHaveText(/^· \d+$/);
  await expect(right.locator('[data-object-settings] h3').first()).toBeHidden();
  // A box to tick is on the line of its words.
  const box = right.locator('[data-object-settings] label:has(> input[type="checkbox"])').first();
  expect(await box.evaluate(element => getComputedStyle(element).display)).toBe('flex');
});
