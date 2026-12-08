// Plan d'étage : téléportation cachée entre deux conduits (PL-11, docs/57 § 2.3). Deux conduits de
// même forme ; l'outil Téléportation glisse de l'un à l'autre, le plan choisit l'endroit et le
// montre par une flèche ; la flèche choisie règle son sens ; supprimer un conduit retire sa flèche.
import { expect, test, type Page } from '@playwright/test';
import { face, goTo, robotPosition, untilPlayable } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('plan : une téléportation glissée d’un conduit à son jumeau, dans les deux sens', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  // One room of 6 × 5 m (x −3..3, z −2.5..2.5).
  await page.goto('./?page=studio&scene=lampe');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-rooms', '1');
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 10, box.height / 9);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const click = async (x: number, z: number) => page.mouse.click(at(x, z).x, at(x, z).y);
  // Two ducts of the same shape: +z, 1.5 m across, +z.
  await plan.focus();
  await page.keyboard.press('d');
  for (const [dx] of [[-2.5], [0.5]] as const) {
    await click(dx, -2);
    await click(dx, 0);
    await click(dx + 1.5, 0);
    await click(dx + 1.5, 2);
    await page.keyboard.press('Enter');
  }
  await expect(plan).toHaveAttribute('data-plan-ducts', '2');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // The teleport tool: drag from the first duct onto the second.
  await page.keyboard.press('t');
  await expect(plan).toHaveAttribute('data-plan-tool', 'portal');
  await expect(dialog.locator('[data-plan-hint]')).toContainText('conduit');
  await page.mouse.move(at(-1.75, 0).x, at(-1.75, 0).y);
  await page.mouse.down();
  await page.mouse.move(at(0, 0.5).x, at(0, 0.5).y, { steps: 4 });
  await page.mouse.move(at(1.25, 0).x, at(1.25, 0).y, { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-1>conduit-2');
  await expect(plan).toHaveAttribute('data-plan-selection', 'portal:teleport-1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Its bar: both ways.
  const bar = dialog.locator('[data-plan-context]');
  await expect(bar).toContainText('Téléportation');
  await bar.locator('[data-plan-portal-both]').check();
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-1>conduit-2<');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-portal.png` });
  // The hand picks the arrow again, on its line.
  await page.keyboard.press('Escape');
  await page.keyboard.press('v');
  await click(-0.25, 0);
  await expect(plan).toHaveAttribute('data-plan-selection', 'portal:teleport-1');
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const room = await downloadRoom(page);
  expect(room.floorPlan.portals).toEqual([{ id: 'teleport-1', from: 'conduit-1', to: 'conduit-2', both: true }]);
  const ids = (room.entities as { id: string }[]).map(entity => entity.id);
  expect(ids).toContain('plan-portal-teleport-1');
  expect(ids).toContain('plan-portal-teleport-1-back');
});

test('plan : supprimer un conduit retire sa téléportation, Ctrl+Z la rend', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.goto('./?page=studio&scene=conduits-jumeaux&edit=1');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-hall>conduit-coffre<');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Undo-able removal of the vault's duct: its arrow goes with it.
  await plan.focus();
  await page.keyboard.press('v');
  const box = (await plan.boundingBox())!;
  const centre = await plan.getAttribute('data-plan-centre');
  const scaleAttr = Number(await plan.getAttribute('data-plan-scale'));
  const [cx, cz] = centre!.split(',').map(Number) as [number, number];
  const ratio = box.width / Number(await plan.evaluate(canvas => (canvas as HTMLCanvasElement).width));
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + (x - cx) * scaleAttr * ratio, y: box.y + box.height / 2 + (z - cz) * scaleAttr * ratio });
  await page.mouse.click(at(-0.5, -4.4).x, at(-0.5, -4.4).y);
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-coffre');
  await page.keyboard.press('Delete');
  await expect(plan).toHaveAttribute('data-plan-ducts', '1');
  await expect(plan).toHaveAttribute('data-plan-portals', '');
  await page.keyboard.press('Control+z');
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-hall>conduit-coffre<');
});

/** Mean difference of two screenshots, 0 to 255, computed in the page (no image library). */
async function difference(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(async ([one, two]) => {
    const pixels = async (data: string) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const [p, q] = [await pixels(one!), await pixels(two!)];
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += (Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!)) / 3;
    return sum / (p.length / 4);
  }, [a.toString('base64'), b.toString('base64')]);
}

