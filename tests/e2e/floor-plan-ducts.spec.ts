// Plan d'étage : conduits de ventilation (PL-10, docs/57 § 2.2). Tracés avec l'outil Conduits
// (passage bas posé tout seul, trappe au choix) ; joués : trop bas pour R-01 debout, il y entre
// replié (M) et vu par ses yeux ; en sortant la vue d'avant revient, il reste replié.
import { expect, test, type Page } from '@playwright/test';
import { face, faceTowards, fixtureRoom, goTo, openTestRoom, robotPosition, untilPlayable } from './helpers';

/** Turns on the paused clock, in short taps, until R-01 faces (x, z) within `tolerance`. */
async function aimAt(page: Page, x: number, z: number, tolerance = 0.03) {
  const here = await robotPosition(page);
  const heading = Math.atan2(-(x - here.x), -(z - here.z));
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  await face(page, heading, true);
  for (let tries = 0; tries < 40 && Math.abs(await error()) >= tolerance; tries++) {
    const remaining = await error();
    const key = remaining > 0 ? 'd' : 'KeyA';
    await page.keyboard.down(key);
    try {
      await page.clock.runFor(Math.abs(remaining) > 0.15 ? 66 : 16);
    } finally {
      await page.keyboard.up(key);
    }
    await page.clock.runFor(150);
  }
  expect(Math.abs(await error()), 'visée').toBeLessThan(tolerance);
}

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : un conduit tracé avec l’outil Conduits, une trappe au départ', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  await plan.focus();
  await page.keyboard.press('d');
  await expect(plan).toHaveAttribute('data-plan-tool', 'duct');
  await expect(dialog.locator('[data-plan-ductbar]')).toBeVisible();
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);
  await click(-2, 1.5);
  await click(1, 1.5);
  await click(1, -1);
  await expect(plan).toHaveAttribute('data-plan-path-kind', 'duct');
  await expect(dialog.locator('[data-plan-hint]')).toContainText('Conduit');
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Its bar: a hatch at the start.
  const bar = dialog.locator('[data-plan-context]');
  await expect(bar).toContainText('Conduit');
  await bar.locator('[data-plan-duct-end0]').check();
  // 45 cm high inside (PL-10b-1): R-01 standing passes.
  await bar.locator('[data-plan-duct-height-of]').fill('45');
  await bar.locator('[data-plan-duct-height-of]').press('Tab');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Laid at 25 cm (PL-10b-2): a ramp at each mouth.
  await dialog.locator('[data-plan-context] [data-plan-duct-elevation-of]').selectOption('0.25');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-duct.png` });
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.ducts).toEqual([{ id: 'conduit-1', points: [[-2, 1.5], [1, 1.5], [1, -1]], hatch: [true, false], height: 0.45, elevation: 0.25, light: true }]);
  const ids = (room.entities as { id: string }[]).map(entity => entity.id);
  expect(ids).toContain('plan-duct-conduit-1-hatch-1');
  expect(ids).toContain('plan-duct-conduit-1-zone-1');
  expect(ids).toContain('plan-duct-conduit-1-ramp-1');
  expect(ids).toContain('plan-duct-conduit-1-ramp-2');
});

test('plan : un conduit qui sort de la pièce, passe dehors et revient (PL-10d), les murs percés sans porte (PL-16)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5): out through the north wall, back in a little further.
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await plan.focus();
  await page.keyboard.press('d');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const click = async (x: number, z: number) => page.mouse.click(box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale);
  await click(-1, 0);
  await click(-1, -3.5);
  await click(1, -3.5);
  await click(1, 0);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  // Lit by default (PL-16); the wall is pierced where it crosses it, no door added.
  expect(room.floorPlan.ducts).toEqual([{ id: 'conduit-1', points: [[-1, 0], [-1, -3.5], [1, -3.5], [1, 0]], light: true }]);
  expect(room.floorPlan.doors).toEqual([]);
  const ids = (room.entities as { id: string }[]).map(entity => entity.id);
  expect(ids.filter(id => id.startsWith('plan-door-'))).toEqual([]);
  expect(ids).toContain('plan-duct-conduit-1-zone-2');
});

test('plan : un conduit qui monte puis redescend, réglé point par point (PL-14a)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await plan.focus();
  await page.keyboard.press('d');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const click = async (x: number, z: number) => page.mouse.click(box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale);
  await click(-2.5, 1);
  await click(0.5, 1);
  await click(0.5, -1.5);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1');
  const bar = dialog.locator('[data-plan-context]');
  await bar.locator('summary', { hasText: 'Plus…' }).click();
  await bar.locator('[data-plan-duct-level="1"]').selectOption('0.25');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-context] [data-plan-duct-elevation-of]')).toHaveValue('');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-duct-levels.png` });
  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.ducts).toEqual([{ id: 'conduit-1', points: [[-2.5, 1], [0.5, 1], [0.5, -1.5]], levels: [0, 0.25, 0], light: true }]);
  const ids = (room.entities as { id: string; shape?: string }[]);
  expect(ids.filter(item => item.id.startsWith('plan-duct-conduit-1-climb-')).map(item => item.shape)).toEqual(['ramp', 'ramp']);
});

