// Docs/224 (greg 2026-12-28): the obstacle of a solid turns with it. A barrier « Animer » lifts lets
// R-01 through where it lay; a turned blade stops it where it is seen.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, pushUntil, robotPosition, switchMode } from './helpers';

test.use({ viewport: { width: 1280, height: 800 } });

const room = (() => {
  const base = fixtureRoom('salles/conduit') as unknown as { floorPlan?: unknown; entities: { id: string }[] } & Record<string, unknown>;
  const box = (id: string, position: number[], size: number[], color: string) => ({ id, label: id, position, size, color, solid: true });
  const { floorPlan: _plan, objectives: _objectives, ...rest } = base;
  void [_plan, _objectives];
  return {
    ...rest, title: 'Barrière', spawn: [0, 0, 2.5], links: [], routes: [],
    entities: [
      box('floor', [0, -0.1, 0], [9, 0.2, 9], '#59636b'), box('mur', [0, 1, -4], [9, 2, 0.2], '#8c97a0'),
      box('barriere', [0, 0.3, 1], [3, 0.14, 0.12], '#e8b23a'), box('pale', [0, 0.3, -2], [2.4, 0.3, 0.12], '#c8553d'),
    ],
    animations: {
      clips: [
        { id: 'leve', label: 'Barrière', duration: 1, end: 'hold', autoplay: true, tracks: [{ id: 'r', type: 'keys', targets: ['barriere'], property: 'transform.rotation', pivot: [-1.5, 0, 0], keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 0, 60] }] }] },
        { id: 'tourne', label: 'Pale', duration: 1, end: 'hold', autoplay: true, tracks: [{ id: 'r', type: 'keys', targets: ['pale'], property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 35, 0] }] }] },
      ],
      cameras: [],
    },
  };
})();

test('une barrière levée laisse passer R-01, une pale tournée l’arrête où on la voit', async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, room as never, { atelier: 'construire' });
  await page.clock.install();
  await switchMode(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await page.clock.runFor(3000);
  await canvas.focus();
  await testInfo.attach('barriere', { body: await page.screenshot(), contentType: 'image/png' });
  await pushUntil(page, ({ z }) => z < -1.4, 12_000);
  const { z } = await robotPosition(page);
  expect(z).toBeLessThan(0.5);
  expect(z).toBeGreaterThan(-1.95);
});

test('une dalle qui penche lève R-01, couché dessus, et une pale pousse sa caisse', async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const keys = (target: string, to: number[], pivot: number[]) => ({ id: 'r', type: 'keys', targets: [target], property: 'transform.rotation', pivot, keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: to }] });
  const box = (id: string, position: number[], size: number[], color: string) => ({ id, label: id, position, size, color, solid: true });
  await openTestRoom(page, {
    ...room, title: 'Dalle', spawn: [0, 0.06, 1.6],
    entities: [
      box('floor', [0, -0.1, 0], [9, 0.2, 9], '#59636b'), box('dalle', [0, 0.03, 1], [1.4, 0.06, 2.4], '#e8b23a'), box('pale', [0, 0.3, -2], [2.4, 0.3, 0.12], '#c8553d'),
      { ...box('caisse', [0.9, 0.2, -2.4], [0.4, 0.4, 0.4], '#b98a4e'), mechanism: { type: 'push-block', weight: 3 } },
    ],
    animations: {
      clips: [
        { id: 'penche', label: 'Dalle', duration: 2, end: 'hold', autoplay: true, tracks: [keys('dalle', [-25, 0, 0], [0, 0, -1.2])] },
        { id: 'tourne', label: 'Pale', duration: 2, end: 'hold', autoplay: true, tracks: [keys('pale', [0, 70, 0], [0, 0, 0])] },
      ],
      cameras: [],
    },
  } as never, { atelier: 'construire' });
  await page.clock.install();
  await switchMode(page);
  await page.clock.runFor(3500);
  await testInfo.attach('dalle', { body: await page.screenshot(), contentType: 'image/png' });
  // Il a suivi l’arc de la dalle : 1,8 m du pivot, à 25°.
  const { z } = await robotPosition(page);
  expect(z).toBeLessThan(1.5);
  expect(z).toBeGreaterThan(1.3);
});
