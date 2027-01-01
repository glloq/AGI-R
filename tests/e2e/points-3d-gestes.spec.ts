// POINTS-2 (docs/191): the 3D points of every tool of Construire answer to the same gestures — a
// point dragged stays one point, its arrows follow it, an arrow moves it along one axis, a « + »
// adds one, the keys nudge it and Suppr takes it off.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

type Spot = readonly [number, number];

async function screen(view: Locator, points: readonly (readonly number[])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

/** An open floor of 6 × 6 m, nothing on it for a line to go round. */
const floor = () => {
  const room = fixtureRoom('salles/parcours') as ReturnType<typeof fixtureRoom> & { entities: { id: string }[] };
  return { ...room, entities: room.entities.filter(item => item.id === 'floor') };
};

async function start(page: Page, tool: string, room = floor()) {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, room, { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, tool);
  return { view: page.locator('canvas[data-robot-model]'), left };
}

async function drag(page: Page, from: Spot, to: Spot) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(to[0], to[1], { steps: 4 });
  await page.mouse.up();
}

/** Where an arrow of the chosen point is grabbed. */
async function arrow(view: Locator, axis: 'x' | 'y' | 'z'): Promise<Spot> {
  await expect(view).toHaveAttribute('data-point-arrows', new RegExp(`${axis}:`));
  const all = (await view.getAttribute('data-point-arrows'))!;
  return all.split(';').find(item => item.startsWith(`${axis}:`))!.slice(2).split(',').map(Number) as [number, number];
}

const shot = async (page: Page, name: string) => {
  if (process.env.POINTS_SHOTS) await page.screenshot({ path: `${process.env.POINTS_SHOTS}/${name}.png` });
};

const TOOLS = [
  { name: 'tapis', tool: 'platform', path: 'data-conveyor-points', height: 0.4 },
  { name: 'tuyau', tool: 'pipe', path: 'data-tube-path', height: 0 },
  { name: 'câble', tool: 'cable', path: 'data-tube-path', height: 0 },
  { name: 'marquage', tool: 'marking', path: 'data-line-path', height: 0 },
] as const;

for (const { name, tool, path, height } of TOOLS) {
  test(`points 3D : ${name}, un point déplacé reste un seul point, avec ses flèches (POINTS-2)`, async ({ page }) => {
    const { view, left } = await start(page, tool);
    if (tool === 'platform') {
      await left.locator('[data-platform-tab="belt"]').click();
      await left.locator('[data-conveyor-draw]').click();
    }
    const corners = [[-1.5, height, 1.8], [-1.5, height, -1.2], [1.5, height, -1.2], [1.5, height, 1.8]];
    for (const [x, y] of await screen(view, corners)) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(350);
    }
    await page.keyboard.press('Enter');
    await expect(view).toHaveAttribute(path, /;/);
    await page.waitForTimeout(400);
    await shot(page, `${name}-0-dessine`);
    const places = async () => (await view.getAttribute(path))!.split(';');
    const count = async () => (await places()).length;

    // A corner dragged: still as many points, and the arrows on the point dragged.
    const [corner, further] = await screen(view, [[1.5, height + 0.03, -1.2], [0.8, height + 0.03, -0.6]]);
    await drag(page, corner!, further!);
    await page.waitForTimeout(400);
    await shot(page, `${name}-1-tire`);
    expect(await count()).toBe(4);
    const [middle] = [further!];
    const [ax, ay] = await arrow(view, 'x');
    expect(Math.hypot(ax - middle[0], ay - middle[1])).toBeLessThan(140);

    // Its X arrow: along X only, still as many points.
    const before = await places();
    await drag(page, [ax, ay], [ax + 50, ay]);
    await page.waitForTimeout(400);
    await shot(page, `${name}-2-fleche`);
    expect(await count()).toBe(4);
    expect(await places()).not.toEqual(before);
    // The keys: 5 cm.
    const pulled = await places();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(places).not.toEqual(pulled);
    expect(await count()).toBe(4);
    await shot(page, `${name}-3-touche`);

    // The blue « + » of the first side, pulled across it: a point more, the one chosen; Suppr takes it off.
    const [plus, out] = await screen(view, [[-1.5, height + 0.03, tool === 'cable' ? 0.3 : 0.575], [-2.3, height + 0.03, 0.575]]);
    await drag(page, plus!, out!);
    await expect.poll(count).toBeGreaterThan(4);
    await shot(page, `${name}-4-plus`);
    await page.keyboard.press('Delete');
    await expect.poll(count).toBeLessThanOrEqual(5);
    await shot(page, `${name}-5-suppr`);
  });
}

