// LUMIERE-1b (notes 23, 28, 29 de greg) puis LAMPES-1 (greg 2026-12-18) : l'outil « Lampes »
// d'Architecture avec toutes les lampes du jeu rangées par endroit, posées et réglées sans
// recharger la vue, et un modèle changé dans l'inspecteur qui prend sa propre taille.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

type Saved = { entities: { id: string; model?: string; position: number[]; size: number[]; color: string; mechanism?: { type: string; style?: string; intensity?: number } }[] };

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8')) as Saved;
}

test('« Lampes » : toutes les lampes par endroit, posées sans recharger la vue, veilleuses et bandeau à un clic', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="light"]').click();
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-group]')).toHaveCount(5);
  expect(await side.locator('[data-equipment-model]').count()).toBeGreaterThanOrEqual(25);
  await expect(side.locator('[data-equipment-group="Suspendues"]')).toContainText('Suspension industrielle');
  const title = side.locator('[data-equipment-title]');
  await expect(title).toContainText('Lampes de la salle');
  const before = Number((await title.textContent())!.match(/\((\d+)\)/)![1]);
  expect(before).toBeGreaterThan(0);
  const canvas = page.locator('canvas[data-robot-model]');
  const edits = async () => Number(await canvas.getAttribute('data-light-edits') ?? 0);
  const first = await edits();
  // A spot (it goes anywhere: the face at the centre of the view): its light joins this view.
  await side.locator('[data-equipment-model="spot-light"]').click();
  await expect(title).toContainText(`(${before + 1})`);
  await expect.poll(edits).toBe(first + 1);
  // A hanging lamp, clicked while the view looks at the floor: it goes to the ceiling above.
  await side.locator('[data-equipment-model="kit:pendant-cone"]').click();
  await expect(title).toContainText(`(${before + 2})`);
  await expect.poll(edits).toBe(first + 2);
  let saved = await downloadRoom(page);
  const pendant = saved.entities.find(entity => entity.model === 'pendant-cone')!;
  const ceiling = saved.entities.find(entity => entity.id === 'ceiling')!;
  expect(pendant.mechanism).toMatchObject({ type: 'light', style: 'bulb' });
  expect(pendant.position[1]! + pendant.size[1]! / 2).toBeCloseTo(ceiling.position[1]! - ceiling.size[1]! / 2, 1);
  // Another model in the inspector: the lamp takes the size of the new one (greg 2026-12-18).
  const right = page.locator('[data-panel="right"]');
  const model = right.locator('[data-model-choice]');
  await expect(model).toBeVisible();
  await model.selectOption('led-panel');
  await expect(async () => {
    saved = await downloadRoom(page);
    const panel = saved.entities.find(entity => entity.id === pendant.id)!;
    expect(panel.model).toBe('led-panel');
    expect(panel.size).toEqual([0.6, 0.04, 0.6]);
    expect(panel.mechanism).toMatchObject({ style: 'ceiling' });
  }).toPass();
  // The glowing lines: two types, opened on their model in the tool of the lines.
  await side.getByRole('button', { name: 'Veilleuses' }).click();
  await expect(left.locator('[data-route-tool="glow"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-route="glow:veilleuses"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-route^="glow:"]')).toHaveCount(2);
});
