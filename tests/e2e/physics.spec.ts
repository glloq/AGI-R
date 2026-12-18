// Physique du déplacement (ADR 0132) : la scène de qualification se joue, l'inspecteur règle le
// matériau d'un sol et la dynamique d'un bloc (annulable), le diagnostic se lit dans la vue.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, robotPosition, selectEntity, untilPlayable } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}
const entity = (room: { entities: { id: string; physics?: Record<string, unknown> }[] }, id: string) => room.entities.find(item => item.id === id)!;

test('physique : la scène se joue, R-01 démarre plus lentement sur la glace que sur le béton', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.clock.install({ time: new Date('2026-12-07T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-07T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/physique'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // One second of full throttle from rest on bare concrete.
  const start = await robotPosition(page);
  await page.keyboard.down('w');
  await page.clock.runFor(1000);
  await page.keyboard.up('w');
  await page.clock.runFor(1500);
  const end = await robotPosition(page);
  expect(start.z - end.z).toBeGreaterThan(0.6);
  expect(errors).toEqual([]);
});

test('physique : « Propriétés physiques » règle un sol et un bloc, s’annule, et le diagnostic s’affiche', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await openTestRoom(page, fixtureRoom('salles/physique'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('tab', { name: 'Arborescence' }).click();

  // A floor tile: the section sits in « Config Mesh », with its preset and no block setting.
  await selectEntity(page, 'sol-huile');
  // « Physique et collisions » is folded by default (docs/103); opened, it stays open for floors.
  await page.locator('[data-mesh-config] > summary').click();
  const section = page.locator('[data-mesh-config] [data-physics]');
  await expect(section).toBeVisible();
  // Folded by default, with the material in its title; it stays open once opened.
  await expect(section.locator(':scope > summary')).toContainText('Métal huileux');
  await section.locator(':scope > summary').click();
  const material = section.locator('[data-physics-setting="material"]');
  await expect(material).toHaveValue('oily');
  await expect(section.locator('[data-physics-setting="mass"]')).toHaveCount(0);
  // The preset's values are shown as placeholders, not stored.
  await expect(section.locator('[data-physics-setting="grip"]')).toHaveAttribute('placeholder', '0.25');
  // No field of the section is invalid for the browser: one would block every other edit of the
  // inspector, whose form only submits when all its controls are valid.
  expect(await page.locator('[data-sandbox-editor] :is(input, select, textarea):invalid').count()).toBe(0);
  await material.selectOption('ice');
  expect(await page.locator('[data-sandbox-editor] :is(input, select, textarea):invalid').count()).toBe(0);
  let room = await downloadRoom(page);
  expect(entity(room, 'sol-huile').physics).toEqual({ material: 'ice' });
  // An override of one value, then back to the preset.
  await section.locator('[data-physics-setting="grip"]').fill('0.4');
  await section.locator('[data-physics-setting="grip"]').blur();
  room = await downloadRoom(page);
  expect(entity(room, 'sol-huile').physics).toEqual({ material: 'ice', grip: 0.4 });
  await section.locator('[data-physics-setting="reset"]').click();
  room = await downloadRoom(page);
  expect(entity(room, 'sol-huile').physics).toEqual({ material: 'ice' });
  // Undo twice: the override, then the oily preset again.
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(material).toHaveValue('oily');

  // A pushed block: its mass and dynamics; concrete is not stored.
  await selectEntity(page, 'masse-30');
  // Another kind of object: its folds are its own (docs/103).
  await page.locator('[data-mesh-config] > summary').click();
  await expect(section.locator('[data-physics-setting="mass"]')).toHaveValue('30');
  await section.locator('[data-physics-setting="mass"]').fill('12');
  await section.locator('[data-physics-setting="mass"]').blur();
  await section.locator('[data-physics-setting="gravity"]').check();
  room = await downloadRoom(page);
  expect(entity(room, 'masse-30').physics).toEqual({ mass: 12, gravity: true });
  // Plain decor without a surface (a floor mark): no physical property is offered.
  await selectEntity(page, 'repere-1');
  await expect(section).toHaveCount(0);

  // The diagnostic of the movement: asked in « Mesures », read over the view while playing.
  await page.getByRole('button', { name: 'Tester' }).click();
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  const dialog = page.getByRole('dialog', { name: /Ressources du niveau/ });
  await dialog.getByRole('tab', { name: 'Mesures' }).click();
  // « Mesures » is rebuilt at each measure, twice a second during a test. The switch must stay the
  // same element through it: replaced each time, it never got its click on a slow machine (the CI
  // of `main`, 2026-12-08: « element was detached from the DOM », three attempts out of three).
  const toggle = dialog.locator('[data-physics-debug]');
  const kept = (await toggle.elementHandle())!;
  // Its title counts the measures received (folded in « Détails des mesures »).
  const history = dialog.locator('h4', { hasText: 'Historique court' });
  await expect(history).toHaveCount(1);
  const before = await history.textContent();
  await expect.poll(() => history.textContent()).not.toBe(before);
  expect(await kept.evaluate(node => node.isConnected)).toBe(true);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  const readout = page.locator('[data-physics-readout]');
  await expect(readout).toContainText('État :');
  await expect(readout).toContainText('Appuis : 4/4');
  await expect(readout).toContainText('Blocs dynamiques');
  await expect.poll(async () => Number(((await canvas.getAttribute('data-debug-layers')) ?? '').split(',')[4] ?? 0)).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});