test('plan : un ventilateur bloque un conduit, prêt à câbler (PL-14b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await plan.focus();
  await page.keyboard.press('d');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const click = async (x: number, z: number) => page.mouse.click(box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale);
  await click(-2.5, 1.5);
  await click(2, 1.5);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-1');
  const bar = dialog.locator('[data-plan-context]');
  await bar.locator('summary', { hasText: 'Plus…' }).click();
  await bar.locator('[data-plan-duct-fan0]').check();
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-duct-fan.png` });
  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.ducts).toEqual([{ id: 'conduit-1', points: [[-2.5, 1.5], [2, 1.5]], fans: [0], light: true }]);
  const fan = (room.entities as { id: string; model?: string; mechanism?: { type: string } }[]).find(item => item.id === 'plan-duct-conduit-1-fan-1');
  expect(fan).toMatchObject({ model: 'fan', mechanism: { type: 'door' } });
});

test('plan : un embranchement tracé jusque sur un autre conduit (PL-14c)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await plan.focus();
  await page.keyboard.press('d');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const click = async (x: number, z: number) => page.mouse.click(box.x + box.width / 2 + x * scale, box.y + box.height / 2 + z * scale);
  await click(-2.5, 1);
  await click(2.5, 1);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  // The branch: from the north, its last click on the first duct.
  await page.keyboard.press('d');
  await click(0, -2);
  await click(0, 0.9);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '2');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-duct-branch.png` });
  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.ducts.map((duct: { points: unknown }) => duct.points)).toEqual([[[-2.5, 1], [2.5, 1]], [[0, -2], [0, 1]]]);
});

