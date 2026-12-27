// Lots AC-1 et AC-2 (docs/93) : une porte du plan choisie dans la vue 3D prend un mouvement qui
// va avec son aspect (une porte en bois bat, jamais ne monte), en double vantail ; elle se déplace
// le long de son mur depuis la vue (elle n'est plus bloquée « appartient au plan d'étage »).
import { expect, test, type Page } from '@playwright/test';
import { entityCount, fixtureRoom, frameSelection, openTestRoom, selectEntity, openTool } from './helpers';
import { hooks } from './ui';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('porte du plan : aspect bois, mouvement battant puis double, déplacée le long de son mur dans la 3D', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await selectEntity(page, 'plan-door-porte-reunion');
  const picker = page.locator('[data-inspector-door-picker]');
  await expect(picker).toBeVisible();
  // PORTES-1 (docs/129): the doors in five tabs by how they open; a plain panel that rises is a « Montante ».
  await expect(picker.locator('[data-door-family]')).toHaveCount(5);
  await expect(picker.locator('[data-door-family="lift"]')).toHaveAttribute('aria-selected', 'true');
  await expect(picker.locator('[data-door-motion]')).toHaveCount(2);
  // On hinges: the wooden door, never the airlock; the wooden door then swings (one or two leaves), never rises.
  await picker.locator('[data-door-family="swing"]').click();
  await expect(picker.locator('[data-door-look="airlock"]')).toHaveCount(0);
  await picker.locator('[data-door-look="wood"]').click();
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion]')).toHaveCount(2);
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion="up"]')).toHaveCount(0);
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion="swing"]')).toHaveAttribute('aria-pressed', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/porte-mouvement.png` });
  await page.locator('[data-inspector-door-picker] [data-door-motion="swing2"]').click();
  await expect.poll(() => entityCount(page, 'plan-leaf-porte-reunion')).toBe(1);
  // AC-3b: « Essayer l'ouverture » draws both leaves part-way open, the document unchanged.
  const canvas = page.locator('canvas[data-robot-model]');
  const trial = page.locator('[data-inspector-door] [data-door-trial]');
  await trial.fill('0.5');
  await expect(canvas).toHaveAttribute('data-edit-trial', 'plan-door-porte-reunion:0.50,plan-leaf-porte-reunion:0.50');
  await trial.fill('0');
  await expect(canvas).toHaveAttribute('data-edit-trial', '');
  // Moved in the view by its X field: the door runs along its wall (z stays), the plan follows.
  await selectEntity(page, 'plan-door-porte-reunion');
  const panel = page.locator('[data-sandbox-editor]');
  await panel.locator('[data-transform] > summary').click();
  const x = panel.getByLabel('X (m)');
  await expect(x).toBeEnabled();
  const before = Number(await x.inputValue());
  await x.fill(String(before + 0.6));
  await x.press('Enter');
  await expect(panel.locator('[data-edit-message]')).not.toContainText('plan d’étage');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/porte-double.png` });
  const room = await downloadRoom(page);
  const door = room.floorPlan.doors.find((item: { id: string }) => item.id === 'porte-reunion');
  expect(door).toMatchObject({ look: 'wood', motion: 'swing2', z: 1 });
  expect(door.x).toBeCloseTo(-3.4, 1);
  const leaf = room.entities.find((entity: { id: string }) => entity.id === 'plan-leaf-porte-reunion');
  expect(leaf.mechanism.swing.hinge).toBe('+x');
  expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-door-porte-reunion', to: 'plan-leaf-porte-reunion' }));
});

// Lot AC-3 (docs/93) : « Portes et trappes », premier outil des Outils, pose une porte choisie en
// images d'un clic sur un mur de la vue 3D ; la porte entre dans le plan d'étage.
test('outil Portes et trappes : une porte vitrée à deux vantaux posée d’un clic sur un mur de la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  // The wall between the corridor and the meeting room, framed in the view: where to click.
  await selectEntity(page, 'plan-wall-14');
  await frameSelection(page);
  let anchor = '';
  await expect.poll(async () => {
    const now = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === anchor && /^\d+,\d+$/.test(now);
    anchor = now;
    return stable;
  }, { intervals: [700], timeout: 15_000 }).toBe(true);
  const [x, y] = anchor.split(',').map(Number) as [number, number];
  await selectEntity(page, '');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  // greg's order (2026-12-18): rooms, low walls (MURET-2), lights, ducts, then doors and hatches.
  await expect(left.locator('[data-tools-home] button:visible').nth(4)).toHaveAccessibleName(/Portes et trappes/);
  await openTool(left, 'Portes et trappes');
  const side = left.locator('[data-door-side]');
  await expect(side).toBeVisible();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/outil-portes-avant.png` });
  // PORTES-1: the glass doors that slide are in « Coulissantes »; the bulkhead door is not there.
  await side.locator('[data-door-family="slide"]').click();
  await expect(side.locator('[data-door-look="bulkhead"]')).toHaveCount(0);
  // FINITION-8: how it opens is offered before the model, above the pictures.
  await expect(side.locator('[data-door-motion]')).toHaveCount(2);
  expect((await side.locator('[data-door-motion]').first().boundingBox())!.y).toBeLessThan((await side.locator('[data-door-look]').first().boundingBox())!.y);
  await side.locator('[data-door-look="glass"]').click();
  await expect(side.locator('[data-door-motion="up"]')).toHaveCount(0);
  await side.locator('[data-door-motion="slide2"]').click();
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/outil-portes.png` });
  await page.mouse.click(x, y);
  await expect(side.locator('[data-door-tool-message]')).toContainText('Porte posée');
  await expect(side.locator('[data-door-tool-item]')).toHaveCount(9);
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/outil-portes-posee.png` });
  const room = await downloadRoom(page);
  const added = room.floorPlan.doors.at(-1);
  expect(added).toMatchObject({ kind: 'sliding', look: 'glass', motion: 'slide2', z: 1 });
  expect(room.entities.some((entity: { id: string }) => entity.id === `plan-leaf-${added.id}`)).toBe(true);
});