test('points 3D : un tronçon de tapis déplacé à la main emmène les points de sa ligne (POINTS-2)', async ({ page }) => {
  const { view, left } = await start(page, 'platform');
  await left.locator('[data-platform-tab="belt"]').click();
  await left.locator('[data-conveyor-draw]').click();
  for (const [x, y] of await screen(view, [[-1.5, 0.4, 1.8], [-1.5, 0.4, -1.2], [1.5, 0.4, -1.2]])) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(350);
  }
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-conveyor-points', /;.*;/);
  const before = (await view.getAttribute('data-conveyor-points'))!;
  // As any object of the room: the Move tool, the first piece dragged on the ground.
  await page.locator('[data-tool-mode="move"]').click();
  await shot(page, 'troncon-0');
  const [from, to] = await screen(view, [[-1.5, 0.4, 0.9], [-2.1, 0.4, 0.9]]);
  await drag(page, from!, to!);
  await page.waitForTimeout(600);
  await shot(page, 'troncon-1');
  await expect.poll(() => view.getAttribute('data-conveyor-points')).not.toBe(before);
  expect((await view.getAttribute('data-conveyor-points'))!.split(';')).toHaveLength(3);
});

test('points 3D : conduit, les flèches suivent le point tiré et le tracé garde ses points (POINTS-2)', async ({ page }) => {
  const { view } = await start(page, 'ducts', fixtureRoom('salles/conduit') as never);
  for (const [x, y] of await screen(view, [[-2.4, 0, 0.8], [-2.4, 0, 4.6], [-1, 0, 4.6]])) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(350);
  }
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  const points = async () => (await view.getAttribute('data-duct-points'))!.split(',');
  expect(await points()).toHaveLength(3);
  await shot(page, 'conduit-0-dessine');
  const [from, to] = await screen(view, [[-2.4, 0.6, 4.6], [-2.1, 0.6, 3.8]]);
  await page.mouse.click(from![0], from![1]);
  await page.waitForTimeout(300);
  const rest = await view.getAttribute('data-duct-gizmo');
  await page.mouse.move(from![0], from![1]);
  await page.mouse.down();
  await page.mouse.move(to![0], to![1], { steps: 6 });
  await page.waitForTimeout(300);
  await shot(page, 'conduit-1-pendant');
  const held = await view.getAttribute('data-duct-gizmo');
  await page.mouse.up();
  await page.waitForTimeout(400);
  await shot(page, 'conduit-2-tire');
  expect(held).not.toBe(rest);
  expect(await points()).toHaveLength(3);
});

test('points 3D : trajet d’une plateforme, point choisi, flèches, « + », touches et Suppr (POINTS-2)', async ({ page }) => {
  const { view, left } = await start(page, 'platform');
  await left.locator('[data-equipment-side] [data-equipment-model="form:platform"]').press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  const sheet = page.locator('[data-form-settings="platform"]');
  await page.locator('details.platform-fold').evaluateAll(folds => folds.forEach(fold => { (fold as HTMLDetailsElement).open = true; }));
  await sheet.locator('[data-platform-move="cycle"]').click();
  await sheet.locator('.platform-figures > summary').click();
  const dots = page.locator('[data-route-handle]');
  await expect(dots).toHaveCount(1);
  const centre = async (selector: string): Promise<Spot> => {
    const box = (await page.locator(selector).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const value = (axis: string, index = 0) => sheet.locator(`[data-route-point="${index}:${axis}"]`).inputValue().then(Number);
  await shot(page, 'trajet-0');
  // A click chooses the point: its arrows show; one moves it along its axis only.
  await page.mouse.click(...(await centre('[data-route-handle="0"]')));
  await expect(page.locator('[data-route-handle="0"]')).toHaveAttribute('data-chosen', '');
  const [z0, x0] = [await value('z'), await value('x')];
  const up = await arrow(view, 'y');
  await shot(page, 'trajet-1-choisi');
  await drag(page, up, [up[0], up[1] - 60]);
  await expect.poll(() => value('y')).toBeGreaterThan(0.1);
  expect([await value('z'), await value('x')]).toEqual([z0, x0]);
  await shot(page, 'trajet-2-fleche');
  // The keys: 5 cm.
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => value('x')).toBeCloseTo(x0 + 0.05, 5);
  // The « + » adds one point, pulled at once.
  const plus = await centre('[data-route-plus="0"]');
  await drag(page, plus, [plus[0] - 40, plus[1] + 50]);
  await expect(dots).toHaveCount(2);
  await shot(page, 'trajet-3-plus');
  await expect(page.locator('[data-route-handle="0"]')).toHaveAttribute('data-chosen', '');
  await page.keyboard.press('Delete');
  await expect(dots).toHaveCount(1);
  expect(await value('x')).toBeCloseTo(x0 + 0.05, 5);
  // The last one stays: « Fixe » takes the route off; Échap gives the arrows back to the platform.
  await page.mouse.click(...(await centre('[data-route-handle="0"]')));
  await page.keyboard.press('Delete');
  await expect(dots).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-route-handle][data-chosen]')).toHaveCount(0);
  await expect(view).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
});
