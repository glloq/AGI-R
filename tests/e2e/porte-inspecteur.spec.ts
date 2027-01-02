// greg 2026-12-17: a door clicked in « Construire » shows all its settings in the inspector — the
// leaf or its lintel alike: type and look, size, frame, opening at the approach, delete.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('porte du plan : tous ses réglages dans l’inspecteur, qu’on clique le battant ou le linteau', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await selectEntity(page, 'plan-lintel-porte-reunion');
  const section = page.locator('[data-inspector-door="porte-reunion"]');
  await expect(section).toBeVisible();
  await expect(section.locator('[data-inspector-door-picker]')).toBeVisible();
  await expect(section.locator('[data-inspector-door-field="width"]')).toHaveValue('0.9');
  await section.locator('[data-inspector-door-field="width"]').fill('1.2');
  await section.locator('[data-inspector-door-field="width"]').dispatchEvent('change');
  await expect(page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-field="width"]')).toHaveValue('1.2');
  await page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-frame]').selectOption({ index: 1 });
  await expect(page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-frame]')).not.toHaveValue('none');
  const auto = page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-auto]');
  await expect(auto).toBeVisible();

  // INSPECTEUR-6: its leaf asks how it opens and its model once, in the plan's tabs.
  await selectEntity(page, 'plan-door-porte-reunion');
  await expect(page.locator('[data-inspector-door="porte-reunion"]')).toBeVisible();
  await expect(page.locator('[data-panel="right"] [data-field="door-motion"]')).toHaveCount(0);
  await expect(page.locator('[data-model-choice-label]')).toBeHidden();
  // INSPECTEUR-7: its colour is kept by the plan, through its next change.
  await page.locator('[data-edit-color]').evaluate((input: HTMLInputElement) => { input.value = '#aa3322'; input.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-field="width"]').fill('1.1');
  await page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-field="width"]').dispatchEvent('change');
  await expect(page.locator('[data-inspector-door="porte-reunion"] [data-inspector-door-field="width"]')).toHaveValue('1.1');
  await expect(page.locator('[data-edit-color]')).toHaveValue('#aa3322');

  // A door commanded in « Orchestrer » stays, and says why.
  await selectEntity(page, 'plan-door-porte-reserve');
  await page.locator('[data-inspector-door="porte-reserve"] [data-inspector-door-remove]').click();
  // LIENS-16: said with what uses it, kept unless the author takes those links away too.
  await expect(page.locator('[data-removal]')).toContainText('sert encore ailleurs');
  await page.locator('[data-removal]').getByRole('button', { name: 'Garder l’objet' }).click();
  await expect(page.locator('[data-inspector-door="porte-reserve"]')).toBeVisible();
  // A walled-up door with nothing behind: removed.
  await selectEntity(page, 'plan-door-porte-escalier');
  await page.locator('[data-inspector-door="porte-escalier"] [data-inspector-door-remove]').click();
  await expect(page.locator('[data-inspector-door="porte-escalier"]')).toHaveCount(0);
});

// Lot AC-5 (docs/93): a low passage with a room behind is open, or shut by a robot flap or a grille
// that opens (rises, sinks, slides), in one of five colours.
test('passage bas du plan : trappe robot choisie dans l’inspecteur, puis sa couleur et son ouverture', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/hangar'), { edit: true });
  await selectEntity(page, 'plan-lintel-porte-reserve');
  const section = page.locator('[data-inspector-door="porte-reserve"]');
  await expect(section.locator('[data-door-look="open"]')).toHaveAttribute('aria-pressed', 'true');
  await section.locator('[data-door-look="flap"]').click();
  // The flap is a leaf now: selected by itself, its colours and motions offered.
  await selectEntity(page, 'plan-door-porte-reserve');
  const leaf = page.locator('[data-inspector-door="porte-reserve"]');
  await expect(leaf.locator('[data-door-look="flap"]')).toHaveAttribute('aria-pressed', 'true');
  await leaf.locator('[data-door-tint="#3fa05a"]').click();
  await expect(page.locator('[data-inspector-door="porte-reserve"] [data-door-tint="#3fa05a"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-inspector-door="porte-reserve"] [data-door-motion="slide"]').click();
  await expect(page.locator('[data-inspector-door="porte-reserve"] [data-door-motion="slide"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-inspector-door="porte-reserve"] [data-inspector-door-auto]')).toBeVisible();
});

// INSPECTEUR-8: an arch leaves nothing to click in the view; the tree lists it and opens « Portes » on it.
test('arche du plan : choisie dans l’arborescence, remplacée par une porte dans « Portes et trappes »', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  // A door commanded in « Orchestrer » keeps its leaf: the refused arch does not stay pressed.
  await selectEntity(page, 'plan-door-porte-reunion');
  const held = page.locator('[data-inspector-door="porte-reunion"]');
  await held.locator('[data-door-family="passage"]').click();
  await held.locator('[data-door-look="open"]').click();
  await expect(page.getByText('elle garde son vantail').first()).toBeAttached();
  await expect(held.locator('[data-door-look="open"][aria-pressed="true"]')).toHaveCount(0);

  await selectEntity(page, 'plan-lintel-porte-pause');
  const free = page.locator('[data-inspector-door="porte-pause"]');
  await free.locator('[data-door-look="open"]').click();
  await expect(free).toHaveCount(0);

  await page.locator('[data-left-tab="tree"]').click();
  await page.locator('[data-tree-item="level:openings"] > .scene-tree-row').click();
  await page.locator('[data-tree-item="opening:porte-pause"] > .scene-tree-row').click();
  await expect(page.locator('[data-door-side]')).toBeVisible();
  await expect(page.locator('[data-door-side] [data-door-tool-message]')).toContainText('Couloir / Salle de pause');
  await expect(page.locator('[data-door-side] [data-door-tool-list] li[aria-current="true"]')).toHaveCount(1);
  await page.locator('[data-door-side] [data-door-family="swing"]').click();
  await page.locator('[data-door-side] [data-door-look="wood"]').click();
  await expect(page.locator('[data-inspector-door="porte-pause"]')).toBeVisible();
  await page.locator('[data-left-tab="tree"]').click();
  await expect(page.locator('[data-tree-item="level:openings"]')).toHaveCount(0);
});