test('plan : une impasse qui renvoie R-01 à un point choisi du réseau (PL-14d)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 45_000);
  await openTestRoom(page, fixtureRoom('salles/lampe'), { edit: true });
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await plan.focus();
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);
  await page.keyboard.press('d');
  await click(-2.5, 1);
  await click(2.5, 1);
  await page.keyboard.press('Enter');
  await page.keyboard.press('d');
  await click(0, -2);
  await click(0, 0.9);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-2');
  // Its free end closed: a dead end.
  const bar = dialog.locator('[data-plan-context]');
  await bar.locator('summary', { hasText: 'Plus…' }).click();
  await bar.locator('[data-plan-duct-cap0]').check();
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await bar.locator('summary', { hasText: 'Plus…' }).click();
  // The teleport tool, from the dead end to the point where R-01 comes out.
  await plan.focus();
  await page.keyboard.press('t');
  await expect(plan).toHaveAttribute('data-plan-tool', 'portal');
  await page.mouse.move(at(0, -1.8).x, at(0, -1.8).y);
  await page.mouse.down();
  await page.mouse.move(at(-1, 0).x, at(-1, 0).y, { steps: 4 });
  await page.mouse.move(at(-1.5, 1).x, at(-1.5, 1).y, { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-2#0>conduit-1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(bar).toContainText('Impasse');
  await expect(bar.locator('[data-plan-portal-both]')).toHaveCount(0);
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-duct-dead-end.png` });
  await dialog.getByRole('button', { name: 'Appliquer à la salle en cours' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.ducts[1]).toMatchObject({ id: 'conduit-2', capped: [true, false] });
  expect(room.floorPlan.portals).toEqual([{ id: 'teleport-1', from: 'conduit-2', to: 'conduit-1', both: false, fromEnd: 0, at: [-1.5, 1] }]);
});

test('conduit joué : R-01 debout bute, replié il entre et voit par ses yeux, la vue revient en sortant', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-08T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/conduit'));
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  const attribute = (name: string) => expect.poll(async () => {
    await page.clock.runFor(100);
    return view.getAttribute(name);
  }, { timeout: 30_000 });
  await attribute('data-view-mode').toBe('orbit');
  // The switch opens the hatch at the duct's mouth.
  await goTo(page, 1, 4.2);
  await faceTowards(page, 1.5, 4, 'Ouvre la trappe du conduit');
  await page.keyboard.press('e');
  await page.clock.runFor(1500);
  // Standing up, the duct's roof stops R-01 at the mouth (z = 3).
  await goTo(page, 0, 4.8);
  // Aimed at the middle of the mouth, whatever the waypoint's small error.
  await aimAt(page, 0, 3);
  await page.keyboard.down('w');
  try {
    await page.clock.runFor(2500);
  } finally {
    await page.keyboard.up('w');
  }
  // Not inside: stopped at the mouth, or slid along the outside of the duct.
  const stopped = await robotPosition(page);
  expect(stopped.z > 3 || Math.abs(stopped.x) > 0.3, `debout, hors du conduit (${stopped.x}, ${stopped.z})`).toBe(true);
  await expect(view).toHaveAttribute('data-view-mode', 'orbit');
  // M: folded up (compact), it goes in, lined up with the mouth again.
  await page.keyboard.press('m');
  await attribute('data-head-height').toBe('-0.10');
  // Folded, the head on the front of the tank: the robot view (ADR 0150).
  await attribute('data-view-mode').toBe('robot');
  await goTo(page, 0, 4.8);
  await aimAt(page, 0, 3);
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 6000 && (await robotPosition(page)).z > 2; elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  expect((await robotPosition(page)).z).toBeLessThan(2.2);
  await attribute('data-view-mode').toBe('robot');
  // The view cannot be left inside.
  await page.keyboard.press('KeyQ');
  await page.clock.runFor(300);
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/duct-inside.png` });
  // Through the wall and out into the local room.
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 12000 && (await robotPosition(page)).z > -2.8; elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(500);
  expect((await robotPosition(page)).z).toBeLessThan(-2.6);
  // Still folded up: the folded head keeps the robot view (ADR 0150) until the player stands it
  // up; then the view of before comes back.
  await expect(view).toHaveAttribute('data-head-height', '-0.10');
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('m');
  await attribute('data-head-height').toBe('0.00');
  await attribute('data-view-mode').toBe('orbit');
});

test('bouches murales (PL-25) : replié, R-01 entre par le trou encadré de l’atelier et ressort dans la réserve', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  // Two rooms without a door; a duct out of the workshop's north wall (z 0), along it outside, and
  // back in through the store's: both ends on the face of the wall, only their framed hole shows.
  await openTestRoom(page, fixtureRoom('salles/bouche-murale'));
  await untilPlayable(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  const view = page.locator('canvas[data-robot-model]');
  await view.focus();
  await page.keyboard.press('m');
  await page.clock.runFor(800);
  await goTo(page, -2, 1.2);
  await aimAt(page, -2, 0);
  await goTo(page, -2, -1.5);
  await goTo(page, 4, -1.5);
  await goTo(page, 4, 1);
  const here = await robotPosition(page);
  expect(here.x > 2 && here.z > 0.5, `dans la réserve (${here.x}, ${here.z})`).toBe(true);
});
