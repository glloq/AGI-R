// Halos des lampes allumées (GR-13, docs/61 § 13) : un seul dessin, qui suit les lampes. Plus aucun
// dans le jeu ni dans « Tester » (greg, 2026-12-21) ; le Lab les montre avec le bouton « Halos ».
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

const showGlows = async (page: Page) => {
  const button = page.locator('[data-view-aids] [data-aid="glows"]');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-glows-shown', 'true');
};

test('aucun halo dans le jeu ; dans le Lab, le bouton « Halos » en montre un par lampe allumée', async ({ page }) => {
  const room = fixtureRoom('salles/laboratoire') as { entities: { id: string; mechanism?: { type: string; on?: boolean } }[] } & { title: string };
  const lamps = room.entities.filter(entity => entity.mechanism?.type === 'light' && entity.mechanism.on !== false).length;
  expect(lamps).toBeGreaterThan(2);
  await openTestRoom(page, room);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).not.toHaveAttribute('data-glows-shown', 'true');
  await expect(canvas).not.toHaveAttribute('data-lamp-glows', /[1-9]/);
  // In the editor: hidden by default, shown by the button of the view bar.
  await openTestRoom(page, room, { edit: true });
  await expect(canvas).not.toHaveAttribute('data-lamp-glows', /[1-9]/);
  await showGlows(page);
  await expect(canvas).toHaveAttribute('data-lamp-glows', String(lamps));
  // A lamp's own lit panel adds no second glow (GR-15).
  await expect(canvas).toHaveAttribute('data-indicator-glows', '0');
  // Every lamp off: no glow is drawn (the mesh hides, nothing is written per frame).
  const dark = { ...room, title: 'Laboratoire éteint', entities: room.entities.map(entity => entity.mechanism?.type === 'light' ? { ...entity, mechanism: { ...entity.mechanism, on: false } } : entity) };
  await openTestRoom(page, dark, { edit: true });
  await expect(canvas).toHaveAttribute('data-glows-shown', 'true');
  await expect(canvas).not.toHaveAttribute('data-lamp-glows', /[1-9]/);
});

test('le faisceau de la lampe du robot se voit de dehors, pas depuis son œil (GR-14)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/laboratoire'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).not.toHaveAttribute('data-lamp-beam', 'on');
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'on');
  // Robot view (A on an AZERTY keyboard): the camera is at the lamp, the beam would fill the screen.
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'off');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'on');
  await page.keyboard.press('f');
  await expect(canvas).toHaveAttribute('data-lamp-beam', 'off');
});

test('un voyant allumé a son petit halo dans le Lab, éteint il n’en a plus (GR-15)', async ({ page }) => {
  const room = fixtureRoom('salles/anim-eclairage') as { entities: { id: string; mechanism?: { type: string; initial?: boolean } }[] } & { title: string };
  const lit = { ...room, title: 'Voyant allumé', entities: room.entities.map(entity => entity.id === 'power-switch' ? { ...entity, mechanism: { ...entity.mechanism!, initial: true } } : entity) };
  await openTestRoom(page, lit, { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await showGlows(page);
  await expect(canvas).toHaveAttribute('data-indicators-lit', /power-switch/);
  const indicators = (await canvas.getAttribute('data-indicators-lit'))!.split(',').filter(id => !room.entities.find(entity => entity.id === id && entity.mechanism?.type === 'light'));
  await expect(canvas).toHaveAttribute('data-indicator-glows', String(indicators.length));
  await openTestRoom(page, room, { edit: true });
  await expect(canvas).not.toHaveAttribute('data-indicators-lit', /power-switch/);
  await expect(canvas).not.toHaveAttribute('data-indicator-glows', /[1-9]/);
});
