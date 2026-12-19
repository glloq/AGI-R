// Lots TR-5 et TR-6 (docs/67) : outils de tracé choisis par des cartes dessinées, liste des tracés
// en bas du catalogue ; barre d'édition de la fenêtre « Tracés » : valider, ajouter un point,
// supprimer le point choisi seulement, supprimer le tracé.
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
const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));

test('barre d’édition des tracés : valider, point ajouté, point retiré seul, tracé supprimé (TR-5, TR-6)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  // Key T turns the tool on: the « Outils » tab shows its panel (rail, models, list).
  await view.focus();
  await page.keyboard.press('t');
  await expect(left.locator(hooks.leftTab.outils)).toHaveAttribute('aria-selected', 'true');
  await expect(left.locator('[data-tools-open]')).toBeVisible();
  await expect(left.locator('[data-route-tool="marking"]')).toHaveAttribute('aria-pressed', 'true');
  const win = page.locator('[data-route-panel]');
  const edit = win.getByRole('toolbar', { name: 'Édition du tracé' });
  await expect(edit.locator('[data-route-validate]')).toBeDisabled();
  await expect(edit.locator('[data-route-delete]')).toBeDisabled();

  // A fire pipe, from its card and model.
  await openTool(page.locator('[data-panel="left"]'), 'pipe');
  await expect(page.locator('[data-route-family]')).toHaveText('Tuyaux');
  await left.locator('[data-catalog-route="pipe:incendie"]').click();
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, -2.925]])) await page.mouse.click(x, y);
  await expect(edit.locator('[data-route-validate]')).toBeEnabled();
  await edit.locator('[data-route-validate]').click();
  // Validated: the pipe is laid, nothing is chosen, the window stays for the next one.
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (25)');
  await expect(view).not.toHaveAttribute('data-tube-selected', /./);
  await expect(win).toBeVisible();
  await expect(view).toHaveAttribute('data-edit-tool', 'line');

  // Chosen from the list: « + Point » adds one; « − Point » waits for a chosen point, then removes it alone.
  await left.locator('[data-route-item="tuyau-1"]').click();
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  const count = (await path(view)).length;
  await expect(edit.locator('[data-route-remove-point]')).toBeDisabled();
  await edit.locator('[data-route-add-point]').click();
  await expect.poll(async () => (await path(view)).length).toBe(count + 1);
  await expect(edit.locator('[data-route-remove-point]')).toBeEnabled();
  await edit.locator('[data-route-remove-point]').click();
  await expect.poll(async () => (await path(view)).length).toBe(count);
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (25)');

  // « Supprimer le tracé »: gone; one step of undo brings it back.
  await edit.locator('[data-route-delete]').click();
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (24)');
  await page.keyboard.press('Control+z');
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (25)');

  // A marking: drawn, validated, then a point added and removed the same way.
  await openTool(page.locator('[data-panel="left"]'), 'marking');
  for (const [x, y] of await screen(view, [[-1.8, 0, 1.6], [0.2, 0, 1.6]])) await page.mouse.click(x, y);
  await edit.locator('[data-route-validate]').click();
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (26)');
  await left.locator('[data-route-item="ligne-1"]').click();
  await expect(view).toHaveAttribute('data-line-selected', 'ligne-1');
  await edit.locator('[data-route-add-point]').click();
  await expect(edit.locator('[data-route-remove-point]')).toBeEnabled();
  await edit.locator('[data-route-remove-point]').click();
  await expect(edit.locator('[data-route-remove-point]')).toBeDisabled();
  await expect(left.locator('[data-route-list-title]')).toHaveText('Tracés de la salle (26)');
  await page.screenshot({ path: test.info().outputPath('traces-edition.png') });
});
