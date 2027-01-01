// USINE-1 (docs/161, greg 2026-12-22): the machines of a production line are set in the inspector.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('Ligne de production : la forme et les couleurs d’une arrivée, la forme rendue par une machine (USINE-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  const room = fixtureRoom('salles/conduit') as { title: string; entities: object[] };
  await openTestRoom(page, { ...room, entities: [...room.entities,
    { id: 'arrivee', label: 'Arrivée', model: 'part-chute', position: [0, 1.9, 1], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cone', colors: ['#ff3424'], count: 4, every: 3, size: 0.3 } },
    { id: 'presse', label: 'Presse', model: 'cube-press', position: [1.2, 0.9, 1], size: [1.2, 1.8, 1], color: '#d9482b', solid: true, mechanism: { type: 'part-station', seconds: 2 } },
  ] }, { atelier: 'construire' });
  const section = page.locator('[data-panel="right"] [data-parts-settings]');
  await selectEntity(page, 'arrivee');
  await expect(section).toHaveAttribute('data-parts-settings', 'part-source');
  await expect(section.locator('[data-parts="shape"]')).toHaveValue('cone');
  await section.locator('[data-parts="shape"]').selectOption('pyramid');
  await expect(section.locator('[data-parts="shape"]')).toHaveValue('pyramid');
  await selectEntity(page, 'presse');
  await expect(section).toHaveAttribute('data-parts-settings', 'part-station');
  await section.locator('[data-parts="shape"]').selectOption('cube');
  // The setting is the level's: it is still there when the object is chosen again.
  await selectEntity(page, 'arrivee');
  await expect(section.locator('[data-parts="shape"]')).toHaveValue('pyramid');
  await selectEntity(page, 'presse');
  await expect(section.locator('[data-parts="shape"]')).toHaveValue('cube');
  expect(errors).toEqual([]);
});

test('Options et branchements : une armoire, un point relié à une borne en un clic, un capteur à l’entrée (USINE-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  const room = fixtureRoom('salles/conduit') as { title: string; entities: object[] };
  await openTestRoom(page, { ...room, entities: [...room.entities,
    { id: 'tapis', label: 'Tapis', position: [0.6, 0.45, 1], size: [3.6, 0.1, 0.6], color: '#444444', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } },
    { id: 'presse', label: 'Presse', model: 'cube-press', position: [0.6, 0.9, 1], size: [1.2, 1.8, 1], color: '#d9482b', solid: true, mechanism: { type: 'part-station', seconds: 2 } },
    { id: 'pousseur', label: 'Pousseur', model: 'part-pusher', position: [2, 0.55, 1], size: [0.6, 1.1, 1.2], color: '#f2c230', solid: true, mechanism: { type: 'part-station', seconds: 1, passage: 'push' } },
    { id: 'borne', label: 'Borne', model: 'utility-post', position: [-1, 0.75, 1], size: [0.36, 1.5, 0.36], color: '#5b7f95', solid: true },
    { id: 'imprimante', label: 'Imprimante 3D', model: 'printer-3d', position: [-1, 0.3, -0.6], size: [0.5, 0.6, 0.5], color: '#dfe5e6', solid: true },
  ] }, { atelier: 'construire' });
  await selectEntity(page, 'presse');
  const options = page.locator('[data-panel="right"] [data-fittings="presse"]');
  // The plugs of a machine wait in a fold, kept open from one machine to the next (docs/246).
  await options.locator(':scope > summary').click();
  await options.locator('[data-fitting="cabinet"]').check();
  await expect(options.locator('[data-fitting-side="cabinet"]')).toHaveValue('back');
  // Its cabinet opens: a door, its latch and the main breaker, then a fuse to find; all of it goes with the box unticked.
  await options.locator('[data-cabinet-inside]').check();
  await expect(options.locator('[data-cabinet-slot="main"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(options.locator('[data-cabinet-slot="reset"]')).toBeDisabled();
  await options.locator('[data-cabinet-slot="fuse"]').click();
  await expect(options.locator('[data-cabinet-slot="fuse"]')).toHaveAttribute('aria-pressed', 'true');
  await options.locator('[data-cabinet-inside]').uncheck();
  await expect(options.locator('[data-cabinet-slot]')).toHaveCount(0);
  await options.locator('[data-fitting="power"]').check();
  await expect(options.locator('[data-plug-to="power"]')).toHaveValue('borne');
  await options.locator('[data-plug="power"]').click();
  await expect(options.locator('[data-unplug="power"]')).toBeVisible();
  await expect(options.locator('[data-plug-count]')).toHaveAttribute('data-plug-count', '1/1');
  // The post cuts it: a switch, and a wire like any other; both go when it is unplugged.
  await options.locator('[data-supply="power"]').check();
  await expect(options.locator('[data-supply="power"]')).toBeChecked();
  await options.locator('[data-add-sensor="in"]').click();
  await options.locator('[data-unplug="power"]').click();
  await expect(options.locator('[data-plug="power"]')).toBeVisible();
  // Everything in one click, for this machine then for all of them.
  await options.locator('[data-plug-all="one"]').click();
  await expect(options.locator('[data-unplug="power"]')).toBeVisible();
  await expect(options.locator('[role="status"]')).toContainText('1 branchement posé');
  await options.locator('[data-plug-all="room"]').click();
  await expect(options.locator('[role="status"]')).toContainText('1 branchement posé');
  // A red button for its whole line, wired in the same click; the same button of the panel takes it off.
  await options.locator('[data-add-stop]').click();
  await expect(options.locator('[role="status"]')).toContainText('Un bouton arrête');
  await expect(options.locator('[data-add-stop]')).toHaveAttribute('aria-pressed', 'true');
  await options.locator('[data-add-stop]').click();
  await expect(options.locator('[role="status"]')).toContainText('retiré');
  await expect(options.locator('[data-add-stop]')).toHaveAttribute('aria-pressed', 'false');
  // A stopper before it, that serves it at once; its own sheet says which machine it waits for.
  await options.locator('[data-add-stopper]').click();
  await expect(options.locator('[data-add-stopper]')).toHaveAttribute('aria-pressed', 'true');
  // No room for its belt to climb: it says what is missing.
  await options.locator('[data-add-drop]').click();
  await expect(options.locator('[role="status"]')).toContainText('Il manque');
  await selectEntity(page, 'verin-presse');
  await expect(page.locator('[data-panel="right"] [data-parts="feeds"]')).toHaveValue('presse');
  await selectEntity(page, 'presse');
  // A breakdown R-01 repairs: its column of lamps comes with it.
  await options.locator('[data-add-fault]').click();
  await expect(options.locator('[role="status"]')).toContainText('S’arrête après 10 pièces');
  await expect(options.locator('[data-fitting="beacon"]')).toBeChecked();
  // The post says what is plugged into each of its points.
  await selectEntity(page, 'borne');
  await expect(page.locator('[data-panel="right"] [data-fittings="borne"] [data-unplug="power"]')).toBeVisible();
  // The rest of the workshop is plugged in the same way (lot 36).
  await selectEntity(page, 'imprimante');
  const printer = page.locator('[data-panel="right"] [data-fittings="imprimante"]');
  await expect(printer.locator('[data-plug-count]')).toHaveAttribute('data-plug-count', '0/2');
  await printer.locator('[data-plug-all="one"]').click();
  await expect(printer.locator('[data-plug-count]')).toHaveAttribute('data-plug-count', '2/2');
  // The sensor is an object of the room, set like the others.
  await selectEntity(page, 'capteur-entree-presse');
  const section = page.locator('[data-panel="right"] [data-parts-settings="zone"]');
  await section.locator('[data-parts="part"]').selectOption('cube');
  await section.locator('[data-parts="partColor"]').selectOption('set');
  await expect(section.locator('[data-parts-sensed]')).toBeVisible();
  // A pusher: which pieces it takes off the belt.
  await selectEntity(page, 'pousseur');
  const sorting = page.locator('[data-panel="right"] [data-parts-settings="part-station"]');
  await sorting.locator('[data-parts="part"]').selectOption('cube');
  await sorting.locator('[data-parts="partColor"]').selectOption('set');
  await expect(sorting.locator('[data-parts-sensed]')).toBeVisible();
  await expect(sorting.locator('[data-parts="part"]')).toHaveValue('cube');
  expect(errors).toEqual([]);
});