test('conduits jumeaux joués : R-01 passe du hall au coffre sans que l’image saute', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 150_000);
  await page.clock.install({ time: new Date('2026-12-08T12:00:00Z') });
  await page.goto('./?page=studio&scene=conduits-jumeaux');
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  // Folded up, in through the hall duct's mouth (−3.5, 4.5), down to its first bend.
  await page.keyboard.press('m');
  await expect.poll(async () => { await page.clock.runFor(100); return view.getAttribute('data-head-height'); }).toBe('-0.10');
  await goTo(page, -3.5, 5.3);
  await goTo(page, -3.5, 3.05);
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await goTo(page, -3.1, 3);
  // Along +x (heading −π/2), towards the hidden place at x = −2.
  await face(page, -Math.PI / 2, true);
  // Pushes of the same length from a stop move R-01 the same distance: the push across the jump
  // changes the picture no more than the push before it.
  const push = async () => {
    await page.keyboard.down('w');
    try {
      await page.clock.runFor(300);
    } finally {
      await page.keyboard.up('w');
    }
    await page.clock.runFor(800);
    return { at: await robotPosition(page), shot: await view.screenshot() };
  };
  const shots = [{ at: await robotPosition(page), shot: await view.screenshot() }];
  while (shots.at(-1)!.at.z > 0 && shots.length < 8) shots.push(await push());
  const jumped = shots.findIndex(item => item.at.z < 0);
  expect(jumped, 'saut dans le coffre').toBeGreaterThan(1);
  expect(Math.abs(shots[jumped]!.at.z + 3), 'au même endroit du coffre').toBeLessThan(0.15);
  const usual = await difference(page, shots[jumped - 2]!.shot, shots[jumped - 1]!.shot);
  const jump = await difference(page, shots[jumped - 1]!.shot, shots[jumped]!.shot);
  test.info().annotations.push({ type: 'image', description: `écart au saut ${jump.toFixed(2)}, à la poussée d’avant ${usual.toFixed(2)}` });
  if (process.env.AGI_R_SAVE_PHOTOS) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`${process.env.AGI_R_SAVE_PHOTOS}/portal-before.png`, shots[jumped - 1]!.shot);
    writeFileSync(`${process.env.AGI_R_SAVE_PHOTOS}/portal-after.png`, shots[jumped]!.shot);
  }
  expect(jump).toBeLessThan(Math.max(usual * 1.5, 2));
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
});

test('plan : la pointe de la flèche se tire sur un autre conduit, l’arrivée change (PL-10c)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.goto('./?page=studio&scene=conduits-jumeaux&edit=1');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await expect(plan).toHaveAttribute('data-plan-portals', 'conduit-hall>conduit-coffre<');
  // The plan fits x −4..4, z −6..6 with 2 m around.
  const box = (await plan.boundingBox())!;
  const scale = Math.min(box.width / 12, box.height / 16);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  // A third duct in the hall, of the same shape, 4 m east.
  await plan.focus();
  await page.keyboard.press('d');
  for (const [x, z] of [[0.5, 4.5], [0.5, 3], [3.5, 3], [3.5, 1]] as const) await page.mouse.click(at(x, z).x, at(x, z).y);
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('data-plan-ducts', '3');
  const added = (await plan.getAttribute('data-plan-selection'))!.replace('duct:', '');
  // The hand drags the arrow's head (in the vault's duct) onto it.
  await page.keyboard.press('v');
  await page.mouse.move(at(-2, -3).x, at(-2, -3).y);
  await page.mouse.down();
  await page.mouse.move(at(0, 0).x, at(0, 0).y, { steps: 4 });
  await page.mouse.move(at(2, 3).x, at(2, 3).y, { steps: 4 });
  await page.mouse.up();
  await expect(plan).toHaveAttribute('data-plan-portals', `conduit-hall>${added}<`);
  await expect(plan).toHaveAttribute('data-plan-selection', 'portal:teleport-1');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Let go in the void: refused, nothing changes.
  await page.mouse.move(at(2, 3).x, at(2, 3).y);
  await page.mouse.down();
  await page.mouse.move(at(6, 0).x, at(6, 0).y, { steps: 4 });
  await page.mouse.up();
  await expect(dialog.locator('[data-plan-problems]')).toContainText('pointe de la flèche');
  await expect(plan).toHaveAttribute('data-plan-portals', `conduit-hall>${added}<`);
});
