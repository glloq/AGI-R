// Lot CONDUITS-27 (docs/117 § 28, greg 2026-12-31 « je ne vois pas où régler l'ajout de tapis roulant ») :
// le tapis choisi avant de tracer, puis posé et retiré d'un bouton sur un conduit cliqué.
import { expect, test, type Locator } from '@playwright/test';
import { entityCount, fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('CONDUITS-27 : le tapis roulant se choisit avant de tracer, et d’un bouton sur un conduit', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const click = async (at: readonly [number, number, number]) => {
    await view.evaluate((canvas, value) => {
      delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
      canvas.parentElement!.dataset.tubeProbe = value;
    }, at.join(','));
    await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
    const [x, y] = (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
    await page.mouse.click(x, y);
  };
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // Le prochain conduit : un tapis rapide vers le départ.
  const next = side.locator('[data-duct-next-belt]');
  const card = side.locator('[data-duct-belt-card]');
  const speed = (at: Locator, value: string) => expect(at.locator('[data-duct-belt-now]')).toHaveAttribute('data-duct-belt-now', value);
  await next.locator('[data-duct-belt-way="-1"]').click();
  await next.locator('[data-duct-belt-speed="1.4"]').click();
  await speed(next, '-1.4');
  await click([-2.2, 0, 4]);
  await click([2, 0, 5]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await speed(card, '-1.4');
  await expect(side.locator('[data-duct-belt-turns]')).toHaveValue('curve');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-belt-1')).toBe(1);
  // Le choix reste pour les suivants ; remis à « aucun ».
  await page.keyboard.press('Escape');
  await speed(next, '-1.4');
  await next.locator('[data-duct-belt-way="0"]').click();
  // Un conduit déjà posé : le bouton met le tapis, puis le retire.
  await click([0, 0.36, 2.4]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
  const button = side.locator('[data-duct-here="belt"]');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await speed(card, '0.8');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-1-belt-1')).toBe(1);
  // Ce côté laissé sans tapis : le bouton l'y remet.
  await side.locator('[data-duct-side-belt="0"]').selectOption('0');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(view).toHaveAttribute('data-duct-belt-sides', '');
  await button.click();
  await speed(card, '0');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-1-belt-1')).toBe(0);
  // La section reste là sans côté choisi : le sens, puis la vitesse.
  await card.locator('[data-duct-belt-way="-1"]').click();
  await card.locator('[data-duct-belt-speed="0.5"]').click();
  await speed(card, '-0.5');
  if (process.env.TAPIS_CAPTURE) await page.screenshot({ path: `${process.env.TAPIS_CAPTURE}-outil.png` });
  // Avec Sélection, la fiche d'un morceau du conduit, ou de son tapis, a la même section.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await selectEntity(page, 'plan-duct-conduit-1-belt-1');
  const sheet = page.locator('[data-panel="right"] .plan-element [data-duct-belt-card]');
  await speed(sheet, '-0.5');
  // « Prolonger vers » est aux tapis posés au sol : le plan referait ceux d'un conduit.
  await expect(page.locator('[data-form-settings="belt"]')).toHaveCount(0);
  await expect(page.locator('[data-panel="right"]').getByLabel('Vitesse (m/s)')).toHaveCount(0);
  await sheet.locator('[data-duct-belt-way="1"]').click();
  await speed(sheet, '0.5');
  if (process.env.TAPIS_CAPTURE) await page.screenshot({ path: `${process.env.TAPIS_CAPTURE}-selection.png` });
  // Retiré depuis son propre morceau : le conduit reste choisi, le tapis se remet au même endroit.
  await sheet.locator('[data-duct-belt-way="0"]').click();
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-1-belt-1')).toBe(0);
  await speed(sheet, '0');
  await sheet.locator('[data-duct-belt-way="1"]').click();
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-1-belt-1')).toBe(1);
});