test('Une ligne en quelques clics : chaque machine choisie dans Outils se range sur le tapis, après la précédente (USINE-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/conduit') as { title: string; entities: object[] };
  await openTestRoom(page, { ...room, entities: [...room.entities,
    { id: 'tapis', label: 'Tapis', position: [-1.6, 0.4, 2], size: [0.6, 0.2, 3], color: '#444444', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'z', speed: 0.6 } },
  ] }, { atelier: 'construire' });
  await selectEntity(page, 'tapis');
  // A belt may have a motor, with its points.
  const motor = page.locator('[data-panel="right"] [data-fittings="tapis"] [data-fitting="power"]');
  await page.locator('[data-panel="right"] [data-fittings="tapis"] > summary').click();
  await motor.check();
  await expect(motor).toBeChecked();
  // No source in this room: a post by it, and its cable, in one click.
  const options = page.locator('[data-panel="right"] [data-fittings="tapis"]');
  await options.locator('[data-plug-post]').click();
  await expect(options.locator('[data-unplug="power"]')).toBeVisible();
  await expect(options.locator('[role="status"]')).toContainText('Une borne posée');
  await expect(options.locator('[data-plug-post]')).toHaveCount(0);
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Industrie');
  const side = left.locator('[data-equipment-side]');
  const settings = page.locator('[data-panel="right"] [data-parts-settings]');
  await side.locator('[data-equipment-model="kit:part-chute"]').press('Enter');
  await expect(settings).toHaveAttribute('data-parts-settings', 'part-source');
  // The last one has no place left: the belt goes on for it.
  for (const [model, name] of [['part-drill', 'Perceuse'], ['laser-marker', 'Marqueur laser'], ['part-scale', 'Balance']] as const) {
    await side.locator(`[data-equipment-model="kit:${model}"]`).press('Enter');
    await expect(settings).toHaveAttribute('data-parts-settings', 'part-station');
    await expect(side.locator('[data-equipment-item]').filter({ hasText: name })).toHaveCount(1);
  }
});
