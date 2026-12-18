// INSPECTEUR-1 (docs/103, réponse 1100 de greg) : l'inspecteur suit le même ordre pour tout objet —
// ce que fait l'objet d'abord, la physique repliée en bas — ne déborde jamais en largeur, et ses
// volets ouverts ou fermés sont retenus par sorte d'objet.
import { expect, test, type Page } from '@playwright/test';
import { selectEntity } from './helpers';

/** The blocks of the norm, top to bottom (docs/103 § 2). */
const ORDER = ['interactions', 'appearance', 'object-ambiance', 'reading-group', 'mesh-config', 'transform'] as const;

async function shownBlocks(page: Page) {
  return page.locator('[data-panel="right"] [data-edit-form]').evaluate((form, order) => {
    const blocks = [...form.querySelectorAll<HTMLElement>(':scope > details.edit-group')].filter(block => !block.hidden);
    const names = blocks.map(block => order.find(name => block.hasAttribute(`data-${name}`)) ?? '?');
    return { names, overflow: form.scrollWidth - form.clientWidth };
  }, [...ORDER]);
}

test('inspecteur : même ordre pour chaque sorte d’objet, physique repliée en bas, pas de débordement', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  // A kit prop, a ZIA screen, a floor-plan wall and lamp, a switch, a platform, a crate to push.
  for (const id of ['accueil-chaise-1', 'zia-ecran-vert', 'plan-wall-1', 'plan-lamp-rouge-1', 'bouton-rouge', 'saut-marche', 'caisse']) {
    await selectEntity(page, id);
    const { names, overflow } = await shownBlocks(page);
    expect(names, id).not.toContain('?');
    expect(names, id).toEqual([...names].sort((a, b) => ORDER.indexOf(a as typeof ORDER[number]) - ORDER.indexOf(b as typeof ORDER[number])));
    expect(names.slice(-2), id).toEqual(['mesh-config', 'transform']);
    expect(overflow, id).toBeLessThanOrEqual(0);
    await expect(page.locator('[data-mesh-config]'), id).not.toHaveAttribute('open', '');
  }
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
});
