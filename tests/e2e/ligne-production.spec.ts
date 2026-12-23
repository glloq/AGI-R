// USINE-1 (docs/161, greg 2026-12-22): the machines of a production line are set in the inspector.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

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
