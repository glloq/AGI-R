// Lot CONDUITS-26 (docs/117 § 27, greg 2026-12-29 : « il manque le tracé au survol encore une fois », « ça
// n'affiche que des points », « je n'arrive pas à faire une branche sur un conduit en hauteur »). Le bouton
// « Traits » éteint cachait aussi ce que l'outil trace : tout se joue ici avec lui éteint.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, fromAbove, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });
type At = readonly [number, number, number];

async function setup(page: Page) {
  // Deux pièces (x −3..3, z −4..0 et 0..6) et leur conduit « conduit-1 » au sol, le long de x = 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await page.locator('[data-aid="lines"]').click();
  await expect(view).toHaveAttribute('data-edit-lines', 'false');
  const go = async (at: At) => {
    await view.evaluate((canvas, value) => {
      delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
      canvas.parentElement!.dataset.tubeProbe = value;
    }, at.join(','));
    await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
    const [x, y] = (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
    await page.mouse.move(x, y, { steps: 3 });
  };
  const click = async (at: At) => { await go(at); await page.mouse.down(); await page.mouse.up(); };
  /** Le conduit montré avant d'être posé, et que la vue le dessine vraiment, en surfaces. */
  const shows = async (ghost: string | RegExp) => {
    await expect(view).toHaveAttribute('data-duct-ghost', ghost);
    await expect(view).toHaveAttribute('data-guide-fills', /^[1-9]/);
  };
  return { view, left, go, click, shows };
}

test('CONDUITS-26 : le conduit se montre plein du survol à Entrée, « Traits » éteint', async ({ page }) => {
  const { view, go, click, shows } = await setup(page);
  await go([-2.2, 0, 4]);
  await shows('-2.2 4|0');
  await click([-2.2, 0, 4]);
  await shows('-2.2 4|0');
  await go([2, 0, 5]);
  await shows('-2.2 4,2 4,2 5|0,0,0');
  await click([2, 0, 5]);
  await shows('-2.2 4,2 4,2 5|0,0,0');
  // Un clic refusé (retour en arrière) : ce qui est tracé reste montré, en rouge, avec la raison.
  await go([2, 0, 2]);
  await shows(/^-2\.2 4,2 4,2 5\|0,0,0\|refus$/);
  await expect(page.locator('[data-duct-draw-slope]')).toContainText('reviendrait sur lui-même');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '-2.2 4,2 4,2 5');
  // Le conduit pointé s'allume aussi.
  await page.keyboard.press('Escape');
  await go([0, 0.05, 1.8]);
  await expect(view).toHaveAttribute('data-duct-face', /^conduit-1:/);
  await expect(view).toHaveAttribute('data-guide-fills', /^[1-9]/);
});

test('CONDUITS-26 : une branche sort d’un conduit en hauteur, en deux clics ou tirée par-dessus un autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { view, left, go, click, shows } = await setup(page);
  await fromAbove(page);
  await left.locator('[data-duct-start]').selectOption('1');
  await click([1.3, 0, 5.2]);
  await go([1.3, 1, 0.6]);
  await shows('1.3 5.2,1.3 0.6|1,1');
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-levels', '1,1');
  await page.keyboard.press('Escape');
  // Cliqué, puis le sol plus loin : la branche se montre à la hauteur du conduit, et s'y pose.
  await click([1.3, 1.36, 4.4]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await go([-0.6, 1, 4.4]);
  await shows('1.3 4.4,-0.6 4.4|1,1');
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-levels', '1,1');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  // Tirée au-dessus du conduit posé au sol, elle passe par-dessus au lieu d'y plonger.
  await go([1.3, 1.2, 1.8]);
  await expect(view).toHaveAttribute('data-duct-face', /^conduit-2:/);
  await page.mouse.down();
  await go([0, 1, 1.8]);
  await shows(/\|1,1$/);
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-4');
  await expect(view).toHaveAttribute('data-duct-levels', '1,1');
});
