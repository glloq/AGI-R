// Lot PORTER-1 (docs/193) : le même réglage « Porter, traîner, pousser » pour tous les objets ; un
// meuble garni que R-01 traîne emporte ce qui est posé dessus.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, switchMode } from './helpers';
import { hooks } from './ui';

const SHELL = ['floor', 'ceiling', 'west', 'east', 'north', 'south'];
/** A plain desk with what is laid on it (as « Mobilier garni » lays it), and a small crate. */
const THINGS = [
  { id: 'bureau', label: 'Bureau', position: [0, 0.375, 0.6], size: [1.4, 0.75, 0.7], color: '#c8b08a', solid: true, model: 'desk', assembly: 'bureau-garni' },
  { id: 'ecran', label: 'Écran', position: [-0.07, 0.95, 0.446], size: [0.5, 0.4, 0.196], color: '#2c3a42', solid: false, model: 'monitor', parent: 'bureau', angle: 3, assembly: 'bureau-garni' },
  { id: 'tasse', label: 'Tasse', position: [-0.532, 0.8, 0.775], size: [0.11, 0.1, 0.09], color: '#e8eef0', solid: false, model: 'mug', parent: 'bureau', angle: -2, assembly: 'bureau-garni' },
  { id: 'carton', label: 'Carton', position: [1.4, 0.15, 1.4], size: [0.4, 0.3, 0.3], color: '#aa8855', solid: true, model: 'cardboard-box', angle: 20 },
];

function room() {
  const base = fixtureRoom('salles/grip') as ReturnType<typeof fixtureRoom> & { entities: { id: string }[] };
  return { ...base, spawn: [0, 0, 1.4], spawnHeading: 0, settings: { robotModes: { allowed: ['tall'] } }, links: [], entities: [...base.entities.filter(item => SHELL.includes(item.id)), ...THINGS] };
}

async function downloadRoom(page: Page): Promise<{ entities: { id: string; [key: string]: unknown }[] }> {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('Porter, traîner, pousser : un clic par objet, le bureau garni se traîne en jeu', async ({ page }) => {
  await openTestRoom(page, room(), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  const section = page.locator('[data-handling-group]');
  const tile = (id: string) => section.locator(`[data-handling="${id}"]`);

  // A desk is too large for the hands: the choice is greyed, dragging is one click away.
  await selectEntity(page, 'bureau');
  await expect(section).toBeVisible();
  await expect(tile('fixed')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile('carry')).toBeDisabled();
  await tile('drag').click();
  await expect(tile('drag')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-handling-setting="mass"]')).toBeVisible();

  // A crate turned freely is carried: how it is taken and whether it is thrown show up.
  await selectEntity(page, 'carton');
  await tile('carry').click();
  await expect(tile('carry')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-handling-setting="how"]')).toBeVisible();
  const saved = await downloadRoom(page);
  const get = (id: string) => saved.entities.find(entity => entity.id === id)!;
  expect(get('bureau')).toMatchObject({ model: 'desk', mechanism: { type: 'push-block' }, hold: { how: 'drag' } });
  expect(get('carton')).toMatchObject({ model: 'cardboard-box', mechanism: { type: 'push-block' }, grippable: true, angle: 20 });

  // One step back: the crate is plain decor again.
  await canvas.focus();
  await page.keyboard.press('Control+z');
  await expect(tile('fixed')).toHaveAttribute('aria-pressed', 'true');

  // In play: arms out (R), G holds the desk, backing pulls it.
  await switchMode(page);
  await canvas.focus();
  await page.keyboard.press('r');
  const z = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',').at(-1));
  await page.waitForTimeout(1200);
  await page.keyboard.press('g');
  await page.waitForTimeout(500);
  const from = await z();
  await page.keyboard.down('s');
  await expect.poll(z, { timeout: 15_000 }).toBeGreaterThan(from + 0.4);
  await page.keyboard.up('s');
  await expect(page.locator('[data-status]')).not.toContainText('Trop lourd');
  if (process.env.PORTER_SHOTS) await page.screenshot({ path: `${process.env.PORTER_SHOTS}/jeu.png` });
});
