// Lots CONDUITS-21 à 23 (docs/117 § 22 à 24, greg 2026-12-29) : le conduit pointé s'allume et se tire en
// branche même vu de dessus, un bout s'aimante au mur pointé, une trappe à niveau d'accès se pose et se
// glisse dans le conduit.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });
type At = readonly [number, number, number];

async function screen(view: Locator, at: At) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, at.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}
async function setup(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const go = async (at: At) => page.mouse.move(...(await screen(view, at)), { steps: 3 });
  const click = async (at: At) => { await go(at); await page.mouse.down(); await page.mouse.up(); };
  return { view, left, go, click };
}

test('CONDUITS-21 : le conduit pointé s’allume, se tire de côté en branche, et un tracé s’y raccorde', async ({ page }) => {
  const { view, go, click } = await setup(page);
  await go([0, 0.05, 1.8]);
  await expect(view).toHaveAttribute('data-duct-face', /^conduit-1:/);
  await page.mouse.down();
  await go([1.5, 0.2, 1.8]);
  await expect(view).toHaveAttribute('data-duct-pull', /^1\./);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  // Lâché : l'autre conduit s'allume quand un tracé va le rejoindre, un clic le raccorde.
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected');
  await click([-2.2, 0, 4]);
  await go([0, 0.2, 2.2]);
  await expect(view).toHaveAttribute('data-duct-join', 'conduit-1');
  await page.mouse.down();
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(page.locator('[data-duct-message]')).toContainText('Raccordé au conduit 1');
});

test('CONDUITS-22 : un bout s’aimante au mur, avec sa trappe', async ({ page }) => {
  const { view, left, go, click } = await setup(page);
  await left.locator('[data-duct-mouth="hatch"]').click();
  // Presque au sol : au sol.
  await go([-2, 0.25, 0.08]);
  await expect(view).toHaveAttribute('data-duct-wall', 'x:0:-2:0');
  await click([-2, 0.25, 0.08]);
  await click([-2, 0.3, 2.5]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-ends', 'hatch,open');
});

test('CONDUITS-23 : une trappe à niveau d’accès se pose, se règle, se glisse et se retire', async ({ page }) => {
  const { view, go, click } = await setup(page);
  await click([0, 0.36, 2.4]);
  await page.locator('[data-duct-here="gate"]').click();
  await expect(view).toHaveAttribute('data-duct-gates', '1:0:0.6:niveau 1');
  await page.locator('[data-duct-gate-level="2"]').click();
  await expect(view).toHaveAttribute('data-duct-gates', '1:0:0.6:niveau 2');
  // Rien ne donne encore ce niveau : la fiche le dit, jusqu'à ce que R-01 l'ait au départ.
  await expect(page.locator('[data-duct-gate-locked]')).toBeVisible();
  await page.locator('[data-duct-gate-start]').selectOption('2');
  await expect(page.locator('[data-duct-gate-locked]')).toHaveCount(0);
  // Le conduit va de z = 3 à z = −2 ; la boule est au-dessus de la trappe.
  await go([0, 0.53, 2.4]);
  await page.mouse.down();
  await go([0, 0.34, 1.5]);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-gates', '1:0:1.5:niveau 2');
  await page.locator('[data-duct-gate-kind="auto"]').click();
  await expect(view).toHaveAttribute('data-duct-gates', '1:0:1.5:automatique');
  // Suppr retire la trappe, pas le conduit.
  await page.locator('canvas[data-robot-model]').focus().catch(() => undefined);
  await page.keyboard.press('Delete');
  await expect(view).toHaveAttribute('data-duct-gates', '');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
});
