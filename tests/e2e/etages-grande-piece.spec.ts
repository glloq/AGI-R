// Lot PIECES-24 (greg, 2026-12-28 : « mettre 2 étages avec des ouvertures vers une grande pièce à côté […]
// ça doit rester simple, facilement éditable ») : depuis la pièce vide, tout dans la vue 3D.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openFold, openTestRoom, selectEntity, openMeasures } from './helpers';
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

async function drag(page: Page, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) {
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
}

const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

test('depuis la pièce vide : deux étages d’un coup contre la grande pièce, une ouverture posée puis glissée d’un étage à l’autre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  const start = fixtureRoom('salles/piece-vide') as unknown as { title: string; floorPlan: { rooms: { x: number; z: number; width: number; depth: number }[] } };
  const big = start.floorPlan.rooms[0]!;
  const [west, north, south] = [big.x, big.z, big.z + big.depth];
  await openTestRoom(page, start as never, { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await left.locator('[data-tool-tile="rooms"]').click();
  const side = page.locator('[data-room-side], [data-room-inspector]');

  // A stroke against the common room, then « Étages − 1 + » over it: the common room goes up as high.
  await side.locator('[data-room-mode="room"]').click();
  const [from, to] = await screen(view, [[west - 3, 0, north + 0.2], [west - 0.2, 0, south - 0.2]]) as [[number, number], [number, number]];
  await drag(page, from, to);
  await expect(side.locator('[data-room-message]')).toContainText('Pièce créée');
  const marks = page.locator('[data-room-marks]');
  await expect(marks.locator('[data-room-open-here]')).toHaveCount(1);
  await shot(page, '1-tracer');
  await marks.locator('[data-room-more]').click();
  await expect(side.locator('[data-room-message]')).toContainText('empilée sur 2 étages');
  await expect(side.locator('[data-room-message]')).toContainText('monte aussi haut');
  await marks.locator('[data-room-more]').click();
  await expect(side.locator('[data-room-count="panel"]')).toHaveText('3');
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(3);
  await expect(marks.locator('[data-room-open-here]')).toHaveCount(3);
  await shot(page, '2-empiler');
  await marks.locator('[data-room-fewer]').click();
  await expect(marks.locator('[data-room-open-here]')).toHaveCount(2);
  // A green « + » opens where it stands; the inspector says the same, storey by storey.
  await marks.locator('[data-room-open-here$=":1"]').click();
  await expect(side.locator('[data-room-open-storey="1"] [data-room-open-kind="passage"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-room-open-storey="0"] [data-room-open-kind="none"]')).toHaveAttribute('aria-pressed', 'true');
  await openFold(page, 'data-room-openings-part');
  await side.locator('[data-room-open-storey="0"] [data-room-open-kind="passage"]').click();
  await expect(marks.locator('[data-room-open-here]')).toHaveCount(0);
  await shot(page, '3-ouvrir');
  // Moved in figures: both storeys, openings with them. Taken out in one click, and back.
  await openMeasures(page);
  const depth = side.locator('[data-room-depth]');
  const was = Number(await depth.inputValue());
  await depth.fill(String(was - 1));
  await depth.press('Enter');
  await expect(side.locator('[data-room-count="panel"]')).toHaveText('2');
  await expect(side.locator('[data-room-open-storey]')).toHaveCount(2);
  await depth.fill(String(was));
  await depth.press('Enter');
  await expect(side.locator('[data-room-remove]')).toHaveText('Supprimer la pile (2 étages)');
  await side.locator('[data-room-remove]').click();
  await expect(side.locator('[data-room-message]')).toContainText('Pile supprimée, 2 étages');
  await expect(marks).toBeHidden();
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(2);

  // The openings are listed together, whatever their storey, and laid on the wall at the height clicked.
  await left.locator('[data-tool-tile="doors"]').click();
  const doors = page.locator('[data-door-side]');
  await expect(doors.locator('[data-door-tool-item]')).toHaveCount(2);
  // A door on the upper storey, by a click on the wall at that height; the storey is never chosen by hand.
  const floor = 2.96;
  const [high] = await screen(view, [[west + 0.1, floor + 1.4, north + 1]]) as [[number, number]];
  await page.mouse.click(...high);
  await shot(page, '2-porte-en-haut');
  await expect(doors.locator('[data-door-tool-message]')).toContainText('Porte posée');
  await expect(doors.locator('[data-door-tool-item]')).toHaveCount(3);
  // Held and taken down to the ground storey, further along the wall.
  const [low] = await screen(view, [[west + 0.1, 1, south - 1]]) as [[number, number]];
  await page.mouse.move(...high);
  await page.mouse.down();
  await page.mouse.move((high[0] + low[0]) / 2, (high[1] + low[1]) / 2, { steps: 4 });
  await page.mouse.move(...low, { steps: 4 });
  await expect(doors.locator('[data-door-tool-message]')).toContainText('Lâchez pour poser');
  await shot(page, '3-glisse');
  await page.mouse.up();
  await expect(doors.locator('[data-door-tool-message]')).toContainText('Ouverture déplacée');
  await shot(page, '4-porte-en-bas');
  // The upper wall in the inspector: its rooms, up to which storey, and the tool of the 3D view, never the plan 2D.
  await selectEntity(page, 'plan-ceiling-piece-haut-1');
  const section = page.locator('[data-plan-element="room:piece"]');
  await section.locator('[data-surface-tab="room"]').click();
  await expect(section.locator('[data-plan-room-top="piece"]')).toHaveValue('1');
  await shot(page, '5-inspecteur');
  await section.locator('[data-open-plan-element]').click();
  await expect(page.locator(hooks.dialog.plan)).toBeHidden();
  await expect(view).toHaveAttribute('data-room-selected', 'piece');
  await expect(side.locator('[data-room-volume-kind="tall"]')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, '6-outil');
});

// FINITION-11: a room drawn renumbers the walls of the plan; what hangs on one of them stays there.
test('un objet posé sur un mur y reste quand une pièce est tracée à côté', async ({ page }) => {
  const start = fixtureRoom('salles/piece-vide') as unknown as { title: string; entities: { id: string; position: number[]; size: number[] }[] };
  const east = start.entities.filter(item => item.id.startsWith('plan-wall-')).sort((a, b) => b.position[0]! - a.position[0]!)[0]!;
  const place = [east.position[0]! - 0.1, 0.55, 2];
  start.entities.push({ id: 'bouton', label: 'Bouton', position: place, size: [0.05, 0.1, 0.1], color: '#ffffff', solid: false, parent: east.id } as never);
  await openTestRoom(page, start as never, { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await page.locator('[data-panel="left"]').locator(hooks.leftTab.outils).click();
  await page.locator('[data-panel="left"] [data-tool-tile="rooms"]').click();
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-mode="room"]').click();
  const [from, to] = await screen(view, [[-3, 0, 0.2], [-0.2, 0, 5.8]]) as [[number, number], [number, number]];
  await drag(page, from, to);
  await expect(side.locator('[data-room-message]')).toContainText('Pièce créée');
  await selectEntity(page, 'bouton');
  const at = await page.locator('[data-edit-position]').evaluateAll(fields => fields.map(field => Number((field as HTMLInputElement).value)));
  place.forEach((value, axis) => expect(at[axis]).toBeCloseTo(value, 2));
});

// A level made from a model has no plan of rooms yet: its walls become a room when the tool is taken (PIECES-24).
test('un niveau tiré d’un modèle : ses murs deviennent une pièce dès que l’outil « Pièces » s’ouvre', async ({ page }) => {
  await page.goto('./?page=studio&scene=vide');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.open.nouvelleScene).click();
  await page.locator('[data-new-template]').evaluate(d => { (d as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de niveau/).selectOption('empty');
  await page.locator(hooks.creerEtEditer).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await page.locator(hooks.leftTab.outils).click();
  await page.locator('[data-left-tools] [data-tool-tile="rooms"]').click();
  await expect(page.locator('[data-room-message]')).toContainText('se règlent maintenant ici');
  await expect(page.locator('[data-room-item]')).toHaveCount(1);
});
