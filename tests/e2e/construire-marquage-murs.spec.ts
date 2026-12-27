// Lot TR-7b (greg 2026-12-10) : sous « Marquage », des bandes et flèches peintes sur les murs et
// les plafonds, posées avec l'outil des bordures ; elles ne bloquent pas le robot.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('Marquage : bande peinte posée sur un mur, changée en flèches, sans boîte de collision (TR-7b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'marking');
  for (const id of ['bande-murale', 'bande-hachuree-murale', 'fleches-murales', 'bande-plafond']) await expect(left.locator(`[data-catalog-route="barrier:${id}"]`)).toBeVisible();
  const tubes = async () => Number(await view.getAttribute('data-tubes'));

  // A band on the north wall (inner face at z = −2,925).
  await left.locator('[data-catalog-route="barrier:bande-murale"]').click();
  for (const [x, y] of await screen(view, [[1, 1.2, -2.92], [3, 1.2, -2.92]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', /.+/);
  await expect.poll(tubes).toBeGreaterThan(828);
  // Both points on the wall's face.
  for (const point of (await view.getAttribute('data-tube-path'))!.split(';').map(text => text.split(',').map(Number))) expect(point[2]).toBeLessThan(-2.85);
  // Still « Marquage » in the catalogue.
  await expect(left.locator('[data-route-tool="marking"]')).toHaveAttribute('aria-pressed', 'true');
  const window = page.locator('[data-route-panel]');
  await expect(window.locator('[data-tube-kind]')).toBeHidden();
  await expect(window.locator('[data-tube-solid-label]')).toBeHidden();
  await expect(window.locator('[data-tube-radius] option:checked')).toHaveText('5 cm de large');
  const plain = await tubes();
  await window.locator('[data-tube-style="arrows"]').click();
  await expect(window.locator('[data-tube-style="arrows"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(tubes).not.toBe(plain);
  await expect(left.locator('[data-route-item="bordure-1"]')).toContainText('Bande peinte 1');
  await page.screenshot({ path: test.info().outputPath('marquage-murs.png') });
});

test('Tracés : « Tracé libre » lance l’outil de la famille montrée sans choisir de modèle (TR-11)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Tuyaux');
  await expect(left.locator('[data-route-family]')).toHaveText('Tuyaux');
  // The pipes of the room first, then the others; the families to come greyed in the same rail.
  await expect(left.locator('[data-route-list-group="same"]')).toHaveText(/^Tuyaux \([1-9]\d*\)$/);
  await expect(left.locator('[data-route-list-group="others"]')).toHaveText(/^Autres tracés \(\d+\)$/);
  await expect(left.locator('[data-route-list-group="same"] + li [data-route-item="sud-1"], [data-route-list-group="same"] ~ li [data-route-item="sud-1"]').first()).toBeVisible();
  // AC-4: « Actionneurs » replaces « Énigmes » and « Objets et socles ». LUMIERE-1b : « Lampes ».
  // AMBIANCES-1: « Ambiances sonores », no tool to come left.
  await expect(left.locator('[data-route-soon]')).toHaveCount(0);
  // OUTILS-2: « Escaliers et ascenseurs » in Architecture. DECO-1: « Garniture » in Déco. PROJ-1: « Projecteurs » in Médias. USINE-1: « Lignes de production » in Industrie. RANGEMENT-1: « Départ et sortie » in Interactions.
  await expect(left.locator('[data-route-equipment]')).toHaveCount(15);
  const window = page.locator('[data-route-panel]');
  await left.locator('[data-route-free="connect"]').click();
  await expect(page.locator('[data-route-side] [data-route-free="connect"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-route-free="connect"]')).toHaveAttribute('aria-pressed', 'true');
  await left.locator('[data-route-free="draw"]').click();
  await expect(page.locator('[data-route-side] [data-route-free="draw"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(view).toHaveAttribute('data-route-profile', 'pipe');
  // The steps of the route are folded by default.
  await expect(window.locator('[data-route-help]')).not.toHaveAttribute('open', '');
  await page.screenshot({ path: test.info().outputPath('traces-rail.png') });
});
