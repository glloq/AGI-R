// « Tester » depuis un atelier : le jeu occupe la fenêtre. « Terminaux » et « Meshs » s'effacent pendant le test et
// revient avec « Éditer » ; « Animer » et « Orchestrer » replient leur panneau (outils de test à déplier).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

for (const [width, height] of [[1440, 900], [1366, 768]] as const) {
  test(`« Tester » depuis Animer, Orchestrer et Terminaux en ${width} × ${height} : le jeu prend la place, l'atelier revient avec « Éditer »`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    const ateliers = page.locator(hooks.ateliers);
    await page.locator(hooks.editer).click();
    const shell = page.locator('.studio-shell');
    // The view takes at least 80 % of the window below the top bar.
    const gameFills = async () => {
      const top = (await page.locator('.studio-top').boundingBox())!;
      await expect.poll(async () => (await canvas.boundingBox())!.height).toBeGreaterThan(0.8 * (height - top.y - top.height));
    };

    const docks: Record<string, [string, string]> = { ZIA: ['[data-term-dock]', 'data-terminals'], Meshs: ['[data-mesh-dock]', 'data-meshes'] };
    for (const [name, fold] of [['Animer', '[data-anim-collapse]'], ['Orchestrer', '[data-auto-collapse]'], ['ZIA', ''], ['Meshs', '']] as const) {
      await ateliers.getByRole('button', { name }).click();
      await expect(ateliers.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      await page.locator(hooks.tester).click();
      await expect(page.locator(hooks.editer)).toBeVisible();
      await gameFills();
      if (fold) {
        // Folded by default; the test tools unfold on demand, and fold again.
        const button = page.locator(fold);
        await expect(button).toBeVisible();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'false');
        await expect.poll(async () => (await canvas.boundingBox())!.height).toBeLessThan(0.8 * height);
        await button.click();
        await gameFills();
      } else {
        const [dock, flag] = docks[name]!;
        await expect(page.locator(dock)).toBeHidden();
        await expect(shell).not.toHaveAttribute(flag, /.*/);
      }
      // « Éditer » brings the atelier back as it was.
      await page.locator(hooks.editer).click();
      await expect(ateliers.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      if (!fold) await expect(page.locator(docks[name]![0])).toBeVisible();
      await ateliers.locator(hooks.atelier.construire).click();
      await expect(ateliers.locator(hooks.atelier.construire)).toHaveAttribute('aria-pressed', 'true');
    }
  });
}
