// RESEAU-1 (docs/213, greg 2026-12-28) : l'onglet ZIA règle le réseau de chaque pièce, des zones
// dans une pièce, et les haut-parleurs (portée, qui s'en sert), sur un grand plan au centre.
import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=terminaux');
  const dock = page.locator('[data-term-dock]');
  await dock.locator('[data-term-tab="places"]').click();
  await expect(dock.locator('[data-zia-places-plan]')).toBeVisible();
  return { dock, plan: dock.locator('[data-zia-places-plan]'), settings: dock.locator('[data-zia-places-settings]') };
};
/** Un point du niveau (x, z), en pixels de l'écran. */
const at = (page: Page, x: number, z: number) => page.locator('[data-zia-places-plan]').evaluate((node, [px, pz]) => {
  const point = new DOMPoint(px, pz).matrixTransform((node as unknown as SVGSVGElement).getScreenCTM()!);
  return { x: point.x, y: point.y };
}, [x, z] as const);

test('réseau : pièce réglée, zone dessinée, déplacée, réglée, supprimée ; le plan dit ce qui se passe à chaque endroit', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { dock, plan, settings } = await open(page);
  const hall = plan.locator('[data-zia-place-room="accueil"]');
  await expect(hall).toHaveAttribute('data-network', '2');
  await settings.locator('[data-term-key="zia-net-accueil-1"]').click();
  await expect(hall).toHaveAttribute('data-network', '1');
  await page.screenshot({ path: test.info().outputPath('zia-reseau-niveau.png') });

  // Une zone tirée dans l'accueil : coupée d'office, choisie, réglable.
  await dock.locator('[data-zia-places-tool="zone"]').click();
  const [from, to] = [await at(page, 1, 1), await at(page, 3, 2.5)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  const zone = plan.locator('[data-zia-zone-room="accueil"]');
  await expect(zone).toHaveAttribute('data-network', '0');
  await expect(settings.locator('[data-zia-zone-field="width"]')).toHaveValue('2');
  await expect(settings.locator('[data-zia-zone-field="depth"]')).toHaveValue('1.5');
  await expect(dock.locator('[data-zia-places-tool="choose"]')).toHaveAttribute('aria-pressed', 'true');
  // Bleu n'a pas de haut-parleur ici : elle se tait dans la zone, écrit à côté.
  await dock.locator('[data-cast-who="bleu"]').click();
  const readout = dock.locator('[data-zia-places-readout]');
  const inside = await at(page, 2, 1.7);
  await page.mouse.move(inside.x, inside.y);
  await expect(readout).toHaveAttribute('data-way', 'waits');
  const beside = await at(page, 6, 5);
  await page.mouse.move(beside.x, beside.y);
  await expect(readout).toHaveAttribute('data-way', 'notify');
  // Tirée d'un mètre à l'est, puis réglée, puis supprimée au clavier.
  const moved = await at(page, 3, 1.7);
  await page.mouse.move(inside.x, inside.y);
  await page.mouse.down();
  await page.mouse.move(moved.x, moved.y, { steps: 5 });
  await page.mouse.up();
  await expect(settings.locator('[data-zia-zone-field="x"]')).toHaveValue('2');
  await settings.locator('[data-zia-net="3"]').click();
  await expect(zone).toHaveAttribute('data-network', '3');
  await expect(settings.locator('[data-zia-net="3"]')).toBeFocused();
  await page.screenshot({ path: test.info().outputPath('zia-reseau-zone.png') });
  await page.keyboard.press('Delete');
  await expect(zone).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(zone).toHaveCount(1);
});

test('haut-parleurs : posé au mur d’un clic, portée, IA qui s’en servent, tiré vers un autre mur, ouvert dans Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { dock, plan, settings } = await open(page);
  // La pièce sombre : ZIA s'y tait hors du coin nord-est.
  const dark = await at(page, 10.5, 4.6);
  await page.mouse.click(dark.x, dark.y);
  await expect(settings.locator('[data-zia-silent="sombre"]')).toBeVisible();
  await dock.locator('[data-zia-places-tool="speaker"]').click();
  const wall = await at(page, 11, 6.8);
  await page.mouse.click(wall.x, wall.y);
  const made = plan.locator('[data-zia-speaker][aria-pressed="true"]');
  await expect(made).toHaveCount(1);
  const id = (await made.getAttribute('data-zia-speaker'))!;
  await settings.locator('[data-zia-speaker-whole]').click();
  await expect(settings.locator('[data-zia-speaker-reach]')).toHaveValue('30');
  await settings.locator('[data-zia-speaker-who="bleu"]').uncheck();
  await expect(settings.locator('[data-zia-speaker-who="bleu"]')).not.toBeChecked();
  await page.screenshot({ path: test.info().outputPath('zia-reseau-haut-parleur.png') });
  await dock.locator('[data-cast-who="bleu"]').click();
  await expect(plan.locator(`[data-zia-speaker="${id}"]`)).toHaveAttribute('data-serves', 'false');
  await dock.locator('[data-cast-who="zia"]').click();
  // Tiré vers le mur est.
  const dot = plan.locator(`[data-zia-speaker="${id}"] .zia-places-dot`);
  const [start, east] = [(await dot.boundingBox())!, await at(page, 12.9, 5.5)];
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(east.x, east.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await dot.getAttribute('cx'))).toBeGreaterThan(12.7);
  // Plus rien de muet dans la pièce.
  await settings.locator('[data-zia-places-back]').click();
  await expect(settings.locator('[data-zia-silent]')).toHaveCount(0);
  await settings.locator(`[data-zia-speaker-open="${id}"]`).click();
  await settings.locator('[data-zia-speaker-build]').click();
  await expect(dock).toBeHidden();
  // De retour dans ZIA, le haut-parleur choisi dans Construire est celui qu'on règle.
  await page.locator('[data-terminals-mode]').click();
  await expect(plan.locator(`[data-zia-speaker="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
});

test('réseau changé en jeu (RESEAU-2) : la pièce liste sa réaction, Orchestrer choisit la pièce ou tout le niveau', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { plan, settings } = await open(page);
  await plan.locator('[data-zia-place-room="grand-hall"]').click();
  await expect(settings.locator('[data-zia-net-reaction="zia-coupure"]')).toBeVisible();
  await expect(settings.locator('[data-zia-net-reaction="zia-photo"]')).toHaveCount(0);
  await settings.locator('[data-zia-places-back]').click();
  await plan.locator('[data-zia-place-room="rouge"]').click();
  await settings.locator('[data-zia-net-reaction="zia-photo"]').click();
  const card = page.locator('[data-rx-card]');
  const sentence = card.locator('[data-rx-sentence]');
  const where = card.locator('[data-key="do.2.room"]');
  await expect(where).toHaveValue('rouge', { timeout: 20_000 });
  await expect(sentence).toContainText('dans « Salle rouge »');
  await page.screenshot({ path: test.info().outputPath('zia-reseau-action.png') });
  await where.selectOption('sombre');
  await card.locator('[data-key="do.2.value"]').selectOption('0');
  await expect(sentence).toContainText('ouper le réseau de ZIA dans « Pièce sombre »');
  await where.selectOption('');
  await expect(sentence).toContainText('ouper le réseau de ZIA partout');
});
